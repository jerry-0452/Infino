import api from './api';

export type AIModel = 'gemini' | 'grok' | 'openrouter' | 'nvidia' | 'auto';

export interface AIGenerateRequest {
  title?: string;
  description?: string;
  model?: AIModel;
}

export const generateTicket = (data: AIGenerateRequest) => api.post('/ai/generate-ticket', data);
export const generateChecklist = (data: AIGenerateRequest) => api.post('/ai/generate-checklist', data);
export const getSmartSuggestions = (data: AIGenerateRequest) => api.post('/ai/smart-suggestions', data);
export const getAIModels = () => api.get('/ai/models');
export const getAIQuotas = () => api.get('/ai/quotas');
