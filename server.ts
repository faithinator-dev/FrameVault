import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import {Readable} from 'stream';
import dotenv from 'dotenv';
import express, {NextFunction, Request, Response} from 'express';
import {createServer as createViteServer} from 'vite';

dotenv.config();

const PORT = Number(process.env.PORT || 3000);
const CACHE_TTL_MS = 24 * 60 * 60 * 1000;
const DATA_DIR = path.resolve(process.cwd(), '.data');
const DB_FILE = path.join(DATA_DIR, 'store.json');
const CACHE_FILE = path.join(DATA_DIR, 'search_cache.json');
const SESSION_SECRET =
  process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');

const ALLOWED_DOWNLOAD_HOSTS = [
  'pixabay.com',
  'cdn.pixabay.com',
  'i.vimeocdn.com',
  'player.vimeo.com',
  'vod-progressive.akamaized.net',
];

const PIXABAY_CATEGORIES = new Set([
  'all',
  'backgrounds',
  'fashion',
  'nature',
  'science',
  'education',
  'feelings',
  'health',
  'people',
  'religion',
  'places',
  'animals',
  'industry',
  'computer',
  'food',
  'sports',
  'transportation',
  'travel',
  'buildings',
  'business',
  'music',
]);

interface UserRecord {
  id: string;
  email: string;
  name: string;
  passwordHash: string;
  createdAt: string;
}

interface CollectionRecord {
  id: string;
  userId: string;
  name: string;
  createdAt: string;
}

interface SavedItemRecord {
  id: string;
  userId: string;
  collectionId: string;
  mediaType: 'image' | 'video';
  pixabayId: string;
  titleTags: string;
  previewUrl: string;
  largeUrl: string;
  downloadUrl: string;
  width: number;
  height: number;
  duration: number | null;
  authorName: string;
  pageUrl: string;
  createdAt: string;
}

interface StoreData {
  users: UserRecord[];
  collections: CollectionRecord[];
  savedItems: SavedItemRecord[];
}

interface CacheEntry {
  expiresAt: number;
  responseData: SearchResponsePayload;
}

interface UnifiedMediaItem {
  id: string;
  pixabay_id: string;
  media_type: 'image' | 'video';
  title_tags: string;
  preview_url: string;
  large_url: string;
  download_url: string;
  width: number;
  height: number;
  duration: number | null;
  author_name: string;
  author_avatar: string | null;
  page_url: string;
  views: number;
  downloads: number;
  likes: number;
}

interface SearchResponsePayload {
  query: string;
  media_type: 'all' | 'image' | 'video';
  orientation: 'all' | 'horizontal' | 'vertical';
  category: string;
  page: number;
  per_page: number;
  total_hits: number;
  total_pages: number;
  cached: boolean;
  items: UnifiedMediaItem[];
}

function ensureDataDir(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, {recursive: true});
  }
}

function readStore(): StoreData {
  ensureDataDir();
  if (!fs.existsSync(DB_FILE)) {
    return {users: [], collections: [], savedItems: []};
  }
  try {
    const raw = fs.readFileSync(DB_FILE, 'utf-8');
    const parsed = JSON.parse(raw) as Partial<StoreData>;
    return {
      users: Array.isArray(parsed.users) ? parsed.users : [],
      collections: Array.isArray(parsed.collections) ? parsed.collections : [],
      savedItems: Array.isArray(parsed.savedItems) ? parsed.savedItems : [],
    };
  } catch {
    return {users: [], collections: [], savedItems: []};
  }
}

function writeStore(data: StoreData): void {
  ensureDataDir();
  const tmpFile = `${DB_FILE}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(data, null, 2), 'utf-8');
  fs.renameSync(tmpFile, DB_FILE);
}

function readCacheFile(): Record<string, CacheEntry> {
  ensureDataDir();
  if (!fs.existsSync(CACHE_FILE)) {
    return {};
  }
  try {
    const raw = fs.readFileSync(CACHE_FILE, 'utf-8');
    return JSON.parse(raw) as Record<string, CacheEntry>;
  } catch {
    return {};
  }
}

function writeCacheFile(cache: Record<string, CacheEntry>): void {
  ensureDataDir();
  const now = Date.now();
  const pruned: Record<string, CacheEntry> = {};
  for (const [key, entry] of Object.entries(cache)) {
    if (entry && entry.expiresAt > now) {
      pruned[key] = entry;
    }
  }
  const tmpFile = `${CACHE_FILE}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(pruned), 'utf-8');
  fs.renameSync(tmpFile, CACHE_FILE);
}

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPassword(password: string, stored: string): boolean {
  const [salt, keyHex] = stored.split(':');
  if (!salt || !keyHex) return false;
  const keyBuf = Buffer.from(keyHex, 'hex');
  const derived = crypto.scryptSync(password, salt, 64);
  if (keyBuf.length !== derived.length) return false;
  return crypto.timingSafeEqual(keyBuf, derived);
}

