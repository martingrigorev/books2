import fs from 'fs';
import path from 'path';
import type { BookChapter, LibrarySnapshot } from '../src/types.ts';
import { ensureAdminBootstrap } from './auth.ts';
import { createInitialSnapshot } from './seedData.ts';

function resolveBookRootDir(): string {
  const envDir = process.env.BOOKS_DATA_DIR?.trim();
  if (envDir) return path.resolve(envDir);
  if (fs.existsSync('/book')) return '/book';
  return path.resolve(process.cwd(), 'book');
}

const BOOK_DIR = resolveBookRootDir();
const FILES_DIR = path.join(BOOK_DIR, 'files');
const DB_PATH = path.join(BOOK_DIR, 'books-db.json');

let cachedSnapshot: LibrarySnapshot | null = null;

function ensureDirs(): void {
  if (!fs.existsSync(BOOK_DIR)) {
    fs.mkdirSync(BOOK_DIR, { recursive: true });
  }
  if (!fs.existsSync(FILES_DIR)) {
    fs.mkdirSync(FILES_DIR, { recursive: true });
  }
}

function resolveConfinedFile(filename: string): string | null {
  ensureDirs();
  const baseName = path.basename(filename);
  const resolved = path.resolve(FILES_DIR, baseName);
  if (!resolved.startsWith(FILES_DIR + path.sep)) {
    return null;
  }
  return resolved;
}

export function getStoragePaths(): { rootDir: string; filesDir: string; dbPath: string } {
  ensureDirs();
  return { rootDir: BOOK_DIR, filesDir: FILES_DIR, dbPath: DB_PATH };
}

export function getFilesDir(): string {
  ensureDirs();
  return FILES_DIR;
}

