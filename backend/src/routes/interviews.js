import { Router } from 'express';
import { requireAuth } from '../middleware/requireAuth.js';
import { evaluateAnswer } from '../../../aiservice/src/answers/evaluator.js';

const rubricVersion = 'coverage-relevance-completeness-v1';

function ownedSession(db, id, userId) {
  const session = db.prepare(`SELECT s.*, n.title AS note_title FROM interview_sessions s
    LEFT JOIN note_sets n ON n.id = s.note_set_id WHERE s.id = ? AND s.user_id = ?`).get(id, userId);
  if (!session) return null;
  const current = db.prepare(`SELECT * FROM session_answers WHERE session_id = ? AND position = ?`).get(session.id, session.current_position);
  return { session, current };
}

function serializeQuestion(row) {
  return row ? { id: row.id, text: row.question_text, type: row.question_type } : null;
}

function sessionPayload(db, session, extra = {}) {
  const current = db.prepare('SELECT * FROM session_answers WHERE session_id = ? AND position = ?').get(session.id, session.current_position);
  return { sessionId: String(session.id), status: session.status, finished: session.status === 'completed',
    currentQuestion: serializeQuestion(current), questionNumber: session.current_position,
    questionCount: session.question_count, topicTitle: session.topic_title, ...extra };
}

function finish(db, session) {
  const answers = db.prepare('SELECT score FROM session_answers WHERE session_id = ? AND status != ?').all(session.id, 'pending');
  const score = answers.length ? Math.round(answers.reduce((sum, item) => sum + (item.score ?? 0), 0) / answers.length) : 0;
  db.prepare("UPDATE interview_sessions SET status = 'completed', finished_at = strftime('%Y-%m-%dT%H:%M:%fZ','now'), total_score = ? WHERE id = ?").run(score, session.id);
  const report = { sessionId: String(session.id), status: 'completed', totalScore: score, questionCount: session.question_count,
    answeredCount: answers.length, answers: db.prepare('SELECT position, question_text, answer_text, score, feedback_json FROM session_answers WHERE session_id = ? ORDER BY position').all(session.id).map(row => ({ ...row, feedback: row.feedback_json ? JSON.parse(row.feedback_json) : null })) };
  db.prepare('INSERT INTO reports (session_id, user_id, total_score, report_json) VALUES (?, ?, ?, ?) ON CONFLICT(session_id) DO UPDATE SET total_score = excluded.total_score, report_json = excluded.report_json')
    .run(session.id, session.user_id, score, JSON.stringify(report));
  return { ...sessionPayload(db, { ...session, status: 'completed' }), ...report };
}

