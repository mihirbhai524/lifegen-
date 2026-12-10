/**
 * LIFEGEN AI — focused authentication verification.
 *
 * Proves the exact failing flow from the bug report works end-to-end:
 *   POST /api/auth/register -> POST /api/auth/login -> GET /api/auth/me
 *   -> POST /api/auth/logout -> session invalid afterwards.
 *
 * Uses a temporary isolated SQLite database (nothing existing is touched).
 * Run: node scripts/verify-auth.mjs
 * Exit: 0 = all checks passed, 1 = any failure.
 */
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

const ROOT = path.resolve(new URL('..', import.meta.url).pathname);
const PORT = 4720 + Math.floor(Math.random() * 400);
const BASE = `http://127.0.0.1:${PORT}`;

let server = null;
let failures = 0;
let passes = 0;
const dataDir = mkdtempSync(path.join(tmpdir(), 'lifegen-verify-auth-'));

function ok(condition, label, detail = '') {
  if (condition) {
    passes += 1;
    console.log(`  PASS  ${label}`);
  } else {
    failures += 1;
    console.error(`  FAIL  ${label}${detail ? ` — ${detail}` : ''}`);
  }
}

async function req(pathname, { method = 'GET', body, cookie, timeout = 15000 } = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeout);
  try {
    const headers = { Accept: 'application/json' };
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    if (cookie) headers.Cookie = cookie;
    const res = await fetch(`${BASE}${pathname}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });
    const text = await res.text();
    let json = null;
    try { json = JSON.parse(text); } catch { /* non-JSON */ }
    const setCookies = Array.from(res.headers.getSetCookie?.() ?? []);
    return { status: res.status, text, json, setCookies };
  } finally {
    clearTimeout(timer);
  }
}

const sessionCookie = (setCookies) => {
  const c = setCookies.find((x) => x.startsWith('lifegen_session='));
  return c ? c.split(';')[0] : null;
};

async function start() {
  const env = {
    ...process.env,
    NODE_ENV: 'development',
    LIFEGEN_HOST: '127.0.0.1',
    LIFEGEN_PORT: String(PORT),
    LIFEGEN_DATA_DIR: dataDir,
    LIFEGEN_DB_PATH: path.join(dataDir, 'lifegen.db'),
    OWNER_SETUP_SECRET: '',
  };
  server = spawn(process.execPath, [path.join(ROOT, 'server', 'index.js')], { env, stdio: ['ignore', 'pipe', 'pipe'] });
  for (let i = 0; i < 60; i++) {
    try {
      const r = await fetch(`${BASE}/api/health`);
      if (r.ok) return;
    } catch { /* not up */ }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error('backend did not start in time');
}

async function stop() {
  if (!server) return;
  await new Promise((resolve) => {
    const t = setTimeout(resolve, 8000);
    server.once('exit', () => { clearTimeout(t); resolve(); });
    server.kill('SIGTERM');
  });
  server = null;
}

try {
  console.log(`\nLIFEGEN auth verification — backend: ${BASE}\n`);
  await start();

  const email = `verify${Date.now()}@example.com`;
  const password = 'verify-password-1';

  // 1. register
  const reg = await req('/api/auth/register', { method: 'POST', body: { name: 'Verify User', email, password } });
  ok(reg.status === 201, 'POST /api/auth/register -> 201', `got ${reg.status}: ${reg.text.slice(0, 160)}`);
  ok(reg.json?.user?.email === email, 'register returns the new user');
  ok(reg.json?.user?.role === 'USER', 'new account role is USER (never admin)');
  const regCookie = sessionCookie(reg.setCookies);
  ok(Boolean(regCookie), 'register sets lifegen_session cookie');
  ok(!/password|salt|password_hash|encrypted_secret/i.test(JSON.stringify(reg.json ?? {})), 'register response leaks no secrets');

  // 2. duplicate register -> 409 (proper status code)
  const dup = await req('/api/auth/register', { method: 'POST', body: { name: 'Dup', email, password } });
  ok(dup.status === 409, 'duplicate POST /api/auth/register -> 409', `got ${dup.status}`);

  // 3. login with wrong password -> 401 (password verification NOT bypassed)
  const bad = await req('/api/auth/login', { method: 'POST', body: { email, password: 'wrong-password-1' } });
  ok(bad.status === 401, 'POST /api/auth/login with wrong password -> 401', `got ${bad.status}`);

  // 4. login with correct password -> 200 (THE previously-404 endpoint)
  const login = await req('/api/auth/login', { method: 'POST', body: { email, password } });
  ok(login.status === 200, 'POST /api/auth/login -> 200', `got ${login.status}: ${login.text.slice(0, 200)}`);
  ok(login.json?.user?.email === email, 'login returns the authenticated user');
  const cookie = sessionCookie(login.setCookies);
  ok(Boolean(cookie), 'login sets lifegen_session cookie');

  // 5. persistent session: /me works with the cookie
  const me = await req('/api/auth/me', { cookie });
  ok(me.status === 200 && me.json?.user?.email === email, 'GET /api/auth/me -> 200 with session cookie', `got ${me.status}`);

  // 6. logout invalidates the session
  const logout = await req('/api/auth/logout', { method: 'POST', cookie });
  ok(logout.status === 200, 'POST /api/auth/logout -> 200', `got ${logout.status}`);
  const after = await req('/api/auth/me', { cookie });
  ok(after.status === 401, 'GET /api/auth/me after logout -> 401 (session invalid)', `got ${after.status}`);

  // 7. anonymous /me -> 401
  const anon = await req('/api/auth/me');
  ok(anon.status === 401, 'GET /api/auth/me without session -> 401', `got ${anon.status}`);

  await stop();
  console.log(`\nRESULT: ${passes} passed, ${failures} failed\n`);
  process.exitCode = failures ? 1 : 0;
} catch (error) {
  console.error('\nverification crashed:', error);
  process.exitCode = 1;
} finally {
  await stop().catch(() => {});
  try { if (existsSync(dataDir)) rmSync(dataDir, { recursive: true, force: true }); } catch { /* ignore */ }
}
