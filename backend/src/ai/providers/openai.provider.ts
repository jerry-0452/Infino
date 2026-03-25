import { AIProvider, ProviderConfig } from '../types';

export const openaiProvider: AIProvider = {
  name: 'OPENAI',
  generateContent: async (prompt: string, config?: ProviderConfig): Promise<string> => {
    const keysRaw = process.env.OPENAI_API_KEYS || '';
    const keys = keysRaw.split(',').map(k => k.trim()).filter(Boolean);
    
    if (keys.length === 0) throw new Error('OPENAI_API_KEYS not configured');

    let lastError = null;

    // Try each key in sequence until one works
    for (let i = 0; i < keys.length; i++) {
        const apiKey = keys[i];
        try {
            const controller = new AbortController();
            const timeoutId = setTimeout(() => controller.abort(), 12000);

            const response = await fetch('https://api.openai.com/v1/chat/completions', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${apiKey}`
                },
                body: JSON.stringify({
                    model: 'gpt-4o-mini',
                    messages: [{ role: 'user', content: prompt }],
                    temperature: config?.temperature ?? 0.3,
                    max_tokens: config?.maxTokens ?? 1024,
                    ...(config?.jsonMode ? { response_format: { type: 'json_object' } } : {})
                }),
                signal: controller.signal
            });

            clearTimeout(timeoutId);

            if (response.status === 401 || response.status === 403 || response.status === 429) {
                console.warn(`[AI] OPENAI key #${i+1} failed with status ${response.status}. Trying next key...`);
                lastError = new Error(`Key ${i+1} failed (${response.status})`);
                continue; // Try next key
            }

            if (!response.ok) {
                const text = await response.text();
                throw new Error(`OpenAI API Error ${response.status}: ${text}`);
            }

            const data = await response.json();
            return data.choices[0].message.content;
        } catch (e: any) {
            console.warn(`[AI] OPENAI key #${i+1} hit a network error: ${e.message}`);
            lastError = e;
            // On network error (timeout/abort), maybe don't immediately try the next key or do? 
            // In this context, let's try the next one.
            continue; 
        }
    }

    throw new Error(`All ${keys.length} OpenAI keys failed. Last error: ${lastError?.message}`);
  }
};
