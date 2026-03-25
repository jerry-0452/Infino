import { AIProvider, ProviderConfig } from '../types';

export const cerebrasProvider: AIProvider = {
  name: 'CEREBRAS',
  generateContent: async (prompt: string, config?: ProviderConfig): Promise<string> => {
    const apiKey = process.env.CEREBRAS_API_KEY;
    if (!apiKey) throw new Error('CEREBRAS_API_KEY not configured in environment');

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 10000);

    try {
      const response = await fetch('https://api.cerebras.ai/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${apiKey}`
        },
        body: JSON.stringify({
          model: 'llama3.1-70b',
          messages: [{ role: 'user', content: prompt }],
          temperature: config?.temperature ?? 0.2,
          max_tokens: config?.maxTokens ?? 1024,
          response_format: config?.jsonMode ? { type: 'json_object' } : undefined
        }),
        signal: controller.signal
      });

      clearTimeout(timeoutId);
      if (!response.ok) {
        const err = await response.text();
        throw new Error(`Cerebras API error: ${response.status} - ${err}`);
      }

      const data = await response.json();
      return data.choices[0].message.content;
    } catch (e: any) {
      clearTimeout(timeoutId);
      throw new Error(`Cerebras Failure: ${e.message}`);
    }
  }
};
