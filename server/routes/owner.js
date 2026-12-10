import express from 'express';
import { hashPassword, randomId, nowIso, timingSafeEqualString } from '../lib/crypto.js';
import { serializeSessionCookie, clearSessionCookie } from '../lib/cookies.js';
import { asyncRoute } from '../middleware.js';
import { normalizeEmail, validEmail, validName, validPassword, clampText } from '../lib/validation.js';
import { RateLimiter, clientKey } from '../lib/rateLimit.js';
import { generateSessionToken, hashSessionToken } from '../lib/crypto.js';

export const ownerRouter = express.Router();

const ownerSetupLimiter = new RateLimiter({ windowMs: 60 * 60 * 1000, max: 5 });

function setSessionCookieFor(req, res, db, user, ttlSeconds) {
  const token = generateSessionToken();
  const tokenHash = hashSessionToken(token);
  const expires = new Date(Date.now() + ttlSeconds * 1000).toISOString();
  db.prepare('insert into sessions (token_hash, user_id, expires_at, created_at) values (?, ?, ?, ?)').run(
    tokenHash,
    user.id,
    expires,
    nowIso(),
  );
  const sameSite = req.app.locals.cookieSameSite || 'lax';
  const secure = (req.app.locals.isSecureCookie?.(req) ?? false) || sameSite === 'none';
  res.append('Set-Cookie', serializeSessionCookie(token, { secure, maxAge: ttlSeconds, sameSite }));
  return token;
}

function publicUser(row) {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    emailVerified: Boolean(Number(row.email_verified ?? 0)),
    role: row.role,
    createdAt: row.created_at,
  };
}

/**
 * One-time owner provisioning. Requires the server OWNER_SETUP_SECRET.
 * Permanently disabled after a single successful completion.
 */
ownerRouter.post(
  '/setup',
  asyncRoute(async (req, res) => {
    const key = clientKey(req, 'owner-setup');
    if (!ownerSetupLimiter.check(key)) {
      return res.status(429).json({ error: 'Too many setup attempts. Please try again later.', code: 'RATE_LIMITED' });
    }
    const db = req.app.locals.db;

    const setupState = db.prepare('select completed from owner_setup_state where id = 1').get();
    if (setupState?.completed) {
      return res.status(409).json({ error: 'Owner setup is already completed and permanently disabled.', code: 'OWNER_SETUP_DISABLED' });
    }

    const ownerSetupSecret = req.app.locals.ownerSetupSecret;
    const providedSecret = String(req.body?.setupSecret ?? '');
    if (!ownerSetupSecret) {
      return res.status(503).json({ error: 'Owner setup is not enabled on this server (OWNER_SETUP_SECRET is not configured).', code: 'OWNER_SETUP_NOT_CONFIGURED' });
    }
    if (!timingSafeEqualString(providedSecret, ownerSetupSecret)) {
      return res.status(403).json({ error: 'Setup secret is invalid.', code: 'OWNER_SETUP_SECRET_INVALID' });
    }

    const name = String(req.body?.name ?? '').trim();
    const email = normalizeEmail(req.body?.email ?? '');
    const password = String(req.body?.password ?? '');

    if (!validName(name)) return res.status(400).json({ error: 'Please enter a valid name (2–80 characters).', code: 'INVALID_NAME' });
    if (!validEmail(email)) return res.status(400).json({ error: 'Please enter a valid email address.', code: 'INVALID_EMAIL' });
    if (!validPassword(password)) return res.status(400).json({ error: 'Password must be 8–256 characters.', code: 'INVALID_PASSWORD' });

    const existing = db.prepare('select id from users where email = ?').get(email);
    if (existing) {
      return res.status(409).json({ error: 'An account with this email already exists. Please sign in and promote the account by contacting an admin.', code: 'EMAIL_TAKEN' });
    }

    const { format: passwordHash } = hashPassword(password);
    const userId = randomId('user');
    const now = nowIso();
    const user = {
      id: userId,
      email,
      name: clampText(name, 80),
      password_hash: passwordHash,
      role: 'OWNER_ADMIN',
      email_verified: 0,
      created_at: now,
      updated_at: now,
    };

    // One transaction: create owner + mark setup completed atomically.
    const run = db.transaction(() => {
      db.prepare('insert into users (id, email, name, password_hash, role, email_verified, created_at, updated_at) values (?, ?, ?, ?, ?, ?, ?, ?)').run(
        user.id, user.email, user.name, user.password_hash, user.role, user.email_verified, user.created_at, user.updated_at,
      );
      db.prepare('update owner_setup_state set completed = 1, updated_at = ? where id = 1').run(now);
    });
    run();

    setSessionCookieFor(req, res, db, user, req.app.locals.sessionTtlSeconds);
    return res.status(201).json({ user: publicUser(user) });
  }),
);

/** Returns current status without exposing anything sensitive. */
ownerRouter.get('/status', asyncRoute(async (req, res) => {
  const row = req.app.locals.db.prepare('select completed from owner_setup_state where id = 1').get();
  const anyOwner = req.app.locals.db.prepare("select id from users where role = 'OWNER_ADMIN' limit 1").get();
  return res.json({
    setupCompleted: Boolean(row?.completed) || Boolean(anyOwner),
    ownerExists: Boolean(anyOwner),
  });
}));
