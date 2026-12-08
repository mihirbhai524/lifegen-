import type { AIStatus, Citation, ModelId } from '../types/lifegen';
import { apiFetch, apiHeaders, apiUrl, getApiOriginLabel } from './api';

/**
 * AI requests are routed through the secured backend. The browser never holds
 * provider API keys; the backend owns all provider configuration and secrets.
 * All URLs go through the central API helper (configurable backend address).
 *
 * ACCESS LEVELS:
 * - Signed-in users → /api/ai/chat (authenticated, personal memory allowed).
 * - Guests → transparent fallback to /api/public/ai/chat (owner's Gemini key,
 *   strict guest rate limits, no personal memory). Powers public AI Chat,
 *   Universal Research, AI Team, Intelligence Hub and World Simulator.
 */

export interface AskAIRequest {
  messages: Array<{ role: 'user' | 'assistant' | 'system'; content: string }>;
  modelId: ModelId;
  language: 'auto' | 'en' | 'hi' | 'hinglish';
  memory?: string;
  temperature?: number;
  liveSearchEnabled?: boolean;
  systemPrompt?: string;
}

export interface AskAIResult {
  text: string;
  sourceBadge: string;
  citations?: Citation[];
}

interface ChatResponse {
  text?: string;
  sourceBadge?: string;
  citations?: Citation[];
  error?: string;
}

function cannotReach(path: string): Error {
  return new Error(
    `Cannot reach the backend at ${getApiOriginLabel()}${path}. ` +
      `Start it with \`node server/index.js\`, or set VITE_API_URL to your deployed backend URL and rebuild.`,
  );
}

async function readChatResponse(response: Response, path: string): Promise<ChatResponse> {
  const contentType = response.headers.get('content-type') || '';
  const data: ChatResponse = contentType.includes('application/json')
    ? await response.json().catch(() => ({}))
    : {};
  if (!response.ok) {
    if (response.status === 403) throw new Error('You do not have access to this feature.');
    if (response.status === 404) {
      throw new Error(
        `Backend not found at ${getApiOriginLabel()}${path} (404). ` +
          `The API server is not running there. Start it with \`node server/index.js\`, ` +
          `or set VITE_API_URL to your deployed backend URL and rebuild.`,
      );
    }
    throw new Error(data?.error || `AI request failed (${response.status})`);
  }
  return data;
}

function toResult(data: ChatResponse): AskAIResult {
  return {
    text: String(data?.text ?? ''),
    sourceBadge: String(data?.sourceBadge ?? 'LIFEGEN AI'),
    citations: Array.isArray(data?.citations) ? data.citations : undefined,
  };
}

/** LEVEL 1 — public AI (no login). Uses the owner's Gemini key via backend. */
export async function askPublicAI(request: AskAIRequest): Promise<AskAIResult> {
  const path = '/api/public/ai/chat';
  let response: Response;
  try {
    response = await fetch(apiUrl(path), {
      method: 'POST',
      credentials: 'include',
      headers: apiHeaders(),
      body: JSON.stringify({
        messages: request.messages,
        modelId: request.modelId,
        language: request.language,
        temperature: request.temperature,
        liveSearchEnabled: Boolean(request.liveSearchEnabled),
        systemPrompt: request.systemPrompt,
      }),
    });
  } catch {
    throw cannotReach(path);
  }
  return toResult(await readChatResponse(response, path));
}

export async function askAI(request: AskAIRequest): Promise<AskAIResult> {
  const path = '/api/ai/chat';
  let response: Response;
  try {
    response = await fetch(apiUrl(path), {
      method: 'POST',
      credentials: 'include',
      headers: apiHeaders(),
      body: JSON.stringify({
        messages: request.messages,
        modelId: request.modelId,
        language: request.language,
        temperature: request.temperature,
        liveSearchEnabled: Boolean(request.liveSearchEnabled),
        systemPrompt: request.systemPrompt,
        memory: request.memory,
      }),
    });
  } catch {
    throw cannotReach(path);
  }
  if (response.status === 401) {
    // No (or expired) session → serve via public AI instead of failing.
    // Personal memory is never sent on the public path.
    return askPublicAI(request);
  }
  return toResult(await readChatResponse(response, path));
}

export async function fetchAIStatus(): Promise<AIStatus | null> {
  try {
    return await apiFetch<AIStatus>('/api/ai/status');
  } catch {
    try {
      const pub = await apiFetch<{ configured: boolean; mode: string }>('/api/public/ai/status');
      return {
        mode: pub.configured ? 'gemini' : 'free',
        configured: pub.configured,
        providers: [],
        role: 'USER',
      };
    } catch {
      return null;
    }
  }
}
