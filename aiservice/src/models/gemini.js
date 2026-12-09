const DEFAULT_MODEL = 'gemini-2.5-flash';
const DEFAULT_ENDPOINT = 'https://generativelanguage.googleapis.com/v1beta/models';

function configuredModel(value = process.env.INTELLIMOCK_GEMINI_MODEL || DEFAULT_MODEL) {
  if (typeof value !== 'string' || !value.trim()) throw new TypeError('Choose a Gemini model name.');
  return value.trim();
}

export async function getGeminiModelStatus({
  apiKey = process.env.GEMINI_API_KEY,
  model,
} = {}) {
  const selectedModel = configuredModel(model);
  if (typeof apiKey !== 'string' || !apiKey.trim()) {
    return {
      available: false,
      provider: 'gemini',
      runner: 'google-gemini-api',
      models: [{ name: selectedModel }],
      reason: 'Gemini API key is not configured. Set GEMINI_API_KEY.',
    };
  }
  return {
    available: true,
    provider: 'gemini',
    runner: 'google-gemini-api',
    models: [{ name: selectedModel }],
  };
}

function toGeminiContents(messages) {
  if (!Array.isArray(messages) || messages.length === 0) {
    throw new TypeError('At least one chat message is required.');
  }

  const systemMessages = [];
  const contents = [];
  for (const message of messages) {
    if (!message || typeof message.content !== 'string' || !message.content.trim()) {
      throw new TypeError('Each chat message must have non-empty text content.');
    }
    if (message.role === 'system') {
      systemMessages.push(message.content);
    } else if (message.role === 'user' || message.role === 'assistant') {
      contents.push({
        role: message.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: message.content }],
      });
    } else {
      throw new TypeError('Chat message roles must be system, user, or assistant.');
    }
  }

  if (!contents.length) throw new TypeError('At least one user or assistant message is required.');
  return {
    ...(systemMessages.length ? { systemInstruction: { parts: [{ text: systemMessages.join('\n\n') }] } } : {}),
    contents,
  };
}

export async function generateWithGemini({
  model,
  apiKey = process.env.GEMINI_API_KEY,
  messages,
  fetchImpl = fetch,
  timeoutMs = 60_000,
  endpoint = DEFAULT_ENDPOINT,
} = {}) {
  const selectedModel = configuredModel(model);
  if (typeof apiKey !== 'string' || !apiKey.trim()) {
    throw new TypeError('Gemini API key is not configured. Set GEMINI_API_KEY.');
  }
  const body = toGeminiContents(messages);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetchImpl(
      `${endpoint}/${encodeURIComponent(selectedModel)}:generateContent`,
      {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-goog-api-key': apiKey.trim(),
        },
        body: JSON.stringify(body),
        signal: controller.signal,
      },
    );
    if (!response.ok) throw new Error(`Gemini API returned HTTP ${response.status}.`);
    const result = await response.json();
    const parts = result.candidates?.[0]?.content?.parts;
    const content = Array.isArray(parts)
      ? parts.map(part => part?.text)
      .filter(text => typeof text === 'string')
      .join('')
      : '';
    if (typeof content !== 'string' || !content.trim()) {
      throw new Error('Gemini returned an empty response.');
    }
    return { content, model: selectedModel, runner: 'google-gemini-api' };
  } finally {
    clearTimeout(timer);
  }
}
