import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import test from 'node:test';
import express from 'express';
import { createLiveInterviewRouter } from '../src/routes/liveInterview.js';
import { originGuard } from '../src/middleware/originGuard.js';

async function createTestServer(generate = async ({ messages }) => {
  if (messages[0].content.includes('Return ONLY valid JSON')) {
    return {
      content: JSON.stringify({
        overallScore: 8,
        strengths: ['Clear examples'],
        weaknesses: ['Add more detail'],
        nextSteps: ['Practice concise structure', 'Review fundamentals', 'Try another mock interview'],
      }),
    };
  }
  return { content: 'Feedback: Clear and relevant.\nTip: Add one concrete example.\nScore: 8/10.\nNext question: How would you test this?' };
}) {
  const app = express();
  app.set('config', { frontendUrl: 'http://localhost:5173' });
  app.use(express.json());
  app.use(originGuard);
  app.use('/api/interview', createLiveInterviewRouter({ generate }));
  const server = createServer(app);
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  return {
    server,
    baseUrl: `http://127.0.0.1:${address.port}/api/interview`,
  };
}

test('live interview supplies a built-in opening question for every practice domain', async t => {
  const expectedQuestions = [
    ['Coding Fundamentals', 'How do you break a programming problem into smaller, testable steps?'],
    ['Algorithms & DSA', 'How would you find a repeated value in a list, and what is the time complexity?'],
    ['Frontend Development', 'How would you make a form accessible to someone using only a keyboard?'],
    ['Backend Development', 'How would you validate incoming data before storing it through an API?'],
    ['System Design', 'What requirements would you clarify before designing a new service?'],
    ['Behavioral Interview', 'Tell me about a time you worked with a teammate who had a different approach.'],
    ['HR & Career', 'Please introduce yourself and highlight experience relevant to your next role.'],
  ];
  const prompts = [];
  const { server, baseUrl } = await createTestServer(async ({ messages }) => {
    prompts.push(messages[0].content);
    return { content: 'Welcome. Let us begin.' };
  });
  t.after(() => new Promise(resolve => server.close(resolve)));

  for (const [role, question] of expectedQuestions) {
    const response = await fetch(`${baseUrl}/chat`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        sessionId: `session-${role.toLowerCase().replace(/[^a-z]+/g, '-')}`,
        role,
        level: 'Fresher',
        mode: 'Technical',
        questionNumber: 1,
        messages: [],
      }),
    });
    assert.equal(response.status, 200);
    await response.text();
    assert.ok(prompts.at(-1).includes(question), `Expected a built-in question for ${role}`);
  }
});

test('live interview streams a scored final event and returns validated summary feedback', async t => {
  const { server, baseUrl } = await createTestServer();
  t.after(() => new Promise(resolve => server.close(resolve)));

  const openingResponse = await fetch(`${baseUrl}/chat`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      sessionId: 'session-test',
      role: 'Frontend Development',
      level: 'Fresher',
      mode: 'Technical',
      questionNumber: 1,
      messages: [],
    }),
  });
  assert.equal(openingResponse.status, 200);
  const openingStream = await openingResponse.text();
  assert.match(openingStream, /"type":"final","score":null,"questionNumber":1,"done":false/);

  const response = await fetch(`${baseUrl}/chat`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      sessionId: 'session-test',
      role: 'Frontend Development',
      level: 'Fresher',
      mode: 'Technical',
      questionNumber: 5,
      messages: [{ role: 'user', content: 'I would test the component with user events.' }],
    }),
  });
  assert.equal(response.status, 200);
  assert.match(response.headers.get('content-type'), /text\/event-stream/);
  const stream = await response.text();
  assert.match(stream, /"text":"Feedback:/);
  assert.match(stream, /"type":"final","score":8,"questionNumber":5,"done":true/);

  const summaryResponse = await fetch(`${baseUrl}/summary`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      sessionId: 'session-test',
      role: 'Frontend Development',
      level: 'Fresher',
      mode: 'Technical',
      messages: [{ role: 'user', content: 'I would test the component with user events.' }],
    }),
  });
  assert.equal(summaryResponse.status, 200);
  assert.deepEqual(await summaryResponse.json(), {
    overallScore: 8,
    strengths: ['Clear examples'],
    weaknesses: ['Add more detail'],
    nextSteps: ['Practice concise structure', 'Review fundamentals', 'Try another mock interview'],
  });
});

test('live interview rejects oversized answers and accepts configured frontend CORS preflight', async t => {
  const { server, baseUrl } = await createTestServer();
  t.after(() => new Promise(resolve => server.close(resolve)));

  const invalid = await fetch(`${baseUrl}/chat`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      sessionId: 'session-test',
      role: 'Frontend Development',
      level: 'Fresher',
      mode: 'Technical',
      questionNumber: 1,
      messages: [{ role: 'user', content: 'x'.repeat(1501) }],
    }),
  });
  assert.equal(invalid.status, 400);

  const preflight = await fetch(`${baseUrl}/chat`, {
    method: 'OPTIONS',
    headers: {
      Origin: 'http://localhost:5173',
      'Access-Control-Request-Method': 'POST',
    },
  });
  assert.equal(preflight.status, 204);
  assert.equal(preflight.headers.get('access-control-allow-origin'), 'http://localhost:5173');
});
