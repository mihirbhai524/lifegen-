import { decryptSecret } from './crypto.js';
import { config } from '../config.js';

/**
 * Server-side AI providers. Raw keys live encrypted in the database and are
 * never exposed to the frontend. Each provider function takes a prepared
 * payload and returns the generated text.
 */

async function fetchWithTimeout(url, init, timeout = 60000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeout);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function responseError(response) {
  try {
    const data = await response.json();
    return data?.error?.message || data?.message || `Provider rejected request (${response.status})`;
  } catch {
    return `Provider rejected request (${response.status} ${response.statusText})`;
  }
}

/* ---------- provider calls ---------- */

async function callGemini({ apiKey, model, messages, systemPrompt, temperature }) {
  const contents = messages.map((message) => ({
    role: message.role === 'assistant' ? 'model' : 'user',
    parts: [{ text: message.content }],
  }));
  const response = await fetchWithTimeout(
    `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
      body: JSON.stringify({
        systemInstruction: systemPrompt ? { parts: [{ text: systemPrompt }] } : undefined,
        contents,
        generationConfig: { temperature, maxOutputTokens: 8192 },
      }),
    },
  );
  if (!response.ok) throw new Error(await responseError(response));
  const data = await response.json();
  const text = data?.candidates?.[0]?.content?.parts?.map((part) => part.text ?? '').join('').trim();
  if (!text) {
    const reason = data?.promptFeedback?.blockReason || data?.candidates?.[0]?.finishReason;
    throw new Error(reason ? `Gemini returned no text (${reason})` : 'Gemini returned an empty response');
  }
  return text;
}

async function callOpenAICompatible({ endpoint, apiKey, model, messages, temperature, extraHeaders = {} }) {
  const response = await fetchWithTimeout(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(apiKey ? { Authorization: `Bearer ${apiKey}` } : {}),
      ...extraHeaders,
    },
    body: JSON.stringify({ model, messages, temperature, stream: false }),
  });
  if (!response.ok) throw new Error(await responseError(response));
  const data = await response.json();
  const text = data?.choices?.[0]?.message?.content || data?.choices?.[0]?.text;
  if (!text?.trim()) throw new Error(data?.error?.message || 'The provider returned an empty response');
  return text.trim();
}

async function callOpenRouter({ apiKey, model, messages, temperature }) {
  return callOpenAICompatible({
    endpoint: 'https://openrouter.ai/api/v1/chat/completions',
    apiKey,
    model,
    messages,
    temperature,
    extraHeaders: { 'HTTP-Referer': 'https://lifegen-ai.local', 'X-Title': 'LIFEGEN AI' },
  });
}

async function callFreeAI(messages) {
  try {
    return await callOpenAICompatible({
      endpoint: 'https://text.pollinations.ai/openai',
      apiKey: '',
      model: 'openai',
      messages,
      temperature: 0.7,
    });
  } catch (primaryError) {
    const lastUser = [...messages].reverse().find((message) => message.role === 'user');
    if (!lastUser) throw primaryError;
    const prompt = encodeURIComponent(lastUser.content.slice(0, 5000));
    const response = await fetchWithTimeout(`https://text.pollinations.ai/${prompt}?model=openai`, {}, 60000);
    if (!response.ok) {
      throw new Error('Free AI is temporarily unavailable. Ask the project owner to configure a provider key in API Provider Settings.');
    }
    const text = await response.text();
    if (!text.trim()) throw new Error('Free AI returned an empty response. Please try again.');
    return text.trim();
  }
}

/* ---------- context / system prompt ---------- */

const LANGUAGE_INSTRUCTION = {
  auto: 'Reply in the same language as the user. For Hindi/Hinglish, sound natural and clear.',
  en: 'Reply in clear English.',
  hi: 'Reply in natural Hindi using Devanagari unless the user uses Roman script.',
  hinglish: 'Reply in natural, easy-to-read Hinglish.',
};

