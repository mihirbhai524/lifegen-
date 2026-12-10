import express from 'express';
import { asyncRoute, requireAuth } from '../middleware.js';
import { validMessages, validLanguage, validModel, clampText } from '../lib/validation.js';
import { routeAIRequest, configuredProviders, providerStatus } from '../lib/aiProviders.js';
import { RateLimiter, clientKey } from '../lib/rateLimit.js';

export const aiRouter = express.Router();

const chatLimiter = new RateLimiter({ windowMs: 60 * 1000, max: 40 });

aiRouter.use(requireAuth);

aiRouter.post(
  '/chat',
  asyncRoute(async (req, res) => {
    const key = clientKey(req, `chat:${req.user.id}`);
    if (!chatLimiter.check(key)) {
      return res.status(429).json({ error: 'You are sending messages too quickly. Please pause for a moment.', code: 'RATE_LIMITED' });
    }
    const { messages, modelId } = req.body ?? {};
    const language = validLanguage(req.body?.language) ? req.body.language : 'auto';
    const liveSearchEnabled = Boolean(req.body?.liveSearchEnabled);
    const systemPrompt = clampText(req.body?.systemPrompt, 6000);
    const temperature = typeof req.body?.temperature === 'number' && req.body.temperature >= 0 && req.body.temperature <= 2 ? req.body.temperature : 0.7;

    if (!validMessages(messages)) {
      return res.status(400).json({ error: 'Messages must be a non-empty array of up to 40 items (each ≤ 60,000 characters).', code: 'INVALID_MESSAGES' });
    }
    const requestedModelId = validModel(modelId) ? modelId : 'lifegen-core';

    try {
      const result = await routeAIRequest({
        db: req.app.locals.db,
        modelId: requestedModelId,
        messages,
        language,
        liveSearchEnabled,
        customSystemPrompt: systemPrompt,
        temperature,
      });
      return res.json({ text: result.text, sourceBadge: result.sourceBadge, citations: result.citations ?? [] });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'The AI provider request failed.';
      return res.status(503).json({ error: message, code: 'AI_PROVIDER_ERROR' });
    }
  }),
);

/** Non-secret AI status for any authenticated user. */
aiRouter.get(
  '/status',
  asyncRoute(async (req, res) => {
    const configured = configuredProviders(req.app.locals.db);
    let mode = 'free';
    if (configured.includes('gemini')) mode = 'gemini';
    else if (configured.includes('openrouter')) mode = 'openrouter';
    else if (configured.includes('custom')) mode = 'custom';
    return res.json({
      mode,
      configured: configured.length > 0,
      providers: configured.map((provider) => ({ provider, configured: true, maskSuffix: providerStatus(req.app.locals.db, provider).maskSuffix ?? null })),
      role: req.user.role,
    });
  }),
);
