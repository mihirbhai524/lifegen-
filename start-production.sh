#!/usr/bin/env bash
# LIFEGEN AI — production start: builds the frontend, then starts the BACKEND.
# The backend serves BOTH dist/ and /api/* on one origin (no auth 404s).
set -euo pipefail
cd "$(dirname "$0")"

echo "[lifegen] installing dependencies..."
npm ci

echo "[lifegen] building frontend (dist/)..."
npm run build

echo "[lifegen] starting backend (API + frontend)..."
echo "[lifegen] health: http://127.0.0.1:${LIFEGEN_PORT:-4173}/api/health"
exec node server/index.js