export async function liveContext(query) {
  try {
    const url = `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(query)}&srlimit=4&format=json&origin=*`;
    const response = await fetchWithTimeout(url, {}, 10000);
    if (!response.ok) return { context: '', citations: [] };
    const data = await response.json();
    const results = (data?.query?.search ?? []).slice(0, 4);
    if (!results.length) return { context: '', citations: [] };
    const citations = results.map((item) => ({
      title: item.title,
      url: `https://en.wikipedia.org/?curid=${item.pageid}`,
      snippet: item.snippet.replace(/<[^>]+>/g, ''),
    }));
    const context = citations.map((item, index) => `[${index + 1}] ${item.title}: ${item.snippet}`).join('\n');
    return { context, citations };
  } catch {
    return { context: '', citations: [] };
  }
}

export function buildSystemPrompt({ language, liveContext: context, customSystemPrompt }) {
  return [
    'You are LIFEGEN AI. Give accurate, well-structured answers. Use Markdown when useful. Never pretend to have performed actions you cannot perform. Distinguish verified facts from assumptions and clearly state uncertainty.',
    LANGUAGE_INSTRUCTION[language] || LANGUAGE_INSTRUCTION.auto,
    context ? `Optional live reference context (use only when relevant; cite source names; do not force it):\n${context}` : '',
    customSystemPrompt || '',
  ]
    .filter(Boolean)
    .join('\n\n');
}

/* ---------- secrets ---------- */

export function loadProviderSecret(db, provider) {
  const row = db.prepare('select encrypted_secret from provider_settings where provider = ?').get(provider);
  if (!row) return null;
  let plain;
  try {
    plain = decryptSecret(row.encrypted_secret);
  } catch (error) {
    throw new Error(`Stored secret for ${provider} could not be decrypted. Ask the owner to re-add the key.`);
  }
  if (provider === 'custom') {
    let parsed;
    try {
      parsed = JSON.parse(plain);
    } catch {
      throw new Error('Stored custom provider config is invalid.');
    }
    return { endpoint: parsed.endpoint || '', model: parsed.model || 'default', apiKey: parsed.apiKey || '' };
  }
  return { apiKey: plain, model: null };
}

export function configuredProviders(db) {
  return db.prepare('select provider from provider_settings').all().map((row) => row.provider);
}

export function providerStatus(db, provider) {
  const row = db
    .prepare('select mask_suffix, updated_at from provider_settings where provider = ?')
    .get(provider);
  if (!row) return { configured: false };
  return { configured: true, maskSuffix: row.mask_suffix, updatedAt: row.updated_at };
}

/* ---------- routing ---------- */

export function providerForModel(modelId, db) {
  const configured = configuredProviders(db);
  if (modelId === 'gemini-pro' || modelId === 'gemini-flash') {
    return configured.includes('gemini') ? 'gemini' : null;
  }
  if (modelId === 'openrouter-auto') {
    return configured.includes('openrouter') ? 'openrouter' : null;
  }
  for (const provider of ['gemini', 'openrouter', 'custom']) {
    if (configured.includes(provider)) return provider;
  }
  return null;
}

function geminiModel(modelId, storedModel) {
  if (storedModel && String(storedModel).trim()) return String(storedModel).trim();
  if (modelId === 'gemini-pro') return 'gemini-2.5-pro';
  return 'gemini-2.5-flash';
}

function openRouterModel(modelId, storedModel) {
  if (storedModel && String(storedModel).trim()) return String(storedModel).trim();
  return 'google/gemini-2.0-flash-001';
}

