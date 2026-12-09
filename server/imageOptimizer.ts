import { execFile } from 'child_process';
import crypto from 'crypto';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { promisify } from 'util';
import { Jimp, JimpMime } from 'jimp';
import type { LibrarySnapshot } from '../src/types.ts';
import {
  deleteUploadedFile,
  listUploadedFilenames,
  readUploadedFile,
  saveCoverFile,
  saveSnapshot,
} from './store.ts';

const execFileAsync = promisify(execFile);

export type OptimizeCoverKind = 'book' | 'collection';

const COVER_PRESETS: Record<
  OptimizeCoverKind,
  { maxWidth: number; maxHeight: number; jpegQuality: number; webpQuality: number; skipThresholdBytes: number }
> = {
  book: {
    maxWidth: 380,
    maxHeight: 570,
    jpegQuality: 74,
    webpQuality: 76,
    skipThresholdBytes: 40 * 1024,
  },
  collection: {
    maxWidth: 640,
    maxHeight: 360,
    jpegQuality: 76,
    webpQuality: 76,
    skipThresholdBytes: 45 * 1024,
  },
};

let cwebpAvailablePromise: Promise<boolean> | null = null;

function isCwebpAvailable(): Promise<boolean> {
  if (!cwebpAvailablePromise) {
    cwebpAvailablePromise = execFileAsync('cwebp', ['-version'], { timeout: 2500 })
      .then(() => true)
      .catch(() => false);
  }
  return cwebpAvailablePromise;
}

export function detectImageExt(buffer: Buffer, fallbackExt = 'jpg'): string {
  if (buffer.length >= 12 && buffer.subarray(0, 4).toString('ascii') === 'RIFF' && buffer.subarray(8, 12).toString('ascii') === 'WEBP') {
    return 'webp';
  }
  if (buffer.length >= 4 && buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47) {
    return 'png';
  }
  if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return 'jpg';
  }
  if (buffer.length >= 3 && buffer.subarray(0, 3).toString('ascii') === 'GIF') {
    return 'gif';
  }
  const cleaned = fallbackExt.replace(/[^a-z0-9]/gi, '').toLowerCase();
  if (cleaned === 'jpeg') return 'jpg';
  return cleaned || 'jpg';
}

async function tryEncodeWithCwebp(
  inputBuffer: Buffer,
  targetW: number | null,
  targetH: number | null,
  quality: number
): Promise<Buffer | null> {
  if (!(await isCwebpAvailable())) return null;
  const suffix = `${process.pid}-${Date.now()}-${crypto.randomBytes(4).toString('hex')}`;
  const inPath = path.join(os.tmpdir(), `books-in-${suffix}`);
  const outPath = path.join(os.tmpdir(), `books-out-${suffix}.webp`);
  try {
    await fs.promises.writeFile(inPath, inputBuffer);
    const args = ['-quiet', '-q', String(quality)];
    if (targetW && targetH) {
      args.push('-resize', String(targetW), String(targetH));
    }
    args.push(inPath, '-o', outPath);
    await execFileAsync('cwebp', args, { timeout: 10000 });
    const webpBuf = await fs.promises.readFile(outPath);
    return webpBuf.length > 0 ? webpBuf : null;
  } catch {
    return null;
  } finally {
    await Promise.allSettled([fs.promises.unlink(inPath), fs.promises.unlink(outPath)]);
  }
}

