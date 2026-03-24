import { AIProvider, ProviderConfig } from '../types';

export const grokProvider: AIProvider = {
  name: 'GROK',
  generateContent: async (prompt: string, config?: ProviderConfig): Promise<string> => {
    const apiKey = process.env.GROK_API_KEY;
    if (!apiKey) throw new Error('GROK_API_KEY not configured in environment');

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 10000);

    try {
      const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${apiKey}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          model: 'llama-3.3-70b-versatile',
          messages: [{ role: 'user', content: prompt }],
          temperature: config?.temperature ?? 0.5,
          max_tokens: config?.maxTokens ?? 1024,
          ...(config?.jsonMode ? { response_format: { type: 'json_object' } } : {})
        }),
        signal: controller.signal
      });

      clearTimeout(timeoutId);
      if (!response.ok) throw new Error(`Grok API error: ${response.status}`);

      const data = await response.json();
      return data.choices[0].message.content;
    } catch (e: any) {
      clearTimeout(timeoutId);
      throw new Error(`Grok Failure: ${e.message}`);
    }
  }
};