function signToken(userId: string): string {
  const payload = Buffer.from(
    JSON.stringify({
      sub: userId,
      exp: Date.now() + 7 * 24 * 60 * 60 * 1000,
    }),
  ).toString('base64url');
  const sig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payload)
    .digest('base64url');
  return `${payload}.${sig}`;
}

function verifyToken(token: string): string | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payload)
    .digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(
      Buffer.from(payload, 'base64url').toString('utf-8'),
    ) as {sub?: string; exp?: number};
    if (!parsed.sub || !parsed.exp || parsed.exp < Date.now()) {
      return null;
    }
    return parsed.sub;
  } catch {
    return null;
  }
}

interface AuthenticatedRequest extends Request {
  userId?: string;
}

function requireAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): void {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
  const userId = token ? verifyToken(token) : null;
  if (!userId) {
    res.status(401).json({
      code: 'AUTH_REQUIRED',
      message: 'You must be signed in to access or modify collections.',
      remediation: 'Sign in or create an account to manage your collections.',
    });
    return;
  }
  req.userId = userId;
  next();
}

function isAllowedMediaUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    return ALLOWED_DOWNLOAD_HOSTS.some(
      (allowed) => host === allowed || host.endsWith(`.${allowed}`),
    );
  } catch {
    return false;
  }
}

function sanitizeFilename(rawName: string, mediaType: 'image' | 'video'): string {
  const cleaned = rawName
    .trim()
    .replace(/[^a-zA-Z0-9._-]+/g, '-')
    .replace(/^-+|-+$/g, '');
  const base = cleaned || 'pixabay-asset';
  const ext = mediaType === 'video' ? '.mp4' : '.jpg';
  const withExt = /\.(jpg|jpeg|png|mp4|webm)$/i.test(base) ? base : `${base}${ext}`;
  return withExt.slice(0, 100);
}

function normalizeImageHit(hit: Record<string, unknown>): UnifiedMediaItem {
  const previewUrl = String(hit.webformatURL || hit.previewURL || '');
  const largeUrl = String(hit.largeImageURL || hit.fullHDURL || previewUrl);
  return {
    id: `image-${hit.id}`,
    pixabay_id: String(hit.id),
    media_type: 'image',
    title_tags: String(hit.tags || 'Stock photograph'),
    preview_url: previewUrl,
    large_url: largeUrl,
    download_url: largeUrl,
    width: Number(hit.imageWidth || hit.webformatWidth || 1920),
    height: Number(hit.imageHeight || hit.webformatHeight || 1280),
    duration: null,
    author_name: String(hit.user || 'Pixabay Contributor'),
    author_avatar: hit.userImageURL ? String(hit.userImageURL) : null,
    page_url: String(hit.pageURL || 'https://pixabay.com/'),
    views: Number(hit.views || 0),
    downloads: Number(hit.downloads || 0),
    likes: Number(hit.likes || 0),
  };
}

function normalizeVideoHit(hit: Record<string, unknown>): UnifiedMediaItem {
  const videos = (hit.videos || {}) as Record<
    string,
    {url?: string; width?: number; height?: number; thumbnail?: string}
  >;
  const large = videos.large || {};
  const medium = videos.medium || {};
  const small = videos.small || {};
  const tiny = videos.tiny || {};

  const previewStream =
    small.url || medium.url || tiny.url || large.url || '';
  const downloadStream =
    large.url || medium.url || small.url || tiny.url || '';
  const meta = large.url ? large : medium.url ? medium : small;
  const thumbnail =
    medium.thumbnail || small.thumbnail || large.thumbnail || '';

  return {
    id: `video-${hit.id}`,
    pixabay_id: String(hit.id),
    media_type: 'video',
    title_tags: String(hit.tags || 'Stock video clip'),
    preview_url: thumbnail || previewStream,
    large_url: previewStream || downloadStream,
    download_url: downloadStream || previewStream,
    width: Number(meta.width || 1920),
    height: Number(meta.height || 1080),
    duration: Number(hit.duration || 0),
    author_name: String(hit.user || 'Pixabay Contributor'),
    author_avatar: hit.userImageURL ? String(hit.userImageURL) : null,
    page_url: String(hit.pageURL || 'https://pixabay.com/'),
    views: Number(hit.views || 0),
    downloads: Number(hit.downloads || 0),
    likes: Number(hit.likes || 0),
  };
}

