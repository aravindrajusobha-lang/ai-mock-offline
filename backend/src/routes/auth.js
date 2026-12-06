import { Router } from 'express';
import { randomBytes, createHash, scrypt as scryptCallback, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const scrypt = promisify(scryptCallback);
const SESSION_DAYS = 30;
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

async function hashPassword(password, salt = randomBytes(16).toString('hex')) {
  const derived = await scrypt(password, salt, 64, { N: 1 << 14, r: 8, p: 1 });
  return `scrypt$${salt}$${derived.toString('hex')}`;
}

async function verifyPassword(password, stored) {
  const [algorithm, salt, hex] = String(stored).split('$');
  if (algorithm !== 'scrypt' || !salt || !hex) return false;
  const expected = Buffer.from(hex, 'hex');
  const actual = await scrypt(password, salt, expected.length, { N: 1 << 14, r: 8, p: 1 });
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}

function issueSession(db, userId) {
  const token = randomBytes(32).toString('base64url');
  const tokenHash = createHash('sha256').update(token).digest('hex');
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 86400000).toISOString();
  db.prepare('INSERT INTO auth_sessions (token_hash, user_id, expires_at, absolute_expires_at) VALUES (?, ?, ?, ?)')
    .run(tokenHash, userId, expiresAt, expiresAt);
  return token;
}

function publicUser(row) {
  return { id: row.id, displayName: row.display_name, email: row.email, role: row.role };
}

function getBearer(req) {
  const value = req.get('authorization') || '';
  return value.startsWith('Bearer ') ? value.slice(7) : '';
}

export function createAuthRouter() {
  const router = Router();

  router.post('/register', async (req, res, next) => {
    try {
      const displayName = typeof req.body?.displayName === 'string' ? req.body.displayName.trim() : '';
      const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
      const password = typeof req.body?.password === 'string' ? req.body.password : '';
      if (!displayName || displayName.length > 80) {
        return res.status(400).json({ error: { code: 'INVALID_NAME', message: 'Enter a name of 1 to 80 characters.' } });
      }
      if (email.length > 254 || !emailPattern.test(email)) {
        return res.status(400).json({ error: { code: 'INVALID_EMAIL', message: 'Enter a valid email address.' } });
      }
      if (password.length < 6 || password.length > 128) {
        return res.status(400).json({ error: { code: 'INVALID_PASSWORD', message: 'Password must be between 6 and 128 characters.' } });
      }

      const db = req.app.get('db');
      const passwordHash = await hashPassword(password);
      let result;
      try {
        result = db.prepare('INSERT INTO users (email, display_name, password_hash) VALUES (?, ?, ?)')
          .run(email, displayName, passwordHash);
      } catch (error) {
        if (error.code === 'SQLITE_CONSTRAINT_UNIQUE') {
          return res.status(409).json({ error: { code: 'EMAIL_EXISTS', message: 'An account with this email already exists.' } });
        }
        throw error;
      }
      const user = db.prepare('SELECT id, display_name, email, role FROM users WHERE id = ?').get(result.lastInsertRowid);
      const token = issueSession(db, user.id);
      return res.status(201).json({ token, user: publicUser(user) });
    } catch (error) { return next(error); }
  });

  router.post('/login', async (req, res, next) => {
    try {
      const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
      const password = typeof req.body?.password === 'string' ? req.body.password : '';
      const db = req.app.get('db');
      const row = db.prepare('SELECT id, display_name, email, role, password_hash, is_active FROM users WHERE email = ?').get(email);
      if (!row || !row.is_active || !(await verifyPassword(password, row.password_hash))) {
        return res.status(401).json({ error: { code: 'INVALID_CREDENTIALS', message: 'Email or password is incorrect.' } });
      }
      const token = issueSession(db, row.id);
      return res.json({ token, user: publicUser(row) });
    } catch (error) { return next(error); }
  });

  router.get('/me', (req, res) => {
    const token = getBearer(req);
    if (!token) return res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Sign in to continue.' } });
    const tokenHash = createHash('sha256').update(token).digest('hex');
    const row = req.app.get('db').prepare(`SELECT u.id, u.display_name, u.email, u.role
      FROM auth_sessions s JOIN users u ON u.id = s.user_id
      WHERE s.token_hash = ? AND s.expires_at > ? AND s.absolute_expires_at > ? AND u.is_active = 1`)
      .get(tokenHash, new Date().toISOString(), new Date().toISOString());
    if (!row) return res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Your session has expired. Sign in again.' } });
    return res.json({ user: publicUser(row) });
  });

  router.post('/logout', (req, res) => {
    const token = getBearer(req);
    if (token) req.app.get('db').prepare('DELETE FROM auth_sessions WHERE token_hash = ?')
      .run(createHash('sha256').update(token).digest('hex'));
    return res.status(204).end();
  });

  return router;
}
