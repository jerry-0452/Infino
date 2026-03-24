import { AIProvider, ProviderConfig } from '../types';

export const geminiProvider: AIProvider = {
  name: 'GEMINI',
  generateContent: async (prompt: string, config?: ProviderConfig): Promise<string> => {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) throw new Error('GEMINI_API_KEY not configured in environment');

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 12000);

    try {
      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${apiKey}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: {
              temperature: config?.temperature ?? 0.2,
              maxOutputTokens: config?.maxTokens ?? 1024,
              ...(config?.jsonMode ? { responseMimeType: 'application/json' } : {})
            }
          }),
          signal: controller.signal
        }
      );

      clearTimeout(timeoutId);
      if (!response.ok) throw new Error(`Gemini API error: ${response.status}`);

      const data = await response.json();
      return data.candidates[0].content.parts[0].text;
    } catch (e: any) {
      clearTimeout(timeoutId);
      throw new Error(`Gemini Failure: ${e.message}`);
    }
  }
};
