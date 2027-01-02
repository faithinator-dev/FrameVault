export type MediaType = 'all' | 'image' | 'video';
export type Orientation = 'all' | 'horizontal' | 'vertical';

export interface UnifiedMediaItem {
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

export interface SearchResponse {
  query: string;
  media_type: MediaType;
  orientation: Orientation;
  category: string;
  page: number;
  per_page: number;
  total_hits: number;
  total_pages: number;
  cached: boolean;
  items: UnifiedMediaItem[];
}

export interface AuthUser {
  id: string;
  email: string;
  name: string;
}

export interface Collection {
  id: string;
  userId: string;
  name: string;
  createdAt: string;
}

export interface SavedItem {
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

export interface ApiError {
  code?: string;
  message: string;
  remediation?: string;
}

export const PIXABAY_CATEGORIES: {value: string; label: string}[] = [
  {value: 'all', label: 'All Categories'},
  {value: 'nature', label: 'Nature'},
  {value: 'business', label: 'Business'},
  {value: 'computer', label: 'Technology'},
  {value: 'people', label: 'People'},
  {value: 'buildings', label: 'Architecture'},
  {value: 'travel', label: 'Travel'},
  {value: 'food', label: 'Food & Drink'},
  {value: 'industry', label: 'Industry'},
  {value: 'science', label: 'Science'},
  {value: 'backgrounds', label: 'Textures'},
  {value: 'fashion', label: 'Fashion'},
  {value: 'animals', label: 'Wildlife'},
  {value: 'sports', label: 'Sports'},
  {value: 'music', label: 'Music'},
];
