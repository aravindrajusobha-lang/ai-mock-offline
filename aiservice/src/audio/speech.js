const OPENAI_SPEECH_URL = 'https://api.openai.com/v1/audio/speech';
const MAX_SPEECH_CHARACTERS = 4096;

export class SpeechServiceError extends Error {
  constructor(message, { status = 502, code = 'OPENAI_AUDIO_ERROR' } = {}) {
    super(message);
    this.name = 'SpeechServiceError';
    this.status = status;
    this.code = code;
  }
}

export async function synthesizeSpeech({
  text,
  apiKey = process.env.OPENAI_API_KEY,
  fetchImpl = fetch,
  timeoutMs = 30_000,
} = {}) {
  if (typeof text !== 'string' || !text.trim()) {
    throw new TypeError('Question text must be a non-empty string.');
  }
  const input = text.trim();
  if (input.length > MAX_SPEECH_CHARACTERS) {
    throw new RangeError(`Question text must not exceed ${MAX_SPEECH_CHARACTERS} characters.`);
  }
  if (typeof apiKey !== 'string' || !apiKey.trim()) {
    throw new SpeechServiceError('OpenAI audio is not configured on the server.', {
      status: 503,
      code: 'OPENAI_NOT_CONFIGURED',
    });
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetchImpl(OPENAI_SPEECH_URL, {
      method: 'POST',
      headers: {
        authorization: `Bearer ${apiKey}`,
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        model: 'gpt-4o-mini-tts',
        voice: 'alloy',
        input,
        response_format: 'mp3',
      }),
      signal: controller.signal,
    });
    if (!response.ok) {
      throw new SpeechServiceError(`OpenAI audio generation failed with HTTP ${response.status}.`);
    }

    const audio = Buffer.from(await response.arrayBuffer());
    if (!audio.length) {
      throw new SpeechServiceError('OpenAI returned an empty audio response.');
    }
    return audio;
  } catch (error) {
    if (error instanceof SpeechServiceError) throw error;
    if (error?.name === 'AbortError') {
      throw new SpeechServiceError('OpenAI audio generation timed out.', {
        status: 504,
        code: 'OPENAI_AUDIO_TIMEOUT',
      });
    }
    throw new SpeechServiceError('Unable to reach the OpenAI audio service.');
  } finally {
    clearTimeout(timer);
  }
}
