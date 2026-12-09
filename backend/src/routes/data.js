import { Router } from 'express';
import { requireAuth } from '../middleware/requireAuth.js';

export function createDataRouter() {
  const router = Router();
  router.use(requireAuth);
  router.delete('/', (req, res) => {
    const db = req.app.get('db');
    const removeUserData = db.transaction(() => {
      db.prepare('DELETE FROM interview_sessions WHERE user_id = ?').run(req.user.id);
      db.prepare('DELETE FROM note_sets WHERE owner_user_id = ?').run(req.user.id);
      db.prepare('DELETE FROM auth_sessions WHERE user_id = ?').run(req.user.id);
    });
    removeUserData();
    return res.status(204).end();
  });
  return router;
}
