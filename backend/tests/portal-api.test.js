import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import Database from 'better-sqlite3';
import { createApp } from '../src/app.js';
import { portalBooks, seedPortalCatalog } from '../src/data/portalCatalogSeed.js';

const migrationPaths = [
  fileURLToPath(new URL('../migrations/001_init.sql', import.meta.url)),
  fileURLToPath(new URL('../migrations/002_interview_portal.sql', import.meta.url)),
];
const jwtSecret = 'test-secret-with-more-than-32-bytes';

async function createPortalServer(t) {
  const db = new Database(':memory:');
  db.pragma('foreign_keys = ON');
  for (const migrationPath of migrationPaths) db.exec(await readFile(migrationPath, 'utf8'));
  seedPortalCatalog(db);

  const app = createApp({
    db,
    config: { frontendUrl: 'http://localhost:5173', jwtSecret, allowLan: false },
  });
  const server = createServer(app);
  await new Promise((resolve, reject) => {
    server.listen(0, '127.0.0.1', error => error ? reject(error) : resolve());
  });
  t.after(async () => {
    await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
    db.close();
  });
  return {
    db,
    baseUrl: `http://127.0.0.1:${server.address().port}/api`,
    async request(path, { method = 'GET', body, token } = {}) {
      const headers = {};
      if (body !== undefined) headers['Content-Type'] = 'application/json';
      if (token) headers.Authorization = `Bearer ${token}`;
      const response = await fetch(`http://127.0.0.1:${server.address().port}/api${path}`, {
        method,
        headers,
        body: body === undefined ? undefined : JSON.stringify(body),
      });
      const payload = response.status === 204 ? null : await response.json();
      return { response, payload };
    },
  };
}

async function register(request, email, displayName) {
  const { response, payload } = await request('/auth/register', {
    method: 'POST',
    body: { email, displayName, password: 'valid-test-password' },
  });
  assert.equal(response.status, 201);
  return payload;
}

test('portal seeding is repeatable and exposes a nested book-role hierarchy', async t => {
  const { db, request } = await createPortalServer(t);
  seedPortalCatalog(db);
  assert.equal(db.prepare('SELECT COUNT(*) AS count FROM portal_books').get().count, 11);
  assert.equal(db.prepare('SELECT COUNT(*) AS count FROM portal_primary_roles').get().count,
    portalBooks.reduce((count, book) => count + book.roles.length, 0));
  const seededTypes = db.prepare(`SELECT DISTINCT question_type FROM portal_questions
    WHERE book_id = (SELECT id FROM portal_books WHERE slug = 'backend-development')
    ORDER BY question_type`).all().map(row => row.question_type);
  assert.deepEqual(seededTypes, ['behavioral', 'coding', 'hr', 'multiple_choice', 'technical']);

  const books = await request('/books');
  assert.equal(books.response.status, 200);
  assert.equal(books.payload.data.length, 11);
  assert.equal(books.payload.pagination.total, 11);

  const backend = await request('/books/backend-development');
  assert.equal(backend.response.status, 200);
  assert.equal(backend.payload.data.roles[0].title, 'Backend Developer');
  assert.equal(backend.payload.data.roles[0].subRoles[0].title, 'Java Developer');
  assert.ok(backend.payload.data.roles[0].subRoles[0].specializations.some(item => item.title === 'Spring Boot'));
  const role = await request(`/roles/${backend.payload.data.roles[0].id}`);
  assert.equal(role.payload.data.book.slug, 'backend-development');
  const subRole = await request(`/sub-roles/${role.payload.data.subRoles[0].id}`);
  assert.equal(subRole.payload.data.role.book.slug, 'backend-development');
  const specialization = await request(`/specializations/${subRole.payload.data.specializations[0].id}`);
  assert.equal(specialization.payload.data.subRole.role.title, 'Backend Developer');
  assert.equal((await request('/questions?questionType=technical')).response.status, 200);
});

