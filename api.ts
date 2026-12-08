/**
 * Central API configuration for LIFEGEN AI.
 *
 * ROOT CAUSE OF THE LOGIN 404 (Dec 2026):
 * The frontend hardcoded relative URLs like `/api/auth/login`, which only work
 * when the Node backend (`node server/index.js`) serves BOTH the frontend and
 * the API on the same origin. When only `dist/index.html` is served statically
 * (vite preview / static host) with no backend running, POST /api/auth/login
 * returns `404 Not Found` with an empty body, surfacing as "Request failed (404)".
 *
 * This module fixes that by:
 *  1. Resolving ONE configurable API base URL (env -> runtime -> same origin).
 *  2. Mapping every fetch through it, so a separately-deployed backend works.
 *  3. Turning network/404 failures into actionable error messages.
 */

declare global {
  interface Window {
    __LIFEGEN_API_URL?: string;
  }
}

function readEnv(name: string): string {
  try {
    const meta = import.meta as unknown as { env?: Record<string, string | undefined> };
    return (meta.env?.[name] || '').trim();
  } catch {
    return '';
  }
}

function readRuntimeOverride(): string {
  try {
    if (typeof window !== 'undefined' && window.__LIFEGEN_API_URL) {
      return String(window.__LIFEGEN_API_URL).trim();
    }
  } catch {
    /* ignore */
  }
  try {
    const stored = localStorage.getItem('lifegen_api_base_url') || '';
    return stored.trim();
  } catch {
    return '';
  }
}

/**
 * Resolved API base URL.
 * Priority: VITE_API_URL (or VITE_API_BASE_URL) > window.__LIFEGEN_API_URL >
 * localStorage `lifegen_api_base_url` > '' (same origin).
 */
export function getApiBaseUrl(): string {
  const fromEnv = readEnv('VITE_API_URL') || readEnv('VITE_API_BASE_URL');
  const fromRuntime = readRuntimeOverride();
  const raw = (fromEnv || fromRuntime || '').trim();
  if (!raw) return '';
  return raw.replace(/\/+$/, '');
}

/**
 * Default headers for every API request.
 * `ngrok-skip-browser-warning` tells ngrok-style tunnels to skip their HTML
 * interstitial page (it is ignored by direct connections), so JSON APIs keep
 * working when the backend is exposed through a tunnel.
 */
export function apiHeaders(extra: HeadersInit = {}): Record<string, string> {
  return {
    'Content-Type': 'application/json',
    'ngrok-skip-browser-warning': 'true',
    ...(extra as Record<string, string>),
  };
}

/** Build a full API URL from a `/api/...` path. */
export function apiUrl(path: string): string {
  const base = getApiBaseUrl();
  const clean = path.startsWith('/') ? path : `/${path}`;
  return `${base}${clean}`;
}

/** Where the browser thinks the backend lives (for diagnostics UI). */
export function getApiOriginLabel(): string {
  const base = getApiBaseUrl();
  if (!base) {
    try {
      return window.location.origin;
    } catch {
      return 'same origin';
    }
  }
  return base;
}

export function setApiBaseUrlOverride(url: string): void {
  try {
    if (!url.trim()) localStorage.removeItem('lifegen_api_base_url');
    else localStorage.setItem('lifegen_api_base_url', url.trim().replace(/\/+$/, ''));
  } catch {
    /* storage unavailable — ignore */
  }
}

export interface ApiErrorOptions {
  method?: string;
  path?: string;
}

function friendlyError(status: number, serverMessage: string, path: string): string {
  if (status === 404) {
    // 404 on an /api/* route almost always means "no backend at this origin".
    return (
      `Backend not found at ${getApiOriginLabel()}${path} (404). ` +
      `The API server is not running there. Start it with \`node server/index.js\`, ` +
      `or set VITE_API_URL to your deployed backend URL and rebuild.`
    );
  }
  if (serverMessage) return serverMessage;
  return `Request failed (${status})`;
}

export async function parseJsonSafe(response: Response): Promise<Record<string, unknown>> {
  const contentType = response.headers.get('content-type') || '';
  // Static hosts often answer /api/* with index.html (text/html) — treat as missing backend.
  if (!contentType.includes('application/json')) {
    try {
      await response.text();
    } catch {
      /* ignore */
    }
    return {};
  }
  try {
    return (await response.json()) as Record<string, unknown>;
  } catch {
    return {};
  }
}

/**
 * Fetch wrapper used by ALL authenticated services.
 * - Always sends cookies (`credentials: include`).
 * - Always targets the configured API base URL.
 * - Throws actionable errors (backend-down vs 404 vs server message).
 */
export async function apiFetch<T = Record<string, unknown>>(
  path: string,
  init: RequestInit = {},
): Promise<T> {
  const url = apiUrl(path);
  let response: Response;
  try {
    response = await fetch(url, {
      ...init,
      credentials: 'include',
      headers: apiHeaders(init.headers),
    });
  } catch {
    throw new Error(
      `Cannot reach the backend at ${getApiOriginLabel()}${path}. ` +
        `Is \`node server/index.js\` running? If your backend is deployed elsewhere, ` +
        `set VITE_API_URL to that URL and rebuild.`,
    );
  }
  const data = await parseJsonSafe(response);
  if (!response.ok) {
    const serverMessage =
      typeof data?.error === 'string' && data.error ? data.error : '';
    throw new Error(
      friendlyError(response.status, serverMessage, path),
      // preserve machine-readable code for callers that need it
    );
  }
  return data as T;
}

/** Lightweight backend reachability probe (never throws). */
export async function probeBackend(): Promise<{
  reachable: boolean;
  status: number | null;
  baseUrl: string;
}> {
  const baseUrl = getApiOriginLabel();
  try {
    const response = await fetch(apiUrl('/api/health'), {
      credentials: 'include',
      headers: { Accept: 'application/json', 'ngrok-skip-browser-warning': 'true' },
    });
    const contentType = response.headers.get('content-type') || '';
    // A static host answering /api/health with HTML = backend missing.
    if (!contentType.includes('application/json')) {
      return { reachable: false, status: response.status, baseUrl };
    }
    const data = (await response.json().catch(() => null)) as { ok?: boolean } | null;
    return { reachable: response.ok && data?.ok === true, status: response.status, baseUrl };
  } catch {
    return { reachable: false, status: null, baseUrl };
  }
}
