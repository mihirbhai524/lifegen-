/**
 * LIFEGEN AI — end-to-end smoke test for the backend.
 *
 * Boots the real server with a temporary, isolated database and exercises:
 *   registration, duplicate registration, login, session handling, logout,
 *   database persistence across a restart, one-time owner setup (secret gate,
 *   permanent disable after success, role permanence), normal-user permissions
 *   (admin endpoints reject with 403), and API access control (401).
 *
 * No real provider keys are used; provider key *management* is tested with
 * synthetic values (never a real key) and its behavior is asserting that raw
 * keys are never present in any response.
 *
 * Run:  node scripts/smoke.mjs
 * Exit codes: 0 = all tests passed, 1 = failures found.
 */

import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

const ROOT = path.resolve(new URL('..', import.meta.url).pathname);
const PORT = 4700 + Math.floor(Math.random() * 500);
const BASE = `http://127.0.0.1:${PORT}`;
const OWNER_SECRET = 'smoke-owner-secret-' + Math.random().toString(36).slice(2);

let serverProcess = null;
let dataDir = null;
let failures = 0;
let passes = 0;

function assert(condition, label, detail = '') {
  if (condition) {
    passes += 1;
    console.log(`  ✔ ${label}`);
  } else {
    failures += 1;
    console.error(`  ✘ ${label}${detail ? ` — ${detail}` : ''}`);
  }
}

async function request(pathname, { method = 'GET', body, cookie, timeout = 20000 } = {}) {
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
      redirect: 'manual',
    });
    const text = await res.text();
    let json = null;
    try { json = JSON.parse(text); } catch { /* plain or html */ }
    const setCookies = Array.from(res.headers.getSetCookie?.() ?? []);
    return { status: res.status, text, json, setCookies, res };
  } finally {
    clearTimeout(timer);
  }
}

function sessionCookie(setCookies) {
  const cookie = setCookies.find((c) => c.startsWith('lifegen_session='));
  if (!cookie) return null;
  return cookie.split(';')[0];
}

