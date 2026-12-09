import crypto from 'crypto';
import type { Request, Response, NextFunction } from 'express';
import type { LibrarySnapshot, PublicUser, UserAccount } from '../src/types.ts';

export const SESSION_COOKIE_NAME = 'books_session';
export const SESSION_MAX_AGE_MS = 1000 * 60 * 60 * 24 * 30; // 30 days
export const SESSION_MAX_AGE_SEC = 60 * 60 * 24 * 30;

// Ephemeral fallback secret per process when SESSION_SECRET env var is unset
const PROCESS_FALLBACK_SECRET = crypto.randomBytes(32).toString('hex');

function getSigningSecret(): string {
  return process.env.SESSION_SECRET || PROCESS_FALLBACK_SECRET;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, originalHex] = parts;
  const derived = crypto.scryptSync(password, salt, 64);
  const original = Buffer.from(originalHex, 'hex');
  if (derived.length !== original.length) return false;
  return crypto.timingSafeEqual(derived, original);
}

export function createSessionToken(user: Pick<UserAccount, 'id' | 'username' | 'role'>): string {
  const payload = Buffer.from(
    JSON.stringify({
      sub: user.id,
      username: user.username,
      role: user.role,
      exp: Date.now() + SESSION_MAX_AGE_MS,
    })
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', getSigningSecret()).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

export function verifySessionToken(
  token: string
): { sub: string; username: string; role: 'admin' | 'user' } | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', getSigningSecret())
    .update(payload)
    .digest('base64url');

  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }

  try {
    const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf-8')) as {
      sub: string;
      username: string;
      role: 'admin' | 'user';
      exp: number;
    };
    if (!decoded.sub || Date.now() > decoded.exp) return null;
    return { sub: decoded.sub, username: decoded.username, role: decoded.role };
  } catch {
    return null;
  }
}

function parseCookies(req: Request): Record<string, string> {
  const header = req.headers.cookie;
  if (!header) return {};
  const result: Record<string, string> = {};
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) {
      try {
        result[key] = decodeURIComponent(val);
      } catch {
        result[key] = val;
      }
    }
  }
  return result;
}

function isHttpsRequest(req: Request): boolean {
  const forwardedProto = String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim().toLowerCase();
  return req.secure || forwardedProto === 'https';
}

export function setSessionCookie(req: Request, res: Response, token: string): void {
  const attrs = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    `Max-Age=${SESSION_MAX_AGE_SEC}`,
    'HttpOnly',
  ];
  if (isHttpsRequest(req)) {
    attrs.push('Secure', 'SameSite=None', 'Partitioned');
  } else {
    attrs.push('SameSite=Lax');
  }
  res.setHeader('Set-Cookie', attrs.join('; '));
}

export function clearSessionCookie(req: Request, res: Response): void {
  const attrs = [
    `${SESSION_COOKIE_NAME}=`,
    'Path=/',
    'Max-Age=0',
    'HttpOnly',
  ];
  if (isHttpsRequest(req)) {
    attrs.push('Secure', 'SameSite=None', 'Partitioned');
  } else {
    attrs.push('SameSite=Lax');
  }
  res.setHeader('Set-Cookie', attrs.join('; '));
}

export function toPublicUser(user: UserAccount): PublicUser {
  return {
    id: user.id,
    username: user.username,
    displayName: user.displayName,
    role: user.role,
    mustChangePassword: user.mustChangePassword,
    shareAdminLibrary: user.role === 'admin' ? true : user.shareAdminLibrary !== false,
    profileId: user.profileId,
    createdAt: user.createdAt,
  };
}

export function ensureAdminBootstrap(snapshot: LibrarySnapshot): void {
  if (!snapshot.users) {
    snapshot.users = [];
  }
  const hasAdmin = snapshot.users.some((u) => u.role === 'admin');
  if (!hasAdmin) {
    const envPass = process.env.ADMIN_PASSWORD?.trim();
    snapshot.users.unshift({
      id: 'user-admin',
      username: 'admin',
      displayName: 'Administrator',
      role: 'admin',
      passwordHash: envPass ? hashPassword(envPass) : '',
      mustChangePassword: !envPass,
      shareAdminLibrary: true,
      profileId: snapshot.profiles[0]?.id || 'profile-alex',
      createdAt: new Date().toISOString(),
    });
    snapshot.adminConfigured = Boolean(envPass);
  } else if (process.env.ADMIN_PASSWORD?.trim()) {
    snapshot.adminConfigured = true;
  }
}

export function extractSessionUser(
  req: Request,
  snapshot: LibrarySnapshot
): { user: UserAccount; source: 'bearer' | 'cookie' } | null {
  const authHeader = req.headers.authorization || '';
  let token = '';
  let source: 'bearer' | 'cookie' = 'cookie';

  if (authHeader.startsWith('Bearer ')) {
    token = authHeader.slice(7).trim();
    source = 'bearer';
  } else {
    const cookies = parseCookies(req);
    token = cookies[SESSION_COOKIE_NAME] || '';
    source = 'cookie';
  }

  if (!token) return null;
  const claims = verifySessionToken(token);
  if (!claims) return null;
  ensureAdminBootstrap(snapshot);
  const user = snapshot.users?.find((u) => u.id === claims.sub) || null;
  if (!user) return null;
  return { user, source };
}

function isSafeOriginOrCustomHeader(req: Request): boolean {
  if (String(req.headers['x-requested-with'] || '') === 'BooksApp') {
    return true;
  }
  const expectedHost = String(req.headers['x-forwarded-host'] || req.headers.host || '').split(',')[0].trim();
  const origin = req.headers.origin;
  if (origin && expectedHost) {
    try {
      return new URL(origin).host === expectedHost;
    } catch {
      return false;
    }
  }
  return false;
}

export function requireAuthMiddleware(getSnapshotFn: () => LibrarySnapshot) {
  return (req: Request, res: Response, next: NextFunction) => {
    const snapshot = getSnapshotFn();
    const resolved = extractSessionUser(req, snapshot);
    if (!resolved) {
      res.status(401).json({ error: 'Authentication required' });
      return;
    }
    if (
      resolved.source === 'cookie' &&
      !['GET', 'HEAD', 'OPTIONS'].includes(req.method.toUpperCase()) &&
      !isSafeOriginOrCustomHeader(req)
    ) {
      res.status(403).json({ error: 'Invalid request origin' });
      return;
    }
    const { user } = resolved;
    if (user.mustChangePassword && !req.path.endsWith('/change-password')) {
      res.status(403).json({ error: 'Password change required before continuing', code: 'PASSWORD_CHANGE_REQUIRED' });
      return;
    }
    (req as Request & { authUser?: UserAccount }).authUser = user;
    next();
  };
}

export function requireAdminMiddleware(req: Request, res: Response, next: NextFunction) {
  const user = (req as Request & { authUser?: UserAccount }).authUser;
  if (!user || user.role !== 'admin') {
    res.status(403).json({ error: 'Administrator access required' });
    return;
  }
  next();
}
