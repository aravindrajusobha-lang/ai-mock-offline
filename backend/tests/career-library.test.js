import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import express from 'express';
import Database from 'better-sqlite3';
import { domains, commonInterviewModules } from '../src/data/careerLibrarySeed.js';
import { createCareerLibraryRouter } from '../src/routes/careerLibrary.js';
import { IndustryDomain, JobRole, InterviewBook, InterviewQuestion, InterviewSession, InterviewReport } from '../src/models/careerLibrary.js';
import { createApp } from '../src/app.js';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { createCareerInterviewsRouter } from '../src/routes/careerInterviews.js';
import { errorHandler } from '../src/middleware/errors.js';

const migrationPath = fileURLToPath(new URL('../migrations/001_init.sql', import.meta.url));

test('career library seed defines ten domains, fifty unique roles, and reusable common modules', () => {
  const roles = domains.flatMap(domain => domain.roles.map(([roleName]) => roleName));
  assert.equal(domains.length, 10);
  assert.ok(domains.every(domain => domain.roles.length === 5));
  assert.equal(roles.length, 50);
  assert.equal(new Set(roles).size, 50);
  assert.equal(commonInterviewModules.length, 6);
  assert.equal(new Set(commonInterviewModules.map(module => module.slug)).size, 6);
});

test('career library schemas validate document relationships and pagination indexes', async () => {
  const domainId = '507f1f77bcf86cd799439011';
  const domain = new IndustryDomain({ name: 'Software Development', slug: 'software-development' });
  const role = new JobRole({
    domainId,
    roleName: 'Backend Developer',
    slug: 'backend-developer',
    requiredSkills: ['API design'],
  });
  const question = new InterviewQuestion({
    jobRoleId: domainId,
    question: 'How would you design a reliable API?',
    questionType: 'technical',
    difficulty: 'intermediate',
    expectedAnswer: 'Define the contract, validate input, and handle failures.',
    evaluationCriteria: ['Defines a clear contract', 'Explains validation and failure handling'],
  });
  await domain.validate();
  await role.validate();
  await question.validate();
  assert.ok(InterviewBook.schema.indexes().some(([index]) => index.jobRoleId === 1));
  assert.ok(InterviewQuestion.schema.indexes().some(([index]) => index.jobRoleId === 1 && index.chapterId === 1));
  assert.ok(InterviewSession.schema.indexes().some(([index]) => index.userId === 1 && index.startedAt === -1));
  assert.ok(InterviewReport.schema.indexes().some(([index]) => index.sessionId === 1));
});

test('career library routes return an explicit unavailable response without MongoDB', async t => {
  const app = express();
  app.use('/api', createCareerLibraryRouter({ mongoConnected: () => false }));
  const server = createServer(app);
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  t.after(() => new Promise(resolve => server.close(resolve)));
  const { port } = server.address();

  const response = await fetch(`http://127.0.0.1:${port}/api/domains`);
  assert.equal(response.status, 503);
  assert.equal((await response.json()).error.code, 'CAREER_LIBRARY_UNAVAILABLE');
});

test('optional Mongo routes do not block existing SQLite API routes', async t => {
  const db = new Database(':memory:');
  db.exec(await readFile(migrationPath, 'utf8'));
  const app = createApp({
    db,
    config: { frontendUrl: 'http://localhost:5173', jwtSecret: '', allowLan: false },
  });
  const server = createServer(app);
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  t.after(async () => {
    await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
    db.close();
  });
  const { port } = server.address();

  const health = await fetch(`http://127.0.0.1:${port}/api/health`);
  assert.equal(health.status, 200);
  const oldInterview = await fetch(`http://127.0.0.1:${port}/api/interviews/12`);
  assert.equal(oldInterview.status, 401);
  const domainsResponse = await fetch(`http://127.0.0.1:${port}/api/domains`);
  assert.equal(domainsResponse.status, 503);
});

