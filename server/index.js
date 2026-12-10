import express from 'express';
import cors from 'cors';
import path from 'node:path';
import fs from 'node:fs';
import { config, warnings, corsOrigins } from './config.js';
import { openDatabase } from './db.js';
import { authRouter } from './routes/auth.js';
import { ownerRouter } from './routes/owner.js';
import { aiRouter } from './routes/ai.js';
import { adminRouter } from './routes/admin.js';
import { publicAiRouter } from './routes/publicAi.js';
import { businessRouter } from './routes/business.js';
import { clientKey, RateLimiter } from './lib/rateLimit.js';

const app = express();
const db = openDatabase();

const SESSION_TTL_SECONDS = config.sessionTtlDays * 24 * 3600;

app.locals.db = db;
app.locals.sessionTtlSeconds = SESSION_TTL_SECONDS;
app.locals.ownerSetupSecret = config.ownerSetupSecret;
app.locals.cookieSameSite = config.cookieSameSite;
app.locals.isSecureCookie = (req) => {
  if (config.isProd) {
    // Behind a TLS-terminating proxy, Express' X-Forwarded-Proto is needed; honor it when set.
    const xfProto = (req.headers['x-forwarded-proto'] || '').split(',')[0].trim().toLowerCase();
    if (xfProto) return xfProto === 'https';
    return req.secure;
  }
  return false;
};

/* trust proxy is intentionally NOT enabled by default; deploy behind a
   known TLS proxy and configure your proxy to set x-forwarded-proto. */

/* ---------- CORS (for separately-deployed frontends) ---------- */
// Same-origin deployments (recommended: this server serves dist/ + /api)
// need no CORS. When the frontend is hosted elsewhere, set FRONTEND_ORIGIN
// (or CORS_ORIGIN) to that origin so cookie-based sessions work cross-site.
app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin) return callback(null, true);
      const allowed = corsOrigins();
      if (allowed.length === 0) {
        // No allow-list configured: reflect same-origin / dev origins only.
        // In production without FRONTEND_ORIGIN, cross-origin API use is blocked
        // by the browser — which is the safe default.
        return callback(null, false);
      }
      if (allowed.includes('*')) return callback(null, true);
      return callback(null, allowed.includes(origin));
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'ngrok-skip-browser-warning'],
    maxAge: 86400,
  }),
);

/* ---------- security headers ---------- */
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'same-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
  next();
});

/* ---------- JSON + limits ---------- */
app.use(express.json({ limit: '1mb' }));

/* ---------- health (public) ---------- */
app.get('/health', (req, res) => {
  res.json({ ok: true, version: '1.0.0', uptime: Math.round(process.uptime()) });
});
app.get('/api/health', (req, res) => {
  res.json({ ok: true, version: '1.0.0', uptime: Math.round(process.uptime()) });
});

/* ---------- routers ---------- */
app.use('/api/auth', authRouter);
app.use('/api/owner', ownerRouter);
app.use('/api/ai', aiRouter);
app.use('/api/admin', adminRouter);
app.use('/api/public', publicAiRouter);
app.use('/api/business', businessRouter);

/* ---------- admin errors are owner-only by middleware ---------- */

/* ---------- static frontend ---------- */
app.use(express.static(config.dist, { index: false, maxAge: '1h' }));

app.get('*', (req, res, next) => {
  if (req.path.startsWith('/api/')) {
    return res.status(404).json({ error: 'Not found.', code: 'NOT_FOUND' });
  }
  const indexHtml = path.join(config.dist, 'index.html');
  if (fs.existsSync(indexHtml)) {
    return res.sendFile(indexHtml);
  }
  return res.status(503).send('Frontend not built yet. Run `npm run build` and restart the server.');
});

/* ---------- error handling ---------- */
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  if (err?.type === 'entity.too.large') {
    return res.status(413).json({ error: 'Request body is too large.', code: 'PAYLOAD_TOO_LARGE' });
  }
  if (err instanceof SyntaxError && 'body' in err) {
    return res.status(400).json({ error: 'Invalid JSON body.', code: 'INVALID_JSON' });
  }
  console.error('[lifegen] unhandled error:', err?.message || err);
  return res.status(500).json({ error: 'Something went wrong on the server.', code: 'INTERNAL_ERROR' });
});

/* ---------- session cleanup ---------- */
function purgeExpiredSessions() {
  try {
    const result = db.prepare('delete from sessions where expires_at <= ?').run(new Date().toISOString());
    if (result.changes > 0) console.log(`[lifegen] purged ${result.changes} expired session(s)`);
  } catch (error) {
    console.error('[lifegen] session cleanup failed:', error.message);
  }
}
purgeExpiredSessions();
const cleanupTimer = setInterval(purgeExpiredSessions, 60 * 60 * 1000);
cleanupTimer.unref?.();

/* ---------- startup ---------- */
const server = app.listen(config.port, config.host, () => {
  console.log(`[lifegen] LIFEGEN AI backend listening on http://${config.host}:${config.port}`);
  for (const warning of warnings()) {
    console.warn(`[lifegen] WARNING: ${warning}`);
  }
});

function shutdown(signal) {
  console.log(`[lifegen] received ${signal}, shutting down`);
  server.close(() => {
    try { db.close(); } catch { /* ignore */ }
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 5000).unref();
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));

process.on('unhandledRejection', (reason) => {
  console.error('[lifegen] unhandledRejection:', reason);
});
