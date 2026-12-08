import crypto from 'crypto';
import express from 'express';
import fs from 'fs';
import path from 'path';
import type {
  Book,
  Collection,
  FontAsset,
  InternetMetadataResult,
  Profile,
  ReadingProgress,
  ReadingStatus,
  UserAccount,
  UserRole,
} from './src/types.ts';
import {
  clearSessionCookie,
  createSessionToken,
  ensureAdminBootstrap,
  extractSessionUser,
  hashPassword,
  requireAdminMiddleware,
  requireAuthMiddleware,
  setSessionCookie,
  toPublicUser,
  verifyPassword,
} from './server/auth.ts';
import { parseFb2Buffer, parseMobiBuffer, parsePdfBuffer } from './server/ebookParsers.ts';
import { buildEpubBuffer, parseEpubBuffer } from './server/epubUtils.ts';
import { cleanMetadataDescription, cleanSingleLineMetadata } from './server/textUtils.ts';
import {
  renderOpdsAcquisitionFeed,
  renderOpdsNavigationList,
  renderOpdsRootFeed,
  renderOpenSearchXml,
} from './server/opds.ts';
import {
  appendSyncEvent,
  deleteUploadedFile,
  getSnapshot,
  getStoragePaths,
  readUploadedFile,
  resetSnapshot,
  saveSnapshot,
  saveUploadedFile,
} from './server/store.ts';

const PORT = Number(process.env.PORT) || 3000;

function getBaseUrl(req: express.Request): string {
  const proto = req.headers['x-forwarded-proto'] || req.protocol || 'http';
  const host = req.headers['x-forwarded-host'] || req.headers.host || `localhost:${PORT}`;
  return `${proto}://${host}`;
}