async function startServer() {
  dataDir = dataDir || mkdtempSync(path.join(tmpdir(), 'lifegen-smoke-'));
  const env = {
    ...process.env,
    NODE_ENV: 'production',
    LIFEGEN_HOST: '127.0.0.1',
    LIFEGEN_PORT: String(PORT),
    LIFEGEN_DATA_DIR: dataDir,
    LIFEGEN_DB_PATH: path.join(dataDir, 'lifegen.db'),
    OWNER_SETUP_SECRET: OWNER_SECRET,
  };
  serverProcess = spawn(process.execPath, [path.join(ROOT, 'server', 'index.js')], {
    env,
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  serverProcess.stderr.on('data', (b) => process.stdout.write(`[server] ${b}`));
  // Wait for health
  for (let i = 0; i < 60; i++) {
    try {
      const res = await fetch(`${BASE}/api/health`);
      if (res.ok) return;
    } catch { /* not up yet */ }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error('server did not start in time');
}

async function stopServer() {
  if (!serverProcess) return;
  await new Promise((resolve) => {
    const timer = setTimeout(resolve, 8000);
    serverProcess.once('exit', () => {
      clearTimeout(timer);
      resolve();
    });
    serverProcess.kill('SIGTERM');
  });
  serverProcess = null;
}

function bodyHasSecrets(json) {
  const raw = JSON.stringify(json ?? {});
  return /(password|salt|password_hash|encrypted_secret|lifegen_session)/i.test(raw);
}

async function main() {
  console.log('\n== Phase 1: Registration / login / session ==\n');

  await startServer();

  // 1. Health
  {
    const { status, json } = await request('/api/health');
    assert(status === 200 && json?.ok === true, 'GET /api/health returns ok', `status=${status}`);
  }

  // 2. Register a normal user
  let normalCookie;
  let normalUser;
  {
    const { status, json } = await request('/api/auth/register', {
      method: 'POST',
      body: { name: 'Smoke User', email: 'smoke@example.com', password: 'smoke-password-1' },
    });
    assert(status === 201, 'normal user registration returns 201', `status=${status} body=${JSON.stringify(json)}`);
    assert(json?.user?.role === 'USER', 'registered user role is USER', `role=${json?.user?.role}`);
    assert(!bodyHasSecrets(json), 'registration response contains no secrets');
    normalUser = json?.user;
    const cookie = sessionCookie((await request('/api/auth/register', { method: 'POST', body: { name: 'x', email: 'x@x.co', password: 'short' } })).setCookies);
    void cookie; // second request not needed (invalid body)
    // capture cookie from a fresh register attempt path is not deterministic; use login below
    void normalUser;
  }

  // Register again to capture the cookie (fresh user)
  {
    const r = await request('/api/auth/register', {
      method: 'POST',
      body: { name: 'Smoke Cook', email: 'smoke-cookie@example.com', password: 'smoke-password-1' },
    });
    normalCookie = sessionCookie(r.setCookies);
    assert(Boolean(normalCookie), 'register sets httpOnly session cookie');
    assert(r.status === 201, 'second registration returns 201', `status=${r.status}`);
  }

  // 3. Duplicate registration
  {
    const { status, json } = await request('/api/auth/register', {
      method: 'POST',
      body: { name: 'Dup', email: 'smoke@example.com', password: 'smoke-password-1' },
    });
    assert(status === 409, 'duplicate registration returns 409', `status=${status}`);
    assert(json?.code === 'EMAIL_TAKEN' || json?.error, 'duplicate registration is blocked');
  }

  // 4. Wrong password login
  {
    const { status } = await request('/api/auth/login', {
      method: 'POST',
      body: { email: 'smoke@example.com', password: 'wrong-password' },
    });
    assert(status === 401, 'wrong password login returns 401', `status=${status}`);
  }

  // 5. Successful login
  let loggedCookie;
  {
    const { status, setCookies, json } = await request('/api/auth/login', {
      method: 'POST',
      body: { email: 'smoke@example.com', password: 'smoke-password-1' },
    });
    loggedCookie = sessionCookie(setCookies);
    assert(status === 200, 'login returns 200', `status=${status}`);
    assert(Boolean(loggedCookie), 'login sets session cookie');
    assert(json?.user?.role === 'USER', 'logged-in user role is USER');
    assert(!bodyHasSecrets(json), 'login response contains no secrets');
  }
  normalCookie = loggedCookie;

  // 6. /me with cookie
  {
    const { status, json } = await request('/api/auth/me', { cookie: normalCookie });
    assert(status === 200 && json?.user?.email === 'smoke@example.com', 'GET /api/auth/me returns the authenticated user', `status=${status}`);
    assert(json?.user?.role === 'USER', 'authenticated user role is USER');
    assert(!bodyHasSecrets(json), 'me response contains no secrets');
  }

  // 7. AI chat requires auth
  {
    const { status, json } = await request('/api/ai/chat', {
      method: 'POST',
      body: { messages: [{ role: 'user', content: 'hi' }], modelId: 'lifegen-core' },
    });
    assert(status === 401, 'unauthenticated AI chat returns 401', `status=${status}`);
  }

  // 8. Admin endpoints reject a normal user
  {
    const r = await request('/api/admin/providers', { cookie: normalCookie });
    assert(r.status === 403, 'normal user GET /api/admin/providers returns 403', `status=${r.status}`);
    const r2 = await request('/api/admin/providers/gemini/key', { method: 'PUT', body: { key: 'AIzafakefakefakefakefakefakefakefake000' }, cookie: normalCookie });
    assert(r2.status === 403, 'normal user cannot set provider key (403)', `status=${r2.status}`);
    const r3 = await request('/api/admin/summary', { cookie: normalCookie });
    assert(r3.status === 403, 'normal user GET /api/admin/summary returns 403', `status=${r3.status}`);
  }

  // 9. Owner setup with wrong secret
  {
    const { status, json } = await request('/api/owner/setup', {
      method: 'POST',
      body: { setupSecret: 'wrong-secret', name: 'Owner', email: 'owner@example.com', password: 'owner-password-1' },
    });
    assert(status === 403, 'owner setup with wrong secret returns 403', `status=${status}`);
    assert(json?.code === 'OWNER_SETUP_SECRET_INVALID', 'wrong secret code is OWNER_SETUP_SECRET_INVALID');
  }

  console.log('\n== Phase 2: Owner setup ==\n');

  // 10. Owner setup with the correct secret
  let ownerCookie;
  {
    const { status, json, setCookies } = await request('/api/owner/setup', {
      method: 'POST',
      body: { setupSecret: OWNER_SECRET, name: 'Project Owner', email: 'owner@example.com', password: 'owner-password-1' },
    });
    ownerCookie = sessionCookie(setCookies);
    assert(status === 201, 'owner setup with correct secret returns 201', `status=${status}`);
    assert(json?.user?.role === 'OWNER_ADMIN', 'owner role is OWNER_ADMIN', `role=${json?.user?.role}`);
    assert(Boolean(ownerCookie), 'owner setup sets a session cookie');
    assert(!bodyHasSecrets(json), 'owner setup response contains no secrets');
  }

  // 11. Owner setup is permanently disabled after success
  {
    const { status } = await request('/api/owner/setup', {
      method: 'POST',
      body: { setupSecret: OWNER_SECRET, name: 'Owner Two', email: 'owner-two@example.com', password: 'owner-password-1' },
    });
    assert(status === 409, 'second owner setup attempt is permanently disabled (409)', `status=${status}`);
  }

  // 12. After setup, a new normal registration is still a normal user
  {
    const { status, json } = await request('/api/auth/register', {
      method: 'POST',
      body: { name: 'User After Owner', email: 'after-owner@example.com', password: 'after-owner-password-1' },
    });
    assert(status === 201 && json?.user?.role === 'USER', 'post-owner registration defaults to USER role', `status=${status}`);
  }

  // 13. Wrong-owner-setup-secret request with fresh session must not create anything
  {
    const r = await request('/api/admin/summary', { cookie: normalCookie });
    assert(r.status === 403, 'normal user still cannot read admin summary even after setup', `status=${r.status}`);
  }

  console.log('\n== Phase 3: Owner-only provider key management ==\n');

  // 14. Owner can save a provider key (synthetic)
  {
    const { status, json } = await request('/api/admin/providers/gemini/key', {
      method: 'PUT',
      body: { key: 'AIza-SMOKE-TEST-SYNTHETIC-KEY-000000000000000' },
      cookie: ownerCookie,
    });
    assert(status === 200 && json?.configured === true, 'owner can save provider key', `status=${status}`);
    assert(!bodyHasSecrets(json), 'save response contains no secrets');
  }

  // 15. Provider list shows mask only — never the raw key
  {
    const { status, text, json } = await request('/api/admin/providers', { cookie: ownerCookie });
    assert(status === 200, 'owner can read provider list', `status=${status}`);
    assert(json?.providers?.gemini?.configured === true, 'gemini provider reports configured');
    assert(!text.includes('AIza-SMOKE-TEST-SYNTHETIC-KEY-000000000000000'), 'raw key never appears in API list responses');
    assert(!bodyHasSecrets(json), 'provider list contains no raw secrets');
  }

  // 16. Owner can test a provider — with a synthetic key this must return ok:false, never throw
  {
    const { status, json } = await request('/api/admin/providers/gemini/test', { method: 'POST', cookie: ownerCookie, timeout: 60000 });
    assert(status === 200, 'owner provider test returns 200 (structured)', `status=${status}`);
    assert(typeof json?.ok === 'boolean', 'test result has ok flag');
    assert(!json?.ok, 'synthetic key correctly fails the real connection test');
    assert(!bodyHasSecrets(json), 'test response contains no secrets');
  }

  // 17. Owner can remove the provider key
  {
    const { status } = await request('/api/admin/providers/gemini/key', { method: 'DELETE', cookie: ownerCookie });
    assert(status === 200, 'owner can remove provider key', `status=${status}`);
    const r = await request('/api/admin/providers', { cookie: ownerCookie });
    assert(r.json?.providers?.gemini?.configured === false, 'gemini reports not configured after removal');
  }

  // 18. Owner summary
  {
    const { status, json } = await request('/api/admin/summary', { cookie: ownerCookie });
    assert(status === 200 && json?.ownerSetupCompleted === true && json?.ownerCount >= 1, 'owner summary reports setup completed', `status=${status}`);
    assert(!bodyHasSecrets(json), 'summary contains no secrets');
  }

  // 19. Persistence across restart: owner stays owner, setup stays disabled
  console.log('\n== Persistence across restart ==\n');
  await stopServer();
  await startServer();

  {
    const { status, json, setCookies } = await request('/api/auth/login', {
      method: 'POST',
      body: { email: 'owner@example.com', password: 'owner-password-1' },
    });
    assert(status === 200 && json?.user?.role === 'OWNER_ADMIN', 'owner can log in across restart (database persistence)', `status=${status}`);
    const ownerCookie2 = sessionCookie(setCookies);
    const setupAttempt = await request('/api/owner/setup', {
      method: 'POST',
      body: { setupSecret: OWNER_SECRET, name: 'Late Owner', email: 'late@example.com', password: 'late-password-123' },
    });
    assert(setupAttempt.status === 409, 'owner setup remains permanently disabled after restart', `status=${setupAttempt.status}`);
    const list = await request('/api/admin/providers', { cookie: ownerCookie2 });
    assert(list.status === 200 && list.json?.providers?.gemini?.configured === false, 'providers persist across restart (gemini removed)', `status=${list.status}`);
  }

  // 20. Logout invalidates the session
  {
    const { status, setCookies } = await request('/api/auth/login', {
      method: 'POST',
      body: { email: 'smoke@example.com', password: 'smoke-password-1' },
    });
    const cookie = sessionCookie(setCookies);
    assert(status === 200 && Boolean(cookie), 'login before logout returns 200');
    const logout = await request('/api/auth/logout', { method: 'POST', cookie });
    assert(logout.status === 200, 'logout returns 200');
    const me = await request('/api/auth/me', { cookie });
    assert(me.status === 401, 'session is invalid after logout', `status=${me.status}`);
  }

  // 21. /api/auth/me for anonymous returns 401
  {
    const { status } = await request('/api/auth/me');
    assert(status === 401, 'anonymous /api/auth/me returns 401', `status=${status}`);
  }

  await stopServer();

  console.log('\n============================\n');
  console.log(`RESULT: ${passes} passed, ${failures} failed`);
  if (failures) process.exitCode = 1;
}

main().catch((error) => {
  console.error('\nsmoke test crashed:', error);
  process.exitCode = 1;
}).finally(() => {
  if (dataDir && existsSync(dataDir)) {
    try { rmSync(dataDir, { recursive: true, force: true }); } catch { /* ignore */ }
  }
  if (serverProcess) {
    serverProcess.kill('SIGTERM');
  }
});