export async function optimizeCoverBuffer(
  rawBuffer: Buffer,
  kind: OptimizeCoverKind,
  fallbackExt = 'jpg'
): Promise<{ buffer: Buffer; ext: string }> {
  const detectedExt = detectImageExt(rawBuffer, fallbackExt);
  const preset = COVER_PRESETS[kind];

  // Already a compact WebP cover — keep directly without double compression
  if (detectedExt === 'webp' && rawBuffer.length <= preset.skipThresholdBytes) {
    return { buffer: rawBuffer, ext: 'webp' };
  }

  try {
    // Try direct cwebp conversion if WebP binary exists & source is already WebP or we inspect size via Jimp
    if (detectedExt === 'webp') {
      const recompressedWebp = await tryEncodeWithCwebp(
        rawBuffer,
        preset.maxWidth,
        0,
        preset.webpQuality
      );
      if (recompressedWebp && recompressedWebp.length < rawBuffer.length) {
        return { buffer: recompressedWebp, ext: 'webp' };
      }
      return { buffer: rawBuffer, ext: 'webp' };
    }

    const image = await Jimp.fromBuffer(rawBuffer);
    const origW = image.width;
    const origH = image.height;
    const scale =
      origW > 0 && origH > 0
        ? Math.min(1, preset.maxWidth / origW, preset.maxHeight / origH)
        : 1;
    const targetW = Math.max(1, Math.round(origW * scale));
    const targetH = Math.max(1, Math.round(origH * scale));

    // Skip lossless/tiny assets already well below target dimensions & byte budget
    if (scale === 1 && rawBuffer.length <= preset.skipThresholdBytes && detectedExt === 'jpg') {
      return { buffer: rawBuffer, ext: 'jpg' };
    }

    if (scale < 1) {
      image.scaleToFit({ w: preset.maxWidth, h: preset.maxHeight });
    }

    // Prefer WebP output when cwebp is available in container
    if (await isCwebpAvailable()) {
      const cwebpDirect =
        detectedExt === 'jpg' || detectedExt === 'png'
          ? await tryEncodeWithCwebp(rawBuffer, targetW, targetH, preset.webpQuality)
          : await tryEncodeWithCwebp(await image.getBuffer(JimpMime.png), null, null, preset.webpQuality);
      if (cwebpDirect && (cwebpDirect.length < rawBuffer.length || scale < 1)) {
        return { buffer: cwebpDirect, ext: 'webp' };
      }
    }

    const jpegBuf = await image.getBuffer(JimpMime.jpeg, { quality: preset.jpegQuality });
    if (jpegBuf.length > 0 && (jpegBuf.length < rawBuffer.length || scale < 1)) {
      return { buffer: jpegBuf, ext: 'jpg' };
    }
  } catch {
    // Fallback gracefully to original buffer if format is unsupported
  }

  return { buffer: rawBuffer, ext: detectedExt };
}

/**
 * One-time migration on startup: moves and compresses any legacy cover files from
 * /book/files/ into /book/covers/books and /book/covers/collections, and removes
 * orphaned cover files left behind in /book/files/.
 */
export async function migrateAndOptimizeExistingCovers(snapshot: LibrarySnapshot): Promise<void> {
  let mutated = false;
  const legacyFilesToDelete = new Set<string>();

  for (const book of snapshot.books) {
    if (book.coverUrl?.startsWith('/api/files/')) {
      const legacyFile = book.coverUrl.replace('/api/files/', '');
      const raw = readUploadedFile(legacyFile);
      if (raw && raw.length > 0) {
        const optimized = await optimizeCoverBuffer(
          raw,
          'book',
          path.extname(legacyFile).replace('.', '') || 'jpg'
        );
        const saved = saveCoverFile('books', book.id, optimized.ext, optimized.buffer);
        book.coverUrl = saved.url;
        legacyFilesToDelete.add(legacyFile);
        mutated = true;
      }
    }
  }

  for (const col of snapshot.collections) {
    if (col.coverUrl?.startsWith('/api/files/')) {
      const legacyFile = col.coverUrl.replace('/api/files/', '');
      const raw = readUploadedFile(legacyFile);
      if (raw && raw.length > 0) {
        const optimized = await optimizeCoverBuffer(
          raw,
          'collection',
          path.extname(legacyFile).replace('.', '') || 'jpg'
        );
        const saved = saveCoverFile('collections', col.id, optimized.ext, optimized.buffer);
        col.coverUrl = saved.url;
        legacyFilesToDelete.add(legacyFile);
        mutated = true;
      }
    }
  }

  // Clean up orphaned legacy cover images inside /book/files/ that are no longer referenced
  const referencedLegacyFiles = new Set<string>();
  for (const book of snapshot.books) {
    if (book.coverUrl?.startsWith('/api/files/')) {
      referencedLegacyFiles.add(book.coverUrl.replace('/api/files/', ''));
    }
  }
  for (const col of snapshot.collections) {
    if (col.coverUrl?.startsWith('/api/files/')) {
      referencedLegacyFiles.add(col.coverUrl.replace('/api/files/', ''));
    }
  }

  for (const fname of listUploadedFilenames()) {
    const isCoverLike = /-cover(?:-[0-9]+)?\.(jpg|jpeg|png|webp|gif)$/i.test(fname);
    if ((legacyFilesToDelete.has(fname) || isCoverLike) && !referencedLegacyFiles.has(fname)) {
      deleteUploadedFile(fname);
    }
  }

  if (mutated) {
    saveSnapshot(snapshot);
  }
}
