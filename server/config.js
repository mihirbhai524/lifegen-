import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export const ROOT = path.resolve(__dirname, '..');
export const DIST = path.join(ROOT, 'dist');
export const DATA_DIR = path.resolve(
  process.env.LIFEGEN_DATA_DIR || path.join(__dirname, 'data'),
);

export const config = {
  root: ROOT,
  dist: DIST,
  dataDir: DATA_DIR,
  dbPath: process.env.LIFEGEN_DB_PATH || path.join(DATA_DIR, 'lifegen.db'),
  encryptionKeyPath:
    process.env.LIFEGEN_ENCRYPTION_KEY_PATH || path.join(DATA_DIR, '.encryption.key'),
  // Bind all interfaces by default: hosting platforms (Render, Railway, Fly,
  // Docker, etc.) require 0.0.0.0 plus the injected PORT. 127.0.0.1 would make
  // the backend unreachable from outside the container/VM.
  host: process.env.LIFEGEN_HOST || '0.0.0.0',
  port: Number(process.env.LIFEGEN_PORT || process.env.PORT || 4173),
  nodeEnv: process.env.NODE_ENV || 'production',
  sessionTtlDays: Number(process.env.SESSION_TTL_DAYS || 7),
  // Cookie SameSite policy. Keep 'lax' for same-origin deployments.
  // Set COOKIE_SAME_SITE=none when the frontend lives on a DIFFERENT origin
  // than the API (ngrok tunnel, split hosting): browsers only send
  // cross-site cookies with SameSite=None (which forces Secure + HTTPS).
  cookieSameSite: String(process.env.COOKIE_SAME_SITE || 'lax').toLowerCase() === 'none' ? 'none' : 'lax',
  ownerSetupSecret: process.env.OWNER_SETUP_SECRET || '',
  encryptionKeyEnv: process.env.LIFEGEN_ENCRYPTION_KEY || '',
  // Server-side default model route. Keeping the browser free of raw secrets.
  defaultAiModel: process.env.LIFEGEN_AI_MODEL || 'lifegen-core',
  freeAiEnabled: (process.env.LIFEGEN_FREE_AI ?? 'true').toLowerCase() !== 'false',
  // Admin key encryption uses env key if supplied, otherwise a generated 0600 key file.
  isProd: (process.env.NODE_ENV || 'production') === 'production',
};

/**
 * Allowed browser origins for cross-origin API use (cookie sessions).
 * Set FRONTEND_ORIGIN (or CORS_ORIGIN) to your deployed frontend URL(s),
 * comma-separated. Empty = same-origin only (the safe default).
 * Example: FRONTEND_ORIGIN=https://app.example.com
 */
export function corsOrigins() {
  const raw = process.env.FRONTEND_ORIGIN || process.env.CORS_ORIGIN || '';
  return raw
    .split(',')
    .map((s) => s.trim().replace(/\/+$/, ''))
    .filter(Boolean);
}

export function warnings() {
  const w = [];
  if (!config.ownerSetupSecret) {
    w.push('OWNER_SETUP_SECRET is not set on the server. Owner setup will be disabled (which is the safe default) until it is configured.');
  }
  if (!process.env.LIFEGEN_ENCRYPTION_KEY) {
    w.push('LIFEGEN_ENCRYPTION_KEY is not set. The server will persist a generated encryption key in server/data/.encryption.key (mode 0600).');
  }
  return w;
}