async function fetchPixabayEndpoint(
  endpoint: string,
  params: Record<string, string | number>,
): Promise<{totalHits?: number; hits?: Record<string, unknown>[]}> {
  const url = new URL(endpoint);
  for (const [key, value] of Object.entries(params)) {
    url.searchParams.set(key, String(value));
  }
  const response = await fetch(url.toString());
  if (!response.ok) {
    const errText = await response.text().catch(() => '');
    throw new Error(`Pixabay API HTTP ${response.status}: ${errText.slice(0, 120)}`);
  }
  return (await response.json()) as {
    totalHits?: number;
    hits?: Record<string, unknown>[];
  };
}

async function startServer(): Promise<void> {
  const app = express();
  app.use(express.json({limit: '1mb'}));

  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      pixabayConfigured: Boolean(process.env.PIXABAY_API_KEY?.trim()),
    });
  });

  // --------------------------------------------------------------------------
  // Pixabay Search with 24-hour server-side caching
  // --------------------------------------------------------------------------
  app.get('/api/search', async (req, res) => {
    const apiKey = process.env.PIXABAY_API_KEY?.trim();
    if (!apiKey) {
      res.status(503).json({
        code: 'MISSING_API_KEY',
        message: 'Pixabay API key is not configured on the server.',
        remediation:
          'Add PIXABAY_API_KEY in the Secrets panel (or .env) and restart the server. Free keys are available at pixabay.com/api/docs/.',
      });
      return;
    }

    const q = String(req.query.q || '').trim().slice(0, 100);
    const mediaTypeRaw = String(req.query.media_type || 'all');
    const mediaType: 'all' | 'image' | 'video' =
      mediaTypeRaw === 'image' || mediaTypeRaw === 'video'
        ? mediaTypeRaw
        : 'all';
    const orientationRaw = String(req.query.orientation || 'all');
    const orientation: 'all' | 'horizontal' | 'vertical' =
      orientationRaw === 'horizontal' || orientationRaw === 'vertical'
        ? orientationRaw
        : 'all';
    const category = String(req.query.category || 'all').trim().toLowerCase();
    if (!PIXABAY_CATEGORIES.has(category)) {
      res.status(400).json({
        code: 'INVALID_CATEGORY',
        message: `Category "${category}" is not supported by Pixabay.`,
        remediation: 'Select a valid category from the filter menu or choose All.',
      });
      return;
    }

    const page = Math.min(50, Math.max(1, Number(req.query.page) || 1));
    const perPage = Math.min(48, Math.max(6, Number(req.query.per_page) || 24));

    const cacheKey = crypto
      .createHash('sha256')
      .update(
        `v1|${q.toLowerCase()}|${mediaType}|${orientation}|${category}|${page}|${perPage}`,
      )
      .digest('hex');

    const cache = readCacheFile();
    const cachedEntry = cache[cacheKey];
    if (cachedEntry && cachedEntry.expiresAt > Date.now()) {
      res.json({...cachedEntry.responseData, cached: true});
      return;
    }

    try {
      const baseParams: Record<string, string | number> = {
        key: apiKey,
        q,
        safesearch: 'true',
        page,
      };
      if (category !== 'all') {
        baseParams.category = category;
      }

      let items: UnifiedMediaItem[] = [];
      let totalHits = 0;

      if (mediaType === 'image') {
        const imgParams: Record<string, string | number> = {
          ...baseParams,
          per_page: perPage,
          image_type: 'photo',
        };
        if (orientation !== 'all') {
          imgParams.orientation = orientation;
        }
        const data = await fetchPixabayEndpoint(
          'https://pixabay.com/api/',
          imgParams,
        );
        items = (data.hits || []).map(normalizeImageHit);
        totalHits = Number(data.totalHits || 0);
      } else if (mediaType === 'video') {
        const vidParams: Record<string, string | number> = {
          ...baseParams,
          per_page: perPage,
          video_type: 'all',
        };
        const data = await fetchPixabayEndpoint(
          'https://pixabay.com/api/videos/',
          vidParams,
        );
        const raw = (data.hits || []).map(normalizeVideoHit);
        items =
          orientation === 'horizontal'
            ? raw.filter((item) => item.width >= item.height)
            : orientation === 'vertical'
              ? raw.filter((item) => item.height > item.width)
              : raw;
        totalHits = Number(data.totalHits || 0);
      } else {
        const half = Math.max(3, Math.floor(perPage / 2));
        const imgParams: Record<string, string | number> = {
          ...baseParams,
          per_page: half,
          image_type: 'photo',
        };
        if (orientation !== 'all') {
          imgParams.orientation = orientation;
        }
        const vidParams: Record<string, string | number> = {
          ...baseParams,
          per_page: half,
          video_type: 'all',
        };

        const [imgData, vidData] = await Promise.all([
          fetchPixabayEndpoint('https://pixabay.com/api/', imgParams),
          fetchPixabayEndpoint('https://pixabay.com/api/videos/', vidParams),
        ]);

        const imgItems = (imgData.hits || []).map(normalizeImageHit);
        let vidItems = (vidData.hits || []).map(normalizeVideoHit);
        if (orientation === 'horizontal') {
          vidItems = vidItems.filter((item) => item.width >= item.height);
        } else if (orientation === 'vertical') {
          vidItems = vidItems.filter((item) => item.height > item.width);
        }

        const maxLen = Math.max(imgItems.length, vidItems.length);
        for (let i = 0; i < maxLen; i += 1) {
          if (i < imgItems.length) items.push(imgItems[i]);
          if (i < vidItems.length) items.push(vidItems[i]);
        }
        totalHits =
          Number(imgData.totalHits || 0) + Number(vidData.totalHits || 0);
      }

      const totalPages =
        totalHits > 0 ? Math.max(1, Math.min(25, Math.ceil(totalHits / perPage))) : 1;

      const payload: SearchResponsePayload = {
        query: q,
        media_type: mediaType,
        orientation,
        category,
        page,
        per_page: perPage,
        total_hits: totalHits,
        total_pages: totalPages,
        cached: false,
        items,
      };

      cache[cacheKey] = {
        expiresAt: Date.now() + CACHE_TTL_MS,
        responseData: payload,
      };
      writeCacheFile(cache);

      res.json(payload);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unknown upstream error';
      res.status(502).json({
        code: 'UPSTREAM_PIXABAY_ERROR',
        message: `Could not complete search request (${msg}).`,
        remediation:
          'Verify your PIXABAY_API_KEY is valid and retry your search in a moment.',
      });
    }
  });

  // --------------------------------------------------------------------------
  // Direct streaming download with Content-Disposition: attachment
  // --------------------------------------------------------------------------
  app.get('/api/download', async (req, res) => {
    const rawUrl = String(req.query.url || '').trim();
    const mediaType =
      String(req.query.media_type || 'image') === 'video' ? 'video' : 'image';
    const rawName = String(req.query.filename || 'pixabay-asset');

    if (!isAllowedMediaUrl(rawUrl)) {
      res.status(400).json({
        code: 'INVALID_MEDIA_URL',
        message: 'Download URL must point to a verified HTTPS Pixabay CDN asset.',
        remediation:
          'Select a media item from the gallery and click Download again.',
      });
      return;
    }

    const safeName = sanitizeFilename(rawName, mediaType);

    try {
      const upstream = await fetch(rawUrl, {redirect: 'follow'});
      if (!upstream.ok || !upstream.body) {
        res.status(502).json({
          code: 'DOWNLOAD_STREAM_FAILED',
          message: `Media file could not be retrieved (HTTP ${upstream.status}).`,
          remediation: 'Retry the download or view the original file on Pixabay.',
        });
        return;
      }

      const contentType =
        upstream.headers.get('content-type') ||
        (mediaType === 'video' ? 'video/mp4' : 'image/jpeg');
      res.setHeader('Content-Type', contentType);
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="${safeName}"`,
      );
      const len = upstream.headers.get('content-length');
      if (len) {
        res.setHeader('Content-Length', len);
      }

      const nodeStream = Readable.fromWeb(
        upstream.body as unknown as import('stream/web').ReadableStream,
      );
      nodeStream.on('error', () => {
        if (!res.headersSent) {
          res.status(502).end();
        } else {
          res.end();
        }
      });
      nodeStream.pipe(res);
    } catch {
      if (!res.headersSent) {
        res.status(502).json({
          code: 'DOWNLOAD_STREAM_FAILED',
          message: 'Network error while streaming the media file.',
          remediation: 'Check your connection and retry the download.',
        });
      }
    }
  });

  // --------------------------------------------------------------------------
  // Auth endpoints (Email + Password with scrypt hashing + Bearer token)
  // --------------------------------------------------------------------------
  app.post('/api/auth/signup', (req, res) => {
    const email = String(req.body?.email || '').trim().toLowerCase();
    const password = String(req.body?.password || '');
    const name = String(req.body?.name || '').trim().slice(0, 60);

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      res.status(400).json({
        code: 'INVALID_EMAIL',
        message: 'Enter a valid email address such as alex@studio.com.',
      });
      return;
    }
    if (password.length < 8) {
      res.status(400).json({
        code: 'WEAK_PASSWORD',
        message: 'Password needs at least 8 characters.',
      });
      return;
    }

    const store = readStore();
    if (store.users.some((u) => u.email === email)) {
      res.status(409).json({
        code: 'EMAIL_EXISTS',
        message: 'An account with that email already exists. Log in instead.',
      });
      return;
    }

    const user: UserRecord = {
      id: crypto.randomUUID(),
      email,
      name: name || email.split('@')[0],
      passwordHash: hashPassword(password),
      createdAt: new Date().toISOString(),
    };

    const defaultCollection: CollectionRecord = {
      id: crypto.randomUUID(),
      userId: user.id,
      name: 'Saved Favorites',
      createdAt: new Date().toISOString(),
    };

    store.users.push(user);
    store.collections.push(defaultCollection);
    writeStore(store);

    const token = signToken(user.id);
    res.status(201).json({
      token,
      user: {id: user.id, email: user.email, name: user.name},
    });
  });

  app.post('/api/auth/login', (req, res) => {
    const email = String(req.body?.email || '').trim().toLowerCase();
    const password = String(req.body?.password || '');

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      res.status(400).json({
        code: 'INVALID_EMAIL',
        message: 'Enter a valid email address such as alex@studio.com.',
      });
      return;
    }
    if (!password) {
      res.status(400).json({
        code: 'PASSWORD_REQUIRED',
        message: 'Enter your password to sign in.',
      });
      return;
    }

    const store = readStore();
    const user = store.users.find((u) => u.email === email);
    if (!user || !verifyPassword(password, user.passwordHash)) {
      res.status(401).json({
        code: 'INVALID_CREDENTIALS',
        message:
          'Email or password does not match our records. Check your credentials or sign up.',
      });
      return;
    }

    const token = signToken(user.id);
    res.json({
      token,
      user: {id: user.id, email: user.email, name: user.name},
    });
  });

  // --------------------------------------------------------------------------
  // Collections & Saved Items CRUD (authenticated & user-scoped)
  // --------------------------------------------------------------------------
  app.get('/api/collections', requireAuth, (req: AuthenticatedRequest, res) => {
    const store = readStore();
    const userCollections = store.collections
      .filter((c) => c.userId === req.userId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    const userItems = store.savedItems
      .filter((i) => i.userId === req.userId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

    res.json({collections: userCollections, savedItems: userItems});
  });

  app.post('/api/collections', requireAuth, (req: AuthenticatedRequest, res) => {
    const name = String(req.body?.name || '').trim();
    if (name.length < 1 || name.length > 80) {
      res.status(400).json({
        code: 'INVALID_COLLECTION_NAME',
        message: 'Collection name must be between 1 and 80 characters.',
      });
      return;
    }

    const store = readStore();
    const collection: CollectionRecord = {
      id: crypto.randomUUID(),
      userId: req.userId!,
      name,
      createdAt: new Date().toISOString(),
    };
    store.collections.push(collection);
    writeStore(store);
    res.status(201).json({collection});
  });

  app.patch(
    '/api/collections/:id',
    requireAuth,
    (req: AuthenticatedRequest, res) => {
      const name = String(req.body?.name || '').trim();
      if (name.length < 1 || name.length > 80) {
        res.status(400).json({
          code: 'INVALID_COLLECTION_NAME',
          message: 'Collection name must be between 1 and 80 characters.',
        });
        return;
      }

      const store = readStore();
      const target = store.collections.find(
        (c) => c.id === req.params.id && c.userId === req.userId,
      );
      if (!target) {
        res.status(404).json({
          code: 'COLLECTION_NOT_FOUND',
          message: 'Collection not found or you do not have access to rename it.',
        });
        return;
      }

      target.name = name;
      writeStore(store);
      res.json({collection: target});
    },
  );

  app.delete(
    '/api/collections/:id',
    requireAuth,
    (req: AuthenticatedRequest, res) => {
      const store = readStore();
      const exists = store.collections.some(
        (c) => c.id === req.params.id && c.userId === req.userId,
      );
      if (!exists) {
        res.status(404).json({
          code: 'COLLECTION_NOT_FOUND',
          message: 'Collection not found or already deleted.',
        });
        return;
      }

      store.collections = store.collections.filter(
        (c) => !(c.id === req.params.id && c.userId === req.userId),
      );
      store.savedItems = store.savedItems.filter(
        (i) => !(i.collectionId === req.params.id && i.userId === req.userId),
      );
      writeStore(store);
      res.json({deleted: true});
    },
  );

  app.post('/api/saved-items', requireAuth, (req: AuthenticatedRequest, res) => {
    const collectionId = String(req.body?.collection_id || '');
    const mediaType =
      req.body?.media_type === 'video' ? 'video' : req.body?.media_type === 'image' ? 'image' : null;
    const pixabayId = String(req.body?.pixabay_id || '').trim();
    const previewUrl = String(req.body?.preview_url || '').trim();
    const downloadUrl = String(req.body?.download_url || '').trim();

    if (!collectionId || !mediaType || !pixabayId || !previewUrl || !downloadUrl) {
      res.status(400).json({
        code: 'INVALID_MEDIA_PAYLOAD',
        message: 'Select a destination collection and a valid photo or video item.',
      });
      return;
    }

    const largeUrl = String(req.body?.large_url || previewUrl).trim();
    if (
      !isAllowedMediaUrl(previewUrl) ||
      !isAllowedMediaUrl(largeUrl) ||
      !isAllowedMediaUrl(downloadUrl)
    ) {
      res.status(400).json({
        code: 'INVALID_MEDIA_URL',
        message: 'Saved media URLs must reference verified HTTPS Pixabay CDN hosts.',
      });
      return;
    }

    const rawPageUrl = String(req.body?.page_url || 'https://pixabay.com/').trim();
    const safePageUrl = rawPageUrl.startsWith('https://pixabay.com/')
      ? rawPageUrl
      : 'https://pixabay.com/';

    const store = readStore();
    const ownsCollection = store.collections.some(
      (c) => c.id === collectionId && c.userId === req.userId,
    );
    if (!ownsCollection) {
      res.status(403).json({
        code: 'COLLECTION_ACCESS_DENIED',
        message: 'Destination collection was not found in your account.',
      });
      return;
    }

    const duplicate = store.savedItems.find(
      (item) =>
        item.userId === req.userId &&
        item.collectionId === collectionId &&
        item.mediaType === mediaType &&
        item.pixabayId === pixabayId,
    );
    if (duplicate) {
      res.json({savedItem: duplicate, alreadySaved: true});
      return;
    }

    const savedItem: SavedItemRecord = {
      id: crypto.randomUUID(),
      userId: req.userId!,
      collectionId,
      mediaType,
      pixabayId,
      titleTags: String(req.body?.title_tags || 'Stock media').slice(0, 200),
      previewUrl,
      largeUrl,
      downloadUrl,
      width: Math.max(1, Number(req.body?.width) || 1920),
      height: Math.max(1, Number(req.body?.height) || 1080),
      duration:
        typeof req.body?.duration === 'number' ? req.body.duration : null,
      authorName: String(req.body?.author_name || 'Pixabay Contributor').slice(
        0,
        120,
      ),
      pageUrl: safePageUrl,
      createdAt: new Date().toISOString(),
    };

    store.savedItems.push(savedItem);
    writeStore(store);
    res.status(201).json({savedItem});
  });

  app.delete(
    '/api/saved-items/:id',
    requireAuth,
    (req: AuthenticatedRequest, res) => {
      const store = readStore();
      const exists = store.savedItems.some(
        (i) => i.id === req.params.id && i.userId === req.userId,
      );
      if (!exists) {
        res.status(404).json({
          code: 'ITEM_NOT_FOUND',
          message: 'Saved item not found or already removed.',
        });
        return;
      }

      store.savedItems = store.savedItems.filter(
        (i) => !(i.id === req.params.id && i.userId === req.userId),
      );
      writeStore(store);
      res.json({deleted: true});
    },
  );

  // --------------------------------------------------------------------------
  // Vite Middleware (dev) or static dist serving (prod)
  // --------------------------------------------------------------------------
  if (process.env.NODE_ENV === 'production') {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: {middlewareMode: true},
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`FrameVault server listening on http://localhost:${PORT}`);
  });
}

startServer();
