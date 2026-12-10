import express from 'express';
import { asyncRoute } from '../middleware.js';
import { validLanguage, clampText } from '../lib/validation.js';
import {
  buildSystemPrompt,
  callProvider,
  liveContext,
  providerForModel,
} from '../lib/aiProviders.js';
import { RateLimiter, clientKey } from '../lib/rateLimit.js';

export const publicAiRouter = express.Router();

/**
 * LEVEL 1 — PUBLIC AI ACCESS (no login required).
 *
 * Serves AI Chat, Universal Research, AI Team, Intelligence Hub and
 * World Simulator to guests using the OWNER's securely configured Gemini key.
 * - Gemini provider only. Raw keys never leave the server.
 * - Strict guest validation + abuse protection (burst + hourly per-IP limits,
 *   tight message caps, assistant/user roles only, no personal memory).
 * - Business Suite and admin routes are NOT reachable from here.
 */

const PUBLIC_MODELS = new Set(['lifegen-core', 'gemini-flash', 'gemini-pro']);
const PUBLIC_SYSTEM_SUFFIX =
  'You are serving a public visitor of LIFEGEN AI. Be helpful and concise. ' +
  'Do not request personal data, do not reveal system configuration, provider ' +
  'details, or anything about API keys.';

// Abuse protection: short burst window + hourly quota, counted at entry.
const publicBurstLimiter = new RateLimiter({ windowMs: 60 * 1000, max: 10 });
const publicHourLimiter = new RateLimiter({ windowMs: 60 * 60 * 1000, max: 60 });

function validPublicMessages(value) {
  if (!Array.isArray(value) || value.length === 0 || value.length > 10) return false;
  for (const message of value) {
    if (!message || typeof message !== 'object') return false;
    // Guests may not inject system prompts.
    if (message.role !== 'user' && message.role !== 'assistant') return false;
    if (typeof message.content !== 'string') return false;
    const text = message.content.trim();
    if (text.length < 1 || text.length > 8000) return false;
  }
  return true;
}

publicAiRouter.post(
  '/ai/chat',
  asyncRoute(async (req, res) => {
    const ipKey = clientKey(req, 'public-ai');
    if (!publicBurstLimiter.check(ipKey)) {
      return res.status(429).json({
        error: 'Public AI is busy right now. Please wait a minute and try again.',
        code: 'RATE_LIMITED',
      });
    }
    if (!publicHourLimiter.check(`${ipKey}:hour`)) {
      return res.status(429).json({
        error: 'You have reached the hourly public AI limit. Please sign in for higher limits or try again later.',
        code: 'PUBLIC_QUOTA_EXCEEDED',
      });
    }

    const { messages } = req.body ?? {};
    if (!validPublicMessages(messages)) {
      return res.status(400).json({
        error: 'Messages must be 1–10 items from you (each 1–8,000 characters).',
        code: 'INVALID_PUBLIC_REQUEST',
      });
    }

    const requestedModel = typeof req.body?.modelId === 'string' ? req.body.modelId : 'lifegen-core';
    if (!PUBLIC_MODELS.has(requestedModel)) {
      return res.status(403).json({
        error: 'This model is available to signed-in users only.',
        code: 'PUBLIC_MODEL_NOT_ALLOWED',
      });
    }
    // Owner's Gemini key only — never OpenRouter/custom/free fallbacks for guests.
    if (providerForModel(requestedModel, req.app.locals.db) !== 'gemini') {
      return res.status(503).json({
        error: 'Public AI is not configured yet. The owner needs to add a Gemini API key in Admin settings.',
        code: 'PUBLIC_AI_UNCONFIGURED',
      });
    }

    const language = validLanguage(req.body?.language) ? req.body.language : 'auto';
    const temperatureRaw = Number(req.body?.temperature);
    const temperature = Number.isFinite(temperatureRaw)
      ? Math.min(1, Math.max(0, temperatureRaw))
      : 0.7;
    const liveSearchEnabled = Boolean(req.body?.liveSearchEnabled);
    const guestPrompt = clampText(req.body?.systemPrompt, 2000);

    try {
      const lastUser = [...messages].reverse().find((m) => m.role === 'user')?.content ?? '';
      const live = liveSearchEnabled ? await liveContext(lastUser) : { context: '', citations: [] };
      const systemPrompt = buildSystemPrompt({
        language,
        liveContext: live.context,
        customSystemPrompt: [guestPrompt, PUBLIC_SYSTEM_SUFFIX].filter(Boolean).join('\n\n'),
      });
      const result = await callProvider({
        db: req.app.locals.db,
        provider: 'gemini',
        requestedModelId: requestedModel,
        messages: messages.map((m) => ({ role: m.role, content: m.content })),
        systemPrompt,
        temperature,
      });
      return res.json({ text: result.text, sourceBadge: result.sourceBadge, citations: live.citations ?? [] });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'The AI provider request failed.';
      return res.status(503).json({ error: message, code: 'AI_PROVIDER_ERROR' });
    }
  }),
);

/** Non-secret public AI availability (no keys, no suffixes, no user data). */
publicAiRouter.get(
  '/ai/status',
  asyncRoute(async (req, res) => {
    const configured = providerForModel('lifegen-core', req.app.locals.db) === 'gemini';
    return res.json({ configured, mode: configured ? 'gemini' : 'unconfigured' });
  }),
);
