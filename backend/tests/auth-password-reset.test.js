import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import express from 'express';
import Database from 'better-sqlite3';
import { createAuthRouter } from '../src/routes/auth.js';
import { errorHandler } from '../src/middleware/errors.js';

const migrationPath = fileURLToPath(new URL('../migrations/001_init.sql', import.meta.url));

test('password reset emails a one-time link, updates the password, and revokes sessions', async () => {
  const db = new Database(':memory:');
  db.exec(await readFile(migrationPath, 'utf8'));

  const app = express();
  app.set('db', db);
  app.set('config', {
    resendApiKey: 'test-key',
    emailFrom: 'TalkReady <test@example.com>',
    frontendUrl: 'http://localhost:5173',
    jwtSecret: 'test-jwt-secret-with-at-least-32-bytes',
  });
  app.use(express.json());
  app.use('/api/auth', createAuthRouter());
  app.use(errorHandler);

  const server = createServer(app);
  const originalFetch = globalThis.fetch;
  const sentEmails = [];
  let failNextEmail = false;
  globalThis.fetch = async (url, options) => {
    if (url === 'https://api.resend.com/emails') {
      sentEmails.push(JSON.parse(options.body));
      if (failNextEmail) {
        failNextEmail = false;
        return new Response('{}', { status: 500 });
      }
      return new Response('{}', { status: 200 });
    }
    return originalFetch(url, options);
  };

  try {
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    const address = server.address();
    const baseUrl = `http://127.0.0.1:${address.port}/api/auth`;
    const request = async (path, body, headers = {}) => {
      const response = await fetch(`${baseUrl}${path}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...headers },
        body: JSON.stringify(body),
      });
      return { response, payload: await response.json() };
    };

    const registration = await request('/register', {
      displayName: 'Test User',
      email: 'reset@example.com',
      password: 'old-password',
    });
    assert.equal(registration.response.status, 201);
    assert.equal(registration.payload.token.split('.').length, 3);
    const currentUser = await fetch(`${baseUrl}/me`, {
      headers: { Authorization: `Bearer ${registration.payload.token}` },
    });
    assert.equal(currentUser.status, 200);
    const [header, payload, signature] = registration.payload.token.split('.');
    const tamperedToken = `${header}.${payload}.${signature === 'a' ? 'b' : 'a'}`;
    const tamperedSession = await fetch(`${baseUrl}/me`, {
      headers: { Authorization: `Bearer ${tamperedToken}` },
    });
    assert.equal(tamperedSession.status, 401);

    failNextEmail = true;
    const failedResetRequest = await request('/forgot-password', { email: 'reset@example.com' });
    assert.equal(failedResetRequest.response.status, 502);
    assert.equal(failedResetRequest.payload.error.code, 'EMAIL_DELIVERY_FAILED');
    assert.equal(db.prepare('SELECT COUNT(*) AS count FROM password_reset_tokens').get().count, 0);

    const resetRequest = await request('/forgot-password', { email: 'reset@example.com' });
    assert.equal(resetRequest.response.status, 202);
    assert.equal(sentEmails.length, 2);
    assert.deepEqual(resetRequest.payload, {
      message: 'If an account exists for that email, a password reset link will be sent.',
    });

    const unknownEmailRequest = await request('/forgot-password', { email: 'unknown@example.com' });
    assert.equal(unknownEmailRequest.response.status, 202);
    assert.deepEqual(unknownEmailRequest.payload, resetRequest.payload);
    assert.equal(sentEmails.length, 2);

    const resetUrl = new URL(sentEmails.at(-1).text.match(/https?:\/\/\S+/)[0]);
    assert.equal(resetUrl.origin, 'http://localhost:5173');
    assert.equal(resetUrl.pathname, '/reset-password');
    const token = resetUrl.searchParams.get('token');
    assert.ok(token);
    assert.equal(JSON.stringify(resetRequest.payload).includes(token), false);

    const simultaneousResets = await Promise.all([
      request('/reset-password', { token, password: 'new-password' }),
      request('/reset-password', { token, password: 'new-password' }),
    ]);
    assert.deepEqual(simultaneousResets.map(({ response }) => response.status).sort(), [200, 400]);
    const passwordUpdate = simultaneousResets.find(({ response }) => response.status === 200);
    assert.equal(passwordUpdate.payload.message, 'Your password has been reset. Please sign in with your new password.');
    assert.equal(db.prepare('SELECT COUNT(*) AS count FROM auth_sessions').get().count, 0);

    const oldSession = await fetch(`${baseUrl}/me`, {
      headers: { Authorization: `Bearer ${registration.payload.token}` },
    });
    assert.equal(oldSession.status, 401);

    const oldPasswordLogin = await request('/login', { email: 'reset@example.com', password: 'old-password' });
    assert.equal(oldPasswordLogin.response.status, 401);
    const newPasswordLogin = await request('/login', { email: 'reset@example.com', password: 'new-password' });
    assert.equal(newPasswordLogin.response.status, 200);

    const reusedToken = await request('/reset-password', { token, password: 'another-password' });
    assert.equal(reusedToken.response.status, 400);
    assert.equal(reusedToken.payload.error.code, 'INVALID_RESET_TOKEN');

    const recoveryReset = await request('/reset-password', {
      email: 'reset@example.com',
      recoveryCode: registration.payload.recoveryCode,
      newPassword: 'recovery-password',
    });
    assert.equal(recoveryReset.response.status, 200);
    assert.equal(recoveryReset.payload.message, 'Password reset. Sign in with your new password.');
    const recoveryPasswordLogin = await request('/login', {
      email: 'reset@example.com',
      password: 'recovery-password',
    });
    assert.equal(recoveryPasswordLogin.response.status, 200);

    const jwtConfig = app.get('config');
    app.set('config', { ...jwtConfig, jwtSecret: '' });
    const legacyLogin = await request('/login', {
      email: 'reset@example.com',
      password: 'recovery-password',
    });
    app.set('config', jwtConfig);
    assert.equal(legacyLogin.response.status, 200);
    assert.equal(legacyLogin.payload.token.split('.').length, 1);
    const legacySession = await fetch(`${baseUrl}/me`, {
      headers: { Authorization: `Bearer ${legacyLogin.payload.token}` },
    });
    assert.equal(legacySession.status, 200);
  } finally {
    globalThis.fetch = originalFetch;
    await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
    db.close();
  }
});
