# LIFEGEN AI — Deployment Guide (backend ATTACHED)

## Why login showed "backend not attached (404)"

The frontend called `POST /api/auth/login`, but the host served **only static
files** (`dist/index.html`, e.g. `vite preview` or a static host) with **no API
process running**. Static servers have no `/api/*` routes, so every auth call
returned 404.

**Fix:** deploy and start the backend (`node server/index.js`). It serves BOTH
the built frontend (`dist/`) and the API (`/api/*`) on **one origin**, so auth
can never 404. This repo now ships the wiring for that (below).

## Option A — Single server (RECOMMENDED, no 404 possible)

One process serves frontend + API on the same origin. No CORS needed.

```bash
npm ci
npm run build
node server/index.js
```

Or use the standard npm start command after building:

```bash
npm start
```

For a local one-command install + build + start workflow, use:

```bash
bash start-production.sh
```

Then open the printed address (default `http://127.0.0.1:4173`) and verify:

```bash
curl http://127.0.0.1:4173/api/health
# {"ok":true,"version":"1.0.0",...}
```

Environment (`cp .env.example .env`, never commit secrets):

| Variable | Purpose |
|---|---|
| `LIFEGEN_HOST` / `LIFEGEN_PORT` (`PORT`) | listen address (default `127.0.0.1:4173`; PaaS injects `PORT`) |
| `LIFEGEN_DB_PATH` / `LIFEGEN_DATA_DIR` | persistent SQLite location (default `server/data/lifegen.db`) — mount a volume/disk here |
| `OWNER_SETUP_SECRET` | one-time owner-claim secret (server refuses owner setup when unset — safe default) |
| `LIFEGEN_ENCRYPTION_KEY` | AES-256-GCM key for provider secrets (else auto-generated `0600` key file) |
| `NODE_ENV=production` | production cookies/security |
| `FRONTEND_ORIGIN` | only for Option B (cross-origin) |

## Option B — Split hosting (static frontend + separate backend)

1. Deploy the backend somewhere it stays running (Docker/VM/PaaS web service):
   `npm ci && npm run build && node server/index.js`, with a persistent disk
   mounted at `server/data`.
2. Set `FRONTEND_ORIGIN=https://your-frontend` on the backend (CORS allow-list
   for cookie sessions).
3. Point the static frontend at it — pick ONE (no rebuild needed for 2nd/3rd):
   - build-time: `VITE_API_URL=https://api.example.com npm run build`, or
   - runtime: edit `public/backend-config.js` before building:
     `window.__LIFEGEN_API_URL = "https://api.example.com";`
4. Verify from a browser console: `fetch("https://api.example.com/api/health")`.

## Platform shortcuts (all start the BACKEND, not a static server)

| Platform | What to set |
|---|---|
| Render/Railway/Heroku/Dokku | Uses `Procfile` → `web: node server/index.js`. Or set start command to `node server/index.js` with build `npm ci && npm run build` (`render.yaml` included). Attach a disk at `server/data`. |
| Docker | `docker compose up --build` (persists `lifegen-data` volume; healthcheck hits `/api/health`). |
| Any VM | `bash start-production.sh`, keep alive with systemd/PM2, persist `server/data`. |


## After deploy — smoke test (real endpoints)

```bash
node scripts/verify-auth.mjs          # register 201, login 200, me, logout (14 checks)
node scripts/smoke.mjs                # full suite incl. owner/admin (50 checks)
node scripts/verify-access-levels.mjs # public AI / business isolation / admin login (31 checks)
```

Expected: `GET /api/health → 200 {"ok":true,...}`,
`POST /api/auth/register → 201`, `POST /api/auth/login → 200` (wrong
password → 401, duplicate email → 409, unknown `/api/*` → JSON 404, never HTML).

## Access levels (three tiers, enforced on the backend)

1. **Public AI (no login)** — AI Chat, Universal Research (`research-assistant`),
   AI Team (`team-mode`), Intelligence Hub (`home`/`models`) and World Simulator
   work for guests via `POST /api/public/ai/chat`, served from the **owner's
   securely stored Gemini key**. Guests are limited to Gemini models, 10
   messages of ≤8,000 chars, no system-prompt injection, no personal memory —
   plus per-IP burst (10/min) and hourly (60/hr) limits. Configure it:
   - Sign in with the owner account (one-time setup → separate **Admin Login**),
     open Admin Dashboard → save a Gemini key → test it.
   - Until then, public AI honestly returns `503 PUBLIC_AI_UNCONFIGURED`.
2. **Business Suite (login required)** — Kisan Khata, Customers, Suppliers,
   Sales, Purchases, Payments, Inventory, Expenses live in SQLite, isolated per
   shop (`shops` + `shop_members`; every record carries `shop_id`, every route
   checks membership). A user's existing browser records migrate once into
   their first shop — nothing is deleted. Shop owners can grant access by email
   (`POST /api/business/shops/:id/members`, owner-only).
3. **Owner Admin (separate login)** — `POST /api/admin/login` verifies
   credentials **and** the `OWNER_ADMIN` role (business accounts get 403 and no
   session). All `/api/admin/*` routes re-check the role server-side on every
   request. Business users never see owner screens or keys.

Public AI can never reach business or admin data: those routers require a
session (`401` without one) and shop membership (`403` across shops).

## Security notes (unchanged behavior)

- Passwords: scrypt (`N=16384,r=8,p=1`, 64-byte key), per-user salt,
  `timingSafeEqual` verify — no plaintext anywhere.
- Sessions: random 32-byte tokens, only SHA-256 stored, httpOnly cookies.
- DB: SQLite file + WAL, migrations in `server/migrations/`, foreign keys on.
- CORS: same-origin by default; cross-origin only for `FRONTEND_ORIGIN` origins.
- No fake login, no localStorage auth, no mock API responses.
