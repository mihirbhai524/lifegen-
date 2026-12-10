import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { config } from '../config.js';

/* ---------- password hashing (scrypt) ---------- */

const SCRYPT = { N: 16384, r: 8, p: 1, keylen: 64 };

export function hashPassword(password, salt) {
  const actualSalt = salt || crypto.randomBytes(16);
  const derived = crypto.scryptSync(password, actualSalt, SCRYPT.keylen, {
    N: SCRYPT.N,
    r: SCRYPT.r,
    p: SCRYPT.p,
  });
  const format = `scrypt:${SCRYPT.N}:${SCRYPT.r}:${SCRYPT.p}:${actualSalt.toString('hex')}:${derived.toString('hex')}`;
  return { format, salt: actualSalt.toString('hex') };
}

export function verifyPassword(password, storedFormat) {
  try {
    const parts = storedFormat.split(':');
    if (parts.length !== 6 || parts[0] !== 'scrypt') return false;
    const [, N, r, p, saltHex, hashHex] = parts;
    const salt = Buffer.from(saltHex, 'hex');
    const expected = Buffer.from(hashHex, 'hex');
    const derived = crypto.scryptSync(password, salt, expected.length, {
      N: Number(N),
      r: Number(r),
      p: Number(p),
    });
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

/* ---------- session tokens ---------- */

export function generateSessionToken() {
  return crypto.randomBytes(32).toString('base64url');
}

export function hashSessionToken(token) {
  return crypto.createHash('sha256').update(token).digest('hex');
}

/* ---------- AES-256-GCM encryption for stored provider secrets ---------- */

const ALGO = 'aes-256-gcm';

function loadOrCreateEncryptionKey() {
  if (config.encryptionKeyEnv) {
    const raw = config.encryptionKeyEnv.trim();
    // Accept hex (64 chars -> 32 bytes) or base64 (>= 32 decoded bytes).
    if (/^[0-9a-fA-F]{64}$/.test(raw)) return Buffer.from(raw, 'hex');
    const decoded = Buffer.from(raw, 'base64');
    if (decoded.length >= 32) return decoded.subarray(0, 32);
    throw new Error(
      'LIFEGEN_ENCRYPTION_KEY must be a 64-char hex string or a base64 value decoding to at least 32 bytes.',
    );
  }
  fs.mkdirSync(path.dirname(config.encryptionKeyPath), { recursive: true });
  try {
    const raw = fs.readFileSync(config.encryptionKeyPath, 'utf8').trim();
    const decoded = Buffer.from(raw, 'hex');
    if (decoded.length === 32) return decoded;
    throw new Error('encryption key file does not contain a valid 32-byte key');
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
    const key = crypto.randomBytes(32);
    fs.writeFileSync(config.encryptionKeyPath, key.toString('hex'), { mode: 0o600 });
    try {
      fs.chmodSync(config.encryptionKeyPath, 0o600);
    } catch {
      // Non-POSIX filesystems keep the default.
    }
    return key;
  }
}

let cachedKey = null;
export function encryptionKey() {
  if (!cachedKey) cachedKey = loadOrCreateEncryptionKey();
  return cachedKey;
}

export function encryptSecret(plaintext) {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv(ALGO, encryptionKey(), iv);
  const ciphertext = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return { ciphertext, iv, tag };
}

export function encryptSecretForStorage(plaintext) {
  const { ciphertext, iv, tag } = encryptSecret(plaintext);
  return `v1:${iv.toString('hex')}:${tag.toString('hex')}:${ciphertext.toString('hex')}`;
}

export function decryptSecret(stored) {
  const parts = String(stored || '').split(':');
  if (parts.length !== 4 || parts[0] !== 'v1') throw new Error('unsupported secret encoding');
  const iv = Buffer.from(parts[1], 'hex');
  const tag = Buffer.from(parts[2], 'hex');
  const ciphertext = Buffer.from(parts[3], 'hex');
  const decipher = crypto.createDecipheriv(ALGO, encryptionKey(), iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString('utf8');
}

/* ---------- helpers ---------- */

export function maskSuffix(value) {
  const text = String(value ?? '');
  if (text.length < 4) return '****';
  return `••••••••${text.slice(-4)}`;
}

export function maskKeySuffix(value) {
  const text = String(value ?? '');
  if (text.length < 4) return null;
  return text.slice(-4);
}

export function timingSafeEqualString(a, b) {
  const left = Buffer.from(String(a ?? ''));
  const right = Buffer.from(String(b ?? ''));
  if (left.length !== right.length) return false;
  return crypto.timingSafeEqual(left, right);
}

export function randomId(prefix = 'id') {
  return `${prefix}_${crypto.randomBytes(18).toString('hex')}`;
}

export function nowIso() {
  return new Date().toISOString();
}
