# LIFEGEN AI

A private AI workspace (chat, coding, learning, research, business management) built on a **real, secure backend**.

## Stack

- **Frontend**: React 19 + Vite + Tailwind CSS (single-file build in `dist/index.html`)
- **Backend**: Node.js + Express (`server/`), SQLite (`better-sqlite3`) with versioned migrations
- **Auth**: scrypt password hashing, server-side sessions, httpOnly cookies
- **Owner setup**: one-time, server-side secret gate, permanently disabled after success
- **Provider keys**: stored ONLY in the server database, encrypted with AES-256-GCM — never sent to the browser

## Quick start

```bash
npm install
npm run build          # builds dist/ (index.html, sw.js, manifest, icons)
node server/index.js   # starts the secure backend on 127.0.0.1:4173
```

Open `http://127.0.0.1:4173`.

> Run the tests (registration, login, logout, persistence, owner setup, permissions, API access):
>
> ```bash
> node scripts/smoke.mjs
> ```

## One-time owner setup

The owner is provisioned ONCE, through a server-side secret. This is not a public registration flow.

1. Set `OWNER_SETUP_SECRET` in the server environment (choose a long random value, e.g. `openssl rand -hex 32`).
2. From the server console you will see it logged (never leaked to the browser).
3. Trigger the setup via `POST /api/owner/setup` (or from the owner UI once the frontend exposes it):
4. The setup is **permanently disabled** after one successful completion — every later attempt returns `409`.

Existing normal users always receive the `USER` role. There is no code path that lets a normal user become an owner.

## Environment variables

| Variable | Required | Description |
|---|---|---|
| `OWNER_SETUP_SECRET` | for owner setup | One-time setup secret for the very first OWNER_ADMIN. Server refuses setup when unset. |
| `LIFEGEN_ENCRYPTION_KEY` | optional | 64-char hex or base64 (≥ 32 bytes) used to AES-256-GCM encrypt stored provider secrets. If unset, a generated key is written to `server/data/.encryption.key` (mode `0600`). |
| `LIFEGEN_HOST` | optional | Listen host (default `127.0.0.1`). |
| `LIFEGEN_PORT` | optional | Listen port (default `4173`). |
| `LIFEGEN_DB_PATH` | optional | SQLite file path (default `server/data/lifegen.db`). |
| `LIFEGEN_DATA_DIR` | optional | Data directory (default `server/data`). |
| `NODE_ENV` | optional | `production` enables `Secure` cookies (only when behind an HTTPS proxy; set `X-Forwarded-Proto` accordingly or allow HTTP in dev). |
| `SESSION_TTL_DAYS` | optional | Session lifetime in days (default 7). |
| `LIFEGEN_FREE_AI` | optional | `false` disables the no-key free AI fallback (default `true`). |

## How the security works

### Authentication (Phase 1)
- Passwords are hashed with **scrypt** (N=16384) and stored as `scrypt:N:r:p:salt:hash`. The browser never sees passwords or hashes.
- Sessions are random tokens; only `SHA-256(token)` is stored (with an expiry). The plaintext token lives in an httpOnly cookie (`SameSite=lax`, `Path=/`, optional `Secure`).
- Registration always creates `USER`. No role assignment exists in the registration endpoint, so no user can self-promote.
- Admin endpoints are re-checked server-side on every request: the role comes from the authenticated session row in the database, never from the browser.

### Owner setup (Phase 2)
- The owner is created ONLY through `POST /api/owner/setup` with the server's one-time secret.
- The completion is written atomically (`users` + `owner_setup_state` in one transaction). After success the endpoint refuses (permanently) with `409`.
- The owner role is a database column — never any frontend variable, email, or localStorage flag.

### Provider keys (Phase 3)
- Keys are stored in `provider_settings` encrypted with AES-256-GCM (IV random per write, auth tag verified on read).
- API responses never include raw keys — only masked suffixes and timestamps.
- Public AI requests go through `POST /api/ai/chat` behind `requireAuth`; the server reads the stored keys and performs the provider call.
- Normal users can never reach `/api/admin/*` (403) and do not see the Admin Dashboard.
- Rate limiting applies to registration, login, owner setup and AI chat.

### Local data (unchanged, client-side)
Chats, tasks, business records, XP and history are kept in the browser's `localStorage` (non-secret workspace preferences/data). Clearing/export via Settings still works.

## Testing (Phase 4)

```bash
node scripts/smoke.mjs
```

Runs a real server on a temporary database and asserts: registration, duplicate registration, login, session cookies, logout, database persistence across restart, owner setup gating + permanence, owner role, normal-user permissions (403 on admin endpoints), provider key save/list/test/remove, and that no secrets ever appear in responses.

## API surface

| Endpoint | Auth | Purpose |
|---|---|---|
| `GET /api/health` | public | Server health |
| `POST /api/auth/register` | public | Create USER account |
| `POST /api/auth/login` | public | Sign in (sets session cookie) |
| `POST /api/auth/logout` | cookie | Invalidate session |
| `GET /api/auth/me` | user | Current user profile (role from server) |
| `POST /api/auth/change-password` | user | Change password |
| `POST /api/owner/setup` | secret-protected | One-time OWNER_ADMIN provisioning (public endpoint, secret-gated) |
| `GET /api/owner/status` | public | Reports setup completion (no secrets) |
| `POST /api/ai/chat` | user | AI completion via the secured backend |
| `GET /api/ai/status` | user | AI mode + configured providers (no keys) |
| `GET /api/admin/providers` | owner | Masked provider status |
| `PUT /api/admin/providers/:provider/key` | owner | Save/replace a provider key |
| `DELETE /api/admin/providers/:provider/key` | owner | Remove a provider key |
| `POST /api/admin/providers/:provider/test` | owner | Live connection test |
| `GET /api/admin/summary` | owner | User/owner/session counts |

## Deployment notes

- This server is **self-contained**: one Node process, one SQLite file, one static `dist/` directory. No external database or service is required.
- **External setup required**: none for core functionality. Free AI works out of the box. Configured providers (Gemini/OpenRouter/Custom) require the owner to enter keys through the Admin Dashboard. Email-based password reset is **not configured**; it is documented as disabled and can only be enabled by wiring an email provider into the server.
- For production: set strong `LIFEGEN_ENCRYPTION_KEY` and `OWNER_SETUP_SECRET` values, run `NODE_ENV=production` behind an HTTPS-terminating proxy, and reverse-proxy to the server.
- The frontend (`dist/`) is served by the backend — no separate static host is required.
- Known limits: sessions are not revocable by other endpoints; there is no email provider; the `free` AI fallback makes requests to a third-party free service when no provider is configured; static caching is `1h`.