function resolveBookCoverBuffer(book: Book): Buffer | undefined {
  if (!book.coverUrl) return undefined;
  if (book.coverUrl.startsWith('/api/files/')) {
    const file = book.coverUrl.replace('/api/files/', '');
    return readUploadedFile(file) || undefined;
  }
  if (book.coverUrl.startsWith('/src/assets/')) {
    const assetsRoot = path.resolve(process.cwd(), 'src', 'assets');
    const localPath = path.resolve(process.cwd(), book.coverUrl.replace(/^\//, ''));
    if (localPath.startsWith(assetsRoot + path.sep) && fs.existsSync(localPath)) {
      return fs.readFileSync(localPath);
    }
  }
  return undefined;
}

function sanitizePublicSnapshot() {
  const snapshot = getSnapshot();
  return {
    books: snapshot.books,
    profiles: snapshot.profiles.map((p) => ({
      id: p.id,
      name: p.name,
      avatarColor: p.avatarColor,
      koreaderUsername: p.koreaderUsername,
      createdAt: p.createdAt,
      dailyGoalMinutes: p.dailyGoalMinutes,
    })),
    collections: snapshot.collections,
    progress: snapshot.progress,
    fonts: snapshot.fonts,
    syncEvents: snapshot.syncEvents,
    serverConfig: snapshot.serverConfig,
  };
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '50mb' }));

  const requireAuth = requireAuthMiddleware(getSnapshot);

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, status: 'healthy' });
  });

  // =========================================================================
  // Auth & User Management API
  // =========================================================================
  app.get('/api/auth/status', (_req, res) => {
    const snapshot = getSnapshot();
    const envOverride = Boolean(process.env.ADMIN_PASSWORD?.trim());
    res.json({
      adminConfigured: Boolean(snapshot.adminConfigured || envOverride),
      envAdminOverride: envOverride,
      userCount: snapshot.users?.length || 1,
    });
  });

  // One-time first-start admin password setup (locked once claimed or env override set)
  app.post('/api/auth/bootstrap-admin', (req, res) => {
    const snapshot = getSnapshot();
    ensureAdminBootstrap(snapshot);
    const envPass = process.env.ADMIN_PASSWORD?.trim();
    if (envPass || snapshot.adminConfigured) {
      res.status(409).json({ error: 'Administrator account is already configured' });
      return;
    }

    const { password } = req.body as { password?: string };
    if (!password || password.length < 6) {
      res.status(400).json({ error: 'Password must be at least 6 characters' });
      return;
    }

    const adminIdx = snapshot.users!.findIndex((u) => u.role === 'admin');
    if (adminIdx === -1) {
      res.status(500).json({ error: 'Admin account missing' });
      return;
    }

    snapshot.users![adminIdx].passwordHash = hashPassword(password);
    snapshot.users![adminIdx].mustChangePassword = false;
    snapshot.adminConfigured = true;
    saveSnapshot(snapshot);

    const adminUser = snapshot.users![adminIdx];
    const token = createSessionToken(adminUser);
    setSessionCookie(req, res, token);
    res.json({ token, user: toPublicUser(adminUser) });
  });

  app.post('/api/auth/login', (req, res) => {
    const { username, password } = req.body as { username?: string; password?: string };
    if (!username?.trim() || !password) {
      res.status(400).json({ error: 'Username and password are required' });
      return;
    }

    const snapshot = getSnapshot();
    ensureAdminBootstrap(snapshot);
    const normalized = username.trim().toLowerCase();
    const user = snapshot.users?.find((u) => u.username.toLowerCase() === normalized);
    if (!user) {
      res.status(401).json({ error: 'Invalid credentials' });
      return;
    }

    const envAdminPass = process.env.ADMIN_PASSWORD?.trim();
    let valid = false;
    if (user.role === 'admin' && envAdminPass) {
      valid = password === envAdminPass;
    } else if (user.passwordHash) {
      valid = verifyPassword(password, user.passwordHash);
    }

    if (!valid) {
      res.status(401).json({ error: 'Invalid credentials' });
      return;
    }

    const token = createSessionToken(user);
    setSessionCookie(req, res, token);
    res.json({
      token,
      user: toPublicUser(user),
      mustChangePassword: user.mustChangePassword,
    });
  });

  app.post('/api/auth/logout', (req, res) => {
    clearSessionCookie(req, res);
    res.json({ ok: true });
  });

  app.get('/api/auth/me', (req, res) => {
    const snapshot = getSnapshot();
    const resolved = extractSessionUser(req, snapshot);
    if (!resolved) {
      res.status(401).json({ error: 'Not authenticated' });
      return;
    }
    res.json({ user: toPublicUser(resolved.user) });
  });

  app.post('/api/auth/change-password', requireAuth, (req, res) => {
    const authUser = (req as express.Request & { authUser?: UserAccount }).authUser!;
    const { currentPassword, newPassword } = req.body as {
      currentPassword?: string;
      newPassword?: string;
    };

    if (!newPassword || newPassword.length < 6) {
      res.status(400).json({ error: 'New password must be at least 6 characters' });
      return;
    }

    const snapshot = getSnapshot();
    const idx = snapshot.users!.findIndex((u) => u.id === authUser.id);
    if (idx === -1) {
      res.status(404).json({ error: 'User not found' });
      return;
    }

    const target = snapshot.users![idx];
    if (!target.mustChangePassword) {
      if (!currentPassword || !target.passwordHash || !verifyPassword(currentPassword, target.passwordHash)) {
        res.status(401).json({ error: 'Current password is incorrect' });
        return;
      }
    }

    target.passwordHash = hashPassword(newPassword);
    target.mustChangePassword = false;
    if (target.role === 'admin') {
      snapshot.adminConfigured = true;
    }
    saveSnapshot(snapshot);
    const refreshedToken = createSessionToken(target);
    setSessionCookie(req, res, refreshedToken);
    res.json({ token: refreshedToken, user: toPublicUser(target) });
  });

  app.get('/api/users', requireAuth, requireAdminMiddleware, (_req, res) => {
    const snapshot = getSnapshot();
    ensureAdminBootstrap(snapshot);
    res.json({ users: (snapshot.users || []).map(toPublicUser) });
  });

  app.post('/api/users', requireAuth, requireAdminMiddleware, (req, res) => {
    const { username, displayName, role, password, mustChangePassword } = req.body as {
      username?: string;
      displayName?: string;
      role?: UserRole;
      password?: string;
      mustChangePassword?: boolean;
    };

    if (!username?.trim() || !password || password.length < 6) {
      res.status(400).json({ error: 'Username and password (min 6 chars) are required' });
      return;
    }

    const snapshot = getSnapshot();
    ensureAdminBootstrap(snapshot);
    const cleanUsername = username.trim().toLowerCase().replace(/[^a-z0-9._-]/g, '');
    if (!cleanUsername) {
      res.status(400).json({ error: 'Invalid username format' });
      return;
    }
    if (snapshot.users!.some((u) => u.username.toLowerCase() === cleanUsername)) {
      res.status(409).json({ error: 'Username already exists' });
      return;
    }

    const profileId = `profile-${Date.now()}`;
    const newProfile: Profile = {
      id: profileId,
      name: (displayName || cleanUsername).trim(),
      avatarColor: '#525252',
      koreaderUsername: cleanUsername,
      koreaderPasswordHash: 'bookheaven',
      createdAt: new Date().toISOString(),
      dailyGoalMinutes: 30,
    };
    snapshot.profiles.push(newProfile);

    const created: UserAccount = {
      id: `user-${Date.now()}`,
      username: cleanUsername,
      displayName: (displayName || cleanUsername).trim(),
      role: role === 'admin' ? 'admin' : 'user',
      passwordHash: hashPassword(password),
      mustChangePassword: mustChangePassword !== undefined ? Boolean(mustChangePassword) : true,
      profileId,
      createdAt: new Date().toISOString(),
    };

    snapshot.users!.push(created);
    saveSnapshot(snapshot);
    res.status(201).json({ user: toPublicUser(created), profile: newProfile });
  });

  app.patch('/api/users/:id', requireAuth, requireAdminMiddleware, (req, res) => {
    const snapshot = getSnapshot();
    const idx = snapshot.users?.findIndex((u) => u.id === req.params.id) ?? -1;
    if (idx === -1) {
      res.status(404).json({ error: 'User not found' });
      return;
    }
    const { role, mustChangePassword, displayName } = req.body as {
      role?: UserRole;
      mustChangePassword?: boolean;
      displayName?: string;
    };
    const target = snapshot.users![idx];
    if (role && (role === 'admin' || role === 'user')) {
      const adminCount = snapshot.users!.filter((u) => u.role === 'admin').length;
      if (target.role === 'admin' && role === 'user' && adminCount <= 1) {
        res.status(400).json({ error: 'Cannot demote the last administrator' });
        return;
      }
      target.role = role;
    }
    if (mustChangePassword !== undefined) target.mustChangePassword = Boolean(mustChangePassword);
    if (displayName?.trim()) target.displayName = displayName.trim();
    saveSnapshot(snapshot);
    res.json({ user: toPublicUser(target) });
  });

  app.delete('/api/users/:id', requireAuth, requireAdminMiddleware, (req, res) => {
    const authUser = (req as express.Request & { authUser?: UserAccount }).authUser!;
    if (authUser.id === req.params.id) {
      res.status(400).json({ error: 'Cannot delete the currently signed-in account' });
      return;
    }
    const snapshot = getSnapshot();
    const target = snapshot.users?.find((u) => u.id === req.params.id);
    if (!target) {
      res.status(404).json({ error: 'User not found' });
      return;
    }
    const adminCount = snapshot.users!.filter((u) => u.role === 'admin').length;
    if (target.role === 'admin' && adminCount <= 1) {
      res.status(400).json({ error: 'Cannot delete the last administrator' });
      return;
    }
    snapshot.users = snapshot.users!.filter((u) => u.id !== req.params.id);
    saveSnapshot(snapshot);
    res.json({ deleted: true });
  });

  // =========================================================================
  // Core Books API (Protected by 30-day session auth)
  // =========================================================================
  app.get('/api/snapshot', requireAuth, (_req, res) => {
    res.json(sanitizePublicSnapshot());
  });

  app.get('/api/v1/discovery', (req, res) => {
    const snapshot = getSnapshot();
    res.json({
      service: 'Books.Server',
      version: '2.1-multi',
      libraryTitle: snapshot.serverConfig.libraryTitle,
      udpDiscoveryPort: snapshot.serverConfig.autoDiscoveryPort,
      autoDiscoveryEnabled: snapshot.serverConfig.autoDiscoveryEnabled,
      opdsEndpoint: `${getBaseUrl(req)}/opds/v1`,
      koreaderSyncEndpoint: `${getBaseUrl(req)}`,
      supportedFormats: ['EPUB', 'FB2', 'MOBI', 'PDF'],
      bookCount: snapshot.books.length,
      profileCount: snapshot.profiles.length,
      fontCount: snapshot.fonts.length,
    });
  });

  app.get('/api/files/:filename', requireAuth, (req, res) => {
    const safeName = path.basename(req.params.filename);
    const buffer = readUploadedFile(safeName);
    if (!buffer) {
      res.status(404).json({ error: 'File not found' });
      return;
    }
    const ext = path.extname(safeName).toLowerCase();
    const mimeMap: Record<string, string> = {
      '.jpg': 'image/jpeg',
      '.jpeg': 'image/jpeg',
      '.png': 'image/png',
      '.webp': 'image/webp',
      '.gif': 'image/gif',
      '.ttf': 'font/ttf',
      '.otf': 'font/otf',
      '.woff': 'font/woff',
      '.woff2': 'font/woff2',
      '.epub': 'application/epub+zip',
      '.fb2': 'application/x-fictionbook+xml',
      '.mobi': 'application/x-mobipocket-ebook',
      '.pdf': 'application/pdf',
    };
    res.setHeader('Content-Type', mimeMap[ext] || 'application/octet-stream');
    res.setHeader('Cache-Control', 'private, max-age=86400');
    res.send(buffer);
  });

  // Upload EPUB, FB2, MOBI, or PDF
  app.post('/api/books/upload', requireAuth, async (req, res) => {
    try {
      const { filename, base64, title, author, description, series, seriesIndex, tags, collectionIds } =
        req.body as {
          filename: string;
          base64: string;
          title?: string;
          author?: string;
          description?: string;
          series?: string;
          seriesIndex?: number;
          tags?: string[];
          collectionIds?: string[];
        };

      if (!filename || !base64) {
        res.status(400).json({ error: 'Missing filename or file content' });
        return;
      }

      const cleanBase64 = base64.includes(',') ? base64.split(',')[1] : base64;
      const buffer = Buffer.from(cleanBase64, 'base64');
      const lower = filename.toLowerCase();
      const id = `book-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const now = new Date().toISOString();

      let book: Book;
      if (lower.endsWith('.epub')) {
        const parsed = await parseEpubBuffer(buffer, filename);
        saveUploadedFile(`${id}.epub`, buffer);
        let coverUrl = '';
        if (parsed.coverBuffer) {
          const coverFile = saveUploadedFile(`${id}-cover.${parsed.coverExt || 'jpg'}`, parsed.coverBuffer);
          coverUrl = `/api/files/${coverFile}`;
        }
        book = {
          id,
          title: title?.trim() || parsed.title,
          author: author?.trim() || parsed.author,
          description: description?.trim() || parsed.description,
          coverUrl,
          coverAccent: '#27272A',
          format: 'EPUB',
          fileSizeBytes: buffer.length,
          language: parsed.language || 'en',
          publisher: parsed.publisher,
          publishedYear: parsed.publishedYear,
          isbn: parsed.isbn,
          series: series?.trim() || parsed.series,
          seriesIndex: seriesIndex ?? parsed.seriesIndex,
          tags: tags && tags.length > 0 ? tags : parsed.tags,
          collectionIds: collectionIds || [],
          chapters: parsed.chapters,
          wordCount: parsed.wordCount,
          pageCount: parsed.pageCount,
          addedAt: now,
          updatedAt: now,
          documentHash: parsed.documentHash,
          hasUploadedBinary: true,
          storedFileExt: 'epub',
        };
      } else if (lower.endsWith('.fb2') || lower.endsWith('.fb2.zip')) {
        const parsed = await parseFb2Buffer(buffer, filename);
        const ext = lower.endsWith('.fb2.zip') ? 'fb2.zip' : 'fb2';
        saveUploadedFile(`${id}.${ext}`, buffer);
        let coverUrl = '';
        if (parsed.coverBuffer) {
          const coverFile = saveUploadedFile(`${id}-cover.${parsed.coverExt || 'jpg'}`, parsed.coverBuffer);
          coverUrl = `/api/files/${coverFile}`;
        }
        book = {
          id,
          title: title?.trim() || parsed.title,
          author: author?.trim() || parsed.author,
          description: description?.trim() || parsed.description,
          coverUrl,
          coverAccent: '#3F3F46',
          format: 'FB2',
          fileSizeBytes: buffer.length,
          language: parsed.language || 'ru',
          publisher: parsed.publisher,
          publishedYear: parsed.publishedYear,
          isbn: parsed.isbn,
          series: series?.trim() || parsed.series,
          seriesIndex: seriesIndex ?? parsed.seriesIndex,
          tags: tags && tags.length > 0 ? tags : parsed.tags,
          collectionIds: collectionIds || [],
          chapters: parsed.chapters,
          wordCount: parsed.wordCount,
          pageCount: parsed.pageCount,
          addedAt: now,
          updatedAt: now,
          documentHash: parsed.documentHash,
          hasUploadedBinary: true,
          storedFileExt: ext,
        };
      } else if (lower.endsWith('.mobi') || lower.endsWith('.prc') || lower.endsWith('.azw')) {
        const parsed = parseMobiBuffer(buffer, filename);
        const ext = lower.endsWith('.azw') ? 'azw' : lower.endsWith('.prc') ? 'prc' : 'mobi';
        saveUploadedFile(`${id}.${ext}`, buffer);
        let coverUrl = '';
        if (parsed.coverBuffer) {
          const coverFile = saveUploadedFile(`${id}-cover.${parsed.coverExt || 'jpg'}`, parsed.coverBuffer);
          coverUrl = `/api/files/${coverFile}`;
        }
        book = {
          id,
          title: title?.trim() || parsed.title,
          author: author?.trim() || parsed.author,
          description: description?.trim() || parsed.description,
          coverUrl,
          coverAccent: '#52525B',
          format: 'MOBI',
          fileSizeBytes: buffer.length,
          language: parsed.language || 'en',
          publisher: parsed.publisher,
          isbn: parsed.isbn,
          series: series?.trim() || undefined,
          seriesIndex,
          tags: tags && tags.length > 0 ? tags : parsed.tags,
          collectionIds: collectionIds || [],
          chapters: parsed.chapters,
          wordCount: parsed.wordCount,
          pageCount: parsed.pageCount,
          addedAt: now,
          updatedAt: now,
          documentHash: parsed.documentHash,
          hasUploadedBinary: true,
          storedFileExt: ext,
        };
      } else if (lower.endsWith('.pdf')) {
        const parsed = parsePdfBuffer(buffer, filename);
        saveUploadedFile(`${id}.pdf`, buffer);
        book = {
          id,
          title: title?.trim() || parsed.title,
          author: author?.trim() || parsed.author,
          description: description?.trim() || parsed.description,
          coverUrl: '',
          coverAccent: '#334155',
          format: 'PDF',
          fileSizeBytes: buffer.length,
          language: 'en',
          series: series?.trim() || undefined,
          seriesIndex,
          tags: tags && tags.length > 0 ? tags : parsed.tags,
          collectionIds: collectionIds || [],
          chapters: parsed.chapters,
          wordCount: parsed.wordCount,
          pageCount: parsed.pageCount,
          addedAt: now,
          updatedAt: now,
          documentHash: parsed.documentHash,
          hasUploadedBinary: true,
          storedFileExt: 'pdf',
        };
      } else {
        const hash = crypto.createHash('md5').update(buffer).digest('hex');
        const fallbackTitle = title?.trim() || filename.replace(/\.[^.]+$/, '');
        const textContent = buffer.toString('utf-8').slice(0, 60000);
        book = {
          id,
          title: fallbackTitle,
          author: author?.trim() || 'Unknown Author',
          description: description?.trim() || `${fallbackTitle} imported into Books.`,
          coverUrl: '',
          coverAccent: '#334155',
          format: 'EPUB',
          fileSizeBytes: buffer.length,
          language: 'en',
          series: series?.trim() || undefined,
          seriesIndex,
          tags: tags || [],
          collectionIds: collectionIds || [],
          chapters: [{ id: 'ch-1', title: fallbackTitle, content: textContent }],
          wordCount: Math.max(120, textContent.split(/\s+/).length),
          pageCount: Math.max(1, Math.round(textContent.split(/\s+/).length / 260)),
          addedAt: now,
          updatedAt: now,
          documentHash: hash,
        };
      }

      const snapshot = getSnapshot();
      snapshot.books = [book, ...snapshot.books];
      saveSnapshot(snapshot);
      res.status(201).json({ book });
    } catch (error) {
      res.status(500).json({ error: error instanceof Error ? error.message : 'Upload failed' });
    }
  });

  app.patch('/api/books/:id', requireAuth, (req, res) => {
    const snapshot = getSnapshot();
    const index = snapshot.books.findIndex((b) => b.id === req.params.id);
    if (index === -1) {
      res.status(404).json({ error: 'Book not found' });
      return;
    }

    const existing = snapshot.books[index];
    const body = req.body as Partial<Book> & { coverBase64?: string };
    let nextCoverUrl = body.coverUrl !== undefined ? body.coverUrl : existing.coverUrl;

    if (body.coverBase64) {
      const cleanBase64 = body.coverBase64.includes(',') ? body.coverBase64.split(',')[1] : body.coverBase64;
      const coverBuf = Buffer.from(cleanBase64, 'base64');
      const coverFilename = saveUploadedFile(`${existing.id}-cover-${Date.now()}.jpg`, coverBuf);
      nextCoverUrl = `/api/files/${coverFilename}`;
    }

    const updated: Book = {
      ...existing,
      title: body.title !== undefined ? cleanSingleLineMetadata(body.title) || existing.title : existing.title,
      subtitle: body.subtitle !== undefined ? cleanSingleLineMetadata(body.subtitle) || undefined : existing.subtitle,
      author: body.author !== undefined ? cleanSingleLineMetadata(body.author) || existing.author : existing.author,
      description:
        body.description !== undefined ? cleanMetadataDescription(body.description) : existing.description,
      language: body.language !== undefined ? body.language : existing.language,
      publisher:
        body.publisher !== undefined ? cleanSingleLineMetadata(body.publisher) || undefined : existing.publisher,
      publishedYear: body.publishedYear !== undefined ? body.publishedYear : existing.publishedYear,
      isbn: body.isbn !== undefined ? body.isbn : existing.isbn,
      series: body.series !== undefined ? cleanSingleLineMetadata(body.series) || undefined : existing.series,
      seriesIndex: body.seriesIndex !== undefined ? body.seriesIndex : existing.seriesIndex,
      tags:
        body.tags !== undefined
          ? body.tags.map((tag) => cleanSingleLineMetadata(tag)).filter(Boolean)
          : existing.tags,
      collectionIds: body.collectionIds !== undefined ? body.collectionIds : existing.collectionIds,
      coverAccent: body.coverAccent !== undefined ? body.coverAccent : existing.coverAccent,
      coverUrl: nextCoverUrl,
      updatedAt: new Date().toISOString(),
    };

    snapshot.books[index] = updated;
    saveSnapshot(snapshot);
    res.json({ book: updated });
  });

  app.delete('/api/books/:id', requireAuth, (req, res) => {
    const snapshot = getSnapshot();
    const book = snapshot.books.find((b) => b.id === req.params.id);
    if (!book) {
      res.status(404).json({ error: 'Book not found' });
      return;
    }
    if (book.hasUploadedBinary) {
      ['epub', 'fb2', 'fb2.zip', 'mobi', 'prc', 'azw', 'pdf'].forEach((ext) => {
        deleteUploadedFile(`${book.id}.${ext}`);
      });
    }
    snapshot.books = snapshot.books.filter((b) => b.id !== req.params.id);
    snapshot.progress = snapshot.progress.filter((p) => p.bookId !== req.params.id);
    saveSnapshot(snapshot);
    res.json({ deleted: true });
  });

  // Inline PDF viewer stream
  app.get('/api/books/:id/pdf', requireAuth, (req, res) => {
    const snapshot = getSnapshot();
    const book = snapshot.books.find((b) => b.id === req.params.id);
    if (!book) {
      res.status(404).json({ error: 'Book not found' });
      return;
    }
    const pdfBuf = readUploadedFile(`${book.id}.pdf`);
    if (!pdfBuf) {
      res.status(404).json({ error: 'PDF binary not uploaded' });
      return;
    }
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', 'inline');
    res.send(pdfBuf);
  });

  // Download book (persists metadata in EPUB or serves native FB2/MOBI/PDF)
  app.get('/api/books/:id/download', requireAuth, async (req, res) => {
    const snapshot = getSnapshot();
    const book = snapshot.books.find((b) => b.id === req.params.id);
    if (!book) {
      res.status(404).json({ error: 'Book not found' });
      return;
    }

    const safeFileTitle = book.title.replace(/[^a-zA-Z0-9._-\s]/g, '').trim() || book.id;

    if (book.format === 'PDF') {
      const pdfBuf = readUploadedFile(`${book.id}.pdf`);
      if (pdfBuf) {
        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader('Content-Disposition', `attachment; filename="${safeFileTitle}.pdf"`);
        res.send(pdfBuf);
        return;
      }
    }

    if ((book.format === 'FB2' || book.format === 'MOBI') && book.storedFileExt && req.query.as !== 'epub') {
      const nativeBuf = readUploadedFile(`${book.id}.${book.storedFileExt}`);
      if (nativeBuf) {
        res.setHeader('Content-Type', 'application/octet-stream');
        res.setHeader('Content-Disposition', `attachment; filename="${safeFileTitle}.${book.storedFileExt}"`);
        res.send(nativeBuf);
        return;
      }
    }

    const existingEpub =
      book.format === 'EPUB' && book.hasUploadedBinary
        ? readUploadedFile(`${book.id}.epub`) || undefined
        : undefined;
    const coverBuffer = resolveBookCoverBuffer(book);
    const epubBuffer = await buildEpubBuffer(book, coverBuffer, existingEpub);

    res.setHeader('Content-Type', 'application/epub+zip');
    res.setHeader('Content-Disposition', `attachment; filename="${safeFileTitle}.epub"`);
    res.send(epubBuffer);
  });

  async function fetchCoverAsDataUri(imageUrl: string, timeoutMs = 3500): Promise<string | undefined> {
    try {
      const resp = await fetch(imageUrl, {
        headers: { 'User-Agent': 'BooksApp/1.0' },
        redirect: 'follow',
        signal: AbortSignal.timeout(timeoutMs),
      });
      if (!resp.ok) return undefined;
      const contentType = resp.headers.get('content-type') || 'image/jpeg';
      if (!contentType.toLowerCase().startsWith('image/')) return undefined;
      const buf = Buffer.from(await resp.arrayBuffer());
      if (buf.length < 250 || buf.length > 1024 * 1024) return undefined;
      return `data:${contentType.split(';')[0]};base64,${buf.toString('base64')}`;
    } catch {
      return undefined;
    }
  }

  app.get('/api/metadata/search', requireAuth, async (req, res) => {
    const rawQ = String(req.query.q || '').trim();
    if (!rawQ) {
      res.json({ results: [] });
      return;
    }

    const cleanQ = cleanSingleLineMetadata(rawQ).replace(/[_\-:]+/g, ' ').trim();
    const words = cleanQ.split(/\s+/).filter(Boolean);
    const titleOnly = words.length > 2 ? words.slice(0, 3).join(' ') : cleanQ;
    const authorOnly = words.length > 1 ? words[words.length - 1] : cleanQ;

    type SearchCandidate = InternetMetadataResult & { thumbUrl?: string };

    const fetchOpenLibrary = async (queryTerm: string): Promise<SearchCandidate[]> => {
      const url = `https://openlibrary.org/search.json?q=${encodeURIComponent(queryTerm)}&limit=6&fields=key,title,author_name,first_publish_year,publisher,isbn,language,cover_i,subject`;
      const response = await fetch(url, {
        headers: { 'User-Agent': 'BooksApp/1.0 (Library Manager)' },
        signal: AbortSignal.timeout(8000),
      });
      if (!response.ok) return [];
      const data = (await response.json()) as {
        docs?: Array<{
          key: string;
          title?: string;
          author_name?: string[];
          first_publish_year?: number;
          publisher?: string[];
          isbn?: string[];
          language?: string[];
          cover_i?: number;
          subject?: string[];
        }>;
      };
      return (data.docs || []).map((doc) => ({
        key: `ol:${doc.key}`,
        title: cleanSingleLineMetadata(doc.title) || queryTerm,
        author: cleanSingleLineMetadata(doc.author_name?.[0]) || 'Unknown Author',
        publishedYear: doc.first_publish_year ? String(doc.first_publish_year) : undefined,
        publisher: cleanSingleLineMetadata(doc.publisher?.[0]) || undefined,
        isbn: doc.isbn?.[0],
        language: doc.language?.[0]?.slice(0, 2) || 'en',
        coverUrl: doc.cover_i
          ? `https://covers.openlibrary.org/b/id/${doc.cover_i}-L.jpg?default=false`
          : undefined,
        thumbUrl: doc.cover_i
          ? `https://covers.openlibrary.org/b/id/${doc.cover_i}-M.jpg?default=false`
          : undefined,
        subjects: doc.subject
          ?.slice(0, 4)
          .map((s) => cleanSingleLineMetadata(s))
          .filter(Boolean),
      }));
    };

    const fetchAppleBooks = async (queryTerm: string): Promise<SearchCandidate[]> => {
      const url = `https://itunes.apple.com/search?term=${encodeURIComponent(queryTerm)}&media=ebook&limit=6`;
      const response = await fetch(url, {
        headers: { 'User-Agent': 'BooksApp/1.0' },
        signal: AbortSignal.timeout(5000),
      });
      if (!response.ok) return [];
      const data = (await response.json()) as {
        results?: Array<{
          trackId?: number;
          trackName?: string;
          artistName?: string;
          releaseDate?: string;
          description?: string;
          genres?: string[];
          artworkUrl100?: string;
        }>;
      };
      return (data.results || [])
        .filter((item) => item.trackName)
        .map((item) => ({
          key: `apple:${item.trackId || item.trackName}`,
          title: cleanSingleLineMetadata(item.trackName) || queryTerm,
          author: cleanSingleLineMetadata(item.artistName) || 'Unknown Author',
          publishedYear: item.releaseDate ? item.releaseDate.slice(0, 4) : undefined,
          description: cleanMetadataDescription(item.description) || undefined,
          coverUrl: item.artworkUrl100
            ? item.artworkUrl100.replace('100x100bb', '600x600bb')
            : undefined,
          thumbUrl: item.artworkUrl100 || undefined,
          subjects: item.genres
            ?.filter((g) => g.toLowerCase() !== 'books')
            .slice(0, 4)
            .map((s) => cleanSingleLineMetadata(s))
            .filter(Boolean),
        }));
    };

    const fetchGoogleBooks = async (queryTerm: string): Promise<SearchCandidate[]> => {
      const url = `https://www.googleapis.com/books/v1/volumes?q=${encodeURIComponent(queryTerm)}&maxResults=5`;
      const response = await fetch(url, {
        headers: { 'User-Agent': 'BooksApp/1.0' },
        signal: AbortSignal.timeout(6000),
      });
      if (!response.ok) return [];
      const data = (await response.json()) as {
        items?: Array<{
          id?: string;
          volumeInfo?: {
            title?: string;
            authors?: string[];
            publishedDate?: string;
            publisher?: string;
            description?: string;
            categories?: string[];
            language?: string;
            industryIdentifiers?: Array<{ type: string; identifier: string }>;
            imageLinks?: { thumbnail?: string; smallThumbnail?: string };
          };
        }>;
      };
      return (data.items || []).map((item) => {
        const info = item.volumeInfo || {};
        const isbnObj = info.industryIdentifiers?.find((id) => id.type.includes('ISBN'));
        const thumb = info.imageLinks?.thumbnail || info.imageLinks?.smallThumbnail;
        const largeThumb = thumb ? thumb.replace('&edge=curl', '').replace('zoom=1', 'zoom=2') : undefined;
        return {
          key: `gbooks:${item.id || info.title}`,
          title: cleanSingleLineMetadata(info.title) || queryTerm,
          author: cleanSingleLineMetadata(info.authors?.[0]) || 'Unknown Author',
          publishedYear: info.publishedDate ? info.publishedDate.slice(0, 4) : undefined,
          publisher: cleanSingleLineMetadata(info.publisher) || undefined,
          isbn: isbnObj?.identifier,
          language: info.language || 'en',
          description: cleanMetadataDescription(info.description) || undefined,
          coverUrl: largeThumb,
          thumbUrl: thumb,
          subjects: info.categories
            ?.slice(0, 4)
            .map((s) => cleanSingleLineMetadata(s))
            .filter(Boolean),
        };
      });
    };

    try {
      // Execute multi-strategy search across Open Library, Apple Books, and Google Books
      const [r1, r2, r3, r4] = await Promise.allSettled([
        fetchOpenLibrary(cleanQ),
        fetchAppleBooks(cleanQ),
        fetchGoogleBooks(titleOnly),
        fetchOpenLibrary(authorOnly),
      ]);

      const list1 = r1.status === 'fulfilled' ? r1.value : [];
      const list2 = r2.status === 'fulfilled' ? r2.value : [];
      const list3 = r3.status === 'fulfilled' ? r3.value : [];
      const list4 = r4.status === 'fulfilled' ? r4.value : [];
      const allFailed = r1.status === 'rejected' && r2.status === 'rejected' && r3.status === 'rejected';

      const merged: SearchCandidate[] = [];
      const seen = new Set<string>();
      for (const item of [...list1, ...list2, ...list3, ...list4]) {
        if (!item.title) continue;
        const sig = `${item.title.toLowerCase().trim()}|${item.author.toLowerCase().trim()}`;
        if (seen.has(sig)) continue;
        seen.add(sig);
        merged.push(item);
      }

      const top = merged.slice(0, 10);
      const withThumbs = await Promise.all(
        top.map(async ({ thumbUrl, ...item }) => {
          const previewSource = thumbUrl || item.coverUrl;
          if (!previewSource) return item;
          const previewDataUrl = await fetchCoverAsDataUri(previewSource, 3500);
          return {
            ...item,
            coverUrl: previewDataUrl ? item.coverUrl : undefined,
            previewDataUrl,
          };
        })
      );

      res.json({ results: withThumbs, offline: allFailed && withThumbs.length === 0 });
    } catch {
      res.json({ results: [], offline: true });
    }
  });

  app.post('/api/books/:id/import-cover-url', requireAuth, async (req, res) => {
    const snapshot = getSnapshot();
    const index = snapshot.books.findIndex((b) => b.id === req.params.id);
    if (index === -1) {
      res.status(404).json({ error: 'Book not found' });
      return;
    }
    const { url, fallbackBase64 } = req.body as { url?: string; fallbackBase64?: string };
    let parsedUrl: URL | null = null;
    if (url) {
      try {
        parsedUrl = new URL(String(url));
      } catch {
        parsedUrl = null;
      }
    }

    const isAllowedHost =
      parsedUrl &&
      parsedUrl.protocol === 'https:' &&
      (parsedUrl.hostname === 'covers.openlibrary.org' ||
        /^is\d+-ssl\.mzstatic\.com$/i.test(parsedUrl.hostname) ||
        /^[a-z0-9.-]+\.archive\.org$/i.test(parsedUrl.hostname));

    let buf: Buffer | null = null;
    if (isAllowedHost && parsedUrl) {
      try {
        const resp = await fetch(parsedUrl.toString(), {
          headers: { 'User-Agent': 'BooksApp/1.0' },
          redirect: 'follow',
          signal: AbortSignal.timeout(9000),
        });
        if (resp.ok) {
          const arrBuf = await resp.arrayBuffer();
          const candidate = Buffer.from(arrBuf);
          if (candidate.length > 250 && candidate.length <= 10 * 1024 * 1024) {
            buf = candidate;
          }
        }
      } catch {
        // Fall through to fallbackBase64 if supplied
      }
    }

    if (!buf && fallbackBase64) {
      const parsedFallback = parseCollectionCoverImage(fallbackBase64);
      if (parsedFallback) {
        buf = parsedFallback.buffer;
      }
    }

    if (!buf) {
      res.status(400).json({ error: 'Could not download remote cover' });
      return;
    }

    const saved = saveUploadedFile(`${snapshot.books[index].id}-cover-${Date.now()}.jpg`, buf);
    snapshot.books[index].coverUrl = `/api/files/${saved}`;
    snapshot.books[index].updatedAt = new Date().toISOString();
    saveSnapshot(snapshot);
    res.json({ book: snapshot.books[index] });
  });

  // =========================================================================
  // Reading Progress & Bookmarks
  // =========================================================================
  app.put('/api/progress', requireAuth, (req, res) => {
    const body = req.body as {
      bookId: string;
      profileId: string;
      percentage: number;
      status?: ReadingStatus;
      currentChapterIndex?: number;
      elapsedDeltaSeconds?: number;
      bookmarks?: ReadingProgress['bookmarks'];
    };

    if (!body.bookId || !body.profileId) {
      res.status(400).json({ error: 'bookId and profileId are required' });
      return;
    }

    const snapshot = getSnapshot();
    const pct = Math.max(0, Math.min(100, Math.round(body.percentage)));
    const now = new Date().toISOString();
    const idx = snapshot.progress.findIndex(
      (p) => p.bookId === body.bookId && p.profileId === body.profileId
    );

    const computedStatus: ReadingStatus =
      body.status || (pct >= 100 ? 'finished' : pct > 0 ? 'reading' : 'unread');

    if (idx >= 0) {
      const prev = snapshot.progress[idx];
      snapshot.progress[idx] = {
        ...prev,
        percentage: pct,
        status: computedStatus,
        currentChapterIndex: body.currentChapterIndex ?? prev.currentChapterIndex,
        elapsedSeconds: prev.elapsedSeconds + (body.elapsedDeltaSeconds || 0),
        startedAt: prev.startedAt || (pct > 0 ? now : undefined),
        lastReadAt: now,
        finishedAt: computedStatus === 'finished' ? prev.finishedAt || now : undefined,
        bookmarks: body.bookmarks !== undefined ? body.bookmarks : prev.bookmarks,
      };
    } else {
      snapshot.progress.push({
        bookId: body.bookId,
        profileId: body.profileId,
        percentage: pct,
        status: computedStatus,
        currentChapterIndex: body.currentChapterIndex || 0,
        elapsedSeconds: body.elapsedDeltaSeconds || 0,
        startedAt: pct > 0 ? now : undefined,
        lastReadAt: now,
        finishedAt: computedStatus === 'finished' ? now : undefined,
        bookmarks: body.bookmarks || [],
      });
    }

    saveSnapshot(snapshot);
    res.json({
      progress: snapshot.progress.find(
        (p) => p.bookId === body.bookId && p.profileId === body.profileId
      ),
    });
  });

  app.post('/api/progress/reset', requireAuth, (req, res) => {
    const authUser = (req as express.Request & { authUser?: UserAccount }).authUser!;
    const { profileId } = req.body as { profileId?: string };
    const snapshot = getSnapshot();
    const targetProfileId = (profileId || authUser.profileId || snapshot.profiles[0]?.id || '').trim();
    if (!targetProfileId || !snapshot.profiles.some((p) => p.id === targetProfileId)) {
      res.status(400).json({ error: 'Valid profileId is required' });
      return;
    }
    snapshot.progress = snapshot.progress.filter((p) => p.profileId !== targetProfileId);
    saveSnapshot(snapshot);
    res.json({ progress: snapshot.progress });
  });

  // =========================================================================
  // Profiles
  // =========================================================================
  app.post('/api/profiles', requireAuth, (req, res) => {
    const { name, avatarColor, koreaderUsername, koreaderPasswordHash, dailyGoalMinutes } =
      req.body as Partial<Profile>;
    if (!name?.trim()) {
      res.status(400).json({ error: 'Profile name is required' });
      return;
    }
    const snapshot = getSnapshot();
    const profile: Profile = {
      id: `profile-${Date.now()}`,
      name: name.trim(),
      avatarColor: avatarColor || '#525252',
      koreaderUsername: (koreaderUsername || name).trim().toLowerCase().replace(/\s+/g, ''),
      koreaderPasswordHash: koreaderPasswordHash || 'bookheaven',
      createdAt: new Date().toISOString(),
      dailyGoalMinutes: dailyGoalMinutes || 30,
    };
    snapshot.profiles.push(profile);
    saveSnapshot(snapshot);
    res.status(201).json({ profile });
  });

  app.patch('/api/profiles/:id', requireAuth, (req, res) => {
    const snapshot = getSnapshot();
    const idx = snapshot.profiles.findIndex((p) => p.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Profile not found' });
      return;
    }
    const updates = req.body as Partial<Profile>;
    const current = snapshot.profiles[idx];
    snapshot.profiles[idx] = {
      ...current,
      name: updates.name !== undefined && updates.name.trim() ? updates.name.trim() : current.name,
      avatarColor: updates.avatarColor !== undefined ? String(updates.avatarColor) : current.avatarColor,
      koreaderUsername:
        updates.koreaderUsername !== undefined && updates.koreaderUsername.trim()
          ? updates.koreaderUsername.trim().toLowerCase().replace(/\s+/g, '')
          : current.koreaderUsername,
      dailyGoalMinutes:
        updates.dailyGoalMinutes !== undefined
          ? Math.max(5, Math.min(600, Number(updates.dailyGoalMinutes) || current.dailyGoalMinutes))
          : current.dailyGoalMinutes,
    };
    saveSnapshot(snapshot);
    res.json({
      profile: {
        id: snapshot.profiles[idx].id,
        name: snapshot.profiles[idx].name,
        avatarColor: snapshot.profiles[idx].avatarColor,
        koreaderUsername: snapshot.profiles[idx].koreaderUsername,
        createdAt: snapshot.profiles[idx].createdAt,
        dailyGoalMinutes: snapshot.profiles[idx].dailyGoalMinutes,
      },
    });
  });

  app.delete('/api/profiles/:id', requireAuth, (req, res) => {
    const snapshot = getSnapshot();
    if (snapshot.profiles.length <= 1) {
      res.status(400).json({ error: 'Cannot delete the last remaining profile' });
      return;
    }
    snapshot.profiles = snapshot.profiles.filter((p) => p.id !== req.params.id);
    snapshot.progress = snapshot.progress.filter((p) => p.profileId !== req.params.id);
    saveSnapshot(snapshot);
    res.json({ deleted: true });
  });

  // =========================================================================
  // Collections
  // =========================================================================
  function parseCollectionCoverImage(dataUri: string): { buffer: Buffer; ext: string } | null {
    const match = /^data:image\/(png|jpeg|jpg|webp|gif)(?:;[^;,]+)*;base64,([\s\S]+)$/i.exec(dataUri.trim());
    if (!match) return null;
    const rawExt = match[1].toLowerCase();
    const ext = rawExt === 'jpeg' ? 'jpg' : rawExt;
    const cleanB64 = match[2].replace(/\s+/g, '');
    const buffer = Buffer.from(cleanB64, 'base64');
    if (buffer.length === 0 || buffer.length > 12 * 1024 * 1024) return null;
    return { buffer, ext };
  }

  app.post('/api/collections', requireAuth, (req, res) => {
    const { name, description, coverBase64 } = req.body as Partial<Collection> & {
      coverBase64?: string;
    };
    if (!name?.trim()) {
      res.status(400).json({ error: 'Collection name is required' });
      return;
    }
    const id = `col-${Date.now()}`;
    let coverUrl: string | undefined;
    if (coverBase64) {
      const parsedImg = parseCollectionCoverImage(coverBase64);
      if (!parsedImg) {
        res.status(400).json({ error: 'Invalid collection image format or size (max 8MB PNG/JPG/WEBP)' });
        return;
      }
      const savedName = saveUploadedFile(`${id}-cover-${Date.now()}.${parsedImg.ext}`, parsedImg.buffer);
      coverUrl = `/api/files/${savedName}`;
    }
    const snapshot = getSnapshot();
    const collection: Collection = {
      id,
      name: name.trim(),
      description: description?.trim() || '',
      coverUrl,
      createdAt: new Date().toISOString(),
    };
    snapshot.collections.push(collection);
    saveSnapshot(snapshot);
    res.status(201).json({ collection });
  });

  app.patch('/api/collections/:id', requireAuth, (req, res) => {
    const snapshot = getSnapshot();
    const idx = snapshot.collections.findIndex((c) => c.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Collection not found' });
      return;
    }
    const existing = snapshot.collections[idx];
    const { name, description, coverBase64, coverUrl } = req.body as Partial<Collection> & {
      coverBase64?: string;
    };

    let nextCoverUrl = existing.coverUrl;
    if (coverBase64) {
      const parsedImg = parseCollectionCoverImage(coverBase64);
      if (!parsedImg) {
        res.status(400).json({ error: 'Invalid collection image format or size (max 8MB PNG/JPG/WEBP)' });
        return;
      }
      if (existing.coverUrl?.startsWith('/api/files/')) {
        deleteUploadedFile(existing.coverUrl.replace('/api/files/', ''));
      }
      const savedName = saveUploadedFile(`${existing.id}-cover-${Date.now()}.${parsedImg.ext}`, parsedImg.buffer);
      nextCoverUrl = `/api/files/${savedName}`;
    } else if (coverUrl === '' || coverUrl === null) {
      if (existing.coverUrl?.startsWith('/api/files/')) {
        deleteUploadedFile(existing.coverUrl.replace('/api/files/', ''));
      }
      nextCoverUrl = undefined;
    }

    snapshot.collections[idx] = {
      ...existing,
      name: name?.trim() || existing.name,
      description: description !== undefined ? description.trim() : existing.description,
      coverUrl: nextCoverUrl,
    };
    saveSnapshot(snapshot);
    res.json({ collection: snapshot.collections[idx] });
  });

  app.delete('/api/collections/:id', requireAuth, (req, res) => {
    const snapshot = getSnapshot();
    const existing = snapshot.collections.find((c) => c.id === req.params.id);
    if (existing?.coverUrl?.startsWith('/api/files/')) {
      deleteUploadedFile(existing.coverUrl.replace('/api/files/', ''));
    }
    snapshot.collections = snapshot.collections.filter((c) => c.id !== req.params.id);
    snapshot.books = snapshot.books.map((b) => ({
      ...b,
      collectionIds: b.collectionIds.filter((cid) => cid !== req.params.id),
    }));
    saveSnapshot(snapshot);
    res.json({ deleted: true });
  });

  // =========================================================================
  // Custom Fonts Management
  // =========================================================================
  app.post('/api/fonts', requireAuth, (req, res) => {
    const { name, filename, base64 } = req.body as { name?: string; filename: string; base64: string };
    if (!filename || !base64) {
      res.status(400).json({ error: 'Font file is required' });
      return;
    }
    const extMatch = filename.toLowerCase().match(/\.(ttf|otf|woff|woff2)$/);
    if (!extMatch) {
      res.status(400).json({ error: 'Supported font formats: .ttf, .otf, .woff, .woff2' });
      return;
    }
    const format = extMatch[1] as FontAsset['format'];
    const cleanBase64 = base64.includes(',') ? base64.split(',')[1] : base64;
    const buffer = Buffer.from(cleanBase64, 'base64');
    const id = `font-${Date.now()}`;
    const storedName = saveUploadedFile(`${id}.${format}`, buffer);
    const displayName = name?.trim() || filename.replace(/\.(ttf|otf|woff|woff2)$/i, '');

    const font: FontAsset = {
      id,
      name: displayName,
      family: `Books_${id}`,
      format,
      fileSizeBytes: buffer.length,
      cssUrl: `/api/files/${storedName}`,
      downloadUrl: `/api/fonts/${id}/download`,
      isBuiltin: false,
      addedAt: new Date().toISOString(),
    };

    const snapshot = getSnapshot();
    snapshot.fonts.push(font);
    saveSnapshot(snapshot);
    res.status(201).json({ font });
  });

  app.get('/api/fonts/:id/download', requireAuth, (req, res) => {
    const snapshot = getSnapshot();
    const font = snapshot.fonts.find((f) => f.id === req.params.id);
    if (!font) {
      res.status(404).json({ error: 'Font not found' });
      return;
    }
    if (font.isBuiltin) {
      res.setHeader('Content-Type', 'text/plain; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="${font.name.replace(/\s+/g, '_')}.txt"`);
      res.send(`Books Built-in Reading Typeface: ${font.name}\nCSS Family: ${font.family}`);
      return;
    }
    const buf = readUploadedFile(`${font.id}.${font.format}`);
    if (!buf) {
      res.status(404).json({ error: 'Font binary missing' });
      return;
    }
    res.setHeader('Content-Type', 'application/octet-stream');
    res.setHeader('Content-Disposition', `attachment; filename="${font.name}.${font.format}"`);
    res.send(buf);
  });

  app.delete('/api/fonts/:id', requireAuth, (req, res) => {
    const snapshot = getSnapshot();
    const font = snapshot.fonts.find((f) => f.id === req.params.id);
    if (!font) {
      res.status(404).json({ error: 'Font not found' });
      return;
    }
    if (font.isBuiltin) {
      res.status(400).json({ error: 'Built-in fonts cannot be removed' });
      return;
    }
    deleteUploadedFile(`${font.id}.${font.format}`);
    snapshot.fonts = snapshot.fonts.filter((f) => f.id !== req.params.id);
    saveSnapshot(snapshot);
    res.json({ deleted: true });
  });

  // =========================================================================
  // Server Config & Maintenance (Admin only)
  // =========================================================================
  app.patch('/api/settings', requireAuth, requireAdminMiddleware, (req, res) => {
    const snapshot = getSnapshot();
    const body = req.body as Partial<typeof snapshot.serverConfig>;
    const cur = snapshot.serverConfig;
    snapshot.serverConfig = {
      libraryTitle:
        body.libraryTitle !== undefined && String(body.libraryTitle).trim()
          ? String(body.libraryTitle).trim()
          : cur.libraryTitle,
      autoDiscoveryPort:
        body.autoDiscoveryPort !== undefined
          ? Math.max(1024, Math.min(65535, Number(body.autoDiscoveryPort) || cur.autoDiscoveryPort))
          : cur.autoDiscoveryPort,
      autoDiscoveryEnabled:
        body.autoDiscoveryEnabled !== undefined ? Boolean(body.autoDiscoveryEnabled) : cur.autoDiscoveryEnabled,
      opdsEnabled: body.opdsEnabled !== undefined ? Boolean(body.opdsEnabled) : cur.opdsEnabled,
      koreaderSyncEnabled:
        body.koreaderSyncEnabled !== undefined ? Boolean(body.koreaderSyncEnabled) : cur.koreaderSyncEnabled,
      opdsPageSize:
        body.opdsPageSize !== undefined
          ? Math.max(5, Math.min(200, Number(body.opdsPageSize) || cur.opdsPageSize))
          : cur.opdsPageSize,
    };
    saveSnapshot(snapshot);
    res.json({ serverConfig: snapshot.serverConfig });
  });

  app.post('/api/library/reset', requireAuth, requireAdminMiddleware, (_req, res) => {
    resetSnapshot();
    res.json(sanitizePublicSnapshot());
  });

  // =========================================================================
  // Real OPDS v1.2 Atom XML Catalog (/opds/v1/*)
  // =========================================================================
  app.get('/opds/v1', (req, res) => {
    const snapshot = getSnapshot();
    res.setHeader('Content-Type', 'application/atom+xml;profile=opds-catalog;kind=navigation; charset=utf-8');
    res.send(renderOpdsRootFeed(snapshot, getBaseUrl(req)));
  });

  app.get('/opds/v1/opensearch.xml', (req, res) => {
    const snapshot = getSnapshot();
    res.setHeader('Content-Type', 'application/opensearchdescription+xml; charset=utf-8');
    res.send(renderOpenSearchXml(snapshot.serverConfig.libraryTitle, getBaseUrl(req)));
  });

  app.get('/opds/v1/books', (req, res) => {
    const snapshot = getSnapshot();
    const sorted = [...snapshot.books].sort((a, b) => a.title.localeCompare(b.title));
    res.setHeader('Content-Type', 'application/atom+xml;profile=opds-catalog;kind=acquisition; charset=utf-8');
    res.send(renderOpdsAcquisitionFeed('All Books', '/opds/v1/books', sorted, getBaseUrl(req)));
  });

  app.get('/opds/v1/recent', (req, res) => {
    const snapshot = getSnapshot();
    const sorted = [...snapshot.books].sort((a, b) => b.addedAt.localeCompare(a.addedAt));
    res.setHeader('Content-Type', 'application/atom+xml;profile=opds-catalog;kind=acquisition; charset=utf-8');
    res.send(renderOpdsAcquisitionFeed('Recently Added', '/opds/v1/recent', sorted, getBaseUrl(req)));
  });

  app.get('/opds/v1/authors', (req, res) => {
    const snapshot = getSnapshot();
    const counts = new Map<string, number>();
    for (const book of snapshot.books) {
      counts.set(book.author, (counts.get(book.author) || 0) + 1);
    }
    const items = Array.from(counts.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([author, count]) => ({
        id: `author-${author}`,
        title: author,
        subtitle: `${count} ${count === 1 ? 'book' : 'books'}`,
        href: `/opds/v1/authors/${encodeURIComponent(author)}`,
        kind: 'acquisition' as const,
      }));
    res.setHeader('Content-Type', 'application/atom+xml;profile=opds-catalog;kind=navigation; charset=utf-8');
    res.send(renderOpdsNavigationList('Authors', '/opds/v1/authors', items, getBaseUrl(req)));
  });

  app.get('/opds/v1/authors/:name', (req, res) => {
    const snapshot = getSnapshot();
    const authorName = decodeURIComponent(req.params.name);
    const books = snapshot.books.filter((b) => b.author.toLowerCase() === authorName.toLowerCase());
    res.setHeader('Content-Type', 'application/atom+xml;profile=opds-catalog;kind=acquisition; charset=utf-8');
    res.send(
      renderOpdsAcquisitionFeed(
        `Author: ${authorName}`,
        `/opds/v1/authors/${encodeURIComponent(authorName)}`,
        books,
        getBaseUrl(req)
      )
    );
  });

  app.get('/opds/v1/series', (req, res) => {
    const snapshot = getSnapshot();
    const counts = new Map<string, number>();
    for (const book of snapshot.books) {
      if (book.series) counts.set(book.series, (counts.get(book.series) || 0) + 1);
    }
    const items = Array.from(counts.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([series, count]) => ({
        id: `series-${series}`,
        title: series,
        subtitle: `${count} ${count === 1 ? 'volume' : 'volumes'}`,
        href: `/opds/v1/series/${encodeURIComponent(series)}`,
        kind: 'acquisition' as const,
      }));
    res.setHeader('Content-Type', 'application/atom+xml;profile=opds-catalog;kind=navigation; charset=utf-8');
    res.send(renderOpdsNavigationList('Series', '/opds/v1/series', items, getBaseUrl(req)));
  });

  app.get('/opds/v1/series/:name', (req, res) => {
    const snapshot = getSnapshot();
    const seriesName = decodeURIComponent(req.params.name);
    const books = snapshot.books
      .filter((b) => b.series?.toLowerCase() === seriesName.toLowerCase())
      .sort((a, b) => (a.seriesIndex || 0) - (b.seriesIndex || 0));
    res.setHeader('Content-Type', 'application/atom+xml;profile=opds-catalog;kind=acquisition; charset=utf-8');
    res.send(
      renderOpdsAcquisitionFeed(
        `Series: ${seriesName}`,
        `/opds/v1/series/${encodeURIComponent(seriesName)}`,
        books,
        getBaseUrl(req)
      )
    );
  });

  app.get('/opds/v1/collections', (req, res) => {
    const snapshot = getSnapshot();
    const items = snapshot.collections.map((col) => {
      const count = snapshot.books.filter((b) => b.collectionIds.includes(col.id)).length;
      return {
        id: col.id,
        title: col.name,
        subtitle: `${count} ${count === 1 ? 'book' : 'books'} — ${col.description}`,
        href: `/opds/v1/collections/${col.id}`,
        kind: 'acquisition' as const,
      };
    });
    res.setHeader('Content-Type', 'application/atom+xml;profile=opds-catalog;kind=navigation; charset=utf-8');
    res.send(renderOpdsNavigationList('Collections', '/opds/v1/collections', items, getBaseUrl(req)));
  });

  app.get('/opds/v1/collections/:id', (req, res) => {
    const snapshot = getSnapshot();
    const col = snapshot.collections.find((c) => c.id === req.params.id);
    const books = snapshot.books.filter((b) => b.collectionIds.includes(req.params.id));
    res.setHeader('Content-Type', 'application/atom+xml;profile=opds-catalog;kind=acquisition; charset=utf-8');
    res.send(
      renderOpdsAcquisitionFeed(
        col ? col.name : 'Collection',
        `/opds/v1/collections/${req.params.id}`,
        books,
        getBaseUrl(req)
      )
    );
  });

  app.get('/opds/v1/search', (req, res) => {
    const q = String(req.query.q || '').trim().toLowerCase();
    const snapshot = getSnapshot();
    const matches = snapshot.books.filter(
      (b) =>
        b.title.toLowerCase().includes(q) ||
        b.author.toLowerCase().includes(q) ||
        (b.series && b.series.toLowerCase().includes(q)) ||
        b.tags.some((t) => t.toLowerCase().includes(q))
    );
    res.setHeader('Content-Type', 'application/atom+xml;profile=opds-catalog;kind=acquisition; charset=utf-8');
    res.send(
      renderOpdsAcquisitionFeed(
        `Search: ${q}`,
        `/opds/v1/search?q=${encodeURIComponent(q)}`,
        matches,
        getBaseUrl(req)
      )
    );
  });

  // =========================================================================
  // KOReader Sync Protocol Endpoints (/users/*, /syncs/*)
  // =========================================================================
  function resolveKoreaderProfile(req: express.Request): Profile | undefined {
    const snapshot = getSnapshot();
    const usernameHeader = String(req.headers['x-auth-user'] || req.query.username || '').trim().toLowerCase();
    if (!usernameHeader) return snapshot.profiles[0];
    return snapshot.profiles.find(
      (p) => p.koreaderUsername.toLowerCase() === usernameHeader || p.name.toLowerCase() === usernameHeader
    );
  }

  app.post('/users/create', (req, res) => {
    const { username, password } = req.body as { username?: string; password?: string };
    if (!username?.trim()) {
      res.status(400).json({ message: 'Invalid username' });
      return;
    }
    const snapshot = getSnapshot();
    const existing = snapshot.profiles.find(
      (p) => p.koreaderUsername.toLowerCase() === username.trim().toLowerCase()
    );
    if (existing) {
      res.status(201).json({ username: existing.koreaderUsername });
      return;
    }
    const created: Profile = {
      id: `profile-${Date.now()}`,
      name: username.trim(),
      avatarColor: '#525252',
      koreaderUsername: username.trim().toLowerCase(),
      koreaderPasswordHash: password ? hashPassword(password) : '',
      createdAt: new Date().toISOString(),
      dailyGoalMinutes: 30,
    };
    snapshot.profiles.push(created);
    saveSnapshot(snapshot);
    res.status(201).json({ username: created.koreaderUsername });
  });

  app.get('/users/auth', (req, res) => {
    const profile = resolveKoreaderProfile(req);
    if (!profile) {
      res.status(401).json({ message: 'Unauthorized' });
      return;
    }
    res.json({ authorized: 'OK', username: profile.koreaderUsername });
  });

  app.put('/syncs/progress', (req, res) => {
    const profile = resolveKoreaderProfile(req);
    if (!profile) {
      res.status(401).json({ message: 'Unauthorized' });
      return;
    }
    const { document, progress, percentage, device } = req.body as {
      document: string;
      progress: string;
      percentage: number;
      device?: string;
    };
    const snapshot = getSnapshot();
    const book = snapshot.books.find((b) => b.documentHash === document || b.id === document);
    if (!book) {
      res.status(404).json({ message: 'Document not found in Books library' });
      return;
    }

    const pct = Math.max(0, Math.min(100, Math.round(percentage <= 1 ? percentage * 100 : percentage)));
    const now = new Date().toISOString();
    const idx = snapshot.progress.findIndex((p) => p.bookId === book.id && p.profileId === profile.id);
    const status: ReadingStatus = pct >= 100 ? 'finished' : pct > 0 ? 'reading' : 'unread';

    if (idx >= 0) {
      snapshot.progress[idx] = {
        ...snapshot.progress[idx],
        percentage: pct,
        status,
        koreaderProgress: progress,
        lastReadAt: now,
        finishedAt: status === 'finished' ? snapshot.progress[idx].finishedAt || now : undefined,
      };
    } else {
      snapshot.progress.push({
        bookId: book.id,
        profileId: profile.id,
        percentage: pct,
        status,
        currentChapterIndex: 0,
        elapsedSeconds: 0,
        startedAt: now,
        lastReadAt: now,
        koreaderProgress: progress,
        bookmarks: [],
      });
    }

    appendSyncEvent(snapshot, {
      source: 'koreader',
      profileName: profile.name,
      bookTitle: book.title,
      documentHash: book.documentHash,
      percentage: pct,
      action: `PUT /syncs/progress${device ? ` (${device})` : ''}`,
    });
    saveSnapshot(snapshot);
    res.json({ document: book.documentHash, timestamp: Math.floor(Date.now() / 1000) });
  });

  app.get('/syncs/progress/:document', (req, res) => {
    const profile = resolveKoreaderProfile(req);
    if (!profile) {
      res.status(401).json({ message: 'Unauthorized' });
      return;
    }
    const snapshot = getSnapshot();
    const book = snapshot.books.find(
      (b) => b.documentHash === req.params.document || b.id === req.params.document
    );
    if (!book) {
      res.status(404).json({ message: 'Document not found' });
      return;
    }
    const prog = snapshot.progress.find((p) => p.bookId === book.id && p.profileId === profile.id);
    if (!prog) {
      res.json({
        document: book.documentHash,
        progress: '/body/DocFragment[1]/body/p[1].0',
        percentage: 0,
        device: 'Books.Server',
        timestamp: Math.floor(Date.now() / 1000),
      });
      return;
    }
    res.json({
      document: book.documentHash,
      progress: prog.koreaderProgress || `/body/DocFragment[${prog.currentChapterIndex + 1}]/body/p[1].0`,
      percentage: prog.percentage / 100,
      device: 'Books.Server',
      timestamp: prog.lastReadAt
        ? Math.floor(new Date(prog.lastReadAt).getTime() / 1000)
        : Math.floor(Date.now() / 1000),
    });
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.use('/src/assets', express.static(path.resolve(process.cwd(), 'src/assets')));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const storage = getStoragePaths();
  const server = app.listen(PORT, '0.0.0.0', () => {
    console.log(`Books Server running on http://0.0.0.0:${PORT} (storage: ${storage.rootDir})`);
  });

  const shutdown = (signal: string) => {
    console.log(`Received ${signal}, shutting down Books Server...`);
    server.close(() => {
      process.exit(0);
    });
    setTimeout(() => process.exit(0), 5000).unref();
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

startServer().catch((err) => {
  console.error('Failed to start Books Server:', err);
  process.exit(1);
});
