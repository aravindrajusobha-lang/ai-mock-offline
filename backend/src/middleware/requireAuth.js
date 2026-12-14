import { createHash } from 'node:crypto';
import { verifyAccessToken } from '../services/accessTokens.js';

export function requireAuth(req, res, next) {
  const authorization = req.get('authorization') || '';
  const token = authorization.startsWith('Bearer ') ? authorization.slice(7) : '';
  if (!token) {
    return res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Sign in to continue.' } });
  }

  const claims = token.split('.').length === 3
    ? verifyAccessToken(token, req.app.get('config')?.jwtSecret)
    : null;
  if (token.split('.').length === 3 && !claims) {
    return res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Your access token is invalid or expired.' } });
  }
  const tokenHash = createHash('sha256').update(token).digest('hex');
  const user = req.app.get('db').prepare(`SELECT u.id, u.email, u.display_name, u.role
    FROM auth_sessions s JOIN users u ON u.id = s.user_id
    WHERE s.token_hash = ? AND s.expires_at > ? AND s.absolute_expires_at > ? AND u.is_active = 1`)
    .get(tokenHash, new Date().toISOString(), new Date().toISOString());
  if (!user) {
    return res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Your session has expired. Sign in again.' } });
  }
  if (claims && claims.sub !== String(user.id)) {
    return res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Your access token is invalid.' } });
  }
  req.user = user;
  return next();
}
