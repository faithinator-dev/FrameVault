import {
  ApiError,
  AuthUser,
  Collection,
  MediaType,
  Orientation,
  SavedItem,
  SearchResponse,
  UnifiedMediaItem,
} from '../types';

export class RequestError extends Error {
  code?: string;
  remediation?: string;
  status: number;

  constructor(status: number, payload: ApiError) {
    super(payload.message);
    this.status = status;
    this.code = payload.code;
    this.remediation = payload.remediation;
  }
}

async function parseJson<T>(res: Response): Promise<T> {
  const data = await res.json().catch(() => ({
    message: 'Unexpected server response. Please retry your request.',
  }));
  if (!res.ok) {
    throw new RequestError(res.status, {
      code: data.code,
      message: data.message || 'Request failed.',
      remediation: data.remediation,
    });
  }
  return data as T;
}

export async function searchMedia(params: {
  q: string;
  media_type: MediaType;
  orientation: Orientation;
  category: string;
  page: number;
  per_page?: number;
}): Promise<SearchResponse> {
  const qs = new URLSearchParams({
    q: params.q,
    media_type: params.media_type,
    orientation: params.orientation,
    category: params.category,
    page: String(params.page),
    per_page: String(params.per_page || 24),
  });
  const res = await fetch(`/api/search?${qs.toString()}`);
  return parseJson<SearchResponse>(res);
}

export function buildDownloadUrl(item: {
  download_url: string;
  title_tags: string;
  media_type: 'image' | 'video';
  pixabay_id: string;
}): string {
  const slug = item.title_tags
    .split(',')[0]
    ?.trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  const filename = `${slug || 'framevault'}-${item.pixabay_id}`;
  const qs = new URLSearchParams({
    url: item.download_url,
    filename,
    media_type: item.media_type,
  });
  return `/api/download?${qs.toString()}`;
}

export async function signUp(payload: {
  name: string;
  email: string;
  password: string;
}): Promise<{token: string; user: AuthUser}> {
  const res = await fetch('/api/auth/signup', {
    method: 'POST',
    headers: {'Content-Type': 'application/json'},
    body: JSON.stringify(payload),
  });
  return parseJson<{token: string; user: AuthUser}>(res);
}

export async function logIn(payload: {
  email: string;
  password: string;
}): Promise<{token: string; user: AuthUser}> {
  const res = await fetch('/api/auth/login', {
    method: 'POST',
    headers: {'Content-Type': 'application/json'},
    body: JSON.stringify(payload),
  });
  return parseJson<{token: string; user: AuthUser}>(res);
}

export async function fetchCollections(
  token: string,
): Promise<{collections: Collection[]; savedItems: SavedItem[]}> {
  const res = await fetch('/api/collections', {
    headers: {Authorization: `Bearer ${token}`},
  });
  return parseJson<{collections: Collection[]; savedItems: SavedItem[]}>(res);
}

export async function createCollection(
  token: string,
  name: string,
): Promise<{collection: Collection}> {
  const res = await fetch('/api/collections', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({name}),
  });
  return parseJson<{collection: Collection}>(res);
}

export async function renameCollection(
  token: string,
  collectionId: string,
  name: string,
): Promise<{collection: Collection}> {
  const res = await fetch(`/api/collections/${encodeURIComponent(collectionId)}`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({name}),
  });
  return parseJson<{collection: Collection}>(res);
}

export async function deleteCollection(
  token: string,
  collectionId: string,
): Promise<{deleted: boolean}> {
  const res = await fetch(`/api/collections/${encodeURIComponent(collectionId)}`, {
    method: 'DELETE',
    headers: {Authorization: `Bearer ${token}`},
  });
  return parseJson<{deleted: boolean}>(res);
}

export async function saveMediaItem(
  token: string,
  collectionId: string,
  item: UnifiedMediaItem,
): Promise<{savedItem: SavedItem; alreadySaved?: boolean}> {
  const res = await fetch('/api/saved-items', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      collection_id: collectionId,
      media_type: item.media_type,
      pixabay_id: item.pixabay_id,
      title_tags: item.title_tags,
      preview_url: item.preview_url,
      large_url: item.large_url,
      download_url: item.download_url,
      width: item.width,
      height: item.height,
      duration: item.duration,
      author_name: item.author_name,
      page_url: item.page_url,
    }),
  });
  return parseJson<{savedItem: SavedItem; alreadySaved?: boolean}>(res);
}

export async function removeSavedItem(
  token: string,
  savedItemId: string,
): Promise<{deleted: boolean}> {
  const res = await fetch(`/api/saved-items/${encodeURIComponent(savedItemId)}`, {
    method: 'DELETE',
    headers: {Authorization: `Bearer ${token}`},
  });
  return parseJson<{deleted: boolean}>(res);
}
