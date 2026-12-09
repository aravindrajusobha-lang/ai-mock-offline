import { Router } from 'express';
import { requireAuth } from '../middleware/requireAuth.js';

export function createAdminRouter() {
  const router = Router();
  router.use(requireAuth, (req, res, next) => {
    if (req.user.role !== 'admin') return res.status(403).json({ error: { code: 'FORBIDDEN', message: 'Administrator access is required.' } });
    return next();
  });
  router.get('/users/count', (req, res) => {
    const result = req.app.get('db').prepare('SELECT COUNT(*) AS userCount FROM users WHERE is_active = 1').get();
    return res.json(result);
  });
  return router;
}
