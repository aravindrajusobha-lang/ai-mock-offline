import { Router } from 'express';
import { requireAuth } from '../middleware/requireAuth.js';

export function createHistoryRouter() {
  const router = Router();
  router.use(requireAuth);
  router.get('/', (req, res) => {
    const sessions = req.app.get('db').prepare(`SELECT id AS sessionId, topic_title AS topicTitle, status,
      question_count AS questionCount, current_position AS currentPosition, started_at AS startedAt,
      finished_at AS finishedAt, total_score AS totalScore
      FROM interview_sessions WHERE user_id = ? AND status = 'completed' ORDER BY finished_at DESC, id DESC`).all(req.user.id);
    return res.json({ sessions });
  });
  return router;
}

export function createProgressRouter() {
  const router = Router();
  router.use(requireAuth);
  router.get('/', (req, res) => {
    const db = req.app.get('db');
    const summary = db.prepare(`SELECT COUNT(*) AS sessionsCompleted, COALESCE(ROUND(AVG(total_score)), 0) AS averageScore
      FROM interview_sessions WHERE user_id = ? AND status = 'completed'`).get(req.user.id);
    const missed = db.prepare(`SELECT a.missed_json FROM session_answers a JOIN interview_sessions s ON s.id = a.session_id
      WHERE s.user_id = ? AND s.status = 'completed' AND a.missed_json IS NOT NULL`).all(req.user.id);
    const counts = new Map();
    for (const row of missed) {
      let points = [];
      try { points = JSON.parse(row.missed_json); } catch { /* ignore malformed historical feedback */ }
      for (const point of points) {
        const topic = String(point).trim();
        if (topic) counts.set(topic, (counts.get(topic) ?? 0) + 1);
      }
    }
    const weakTopics = [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([title]) => title);
    return res.json({ progress: { ...summary, weakTopics } });
  });
  return router;
}
