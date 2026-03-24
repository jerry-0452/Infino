import { AIProvider, ProviderConfig } from '../types';

export const openrouterProvider: AIProvider = {
  name: 'OPENROUTER',
  generateContent: async (prompt: string, config?: ProviderConfig): Promise<string> => {
    const apiKey = process.env.OPENROUTER_API_KEY;
    if (!apiKey) throw new Error('OPENROUTER_API_KEY not configured in environment');

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 10000);

    try {
      const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${apiKey}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          model: 'google/gemini-flash-1.5-8b',
          messages: [{ role: 'user', content: prompt }],
          temperature: config?.temperature ?? 0.7,
        }),
        signal: controller.signal
      });

      clearTimeout(timeoutId);
      if (!response.ok) throw new Error(`OpenRouter API error: ${response.status}`);

      const data = await response.json();
      return data.choices[0].message.content;
    } catch (e: any) {
      clearTimeout(timeoutId);
      throw new Error(`OpenRouter Failure: ${e.message}`);
    }
  }
};
