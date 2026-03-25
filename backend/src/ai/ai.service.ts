import { TicketGenerationResult, SuggestionsResult, AIProvider, AIModelChoice } from './types';
import { geminiProvider } from './providers/gemini.provider';
import { openrouterProvider } from './providers/openrouter.provider';
import { nvidiaProvider } from './providers/nvidia.provider';
import { grokProvider } from './providers/grok.provider';
import { cerebrasProvider } from './providers/cerebras.provider';
import { openaiProvider } from './providers/openai.provider';

// Provider registry
const providerMap: Record<string, AIProvider> = {
  gemini: geminiProvider,
  openrouter: openrouterProvider,
  nvidia: nvidiaProvider,
  grok: grokProvider,
  cerebras: cerebrasProvider,
  openai: openaiProvider,
};

// Default fallback chains per task complexity
const COMPLEX_CHAIN: AIProvider[] = [geminiProvider, cerebrasProvider, grokProvider, openaiProvider, openrouterProvider, nvidiaProvider];
const MEDIUM_CHAIN: AIProvider[]  = [cerebrasProvider, grokProvider, geminiProvider, openaiProvider, openrouterProvider, nvidiaProvider];
const FAST_CHAIN: AIProvider[]    = [cerebrasProvider, grokProvider, nvidiaProvider, openaiProvider, openrouterProvider, geminiProvider];

class AIService {

  private getProviderChain(preferredModel: AIModelChoice, defaultChain: AIProvider[]): AIProvider[] {
    if (preferredModel === 'auto' || !preferredModel) return defaultChain;

    const selected = providerMap[preferredModel];
    if (!selected) return defaultChain;

    // Put the user's preferred model first, then the rest as fallbacks
    const others = defaultChain.filter(p => p.name !== selected.name);
    return [selected, ...others];
  }

  private async executeWithFallback(prompt: string, providers: AIProvider[], jsonMode = false): Promise<string> {
    let lastError = null;

    for (let i = 0; i < providers.length; i++) {
      const provider = providers[i];
      let attempt = 0;

      while (attempt < 2) {
        try {
          const startTime = Date.now();
          const result = await provider.generateContent(prompt, { jsonMode, temperature: 0.3 });
          const elapsed = Date.now() - startTime;

          // Clean markdown code fences from response
          let cleaned = result.trim();
          if (cleaned.startsWith('```')) {
            const lines = cleaned.split('\n');
            lines.shift();
            if (lines[lines.length - 1]?.startsWith('```')) lines.pop();
            cleaned = lines.join('\n');
          }

          if (jsonMode) {
            JSON.parse(cleaned); // Validate JSON
          }

          console.log(`[AI] ✓ ${provider.name} responded in ${elapsed}ms`);
          return cleaned;
        } catch (error: any) {
          lastError = error;
          attempt++;
          console.warn(`[AI] ✗ ${provider.name} attempt ${attempt}: ${error.message}`);
          await new Promise(r => setTimeout(r, 500));
        }
      }
    }

    throw new Error('All AI providers failed: ' + (lastError?.message || 'Unknown error'));
  }

  async generateTicket(title: string, model: AIModelChoice = 'auto'): Promise<TicketGenerationResult> {
    const prompt = `Generate a structured JSON output for a project management ticket.
Title: "${title}"

Return ONLY this JSON schema, nothing else:
{
  "description": "A short, concise, actionable description",
  "checklist": ["Step 1", "Step 2", "Step 3", "Step 4", "Step 5"],
  "priority": "LOW" | "MEDIUM" | "HIGH" | "CRITICAL"
}`;

    const chain = this.getProviderChain(model, COMPLEX_CHAIN);
    const result = await this.executeWithFallback(prompt, chain, true);
    return JSON.parse(result);
  }

  async generateChecklist(description: string, model: AIModelChoice = 'auto'): Promise<string[]> {
    const prompt = `Generate a JSON array of 4-7 actionable checklist items for this task:
"${description}"

Return ONLY a valid JSON string array, nothing else.`;

    const chain = this.getProviderChain(model, MEDIUM_CHAIN);
    const result = await this.executeWithFallback(prompt, chain, true);
    return JSON.parse(result);
  }

  async generateSmartSuggestions(title: string, description: string, model: AIModelChoice = 'auto'): Promise<SuggestionsResult> {
    const prompt = `Analyze this ticket and suggest priority and tags.
Title: "${title}"
Description: "${description}"

Return ONLY this JSON:
{
  "priority": "LOW" | "MEDIUM" | "HIGH" | "CRITICAL",
  "tags": ["tag1", "tag2", "tag3"]
}`;

    const chain = this.getProviderChain(model, FAST_CHAIN);
    const result = await this.executeWithFallback(prompt, chain, true);
    return JSON.parse(result);
  }

  getAvailableModels(): { id: string; name: string; description: string }[] {
    return [
      { id: 'auto',       name: 'Auto (Smart Routing)',  description: 'Automatically picks the best provider based on task complexity' },
      { id: 'gemini',     name: 'Google Gemini',         description: 'Best for complex structured generation' },
      { id: 'grok',       name: 'Grok (Groq)',           description: 'Ultra-fast inference with Llama 3.3' },
      { id: 'openrouter', name: 'OpenRouter',            description: 'Multi-model gateway with broad compatibility' },
      { id: 'cerebras',   name: 'Cerebras (Llama 3)',    description: 'Ultra-fast inference with dedicated hardware' },
      { id: 'openai',     name: 'OpenAI (Multi-Key)',    description: 'Global fallback using GPT-4o-mini' },
      { id: 'nvidia',     name: 'NVIDIA NIM',            description: 'Enterprise-grade Llama 3 inference' },
    ];
  }
}

export const aiService = new AIService();
