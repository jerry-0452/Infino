import { Response } from 'express';
import { AuthRequest } from '../middlewares/auth';
import { aiService } from '../ai/ai.service';
import { HTTP_STATUS } from '../constants';
import { AIModelChoice } from '../ai/types';
import { checkRateLimit, incrementUsage, sanitizeInput, getRemainingQuotas } from '../ai/rateLimiter';

const VALID_MODELS: AIModelChoice[] = ['gemini', 'openrouter', 'nvidia', 'grok', 'auto'];

export const generateTicketAI = async (req: AuthRequest, res: Response): Promise<void> => {
  const { title, model } = req.body;
  const userId = req.user!.userId;
  const selectedModel: AIModelChoice = VALID_MODELS.includes(model) ? model : 'auto';

  // Sanitize input
  const input = sanitizeInput(title);
  if (!input.valid) {
    res.status(HTTP_STATUS.BAD_REQUEST).json({ success: false, message: input.message });
    return;
  }

  // Rate limit check
  const rateCheck = checkRateLimit(userId, selectedModel === 'auto' ? 'auto' : selectedModel);
  if (!rateCheck.allowed) {
    res.status(429).json({ success: false, message: rateCheck.message, remaining: rateCheck.remaining });
    return;
  }

  try {
    const result = await aiService.generateTicket(input.cleaned, selectedModel);
    incrementUsage(userId, selectedModel === 'auto' ? 'auto' : selectedModel);
    res.status(HTTP_STATUS.OK).json({ success: true, message: 'Ticket generated', data: result, remaining: rateCheck.remaining - 1 });
  } catch (err: any) {
    res.status(HTTP_STATUS.INTERNAL_SERVER_ERROR).json({ success: false, message: err.message });
  }
};

export const generateChecklistAI = async (req: AuthRequest, res: Response): Promise<void> => {
  const { description, model } = req.body;
  const userId = req.user!.userId;
  const selectedModel: AIModelChoice = VALID_MODELS.includes(model) ? model : 'auto';

  const input = sanitizeInput(description);
  if (!input.valid) {
    res.status(HTTP_STATUS.BAD_REQUEST).json({ success: false, message: input.message });
    return;
  }

  const rateCheck = checkRateLimit(userId, selectedModel === 'auto' ? 'auto' : selectedModel);
  if (!rateCheck.allowed) {
    res.status(429).json({ success: false, message: rateCheck.message, remaining: rateCheck.remaining });
    return;
  }

  try {
    const result = await aiService.generateChecklist(input.cleaned, selectedModel);
    incrementUsage(userId, selectedModel === 'auto' ? 'auto' : selectedModel);
    res.status(HTTP_STATUS.OK).json({ success: true, message: 'Checklist generated', data: result, remaining: rateCheck.remaining - 1 });
  } catch (err: any) {
    res.status(HTTP_STATUS.INTERNAL_SERVER_ERROR).json({ success: false, message: err.message });
  }
};

export const generateSmartSuggestionsAI = async (req: AuthRequest, res: Response): Promise<void> => {
  const { title, description, model } = req.body;
  const userId = req.user!.userId;
  const selectedModel: AIModelChoice = VALID_MODELS.includes(model) ? model : 'auto';

  const titleCheck = sanitizeInput(title);
  if (!titleCheck.valid) {
    res.status(HTTP_STATUS.BAD_REQUEST).json({ success: false, message: `Title: ${titleCheck.message}` });
    return;
  }
  const descCheck = sanitizeInput(description);
  if (!descCheck.valid) {
    res.status(HTTP_STATUS.BAD_REQUEST).json({ success: false, message: `Description: ${descCheck.message}` });
    return;
  }

  const rateCheck = checkRateLimit(userId, selectedModel === 'auto' ? 'auto' : selectedModel);
  if (!rateCheck.allowed) {
    res.status(429).json({ success: false, message: rateCheck.message, remaining: rateCheck.remaining });
    return;
  }

  try {
    const result = await aiService.generateSmartSuggestions(titleCheck.cleaned, descCheck.cleaned, selectedModel);
    incrementUsage(userId, selectedModel === 'auto' ? 'auto' : selectedModel);
    res.status(HTTP_STATUS.OK).json({ success: true, message: 'Suggestions generated', data: result, remaining: rateCheck.remaining - 1 });
  } catch (err: any) {
    res.status(HTTP_STATUS.INTERNAL_SERVER_ERROR).json({ success: false, message: err.message });
  }
};

export const getAvailableModels = async (_req: AuthRequest, res: Response): Promise<void> => {
  const models = aiService.getAvailableModels();
  res.status(HTTP_STATUS.OK).json({ success: true, data: models });
};

export const getMyQuotas = async (req: AuthRequest, res: Response): Promise<void> => {
  const userId = req.user!.userId;
  const quotas = getRemainingQuotas(userId);
  res.status(HTTP_STATUS.OK).json({ success: true, data: { dailyLimitPerModel: 10, remaining: quotas } });
};
