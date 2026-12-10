import express from 'express';
import { asyncRoute, requireAuth, requireOwnerAdmin, sessionCookieFromRequest } from '../middleware.js';
import { encryptSecretForStorage, maskKeySuffix, verifyPassword, generateSessionToken, hashSessionToken, nowIso } from '../lib/crypto.js';
import { serializeSessionCookie } from '../lib/cookies.js';
import { normalizeEmail, validEmail } from '../lib/validation.js';
import { RateLimiter, clientKey } from '../lib/rateLimit.js';
import { testProvider, providerStatus, configuredProviders, loadProviderSecret } from '../lib/aiProviders.js';

export const adminRouter = express.Router();

const ALLOWED_PROVIDERS = ['gemini', 'openrouter', 'custom'];
const adminLoginLimiter = new RateLimiter({ windowMs: 5 * 60 * 1000, max: 8 });

/**
 * LEVEL 3 — separate owner-only Admin Login endpoint.
 * Verifies credentials AND the OWNER_ADMIN role before creating any session.
 * Business USER accounts always receive 403 here and no session is created.
 */
adminRouter.post(
  '/login',
  asyncRoute(async (req, res) => {
    if (!adminLoginLimiter.check(clientKey(req, 'admin-login'))) {
      return res.status(429).json({ error: 'Too many admin login attempts. Please try again in a few minutes.', code: 'RATE_LIMITED' });
    }
    const email = normalizeEmail(req.body?.email ?? '');
    const password = String(req.body?.password ?? '');
    if (!validEmail(email) || !password) {
      return res.status(400).json({ error: 'Please enter your owner email and password.', code: 'INVALID_CREDENTIALS' });
    }
    const user = req.app.locals.db.prepare('select * from users where email = ?').get(email);
    if (!user || !verifyPassword(password, user.password_hash)) {
      return res.status(401).json({ error: 'Incorrect owner email or password.', code: 'INVALID_ADMIN_CREDENTIALS' });
    }
    if (user.role !== 'OWNER_ADMIN') {
      return res.status(403).json({ error: 'This account is not an owner. Business accounts cannot access Admin.', code: 'ADMIN_ACCESS_DENIED' });
    }
    const token = generateSessionToken();
    req.app.locals.db.prepare('insert into sessions (token_hash, user_id, expires_at, created_at) values (?, ?, ?, ?)').run(
      hashSessionToken(token),
      user.id,
      new Date(Date.now() + req.app.locals.sessionTtlSeconds * 1000).toISOString(),
      nowIso(),
    );
    const sameSite = req.app.locals.cookieSameSite || 'lax';
    const secure = (req.app.locals.isSecureCookie?.(req) ?? false) || sameSite === 'none';
    res.append('Set-Cookie', serializeSessionCookie(token, { secure, maxAge: req.app.locals.sessionTtlSeconds, sameSite }));
    return res.json({
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        emailVerified: Boolean(Number(user.email_verified ?? 0)),
        role: user.role,
        createdAt: user.created_at,
      },
    });
  }),
);

adminRouter.use(requireAuth, requireOwnerAdmin);

adminRouter.get(
  '/providers',
  asyncRoute(async (req, res) => {
    const db = req.app.locals.db;
    const out = {};
    for (const provider of ALLOWED_PROVIDERS) {
      const status = providerStatus(db, provider);
      const masked = status.configured
        ? { configured: true, maskSuffix: status.maskSuffix ?? null, updatedAt: status.updatedAt ?? null }
        : { configured: false };
      if (provider === 'custom' && status.configured) {
        // Non-secret config (endpoint/model) is safe to show to the owner only.
        try {
          const secret = loadProviderSecret(db, 'custom');
          out[provider] = { ...masked, endpoint: secret.endpoint, model: secret.model };
        } catch {
          out[provider] = masked;
        }
      } else {
        out[provider] = masked;
      }
    }
    return res.json({ providers: out, configured: configuredProviders(db) });
  }),
);

