import express from 'express';
import { hashPassword, verifyPassword, generateSessionToken, hashSessionToken, randomId, nowIso } from '../lib/crypto.js';
import { serializeSessionCookie, clearSessionCookie } from '../lib/cookies.js';
import { RateLimiter, clientKey } from '../lib/rateLimit.js';
import { asyncRoute, requireAuth, sessionCookieFromRequest } from '../middleware.js';
import { normalizeEmail, validEmail, validName, validPassword, clampText } from '../lib/validation.js';

export const authRouter = express.Router();

const loginLimiter = new RateLimiter({ windowMs: 5 * 60 * 1000, max: 12 });
const registerLimiter = new RateLimiter({ windowMs: 60 * 60 * 1000, max: 20 });
const forgotLimiter = new RateLimiter({ windowMs: 60 * 60 * 1000, max: 10 });

function publicUser(user) {
  if (!user) return null;
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    emailVerified: Boolean(Number(user.email_verified ?? 0)),
    role: user.role,
    createdAt: user.created_at,
  };
}

function publicSessionUser(row) {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    emailVerified: Boolean(Number(row.email_verified ?? 0)),
    role: row.role,
    createdAt: row.created_at,
  };
}

function createSession(req, db, user) {
  const token = generateSessionToken();
  const tokenHash = hashSessionToken(token);
  const ttlMs = 7 * 24 * 3600 * 1000;
  const expires = new Date(Date.now() + ttlMs).toISOString();
  db.prepare('insert into sessions (token_hash, user_id, expires_at, created_at) values (?, ?, ?, ?)').run(
    tokenHash,
    user.id,
    expires,
    nowIso(),
  );
  return { token, expires };
}

function sessionCookiePolicy(req) {
  const sameSite = req.app.locals.cookieSameSite || 'lax';
  const secure = (req.app.locals.isSecureCookie && req.app.locals.isSecureCookie(req)) || sameSite === 'none';
  return { secure, sameSite };
}

function setSessionCookie(req, res, token, ttlSeconds) {
  const { secure, sameSite } = sessionCookiePolicy(req);
  res.append(
    'Set-Cookie',
    serializeSessionCookie(token, { secure, maxAge: ttlSeconds, sameSite }),
  );
}

function sendClearCookie(req, res) {
  const { secure, sameSite } = sessionCookiePolicy(req);
  res.append('Set-Cookie', clearSessionCookie(secure, sameSite));
}

function deleteSessionByToken(token, db) {
  if (!token) return;
  const tokenHash = hashSessionToken(token);
  db.prepare('delete from sessions where token_hash = ?').run(tokenHash);
}

export function setSessionCookieFor(req, res, db, user) {
  const ttlSeconds = req.app.locals.sessionTtlSeconds;
  const { token } = createSession(req, db, user);
  setSessionCookie(req, res, token, ttlSeconds);
  return token;
}

/* ---------- routes ---------- */

authRouter.post(
  '/register',
  asyncRoute(async (req, res) => {
    const key = clientKey(req, 'register');
    if (!registerLimiter.check(key)) {
      return res.status(429).json({ error: 'Too many registration attempts. Please try again later.', code: 'RATE_LIMITED' });
    }
    const name = String(req.body?.name ?? '').trim();
    const email = normalizeEmail(req.body?.email ?? '');
    const password = String(req.body?.password ?? '');
    if (!validName(name)) return res.status(400).json({ error: 'Please enter a valid name (2–80 characters).', code: 'INVALID_NAME' });
    if (!validEmail(email)) return res.status(400).json({ error: 'Please enter a valid email address.', code: 'INVALID_EMAIL' });
    if (!validPassword(password)) return res.status(400).json({ error: 'Password must be 8–256 characters.', code: 'INVALID_PASSWORD' });

    const existing = req.app.locals.db.prepare('select id from users where email = ?').get(email);
    if (existing) {
      return res.status(409).json({ error: 'An account with this email already exists.', code: 'EMAIL_TAKEN' });
    }

    const { format: passwordHash } = hashPassword(password);
    const userId = randomId('user');
    const now = nowIso();
    const user = { id: userId, email, name: clampText(name, 80), password_hash: passwordHash, role: 'USER', email_verified: 0, created_at: now, updated_at: now };
    req.app.locals.db
      .prepare('insert into users (id, email, name, password_hash, role, email_verified, created_at, updated_at) values (?, ?, ?, ?, ?, ?, ?, ?)')
      .run(user.id, user.email, user.name, user.password_hash, user.role, user.email_verified, user.created_at, user.updated_at);
    setSessionCookieFor(req, res, req.app.locals.db, user);
    return res.status(201).json({ user: publicSessionUser(user) });
  }),
);

authRouter.post(
  '/login',
  asyncRoute(async (req, res) => {
    const key = clientKey(req, 'login');
    if (!loginLimiter.check(key)) {
      return res.status(429).json({ error: 'Too many login attempts. Please try again in a few minutes.', code: 'RATE_LIMITED' });
    }
    const email = normalizeEmail(req.body?.email ?? '');
    const password = String(req.body?.password ?? '');
    if (!validEmail(email) || !password) {
      return res.status(400).json({ error: 'Please enter your email and password.', code: 'INVALID_CREDENTIALS' });
    }
    const user = req.app.locals.db.prepare('select * from users where email = ?').get(email);
    if (!user || !verifyPassword(password, user.password_hash)) {
      return res.status(401).json({ error: 'Incorrect email or password.', code: 'INVALID_CREDENTIALS' });
    }
    setSessionCookieFor(req, res, req.app.locals.db, user);
    return res.json({ user: publicSessionUser(user) });
  }),
);

authRouter.post('/logout', asyncRoute(async (req, res) => {
  deleteSessionByToken(sessionCookieFromRequest(req), req.app.locals.db);
  sendClearCookie(req, res);
  return res.json({ ok: true });
}));

authRouter.get('/me', requireAuth, asyncRoute(async (req, res) => {
  const row = req.app.locals.db.prepare('select id, email, name, role, email_verified, created_at from users where id = ?').get(req.user.id);
  return res.json({ user: publicSessionUser(row) });
}));

authRouter.post(
  '/change-password',
  requireAuth,
  asyncRoute(async (req, res) => {
    const currentPassword = String(req.body?.currentPassword ?? '');
    const newPassword = String(req.body?.newPassword ?? '');
    if (!validPassword(newPassword)) {
      return res.status(400).json({ error: 'New password must be 8–256 characters.', code: 'INVALID_PASSWORD' });
    }
    const user = req.app.locals.db.prepare('select * from users where id = ?').get(req.user.id);
    if (!verifyPassword(currentPassword, user.password_hash)) {
      return res.status(401).json({ error: 'Current password is incorrect.', code: 'INVALID_CREDENTIALS' });
    }
    const { format: passwordHash } = hashPassword(newPassword);
    req.app.locals.db.prepare('update users set password_hash = ?, updated_at = ? where id = ?').run(passwordHash, nowIso(), user.id);
    return res.json({ ok: true });
  }),
);

authRouter.post(
  '/forgot-password',
  asyncRoute(async (req, res) => {
    // Intentionally does not reveal whether the email exists.
    const key = clientKey(req, 'forgot');
    if (!forgotLimiter.check(key)) {
      return res.status(429).json({ error: 'Too many requests. Please try again later.', code: 'RATE_LIMITED' });
    }
    return res.json({
      status: 'not_configured',
      message: 'Email-based password reset requires an email provider to be configured on the server. This deployment does not send emails; use "Change password" after signing in, or contact the owner for account recovery.',
    });
  }),
);

export { publicUser };
