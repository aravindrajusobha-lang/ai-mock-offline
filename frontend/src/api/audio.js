import { apiRequest } from './client.js';

export function generateQuestionAudio(text, { signal } = {}) {
  return apiRequest('/api/ai/audio/speech', {
    method: 'POST',
    body: { text },
    responseType: 'blob',
    signal,
  });
}