test('portal CRUD, JWT auth, assessment, saved questions, progress, and mock interview work end to end', async t => {
  const { db, request } = await createPortalServer(t);
  const student = await register(request, 'student@example.test', 'Student User');
  assert.equal(student.token.split('.').length, 3);

  const profile = await request('/auth/me', { token: student.token });
  assert.equal(profile.response.status, 200);
  assert.equal(profile.payload.user.email, 'student@example.test');
  const tampered = `${student.token.slice(0, -1)}${student.token.endsWith('a') ? 'b' : 'a'}`;
  assert.equal((await request('/auth/me', { token: tampered })).response.status, 401);

  const backendBook = (await request('/books/backend-development')).payload.data;
  const forbidden = await request('/books', {
    method: 'POST',
    token: student.token,
    body: { title: 'Forbidden Book', category: 'Test', isPublished: true },
  });
  assert.equal(forbidden.response.status, 403);

  const adminUser = await register(request, 'admin@example.test', 'Portal Admin');
  db.prepare("UPDATE users SET role = 'admin' WHERE id = ?").run(adminUser.user.id);
  const adminLogin = await request('/auth/login', {
    method: 'POST',
    body: { email: 'admin@example.test', password: 'valid-test-password' },
  });
  assert.equal(adminLogin.response.status, 200);
  const adminToken = adminLogin.payload.token;

  const createdBook = await request('/books', {
    method: 'POST',
    token: adminToken,
    body: {
      title: 'Portal Test Book',
      slug: 'portal-test-book',
      category: 'Testing',
      description: 'A book used by API integration tests.',
      isPublished: true,
    },
  });
  assert.equal(createdBook.response.status, 201);
  const bookId = createdBook.payload.data.id;

  const createdRole = await request(`/books/${bookId}/roles`, {
    method: 'POST',
    token: adminToken,
    body: { title: 'Test Engineer', isPublished: true },
  });
  assert.equal(createdRole.response.status, 201);
  const roleId = createdRole.payload.data.id;
  const createdSubRole = await request(`/roles/${roleId}/sub-roles`, {
    method: 'POST',
    token: adminToken,
    body: { title: 'API Test Engineer', isPublished: true },
  });
  assert.equal(createdSubRole.response.status, 201);
  const subRoleId = createdSubRole.payload.data.id;
  const createdSpecialization = await request(`/sub-roles/${subRoleId}/specializations`, {
    method: 'POST',
    token: adminToken,
    body: { title: 'Contract Testing', isPublished: true },
  });
  assert.equal(createdSpecialization.response.status, 201);
  const specializationId = createdSpecialization.payload.data.id;
  const createdTopic = await request(`/specializations/${specializationId}/topics`, {
    method: 'POST',
    token: adminToken,
    body: { title: 'API Contracts', isPublished: true },
  });
  assert.equal(createdTopic.response.status, 201);
  const topicId = createdTopic.payload.data.id;

  const createdQuestion = await request('/questions', {
    method: 'POST',
    token: adminToken,
    body: {
      bookId,
      primaryRoleId: roleId,
      subRoleId,
      specializationId,
      topicId,
      topic: 'API Contracts',
      question: 'Which practice best prevents breaking API clients?',
      questionType: 'multiple_choice',
      difficulty: 'beginner',
      stage: 'L1',
      expectedAnswer: 'Version and validate the API contract before release.',
      explanation: 'A stable, validated contract makes compatibility requirements explicit.',
      isPublished: true,
      options: [
        { text: 'Change response fields without notice.', isCorrect: false },
        { text: 'Version and validate the API contract.', isCorrect: true },
        { text: 'Remove tests for old clients.', isCorrect: false },
      ],
    },
  });
  assert.equal(createdQuestion.response.status, 201);
  const questionId = createdQuestion.payload.data.id;
  const correctOptionId = createdQuestion.payload.data.options.find(option => option.isCorrect).id;
  const publicQuestion = await request(`/questions/${questionId}`);
  assert.equal(publicQuestion.response.status, 200);
  assert.equal(publicQuestion.payload.data.options.some(option => Object.hasOwn(option, 'isCorrect')), false);
  assert.equal(publicQuestion.payload.data.answer, 'Version and validate the API contract before release.');
  assert.equal(backendBook.title, 'Backend Development');

  const assessment = await request('/assessments', {
    method: 'POST',
    token: adminToken,
    body: { title: 'API Basics', bookId, questionIds: [questionId], isPublished: true },
  });
  assert.equal(assessment.response.status, 201);
  const assessmentId = assessment.payload.data.id;
  const attempt = await request(`/assessments/${assessmentId}/start`, {
    method: 'POST',
    token: student.token,
    body: {},
  });
  assert.equal(attempt.response.status, 201);
  const submittedAssessment = await request(`/assessments/${assessmentId}/submit`, {
    method: 'POST',
    token: student.token,
    body: {
      attemptId: attempt.payload.data.attemptId,
      answers: [{ questionId, selectedOptionId: correctOptionId }],
    },
  });
  assert.equal(submittedAssessment.response.status, 200);
  assert.equal(submittedAssessment.payload.data.score, 100);
  assert.equal(submittedAssessment.payload.data.correctAnswers, 1);

  const saved = await request(`/saved-questions/${questionId}`, {
    method: 'POST',
    token: student.token,
    body: {},
  });
  assert.equal(saved.response.status, 201);
  assert.equal((await request('/saved-questions', { token: student.token })).payload.data.length, 1);

  const progress = await request('/progress/update', {
    method: 'POST',
    token: student.token,
    body: { entityType: 'book', entityId: bookId, isCompleted: false },
  });
  assert.equal(progress.response.status, 200);
  assert.equal((await request('/progress/dashboard', { token: student.token })).payload.data.books.length, 1);
  assert.equal((await request(`/progress/books/${bookId}`, { token: student.token })).response.status, 200);
  assert.equal((await request(`/progress/roles/${roleId}`, { token: student.token })).response.status, 200);

  const mockInterview = await request('/mock-interviews', {
    method: 'POST',
    token: student.token,
    body: {
      bookId,
      primaryRoleId: roleId,
      subRoleId,
      specializationId,
      interviewType: 'technical',
      difficulty: 'beginner',
      questionCount: 1,
    },
  });
  assert.equal(mockInterview.response.status, 201);
  const interviewId = mockInterview.payload.data.id;
  const mockQuestionId = mockInterview.payload.data.questions[0].id;
  const mockCorrectOptionId = db.prepare(`SELECT id FROM portal_question_options
    WHERE question_id = ? AND is_correct = 1`).get(mockQuestionId).id;
  const mockResult = await request(`/mock-interviews/${interviewId}/submit`, {
    method: 'POST',
    token: student.token,
    body: { answers: [{ questionId: mockQuestionId, selectedOptionId: mockCorrectOptionId }] },
  });
  assert.equal(mockResult.response.status, 200);
  assert.equal(mockResult.payload.data.status, 'completed');
  assert.equal(mockResult.payload.data.score, 100);
  assert.equal((await request(`/mock-interviews/${interviewId}/result`, { token: student.token })).response.status, 200);

  const changePassword = await request('/auth/change-password', {
    method: 'POST',
    token: student.token,
    body: { currentPassword: 'valid-test-password', newPassword: 'another-test-password' },
  });
  assert.equal(changePassword.response.status, 200);
  assert.equal((await request('/auth/me', { token: student.token })).response.status, 200);
});