export function createInterviewsRouter() {
  const router = Router();
  router.use(requireAuth);

  router.post('/', (req, res) => {
    const db = req.app.get('db');
    const { noteSetId, topicId = null, topicTitle = 'All topics', questionCount = 5, style = 'standard' } = req.body ?? {};
    if (![1, 5, 10, 15].includes(Number(questionCount))) return res.status(400).json({ error: { code: 'INVALID_QUESTION_COUNT', message: 'Choose 1, 5, 10, or 15 questions.' } });
    const note = db.prepare('SELECT id FROM note_sets WHERE id = ? AND owner_user_id = ?').get(Number(noteSetId), req.user.id);
    if (!note) return res.status(404).json({ error: { code: 'NOTE_NOT_FOUND', message: 'Note set was not found.' } });
    const topic = topicId ? db.prepare('SELECT id, title FROM topics WHERE id = ? AND note_set_id = ?').get(Number(topicId), note.id) : null;
    if (topicId && !topic) return res.status(400).json({ error: { code: 'INVALID_TOPIC', message: 'Topic does not belong to this note set.' } });
    const chunks = db.prepare(`SELECT c.id, c.text, t.title AS topic FROM chunks c JOIN topics t ON t.id = c.topic_id
      WHERE c.note_set_id = ? ${topic ? 'AND c.topic_id = ?' : ''} ORDER BY t.position, c.position`).all(...(topic ? [note.id, topic.id] : [note.id]));
    if (!chunks.length) return res.status(400).json({ error: { code: 'NO_NOTES_CONTENT', message: 'This note set has no usable text. Import notes with some content first.' } });
    const count = Number(questionCount);
    const insert = db.prepare(`INSERT INTO interview_sessions (user_id, note_set_id, topic_id, topic_title, question_count, rubric_version)
      VALUES (?, ?, ?, ?, ?, ?)`);
    const created = db.transaction(() => {
      const result = insert.run(req.user.id, note.id, topic?.id ?? null, topic?.title ?? topicTitle, count, rubricVersion);
      const sessionId = Number(result.lastInsertRowid);
      const add = db.prepare(`INSERT INTO session_answers (session_id, position, question_type, question_text, source_passage, key_points_json, hints_json)
        VALUES (?, ?, ?, ?, ?, ?, ?)`);
      for (let i = 0; i < count; i += 1) {
        const chunk = chunks[i % chunks.length];
        const sentences = chunk.text.split(/(?<=[.!?])\s+/).map(s => s.trim()).filter(Boolean);
        const expected = sentences.length ? sentences.slice(0, 3) : [chunk.text];
        const questionText = i % 3 === 0 ? `Explain the main idea in ${chunk.topic} in your own words.`
          : i % 3 === 1 ? `Why is the information about ${chunk.topic} useful?`
            : `Give an example that illustrates ${chunk.topic}.`;
        add.run(sessionId, i + 1, i % 3 === 1 ? 'why' : i % 3 === 2 ? 'example' : 'explain_simple', questionText,
          chunk.text, JSON.stringify(expected), JSON.stringify(expected));
      }
      return sessionId;
    })();
    const session = db.prepare('SELECT * FROM interview_sessions WHERE id = ?').get(created);
    return res.status(201).json(sessionPayload(db, session, { style }));
  });

  router.get('/:id', (req, res) => {
    const found = ownedSession(req.app.get('db'), Number(req.params.id), req.user.id);
    if (!found) return res.status(404).json({ error: { code: 'INTERVIEW_NOT_FOUND', message: 'Interview was not found.' } });
    return res.json(found.session.status === 'completed' ? { ...sessionPayload(req.app.get('db'), found.session), status: 'completed', finished: true } : sessionPayload(req.app.get('db'), found.session));
  });

  router.post('/:id/answer', (req, res) => {
    const db = req.app.get('db'); const found = ownedSession(db, Number(req.params.id), req.user.id);
    if (!found) return res.status(404).json({ error: { code: 'INTERVIEW_NOT_FOUND', message: 'Interview was not found.' } });
    if (found.session.status === 'completed') return res.json(sessionPayload(db, found.session));
    const answer = req.body?.answer;
    if (typeof answer !== 'string' || !answer.trim()) return res.status(400).json({ error: { code: 'EMPTY_ANSWER', message: 'Write an answer before submitting.' } });
    const expected = JSON.parse(found.current.key_points_json);
    const evaluation = evaluateAnswer({ question: { type: found.current.question_type, expectedAnswerPoints: expected, topic: found.session.topic_title }, answer, sourceText: found.current.source_passage });
    db.prepare(`UPDATE session_answers SET status = 'answered', answer_text = ?, score = ?, covered_json = ?, missed_json = ?, completeness_json = ?, feedback_json = ?, answered_at = strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id = ?`)
      .run(answer.trim(), evaluation.contentScore, JSON.stringify(evaluation.matchedPoints), JSON.stringify(evaluation.missedPoints), JSON.stringify(evaluation.dimensionScores), JSON.stringify(evaluation), found.current.id);
    if (found.session.current_position >= found.session.question_count) return res.json(finish(db, found.session));
    db.prepare('UPDATE interview_sessions SET current_position = current_position + 1 WHERE id = ?').run(found.session.id);
    return res.json(sessionPayload(db, { ...found.session, current_position: found.session.current_position + 1 }, { reaction: evaluation.improvement }));
  });

  router.post('/:id/hint', (req, res) => {
    const db = req.app.get('db'); const found = ownedSession(db, Number(req.params.id), req.user.id);
    if (!found) return res.status(404).json({ error: { code: 'INTERVIEW_NOT_FOUND', message: 'Interview was not found.' } });
    if (!found.current || found.session.status === 'completed') return res.status(409).json({ error: { code: 'NO_CURRENT_QUESTION', message: 'There is no current question.' } });
    const level = req.body?.level; const levels = ['nudge', 'clue', 'answer']; const index = levels.indexOf(level);
    if (index < 0) return res.status(400).json({ error: { code: 'INVALID_HINT_LEVEL', message: 'Choose a valid hint level.' } });
    if (index + 1 > found.current.hints_used + 1) return res.status(409).json({ error: { code: 'HINT_ORDER', message: 'Use the previous hint first.' } });
    db.prepare('UPDATE session_answers SET hints_used = MAX(hints_used, ?) WHERE id = ?').run(index + 1, found.current.id);
    const hints = JSON.parse(found.current.hints_json);
    return res.json(sessionPayload(db, found.session, { hintLevel: index + 1, hint: hints[index] ?? (index === 2 ? found.current.source_passage : 'Focus on the key ideas from your notes.') }));
  });

  router.post('/:id/skip', (req, res) => {
    const db = req.app.get('db'); const found = ownedSession(db, Number(req.params.id), req.user.id);
    if (!found) return res.status(404).json({ error: { code: 'INTERVIEW_NOT_FOUND', message: 'Interview was not found.' } });
    if (found.session.status === 'completed') return res.json(sessionPayload(db, found.session));
    if (!found.current) return res.status(409).json({ error: { code: 'NO_CURRENT_QUESTION', message: 'There is no current question.' } });
    db.prepare("UPDATE session_answers SET status = 'skipped' WHERE id = ? AND status = 'pending'").run(found.current.id);
    if (found.session.current_position >= found.session.question_count) return res.json(finish(db, found.session));
    db.prepare('UPDATE interview_sessions SET current_position = current_position + 1 WHERE id = ?').run(found.session.id);
    return res.json(sessionPayload(db, { ...found.session, current_position: found.session.current_position + 1 }));
  });

  router.post('/:id/finish', (req, res) => {
    const db = req.app.get('db'); const found = ownedSession(db, Number(req.params.id), req.user.id);
    if (!found) return res.status(404).json({ error: { code: 'INTERVIEW_NOT_FOUND', message: 'Interview was not found.' } });
    return res.json(found.session.status === 'completed' ? sessionPayload(db, found.session) : finish(db, found.session));
  });
  return router;
}
