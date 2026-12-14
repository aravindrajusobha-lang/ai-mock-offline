import { Router } from 'express';
import { randomBytes, createHash, timingSafeEqual } from 'node:crypto';
import { requireAuth } from '../middleware/requireAuth.js';
import { createAccessToken } from '../services/accessTokens.js';
import { hashPassword, verifyPassword } from '../services/passwords.js';
const SESSION_DAYS = 30;
const RESET_TOKEN_MINUTES = 30;
const RESET_REQUEST_WINDOW_MS = 60 * 60 * 1000;
const RESET_REQUESTS_PER_EMAIL = 3;
const RESET_REQUESTS_PER_IP = 5;
const RESET_IP_WINDOW_MS = 60 * 1000;
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const resetIpBuckets = new Map();
const recoveryAttempts = new Map();

function issueSession(db, userId, jwtSecret = '') {
  const token = jwtSecret
    ? createAccessToken(userId, jwtSecret)
    : randomBytes(32).toString('base64url');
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

function consumeIpResetLimit(ip, now) {
  for (const [key, bucket] of resetIpBuckets) {
    if (bucket.resetAt <= now) resetIpBuckets.delete(key);
  }
  const bucket = resetIpBuckets.get(ip);
  if (bucket && bucket.resetAt > now) {
    if (bucket.count >= RESET_REQUESTS_PER_IP) return false;
    bucket.count += 1;
    return true;
  }
  resetIpBuckets.set(ip, { count: 1, resetAt: now + RESET_IP_WINDOW_MS });
  return true;
}

function consumeEmailResetLimit(db, email, now) {
  const emailHash = createHash('sha256').update(email).digest('hex');
  const previous = db.prepare('SELECT window_started_at, request_count FROM password_reset_requests WHERE email_hash = ?')
    .get(emailHash);
  const windowStartedAt = previous ? Date.parse(previous.window_started_at) : NaN;
  if (Number.isFinite(windowStartedAt) && now - windowStartedAt < RESET_REQUEST_WINDOW_MS) {
    if (previous.request_count >= RESET_REQUESTS_PER_EMAIL) return false;
    db.prepare('UPDATE password_reset_requests SET request_count = request_count + 1 WHERE email_hash = ?')
      .run(emailHash);
  } else {
    db.prepare(`INSERT INTO password_reset_requests (email_hash, window_started_at, request_count)
      VALUES (?, ?, 1)
      ON CONFLICT(email_hash) DO UPDATE SET window_started_at = excluded.window_started_at, request_count = 1`)
      .run(emailHash, new Date(now).toISOString());
  }
  db.prepare('DELETE FROM password_reset_requests WHERE window_started_at < ?')
    .run(new Date(now - RESET_REQUEST_WINDOW_MS).toISOString());
  return true;
}

function resetRequestUnavailable(res) {
  return res.status(503).json({
    error: {
      code: 'PASSWORD_RESET_UNAVAILABLE',
      message: 'Password recovery is not configured. Contact the administrator for help.',
    },
  });
}

function recoveryCodeHash(code) {
  return createHash('sha256').update(code.trim().toUpperCase()).digest('hex');
}

function allowRecoveryAttempt(req) {
  const key = req.ip || req.socket.remoteAddress || 'local';
  const now = Date.now();
  const previous = recoveryAttempts.get(key);
  if (!previous || now - previous.startedAt >= 15 * 60_000) {
    recoveryAttempts.set(key, { startedAt: now, count: 1 });
    return true;
  }
  if (previous.count >= 5) return false;
  previous.count += 1;
  return true;
}

export function createAuthRouter() {
  const router = Router();

  router.post('/recovery-code', requireAuth, (req, res) => {
    const db = req.app.get('db');
    const recoveryCode = randomBytes(9).toString('hex').toUpperCase();
    db.prepare(`INSERT INTO password_recovery_codes (user_id, code_hash) VALUES (?, ?)
      ON CONFLICT(user_id) DO UPDATE SET code_hash = excluded.code_hash, created_at = strftime('%Y-%m-%dT%H:%M:%fZ','now')`)
      .run(req.user.id, recoveryCodeHash(recoveryCode));
    return res.json({ recoveryCode });
  });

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
      const recoveryCode = randomBytes(9).toString('hex').toUpperCase();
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
      db.prepare('INSERT INTO password_recovery_codes (user_id, code_hash) VALUES (?, ?)')
        .run(user.id, recoveryCodeHash(recoveryCode));
      const token = issueSession(db, user.id, req.app.get('config')?.jwtSecret);
      return res.status(201).json({ token, user: publicUser(user), recoveryCode });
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
      const token = issueSession(db, row.id, req.app.get('config')?.jwtSecret);
      return res.json({ token, user: publicUser(row) });
    } catch (error) { return next(error); }
  });

  router.post('/forgot-password', async (req, res, next) => {
    try {
      const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
      if (email.length > 254 || !emailPattern.test(email)) {
        return res.status(400).json({ error: { code: 'INVALID_EMAIL', message: 'Enter a valid email address.' } });
      }

      const config = req.app.get('config');
      if (!config?.resendApiKey || !config.emailFrom || !config.frontendUrl) {
        return resetRequestUnavailable(res);
      }
      let frontendUrl;
      try {
        frontendUrl = new URL(config.frontendUrl);
        if (!['http:', 'https:'].includes(frontendUrl.protocol)) throw new TypeError('Invalid frontend URL protocol.');
      } catch {
        return resetRequestUnavailable(res);
      }

      const now = Date.now();
      const ip = req.ip || req.socket.remoteAddress || 'local';
      if (!consumeIpResetLimit(ip, now)) {
        return res.status(429).json({ error: { code: 'RATE_LIMITED', message: 'Too many password recovery requests. Try again shortly.' } });
      }

      const db = req.app.get('db');
      if (!consumeEmailResetLimit(db, email, now)) {
        return res.status(202).json({ message: 'If an account exists for that email, a password reset link will be sent.' });
      }

      const user = db.prepare('SELECT id FROM users WHERE email = ? AND is_active = 1').get(email);
      if (user) {
        const token = randomBytes(32).toString('base64url');
        const tokenHash = createHash('sha256').update(token).digest('hex');
        const expiresAt = new Date(now + RESET_TOKEN_MINUTES * 60_000).toISOString();
        db.prepare(`INSERT INTO password_reset_tokens (user_id, token_hash, expires_at)
          VALUES (?, ?, ?)
          ON CONFLICT(user_id) DO UPDATE SET token_hash = excluded.token_hash,
          expires_at = excluded.expires_at, created_at = strftime('%Y-%m-%dT%H:%M:%fZ','now')`)
          .run(user.id, tokenHash, expiresAt);

        const resetUrl = new URL('/reset-password', frontendUrl);
        resetUrl.searchParams.set('token', token);
        try {
          const response = await fetch('https://api.resend.com/emails', {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${config.resendApiKey}`,
              'Content-Type': 'application/json',
            },
            signal: AbortSignal.timeout(10_000),
            body: JSON.stringify({
              from: config.emailFrom,
              to: [email],
              subject: 'Reset your TalkReady password',
              text: `Use this link within ${RESET_TOKEN_MINUTES} minutes to reset your TalkReady password: ${resetUrl.href}`,
              html: `<p>Use the link below within ${RESET_TOKEN_MINUTES} minutes to reset your TalkReady password.</p><p><a href="${resetUrl.href}">Reset your password</a></p><p>If you did not request this, you can ignore this email.</p>`,
            }),
          });
          if (!response.ok) throw new Error(`Resend returned HTTP ${response.status}.`);
        } catch (error) {
          db.prepare('DELETE FROM password_reset_tokens WHERE user_id = ? AND token_hash = ?')
            .run(user.id, tokenHash);
          const deliveryError = new Error('Password reset email delivery failed. Please try again later.', { cause: error });
          deliveryError.status = 502;
          deliveryError.code = 'EMAIL_DELIVERY_FAILED';
          throw deliveryError;
        }
      }
      return res.status(202).json({ message: 'If an account exists for that email, a password reset link will be sent.' });
    } catch (error) { return next(error); }
  });

  router.post('/reset-password', async (req, res, next) => {
    try {
      const token = typeof req.body?.token === 'string' ? req.body.token : '';
      if (typeof req.body?.token === 'string') {
        const password = typeof req.body?.password === 'string' ? req.body.password : '';
        if (!token || token.length > 128) {
          return res.status(400).json({ error: { code: 'INVALID_RESET_TOKEN', message: 'This password reset link is invalid or has expired.' } });
        }
        if (password.length < 6 || password.length > 128) {
          return res.status(400).json({ error: { code: 'INVALID_PASSWORD', message: 'Password must be between 6 and 128 characters.' } });
        }

        const db = req.app.get('db');
        const tokenHash = createHash('sha256').update(token).digest('hex');
        const reset = db.prepare(`SELECT t.user_id FROM password_reset_tokens t
          JOIN users u ON u.id = t.user_id
          WHERE t.token_hash = ? AND t.expires_at > ? AND u.is_active = 1`)
          .get(tokenHash, new Date().toISOString());
        if (!reset) {
          return res.status(400).json({ error: { code: 'INVALID_RESET_TOKEN', message: 'This password reset link is invalid or has expired.' } });
        }

        const passwordHash = await hashPassword(password);
        const updatePassword = db.transaction(() => {
          const consumedToken = db.prepare(`DELETE FROM password_reset_tokens
            WHERE user_id = ? AND token_hash = ? AND expires_at > ?`)
            .run(reset.user_id, tokenHash, new Date().toISOString());
          if (consumedToken.changes !== 1) return false;
          db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(passwordHash, reset.user_id);
          db.prepare('DELETE FROM auth_sessions WHERE user_id = ?').run(reset.user_id);
          return true;
        });
        if (!updatePassword()) {
          return res.status(400).json({ error: { code: 'INVALID_RESET_TOKEN', message: 'This password reset link is invalid or has expired.' } });
        }
        return res.json({ message: 'Your password has been reset. Please sign in with your new password.' });
      }

      if (!allowRecoveryAttempt(req)) {
        return res.status(429).json({ error: { code: 'RECOVERY_RATE_LIMITED', message: 'Too many recovery attempts. Try again in 15 minutes.' } });
      }
      const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
      const recoveryCode = typeof req.body?.recoveryCode === 'string' ? req.body.recoveryCode.trim() : '';
      const password = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';
      if (!emailPattern.test(email) || !/^[a-f0-9]{18}$/i.test(recoveryCode) || password.length < 6 || password.length > 128) {
        return res.status(400).json({ error: { code: 'INVALID_RECOVERY_DETAILS', message: 'Enter a valid email, recovery code, and a password between 6 and 128 characters.' } });
      }
      const db = req.app.get('db');
      const record = db.prepare(`SELECT u.id, u.is_active, r.code_hash FROM users u
        JOIN password_recovery_codes r ON r.user_id = u.id WHERE u.email = ?`).get(email);
      const suppliedHash = Buffer.from(recoveryCodeHash(recoveryCode), 'hex');
      const expectedHash = record ? Buffer.from(record.code_hash, 'hex') : Buffer.alloc(suppliedHash.length);
      if (!record || !record.is_active || suppliedHash.length !== expectedHash.length || !timingSafeEqual(suppliedHash, expectedHash)) {
        return res.status(400).json({ error: { code: 'INVALID_RECOVERY_DETAILS', message: 'Email or recovery code is incorrect.' } });
      }
      const passwordHash = await hashPassword(password);
      db.transaction(() => {
        db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(passwordHash, record.id);
        db.prepare('DELETE FROM auth_sessions WHERE user_id = ?').run(record.id);
      })();
      return res.json({ message: 'Password reset. Sign in with your new password.' });
    } catch (error) { return next(error); }
  });

  router.get('/me', requireAuth, (req, res) => res.json({ user: publicUser(req.user) }));

  router.post('/change-password', requireAuth, async (req, res, next) => {
    try {
      const currentPassword = typeof req.body?.currentPassword === 'string' ? req.body.currentPassword : '';
      const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';
      if (newPassword.length < 6 || newPassword.length > 128) {
        return res.status(400).json({ error: { code: 'INVALID_PASSWORD', message: 'New password must be between 6 and 128 characters.' } });
      }
      const db = req.app.get('db');
      const user = db.prepare('SELECT password_hash FROM users WHERE id = ? AND is_active = 1').get(req.user.id);
      if (!user || !(await verifyPassword(currentPassword, user.password_hash))) {
        return res.status(401).json({ error: { code: 'INVALID_CREDENTIALS', message: 'Current password is incorrect.' } });
      }
      const passwordHash = await hashPassword(newPassword);
      const token = getBearer(req);
      const currentTokenHash = createHash('sha256').update(token).digest('hex');
      db.transaction(() => {
        db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(passwordHash, req.user.id);
        db.prepare('DELETE FROM auth_sessions WHERE user_id = ? AND token_hash != ?').run(req.user.id, currentTokenHash);
      })();
      return res.json({ message: 'Password changed successfully.' });
    } catch (error) { return next(error); }
  });

  router.post('/logout', (req, res) => {
    const token = getBearer(req);
    if (token) req.app.get('db').prepare('DELETE FROM auth_sessions WHERE token_hash = ?')
      .run(createHash('sha256').update(token).digest('hex'));
    return res.status(204).end();
  });

  return router;
}
