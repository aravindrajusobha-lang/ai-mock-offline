import { Router } from 'express';
import { requireAuth } from '../middleware/requireAuth.js';

export function createReportsRouter() {
  const router = Router();
  router.use(requireAuth);
  router.get('/:sessionId', (req, res) => {
    const id = Number(req.params.sessionId);
    if (!Number.isSafeInteger(id) || id < 1) return res.status(400).json({ error: { code: 'INVALID_SESSION_ID', message: 'Session id is invalid.' } });
    const report = req.app.get('db').prepare('SELECT report_json FROM reports WHERE session_id = ? AND user_id = ?').get(id, req.user.id);
    if (!report) return res.status(404).json({ error: { code: 'REPORT_NOT_FOUND', message: 'Report was not found.' } });
    return res.json({ report: JSON.parse(report.report_json) });
  });
  return router;
}
