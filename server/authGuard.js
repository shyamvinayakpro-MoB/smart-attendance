import crypto from 'node:crypto';

const COOKIE_NAME = 'sa_session';
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const EPHEMERAL_SECRET = crypto.randomBytes(32).toString('hex');

function getSigningSecret() {
  return process.env.SESSION_SECRET || process.env.APP_PASSWORD || EPHEMERAL_SECRET;
}

export function isAuthEnabled() {
  return Boolean(process.env.APP_PASSWORD && process.env.APP_PASSWORD.trim() !== '');
}

function parseCookies(cookieHeader = '') {
  const out = {};
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    out[key] = decodeURIComponent(val);
  }
  return out;
}

function signToken(expMs) {
  const payload = String(expMs);
  const sig = crypto.createHmac('sha256', getSigningSecret()).update(payload).digest('hex');
  return `${payload}.${sig}`;
}

function verifyToken(token) {
  if (!token || typeof token !== 'string') return false;
  const [payload, sig] = token.split('.');
  if (!payload || !sig) return false;
  const expMs = Number(payload);
  if (!Number.isFinite(expMs) || Date.now() > expMs) return false;
  const expected = crypto.createHmac('sha256', getSigningSecret()).update(payload).digest('hex');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length) return false;
  return crypto.timingSafeEqual(sigBuf, expBuf);
}

export function isRequestAuthenticated(req) {
  if (!isAuthEnabled()) return true;
  const cookies = parseCookies(req.headers.cookie || '');
  return verifyToken(cookies[COOKIE_NAME]);
}

export function setSessionCookie(req, res) {
  const expMs = Date.now() + SESSION_TTL_MS;
  const token = signToken(expMs);
  const isHttps = req.secure || req.headers['x-forwarded-proto'] === 'https';
  const attrs = [
    `${COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${Math.floor(SESSION_TTL_MS / 1000)}`,
  ];
  if (isHttps) attrs.push('Secure');
  res.setHeader('Set-Cookie', attrs.join('; '));
}

export function clearSessionCookie(res) {
  res.setHeader('Set-Cookie', `${COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`);
}

export function verifyAppPassword(candidate) {
  const expected = process.env.APP_PASSWORD || '';
  if (!expected) return true;
  const a = Buffer.from(String(candidate || ''));
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function requireAuthApi(req, res, next) {
  if (!isAuthEnabled()) return next();
  const openPaths = new Set([
    '/api/health',
    '/api/auth/status',
    '/api/auth/login',
    '/api/auth/logout',
    '/api/zoho/oauth/callback',
  ]);
  if (openPaths.has(req.path)) return next();
  if (isRequestAuthenticated(req)) return next();
  return res.status(401).json({ error: 'Authentication required', authRequired: true });
}
