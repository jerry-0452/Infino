export interface ProviderConfig {
  temperature?: number;
  maxTokens?: number;
  jsonMode?: boolean;
}

export interface AIProvider {
  name: string;
  generateContent: (prompt: string, config?: ProviderConfig) => Promise<string>;
}

export interface TicketGenerationResult {
  description: string;
  checklist: string[];
  priority: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
}

export interface SuggestionsResult {
  priority: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  tags: string[];
}

export type AIModelChoice = 'gemini' | 'openrouter' | 'nvidia' | 'grok' | 'auto';
