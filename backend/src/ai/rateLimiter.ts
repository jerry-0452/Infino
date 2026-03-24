// Simple in-memory rate limiter for AI endpoints
// Resets daily. For production, move to Redis or MongoDB.

interface RateEntry {
  count: number;
  resetAt: number; // timestamp
}

// Key format: "userId:model" -> RateEntry
const rateLimits = new Map<string, RateEntry>();

const DAILY_LIMIT_PER_MODEL = 10;
const MAX_TEXT_LENGTH = 1000; // max characters for any text input

function getStartOfDay(): number {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
}

function getEndOfDay(): number {
  return getStartOfDay() + 24 * 60 * 60 * 1000;
}

export function checkRateLimit(userId: string, model: string): { allowed: boolean; remaining: number; message?: string } {
  const key = `${userId}:${model}`;
  const now = Date.now();
  
  let entry = rateLimits.get(key);
  
  // Reset if expired (new day)
  if (!entry || now >= entry.resetAt) {
    entry = { count: 0, resetAt: getEndOfDay() };
    rateLimits.set(key, entry);
  }

  if (entry.count >= DAILY_LIMIT_PER_MODEL) {
    return { 
      allowed: false, 
      remaining: 0, 
      message: `Daily limit reached for ${model}. You can use ${DAILY_LIMIT_PER_MODEL} requests per model per day. Resets at midnight.` 
    };
  }

  return { allowed: true, remaining: DAILY_LIMIT_PER_MODEL - entry.count };
}

export function incrementUsage(userId: string, model: string): void {
  const key = `${userId}:${model}`;
  const entry = rateLimits.get(key);
  if (entry) {
    entry.count++;
  }
}

export function sanitizeInput(text: string | undefined): { valid: boolean; cleaned: string; message?: string } {
  if (!text || typeof text !== 'string') {
    return { valid: false, cleaned: '', message: 'Input text is required.' };
  }

  const cleaned = text.trim();

  if (cleaned.length === 0) {
    return { valid: false, cleaned: '', message: 'Input cannot be empty.' };
  }

  if (cleaned.length > MAX_TEXT_LENGTH) {
    return { valid: false, cleaned: '', message: `Input too long. Maximum ${MAX_TEXT_LENGTH} characters allowed. You sent ${cleaned.length}.` };
  }

  return { valid: true, cleaned };
}

export function getRemainingQuotas(userId: string): Record<string, number> {
  const models = ['gemini', 'openrouter', 'nvidia', 'grok'];
  const now = Date.now();
  const result: Record<string, number> = {};

  for (const model of models) {
    const key = `${userId}:${model}`;
    const entry = rateLimits.get(key);
    if (!entry || now >= entry.resetAt) {
      result[model] = DAILY_LIMIT_PER_MODEL;
    } else {
      result[model] = Math.max(0, DAILY_LIMIT_PER_MODEL - entry.count);
    }
  }

  return result;
}
