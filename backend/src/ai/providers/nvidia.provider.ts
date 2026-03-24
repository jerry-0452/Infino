import { AIProvider, ProviderConfig } from '../types';

export const nvidiaProvider: AIProvider = {
  name: 'NVIDIA',
  generateContent: async (prompt: string, config?: ProviderConfig): Promise<string> => {
    const apiKey = process.env.NVIDIA_API_KEY;
    if (!apiKey) throw new Error('NVIDIA_API_KEY not configured in environment');

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 8000);

    try {
      const response = await fetch('https://integrate.api.nvidia.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${apiKey}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          model: 'meta/llama3-70b-instruct',
          messages: [{ role: 'user', content: prompt }],
          temperature: config?.temperature ?? 0.7,
          max_tokens: config?.maxTokens ?? 1024,
        }),
        signal: controller.signal
      });

      clearTimeout(timeoutId);
      if (!response.ok) throw new Error(`NVIDIA API error: ${response.status}`);

      const data = await response.json();
      return data.choices[0].message.content;
    } catch (e: any) {
      clearTimeout(timeoutId);
      throw new Error(`NVIDIA Failure: ${e.message}`);
    }
  }
};