export async function callProvider({ db, provider, requestedModelId, messages, systemPrompt, temperature }) {
  const stored = loadProviderSecret(db, provider);
  if (!stored) return null;

  if (provider === 'gemini') {
    const model = geminiModel(requestedModelId, stored.model);
    const text = await callGemini({ apiKey: stored.apiKey, model, messages, systemPrompt, temperature });
    return { text, sourceBadge: `Gemini · ${model}` };
  }

  if (provider === 'openrouter') {
    const model = openRouterModel(requestedModelId, stored.model);
    const allMessages = [{ role: 'system', content: systemPrompt }, ...messages];
    const text = await callOpenRouter({ apiKey: stored.apiKey, model, messages: allMessages, temperature });
    return { text, sourceBadge: `OpenRouter · ${model}` };
  }

  if (provider === 'custom') {
    if (!stored.endpoint) throw new Error('Custom provider endpoint is not configured.');
    const allMessages = [{ role: 'system', content: systemPrompt }, ...messages];
    const text = await callOpenAICompatible({
      endpoint: stored.endpoint,
      apiKey: stored.apiKey,
      model: stored.model,
      messages: allMessages,
      temperature,
    });
    return { text, sourceBadge: 'Custom API' };
  }

  return null;
}

export async function testProvider({ db, provider }) {
  const stored = loadProviderSecret(db, provider);
  if (!stored) return { ok: false, detail: 'No secret configured.' };
  const probeMessages = [{ role: 'user', content: 'Reply with exactly: LIFEGEN connection successful' }];
  try {
    if (provider === 'gemini') {
      const text = await callGemini({
        apiKey: stored.apiKey,
        model: geminiModel('gemini-flash'),
        messages: probeMessages,
        systemPrompt: 'You are a connection health check. Reply briefly.',
        temperature: 0,
      });
      return { ok: true, detail: `Gemini responded (${text.slice(0, 40)}…)` };
    }
    if (provider === 'openrouter') {
      const text = await callOpenRouter({
        apiKey: stored.apiKey,
        model: openRouterModel('openrouter-auto'),
        messages: [{ role: 'system', content: 'You are a connection health check. Reply briefly.' }, ...probeMessages],
        temperature: 0,
      });
      return { ok: true, detail: `OpenRouter responded (${text.slice(0, 40)}…)` };
    }
    if (provider === 'custom') {
      if (!stored.endpoint) throw new Error('Custom provider endpoint is not configured.');
      const text = await callOpenAICompatible({
        endpoint: stored.endpoint,
        apiKey: stored.apiKey,
        model: stored.model,
        messages: [{ role: 'system', content: 'You are a connection health check. Reply briefly.' }, ...probeMessages],
        temperature: 0,
      });
      return { ok: true, detail: `Custom endpoint responded (${text.slice(0, 40)}…)` };
    }
    return { ok: false, detail: 'Unknown provider.' };
  } catch (error) {
    return { ok: false, detail: error.message };
  }
}

export async function routeAIRequest({ db, modelId, messages, language, liveSearchEnabled, customSystemPrompt, temperature }) {
  const lastUser = [...messages].reverse().find((m) => m.role === 'user')?.content ?? '';
  const live = liveSearchEnabled ? await liveContext(lastUser) : { context: '', citations: [] };
  const systemPrompt = buildSystemPrompt({ language, liveContext: live.context, customSystemPrompt });

  const provider = providerForModel(modelId, db);
  if (provider) {
    const response = await callProvider({ db, provider, requestedModelId: modelId, messages, systemPrompt, temperature });
    return { text: response.text, sourceBadge: response.sourceBadge, citations: live.citations };
  }

  if (modelId === 'gemini-pro' || modelId === 'gemini-flash') {
    throw new Error('Gemini is not configured on the server. Ask the project owner to add a Gemini key in API Provider Settings.');
  }
  if (modelId === 'openrouter-auto') {
    throw new Error('OpenRouter is not configured on the server. Ask the project owner to add an OpenRouter key in API Provider Settings.');
  }
  if (!config.freeAiEnabled) {
    throw new Error('No AI provider is configured on the server. Ask the project owner to configure provider keys in API Provider Settings.');
  }

  const text = await callFreeAI([{ role: 'system', content: systemPrompt }, ...messages]);
  return { text, sourceBadge: 'Free AI', citations: live.citations };
}
