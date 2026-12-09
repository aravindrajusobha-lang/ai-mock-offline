import { Router } from 'express';
import { requireAuth } from '../middleware/requireAuth.js';
import { createInterviewEngine } from '../services/interviewEngine.js';

export function createInterviewsRouter() {
  const router = Router();
  router.use(requireAuth);
  const engine = req => createInterviewEngine(req.app.get('db'));

  router.post('/', (req, res, next) => {
    try {
      const session = engine(req).startSession(req.user.id, {
        ...req.body,
        displayName: req.user.display_name,
      });
      return res.status(201).json(session);
    } catch (error) { return next(error); }
  });

  router.get('/:id', (req, res) => {
    const session = engine(req).getSession(req.params.id, req.user.id);
    if (!session) return res.status(404).json({ error: { code: 'INTERVIEW_NOT_FOUND', message: 'Interview was not found.' } });
    return res.json(session);
  });

  router.post('/:id/answer', async (req, res, next) => {
    try {
      if (req.body?.answer !== undefined && typeof req.body.answer !== 'string') {
        return res.status(400).json({ error: { code: 'INVALID_ANSWER', message: 'Send your answer as text.' } });
      }
      const session = await engine(req).getNextTurn(req.params.id, req.body?.answer ?? '', req.user.id);
      if (!session) return res.status(404).json({ error: { code: 'INTERVIEW_NOT_FOUND', message: 'Interview was not found.' } });
      return res.json(session);
    } catch (error) { return next(error); }
  });

  router.post('/:id/hint', (req, res) => {
    const result = engine(req).requestHint(req.params.id, req.user.id, req.body?.level);
    if (!result) return res.status(404).json({ error: { code: 'INTERVIEW_NOT_FOUND', message: 'Interview was not found.' } });
    if (result.error) return res.status(400).json({ error: { code: 'INVALID_HINT_LEVEL', message: result.error } });
    return res.json(result);
  });

  router.post('/:id/skip', (req, res) => {
    const session = engine(req).skipQuestion(req.params.id, req.user.id);
    if (!session) return res.status(404).json({ error: { code: 'INTERVIEW_NOT_FOUND', message: 'Interview was not found.' } });
    return res.json(session);
  });

  router.post('/:id/finish', (req, res) => {
    const session = engine(req).endSession(Number(req.params.id), req.user.id);
    if (!session) return res.status(404).json({ error: { code: 'INTERVIEW_NOT_FOUND', message: 'Interview was not found.' } });
    return res.json(session);
  });
  return router;
}
