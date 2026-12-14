import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { createApp } from '../src/app.js';

test('direct frontend routes serve the SPA while unknown API routes stay JSON 404s', async t => {
  const staticDir = await mkdtemp(path.join(os.tmpdir(), 'intellimock-static-'));
  await writeFile(path.join(staticDir, 'index.html'), '<!doctype html><main id="root"></main>');
  const app = createApp({
    db: null,
    config: { staticDir, frontendUrl: 'http://localhost:5173', allowLan: false },
  });
  const server = createServer(app);
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  t.after(async () => {
    await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
    await rm(staticDir, { recursive: true, force: true });
  });

  const { port } = server.address();
  const frontendRoutes = [
    '/',
    '/login',
    '/register',
    '/forgot-password',
    '/reset-password',
    '/app',
    '/admin',
    '/notes',
    '/notes/new',
    '/setup',
    '/interview/123',
    '/report/session-123',
    '/history',
    '/progress',
    '/settings',
  ];
  for (const route of frontendRoutes) {
    const response = await fetch(`http://127.0.0.1:${port}${route}`);
    assert.equal(response.status, 200, `${route} should serve the SPA entry point`);
    assert.match(await response.text(), /<main id="root"><\/main>/);
  }

  const unknownApi = await fetch(`http://127.0.0.1:${port}/api/not-a-route`);
  assert.equal(unknownApi.status, 404);
  assert.equal(unknownApi.headers.get('content-type')?.includes('application/json'), true);
  assert.equal((await unknownApi.json()).error.code, 'NOT_FOUND');
});
