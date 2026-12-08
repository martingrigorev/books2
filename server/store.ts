import fs from 'fs';
import path from 'path';
import type { LibrarySnapshot, SyncEvent } from '../src/types.ts';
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
      const curTitle = cachedSnapshot.serverConfig?.libraryTitle;
      if (!curTitle || curTitle === 'BookHeaven Library' || curTitle === 'BookHeaven') {
        cachedSnapshot.serverConfig.libraryTitle = 'Books';
        saveSnapshot(cachedSnapshot);
      }
      return cachedSnapshot;
    } catch {
      // Fallback to fresh seed if corrupted
    }
  }
  cachedSnapshot = createInitialSnapshot();
  ensureAdminBootstrap(cachedSnapshot);
  saveSnapshot(cachedSnapshot);
  return cachedSnapshot;
}

export function saveSnapshot(snapshot: LibrarySnapshot): void {
  ensureDirs();
  cachedSnapshot = snapshot;
  const tmpPath = `${DB_PATH}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(snapshot, null, 2), 'utf-8');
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
  saveSnapshot(fresh);
  return fresh;
}

export function appendSyncEvent(
  snapshot: LibrarySnapshot,
  event: Omit<SyncEvent, 'id' | 'timestamp'>
): void {
  const newEvent: SyncEvent = {
    ...event,
    id: `sync-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    timestamp: new Date().toISOString(),
  };
  snapshot.syncEvents = [newEvent, ...snapshot.syncEvents].slice(0, 40);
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
