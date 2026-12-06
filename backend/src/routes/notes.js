import { Router } from 'express';
import multer from 'multer';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { requireAuth } from '../middleware/requireAuth.js';

const MAX_FILE_SIZE = 1024 * 1024;
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: MAX_FILE_SIZE, files: 1 } });
const allowedExtension = /\.(txt|md)$/i;

function splitDocument(text, fallbackTitle) {
  const lines = text.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').split('\n');
  const firstLine = lines.find((line) => line.trim())?.trim() || '';
  const headingTitle = firstLine.match(/^#{1,6}\s+(.+?)\s*#*$/)?.[1]?.trim();
  const title = (headingTitle || fallbackTitle || firstLine.replace(/^#{1,6}\s+/, '').trim()).slice(0, 160) || 'My notes';

  const topics = [];
  let current = { title: title === 'My notes' ? 'All notes' : title, paragraphs: [] };
  let sawHeading = false;
  for (const line of lines) {
    const heading = line.trim().match(/^#{1,6}\s+(.+?)\s*#*$/);
    if (heading) {
      sawHeading = true;
      if (current.paragraphs.length || topics.length) topics.push(current);
      current = { title: heading[1].trim().slice(0, 160) || 'Topic', paragraphs: [] };
      continue;
    }
    if (line.trim()) current.paragraphs.push(line.trim());
    else if (current.paragraphs.length && current.paragraphs[current.paragraphs.length - 1] !== '') current.paragraphs.push('');
  }
  if (current.paragraphs.length || topics.length === 0) topics.push(current);

  // Plain text files have no heading markers, so split paragraphs into usable chunks under one topic.
  if (!sawHeading && topics.length === 1) {
    const paragraphs = topics[0].paragraphs.join('\n').split(/\n\s*\n/).map((part) => part.trim()).filter(Boolean);
    topics[0].paragraphs = paragraphs;
  } else {
    for (const topic of topics) topic.paragraphs = topic.paragraphs.join('\n').split(/\n\s*\n/).map((part) => part.trim()).filter(Boolean);
  }
  return { title, topics };
}

function insertNote(db, userId, text, filename = null) {
  const cleanText = text.replace(/^\uFEFF/, '').trim();
  if (!cleanText) {
    const error = new Error('Add some text before importing notes.');
    error.status = 400;
    error.code = 'EMPTY_NOTES';
    throw error;
  }
  if (Buffer.byteLength(cleanText, 'utf8') > MAX_FILE_SIZE) {
    const error = new Error('Notes must be 1 MiB or smaller.');
    error.status = 413;
    error.code = 'TEXT_TOO_LARGE';
    throw error;
  }

  const fallbackTitle = filename ? path.basename(filename, path.extname(filename)) : null;
  const { title, topics } = splitDocument(cleanText, fallbackTitle);
  const contentHash = createHash('sha256').update(cleanText).digest('hex');
  const dbTransaction = db.transaction(() => {
    const noteResult = db.prepare(`INSERT INTO note_sets
      (owner_user_id, title, source_type, original_filename, content_hash, char_count)
      VALUES (?, ?, ?, ?, ?, ?)`)
      .run(userId, title, filename ? (path.extname(filename).toLowerCase() === '.md' ? 'md' : 'txt') : 'paste', filename, contentHash, cleanText.length);
    const noteId = Number(noteResult.lastInsertRowid);
    const addTopic = db.prepare('INSERT INTO topics (note_set_id, title, position) VALUES (?, ?, ?)');
    const addChunk = db.prepare('INSERT INTO chunks (note_set_id, topic_id, position, text, keywords_json) VALUES (?, ?, ?, ?, ?)');
    const addQuestion = db.prepare(`INSERT INTO questions
      (note_set_id, topic_id, chunk_id, type, difficulty, text, source_passage, key_points_json, hints_json, origin)
      VALUES (?, ?, ?, 'interview_style', 1, ?, ?, ?, ?, 'generated')`);
    let questionCount = 0;
    topics.forEach((topic, topicIndex) => {
      const topicResult = addTopic.run(noteId, topic.title || `Topic ${topicIndex + 1}`, topicIndex + 1);
      const topicId = Number(topicResult.lastInsertRowid);
      topic.paragraphs.forEach((paragraph, paragraphIndex) => {
        const words = [...new Set((paragraph.toLowerCase().match(/[a-z0-9]{3,}/g) || []).slice(0, 20))];
        const chunkResult = addChunk.run(noteId, topicId, paragraphIndex + 1, paragraph, JSON.stringify(words));
        addQuestion.run(noteId, topicId, Number(chunkResult.lastInsertRowid), 'Explain the main idea in this passage.', paragraph, JSON.stringify([paragraph]), JSON.stringify([]));
        questionCount += 1;
      });
    });
    return { id: noteId, title, source_type: filename ? (path.extname(filename).toLowerCase() === '.md' ? 'md' : 'txt') : 'paste', char_count: cleanText.length, questionCount, topicCount: topics.length };
  });
  return dbTransaction();
}

function sendImportResult(res, note) {
  const { questionCount, topicCount, ...publicNote } = note;
  return res.status(201).json({
    note: publicNote,
    preview: { title: note.title, topicCount, possibleQuestionCount: questionCount },
  });
}

export function createNotesRouter() {
  const router = Router();
  router.use(requireAuth);

  router.get('/', (req, res) => {
    const db = req.app.get('db');
    const rows = db.prepare(`SELECT id, title, source_type, original_filename, char_count, created_at
      FROM note_sets WHERE owner_user_id = ? ORDER BY created_at DESC, id DESC`).all(req.user.id);
    const topicsQuery = db.prepare('SELECT id, title, position FROM topics WHERE note_set_id = ? ORDER BY position');
    const notes = rows.map((row) => ({ ...row, topics: topicsQuery.all(row.id) }));
    return res.json({ notes });
  });

  router.post('/', (req, res, next) => {
    try {
      if (typeof req.body?.text !== 'string') {
        return res.status(400).json({ error: { code: 'INVALID_NOTES', message: 'Send the notes as text.' } });
      }
      return sendImportResult(res, insertNote(req.app.get('db'), req.user.id, req.body.text));
    } catch (error) { return next(error); }
  });

  router.post('/upload', (req, res, next) => {
    upload.single('file')(req, res, (uploadError) => {
      if (uploadError) {
        if (uploadError.code === 'LIMIT_FILE_SIZE') {
          return res.status(413).json({ error: { code: 'FILE_TOO_LARGE', message: 'Files must be 1 MiB or smaller.' } });
        }
        return next(uploadError);
      }
      try {
        if (!req.file) return res.status(400).json({ error: { code: 'FILE_REQUIRED', message: 'Choose a .txt or .md file.' } });
        if (!allowedExtension.test(req.file.originalname)) {
          return res.status(400).json({ error: { code: 'UNSUPPORTED_FILE_TYPE', message: 'Only .txt and .md files are supported.' } });
        }
        const text = req.file.buffer.toString('utf8');
        if (text.includes('\uFFFD')) return res.status(400).json({ error: { code: 'INVALID_TEXT_ENCODING', message: 'The file must contain valid UTF-8 text.' } });
        return sendImportResult(res, insertNote(req.app.get('db'), req.user.id, text, req.file.originalname));
      } catch (error) { return next(error); }
    });
  });

  router.delete('/:id', (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isSafeInteger(id) || id < 1) {
      return res.status(400).json({ error: { code: 'INVALID_NOTE_ID', message: 'Note id is invalid.' } });
    }
    const result = req.app.get('db').prepare('DELETE FROM note_sets WHERE id = ? AND owner_user_id = ?').run(id, req.user.id);
    if (result.changes === 0) return res.status(404).json({ error: { code: 'NOTE_NOT_FOUND', message: 'Note set was not found.' } });
    return res.status(204).end();
  });
  return router;
}