test('career interview answers are scored and session/report reads are user-scoped', async t => {
  const db = new Database(':memory:');
  db.exec(await readFile(migrationPath, 'utf8'));
  const tokens = ['career-user-one', 'career-user-two'];
  const userIds = tokens.map((token, index) => {
    const user = db.prepare('INSERT INTO users (email, display_name, password_hash) VALUES (?, ?, ?)')
      .run(`career-${index}@example.com`, `Career User ${index}`, 'test-hash');
    const expiresAt = new Date(Date.now() + 60_000).toISOString();
    db.prepare(`INSERT INTO auth_sessions (token_hash, user_id, expires_at, absolute_expires_at)
      VALUES (?, ?, ?, ?)`)
      .run(createHash('sha256').update(token).digest('hex'), user.lastInsertRowid, expiresAt, expiresAt);
    return String(user.lastInsertRowid);
  });
  const roleId = '507f1f77bcf86cd799439011';
  const sessionId = '507f1f77bcf86cd799439013';
  const role = { _id: roleId, roleName: 'Backend Developer', slug: 'backend-developer', domainId: '507f1f77bcf86cd799439012' };
  const domain = { _id: role.domainId, name: 'Software Development', slug: 'software-development', status: 'active' };
  const question = {
    _id: '507f1f77bcf86cd799439014',
    question: 'How would you validate an API change?',
    questionType: 'technical',
    difficulty: 'intermediate',
    expectedAnswer: 'Define a contract, validate inputs, test edge cases, and monitor rollout.',
    evaluationCriteria: ['Defines an API contract', 'Validates inputs and edge cases', 'Monitors the rollout'],
  };
  const book = { chapters: [] };
  let session = null;
  let report = null;
  const query = value => ({
    then(resolve, reject) { return Promise.resolve(value).then(resolve, reject); },
    populate() { return this; },
    select() { return this; },
    sort() { return this; },
    skip() { return this; },
    limit() { return this; },
    lean() { return Promise.resolve(value); },
  });
  const models = {
    IndustryDomain: { findById: () => query(domain) },
    JobRole: {
      findOne: () => query(role),
      findById: () => query(role),
    },
    InterviewBook: { findOne: () => query(book) },
    InterviewQuestion: { find: () => query([question]) },
    InterviewSession: {
      async create(input) {
        session = {
          ...input,
          _id: sessionId,
          candidateAnswers: [],
          startedAt: new Date(),
          completedAt: null,
          async save() {},
        };
        return session;
      },
      findOne(filter) {
        return query(filter.userId === userIds[0] && filter._id === sessionId ? session : null);
      },
    },
    InterviewReport: {
      async findOneAndUpdate(_filter, update) {
        report = { ...update.$set, sessionId, _id: '507f1f77bcf86cd799439015' };
        return report;
      },
      findOne(filter) {
        return query(filter.userId === userIds[0] ? report : null);
      },
    },
  };
  const app = express();
  app.set('db', db);
  app.set('config', { jwtSecret: '' });
  app.use(express.json());
  app.use('/api/interviews', createCareerInterviewsRouter({
    models,
    mongoConnected: () => true,
    generateQuestionsWithModel: async () => [],
  }));
  app.use(errorHandler);
  const server = createServer(app);
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  t.after(async () => {
    await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
    db.close();
  });
  const baseUrl = `http://127.0.0.1:${server.address().port}/api/interviews`;
  const headers = token => ({ Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' });

  const start = await fetch(`${baseUrl}/start`, {
    method: 'POST',
    headers: headers(tokens[0]),
    body: JSON.stringify({ roleSlug: role.slug, questionCount: 1 }),
  });
  assert.equal(start.status, 201);
  const started = await start.json();
  assert.equal(session.sessionStatus, 'in_progress');
  assert.equal(started.sessionId, `career_${sessionId}`);
  assert.equal(started.questions.length, 1);
  assert.equal(started.questions[0].expectedAnswer, undefined);
  assert.equal(started.currentQuestion.text, question.question);

  const foreignRead = await fetch(`${baseUrl}/${started.sessionId}`, { headers: headers(tokens[1]) });
  assert.equal(foreignRead.status, 404);
  const answer = await fetch(`${baseUrl}/${started.sessionId}/answer`, {
    method: 'POST',
    headers: headers(tokens[0]),
    body: JSON.stringify({ answer: 'I would define a contract, validate inputs, test edge cases, and monitor rollout.' }),
  });
  const answered = await answer.json();
  assert.equal(answer.status, 200, JSON.stringify(answered));
  assert.equal(answered.sessionStatus, 'completed');
  assert.equal(typeof answered.latestFeedback.contentScore, 'number');
  assert.equal(answered.report.overallScore, report.overallScore);

  const foreignReport = await fetch(`${baseUrl}/${started.sessionId}/report`, { headers: headers(tokens[1]) });
  assert.equal(foreignReport.status, 404);
  const ownedReport = await fetch(`${baseUrl}/${started.sessionId}/report`, { headers: headers(tokens[0]) });
  assert.equal(ownedReport.status, 200);
});
