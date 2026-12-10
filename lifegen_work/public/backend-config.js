/**
 * LIFEGEN AI — runtime backend address.
 *
 * This file is served as a static asset (`/backend-config.js`) and loaded by
 * index.html BEFORE the app bundle. It lets a statically-hosted frontend point
 * at a separately deployed backend WITHOUT rebuilding.
 *
 * Priority used by src/services/api.ts:
 *   VITE_API_URL (build time) > window.__LIFEGEN_API_URL (this file) >
 *   localStorage `lifegen_api_base_url` > same origin.
 *
 * DEFAULT (recommended): leave the value empty. The app then uses same-origin
 * `/api/*`, which works when ONE server (`node server/index.js`) serves both
 * the frontend (dist/) and the API.
 *
 * SEPARATE DEPLOYMENT: set the public backend URL, e.g.
 *   window.__LIFEGEN_API_URL = "https://api.example.com";
 * and set FRONTEND_ORIGIN=https://your-frontend on the backend for CORS.
 */
window.__LIFEGEN_API_URL = "";