export function saveBookChapters(bookId: string, chapters: BookChapter[]): BookChapter[] {
  const safeName = `${path.basename(bookId).replace(/[^a-zA-Z0-9._-]/g, '_')}.chapters.json`;
  const fullPath = resolveConfinedFile(safeName);
  if (!fullPath) {
    throw new Error('Invalid chapters file path');
  }
  const tmpPath = `${fullPath}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(chapters), 'utf-8');
  fs.renameSync(tmpPath, fullPath);
  return chapters.map((ch) => ({ id: ch.id, title: ch.title, content: '' }));
}

export function loadBookChapters(bookId: string, inlineFallback?: BookChapter[]): BookChapter[] {
  const safeName = `${path.basename(bookId).replace(/[^a-zA-Z0-9._-]/g, '_')}.chapters.json`;
  const fullPath = resolveConfinedFile(safeName);
  if (fullPath && fs.existsSync(fullPath)) {
    try {
      const raw = fs.readFileSync(fullPath, 'utf-8');
      const parsed = JSON.parse(raw) as BookChapter[];
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed;
      }
    } catch {
      // Fallback to inline chapters if sidecar read fails
    }
  }
  return inlineFallback || [];
}

export function deleteBookChapters(bookId: string): void {
  const safeName = `${path.basename(bookId).replace(/[^a-zA-Z0-9._-]/g, '_')}.chapters.json`;
  deleteUploadedFile(safeName);
}

/**
 * Strips bulky chapter text from books-db.json into per-book sidecar files
 * so initial snapshot loads & progress writes remain instant even with large archives.
 */
function normalizeAndOptimizeSnapshot(snapshot: LibrarySnapshot): boolean {
  let mutated = false;

  const rawSnap = snapshot as unknown as Record<string, unknown>;
  if ('syncEvents' in rawSnap) {
    delete rawSnap.syncEvents;
    mutated = true;
  }

  const curConfig = snapshot.serverConfig as unknown as Record<string, unknown> | undefined;
  if (curConfig) {
    const title = String(curConfig.libraryTitle || '').trim();
    const cleanedTitle =
      !title || title === 'BookHeaven Library' || title === 'BookHeaven' ? 'Books' : title;
    const allowReg = Boolean(curConfig.allowRegistration);
    if (
      cleanedTitle !== curConfig.libraryTitle ||
      'autoDiscoveryPort' in curConfig ||
      'autoDiscoveryEnabled' in curConfig ||
      'opdsEnabled' in curConfig ||
      'koreaderSyncEnabled' in curConfig ||
      'opdsPageSize' in curConfig
    ) {
      snapshot.serverConfig = {
        libraryTitle: cleanedTitle,
        allowRegistration: allowReg,
      };
      mutated = true;
    }
  } else {
    snapshot.serverConfig = { libraryTitle: 'Books', allowRegistration: false };
    mutated = true;
  }

  if (Array.isArray(snapshot.profiles)) {
    for (const profile of snapshot.profiles) {
      const rawProf = profile as unknown as Record<string, unknown>;
      if ('koreaderUsername' in rawProf || 'koreaderPasswordHash' in rawProf) {
        delete rawProf.koreaderUsername;
        delete rawProf.koreaderPasswordHash;
        mutated = true;
      }
    }
  }

  if (Array.isArray(snapshot.progress)) {
    for (const prog of snapshot.progress) {
      const rawProg = prog as unknown as Record<string, unknown>;
      if ('koreaderProgress' in rawProg) {
        delete rawProg.koreaderProgress;
        mutated = true;
      }
    }
  }

  if (Array.isArray(snapshot.books)) {
    for (const book of snapshot.books) {
      if (Array.isArray(book.chapters) && book.chapters.some((ch) => Boolean(ch.content))) {
        book.chapters = saveBookChapters(book.id, book.chapters);
        mutated = true;
      }
    }
  }

  if (Array.isArray(snapshot.users)) {
    for (const user of snapshot.users) {
      if (user.shareAdminLibrary === undefined) {
        user.shareAdminLibrary = true;
        mutated = true;
      }
    }
  }

  return mutated;
}

export function getSnapshot(): LibrarySnapshot {
  if (cachedSnapshot) {
    ensureAdminBootstrap(cachedSnapshot);
    return cachedSnapshot;
  }
  ensureDirs();
  if (fs.existsSync(DB_PATH)) {
    try {
      const raw = fs.readFileSync(DB_PATH, 'utf-8');
      cachedSnapshot = JSON.parse(raw) as LibrarySnapshot;
      ensureAdminBootstrap(cachedSnapshot);
      const changed = normalizeAndOptimizeSnapshot(cachedSnapshot);
      if (changed) {
        saveSnapshot(cachedSnapshot);
      }
      return cachedSnapshot;
    } catch {
      // Fallback to fresh seed if corrupted
    }
  }
  cachedSnapshot = createInitialSnapshot();
  ensureAdminBootstrap(cachedSnapshot);
  normalizeAndOptimizeSnapshot(cachedSnapshot);
  saveSnapshot(cachedSnapshot);
  return cachedSnapshot;
}

export function saveSnapshot(snapshot: LibrarySnapshot): void {
  ensureDirs();
  cachedSnapshot = snapshot;
  const tmpPath = `${DB_PATH}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(snapshot), 'utf-8');
  fs.renameSync(tmpPath, DB_PATH);
}

export function resetSnapshot(): LibrarySnapshot {
  ensureDirs();
  const prevUsers = cachedSnapshot?.users;
  const prevAdminConfigured = cachedSnapshot?.adminConfigured;
  const fresh = createInitialSnapshot();
  if (prevUsers && prevUsers.length > 0) {
    fresh.users = prevUsers;
    fresh.adminConfigured = prevAdminConfigured;
  } else {
    ensureAdminBootstrap(fresh);
  }
  normalizeAndOptimizeSnapshot(fresh);
  saveSnapshot(fresh);
  return fresh;
}

export function saveUploadedFile(filename: string, buffer: Buffer): string {
  const safeName = path.basename(filename).replace(/[^a-zA-Z0-9._-]/g, '_');
  const fullPath = resolveConfinedFile(safeName);
  if (!fullPath) {
    throw new Error('Invalid file path');
  }
  fs.writeFileSync(fullPath, buffer);
  return safeName;
}

export function readUploadedFile(filename: string): Buffer | null {
  const fullPath = resolveConfinedFile(filename);
  if (!fullPath || !fs.existsSync(fullPath)) return null;
  return fs.readFileSync(fullPath);
}

export function deleteUploadedFile(filename: string): void {
  const fullPath = resolveConfinedFile(filename);
  if (fullPath && fs.existsSync(fullPath)) {
    fs.unlinkSync(fullPath);
  }
}
