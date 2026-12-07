import { createServer as createHttpServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import {
  buildPerformanceReport,
  createFollowUp,
  evaluateAnswer,
  generateFeedback,
  generateQuestions,
  generateWithLocalModel,
  getModelStatus,
  parseNotes,
  prepareFromResume,
  selectNextQuestion,
  synthesizeSpeech,
} from './index.js';

const MAX_BODY_BYTES = 1_048_576;

async function readJson(request) {
  let body = '';
  for await (const chunk of request) {
    body += chunk;
    if (Buffer.byteLength(body) > MAX_BODY_BYTES) {
      const error = new RangeError('Request body exceeds the 1 MB limit.');
      error.status = 413;
      throw error;
    }
  }
  if (!body) return {};
  try {
    return JSON.parse(body);
  } catch {
    const error = new TypeError('Request body must contain valid JSON.');
    error.status = 400;
    throw error;
  }
}

async function route(method, path, body) {
  if (method === 'GET' && path === '/health') {
    return { status: 'ok', mode: 'offline-template', modelRunner: await getModelStatus() };
  }
  if (method === 'GET' && path === '/models') return getModelStatus();
  if (method !== 'POST') return null;

  switch (path) {
    case '/notes/parse': return parseNotes(body.text, { format: body.format ?? 'paste' });
    case '/questions/generate': return generateQuestions(body);
    case '/answers/evaluate': return evaluateAnswer(body);
    case '/feedback': return generateFeedback(body.evaluation, body.context);
    case '/interviews/next': return selectNextQuestion(body);
    case '/interviews/follow-up': return createFollowUp(body);
    case '/performance/report': return buildPerformanceReport(body.answers ?? []);
    case '/resume/prepare': return prepareFromResume(body);
    case '/audio/speech': return synthesizeSpeech({ text: body.text });
    case '/models/generate': return generateWithLocalModel(body);
    default: return null;
  }
}

export function createServer() {
  return createHttpServer(async (request, response) => {
    const pathname = new URL(request.url, 'http://localhost').pathname;
    try {
      const body = request.method === 'POST' ? await readJson(request) : {};
      const result = await route(request.method, pathname, body);
      if (Buffer.isBuffer(result)) {
        response.writeHead(200, { 'content-type': 'audio/mpeg' });
        response.end(result);
        return;
      }
      response.writeHead(result === null ? 404 : 200, { 'content-type': 'application/json; charset=utf-8' });
      response.end(JSON.stringify(result ?? { error: { code: 'NOT_FOUND', message: 'AI service route not found.' } }));
    } catch (error) {
      const status = error.status ?? (error instanceof RangeError ? 413 : error instanceof TypeError ? 400 : 500);
      response.writeHead(status, { 'content-type': 'application/json; charset=utf-8' });
      response.end(JSON.stringify({ error: { code: error.code ?? (status === 500 ? 'AI_SERVICE_ERROR' : 'INVALID_REQUEST'), message: error.message } }));
    }
  });
}

const port = Number(process.env.AI_SERVICE_PORT || 3939);
const host = process.env.AI_SERVICE_HOST || '127.0.0.1';
if (!Number.isInteger(port) || port < 0 || port > 65535) {
  throw new TypeError('AI_SERVICE_PORT must be an integer between 0 and 65535.');
}
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  createServer().listen(port, host, () => {
    console.log(`TalkReady AI service listening at http://${host}:${port}`);
  });
}
