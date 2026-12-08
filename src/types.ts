export type BookFormat = 'EPUB' | 'FB2' | 'MOBI' | 'PDF';

export type ReadingStatus = 'unread' | 'reading' | 'finished';

export type UserRole = 'admin' | 'user';

export interface UserAccount {
  id: string;
  username: string;
  displayName: string;
  role: UserRole;
  passwordHash: string;
  mustChangePassword: boolean;
  profileId: string;
  createdAt: string;
}

export interface PublicUser {
  id: string;
  username: string;
  displayName: string;
  role: UserRole;
  mustChangePassword: boolean;
  profileId: string;
  createdAt: string;
}

export interface AuthStatusResponse {
  adminConfigured: boolean;
  envAdminOverride: boolean;
  userCount: number;
}

export interface BookChapter {
  id: string;
  title: string;
  content: string;
}

export interface Book {
  id: string;
  title: string;
  subtitle?: string;
  author: string;
  description: string;
  coverUrl: string;
  coverAccent?: string;
  format: BookFormat;
  fileSizeBytes: number;
  language: string;
  publisher?: string;
  publishedYear?: string;
  isbn?: string;
  series?: string;
  seriesIndex?: number;
  tags: string[];
  collectionIds: string[];
  chapters: BookChapter[];
  wordCount: number;
  pageCount: number;
  addedAt: string;
  updatedAt: string;
  documentHash: string;
  hasUploadedBinary?: boolean;
  storedFileExt?: string;
}

export interface Bookmark {
  id: string;
  chapterIndex: number;
  chapterTitle: string;
  percentage: number;
  note?: string;
  createdAt: string;
}

export interface ReadingProgress {
  bookId: string;
  profileId: string;
  percentage: number;
  status: ReadingStatus;
  currentChapterIndex: number;
  elapsedSeconds: number;
  startedAt?: string;
  lastReadAt?: string;
  finishedAt?: string;
  koreaderProgress?: string;
  bookmarks: Bookmark[];
}

export interface Profile {
  id: string;
  name: string;
  avatarColor: string;
  koreaderUsername: string;
  koreaderPasswordHash?: string;
  createdAt: string;
  dailyGoalMinutes: number;
}

export interface Collection {
  id: string;
  name: string;
  description: string;
  coverUrl?: string;
  createdAt: string;
}

export interface FontAsset {
  id: string;
  name: string;
  family: string;
  format: 'ttf' | 'otf' | 'woff' | 'woff2' | 'builtin';
  fileSizeBytes: number;
  cssUrl?: string;
  downloadUrl?: string;
  isBuiltin?: boolean;
  addedAt: string;
}

export interface SyncEvent {
  id: string;
  source: 'koreader' | 'reader-app' | 'web-reader' | 'opds';
  profileName: string;
  bookTitle?: string;
  documentHash?: string;
  percentage?: number;
  action: string;
  timestamp: string;
}

export interface ServerConfig {
  libraryTitle: string;
  autoDiscoveryPort: number;
  autoDiscoveryEnabled: boolean;
  opdsEnabled: boolean;
  koreaderSyncEnabled: boolean;
  opdsPageSize: number;
}

export interface LibrarySnapshot {
  books: Book[];
  profiles: Profile[];
  collections: Collection[];
  progress: ReadingProgress[];
  fonts: FontAsset[];
  syncEvents: SyncEvent[];
  serverConfig: ServerConfig;
  users?: UserAccount[];
  adminConfigured?: boolean;
}

export interface InternetMetadataResult {
  key: string;
  title: string;
  author: string;
  publishedYear?: string;
  publisher?: string;
  isbn?: string;
  language?: string;
  description?: string;
  coverUrl?: string;
  previewDataUrl?: string;
  subjects?: string[];
}