adminRouter.put(
  '/providers/:provider/key',
  asyncRoute(async (req, res) => {
    const provider = String(req.params.provider ?? '');
    if (!ALLOWED_PROVIDERS.includes(provider)) {
      return res.status(400).json({ error: 'Unknown provider.', code: 'INVALID_PROVIDER' });
    }
    const db = req.app.locals.db;
    const { key, endpoint, model } = req.body ?? {};

    if (provider === 'custom') {
      const trimmedEndpoint = String(endpoint ?? '').trim();
      const trimmedModel = String(model ?? '').trim();
      const trimmedKey = String(key ?? '').trim();
      if (!/^https?:\/\//i.test(trimmedEndpoint)) {
        return res.status(400).json({ error: 'Custom provider endpoint must be a full http(s) URL.', code: 'INVALID_ENDPOINT' });
      }
      if (!trimmedModel || trimmedModel.length > 200) {
        return res.status(400).json({ error: 'Custom provider model is required (max 200 characters).', code: 'INVALID_MODEL' });
      }
      // Custom endpoints may legitimately not require a bearer key.
      const secretPayload = JSON.stringify({ endpoint: trimmedEndpoint, model: trimmedModel, apiKey: trimmedKey });
      const encrypted = encryptSecretForStorage(secretPayload);
      const suffix = trimmedKey ? maskKeySuffix(trimmedKey) : null;
      const now = new Date().toISOString();
      db.prepare(
        `insert into provider_settings (provider, encrypted_secret, cipher_algo, mask_suffix, created_at, updated_at)
         values (?, ?, 'aes-256-gcm', ?, ?, ?)
         on conflict(provider) do update set encrypted_secret = excluded.encrypted_secret, mask_suffix = excluded.mask_suffix, updated_at = excluded.updated_at`,
      ).run(provider, encrypted, suffix, now, now);
      return res.json({ ok: true, configured: true, maskSuffix: suffix, updatedAt: now });
    }

    const trimmedKey = String(key ?? '').trim();
    if (trimmedKey.length < 8 || trimmedKey.length > 500) {
      return res.status(400).json({ error: 'Provider key must be 8–500 characters.', code: 'INVALID_KEY' });
    }
    const encrypted = encryptSecretForStorage(trimmedKey);
    const now = new Date().toISOString();
    db.prepare(
      `insert into provider_settings (provider, encrypted_secret, cipher_algo, mask_suffix, created_at, updated_at)
       values (?, ?, 'aes-256-gcm', ?, ?, ?)
       on conflict(provider) do update set encrypted_secret = excluded.encrypted_secret, mask_suffix = excluded.mask_suffix, updated_at = excluded.updated_at`,
    ).run(provider, encrypted, maskKeySuffix(trimmedKey), now, now);
    return res.json({ ok: true, configured: true, maskSuffix: maskKeySuffix(trimmedKey), updatedAt: now });
  }),
);

adminRouter.delete(
  '/providers/:provider/key',
  asyncRoute(async (req, res) => {
    const provider = String(req.params.provider ?? '');
    if (!ALLOWED_PROVIDERS.includes(provider)) {
      return res.status(400).json({ error: 'Unknown provider.', code: 'INVALID_PROVIDER' });
    }
    req.app.locals.db.prepare('delete from provider_settings where provider = ?').run(provider);
    return res.json({ ok: true, configured: false });
  }),
);

adminRouter.post(
  '/providers/:provider/test',
  asyncRoute(async (req, res) => {
    const provider = String(req.params.provider ?? '');
    if (!ALLOWED_PROVIDERS.includes(provider)) {
      return res.status(400).json({ error: 'Unknown provider.', code: 'INVALID_PROVIDER' });
    }
    const result = await testProvider({ db: req.app.locals.db, provider });
    return res.json(result);
  }),
);

adminRouter.get(
  '/summary',
  asyncRoute(async (req, res) => {
    const db = req.app.locals.db;
    const userCount = db.prepare('select count(*) as n from users').get().n;
    const ownerCount = db.prepare("select count(*) as n from users where role = 'OWNER_ADMIN'").get().n;
    const sessionCount = db.prepare('select count(*) as n from sessions').get().n;
    const setupState = db.prepare('select completed from owner_setup_state where id = 1').get();
    return res.json({
      ownerSetupCompleted: Boolean(setupState?.completed) || ownerCount > 0,
      userCount,
      ownerCount,
      activeSessions: sessionCount,
    });
  }),
);

