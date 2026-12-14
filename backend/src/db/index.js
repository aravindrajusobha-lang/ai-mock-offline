import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'node:url';
import Database from 'better-sqlite3';
import { paths } from '../config.js';

// Open DB with required pragmas
export const db = (() => {
  const db = new Database(paths.dbFile);
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');
  db.pragma('busy_timeout = 5000');
  db.pragma('synchronous = NORMAL');
  const migrationsDir = fileURLToPath(new URL('../../migrations/', import.meta.url));
  db.exec(fs.readFileSync(path.join(migrationsDir, '001_init.sql'), 'utf8'));
  const sessionColumns = new Set(db.pragma('table_info(interview_sessions)').map(column => column.name));
  const addedColumns = [
    ['role_title', "TEXT NOT NULL DEFAULT 'General'"],
    ['difficulty', "TEXT NOT NULL DEFAULT 'medium'"],
    ['interview_style', "TEXT NOT NULL DEFAULT 'standard'"],
    ['stage', "TEXT NOT NULL DEFAULT 'MAIN_QUESTIONS'"],
    ['active_prompt', 'TEXT'],
    ['active_prompt_kind', 'TEXT'],
    ['active_prompt_category', 'TEXT'],
    ['followups_used', 'INTEGER NOT NULL DEFAULT 0'],
    ['retry_used', 'INTEGER NOT NULL DEFAULT 0'],
    ['silence_prompted', 'INTEGER NOT NULL DEFAULT 0'],
    ['candidate_questions_count', 'INTEGER NOT NULL DEFAULT 0'],
    ['resume_stage', 'TEXT'],
  ];
  for (const [name, definition] of addedColumns) {
    if (!sessionColumns.has(name)) db.exec(`ALTER TABLE interview_sessions ADD COLUMN ${name} ${definition}`);
  }
  const answerColumns = new Set(db.pragma('table_info(session_answers)').map(column => column.name));
  if (!answerColumns.has('category')) db.exec("ALTER TABLE session_answers ADD COLUMN category TEXT NOT NULL DEFAULT 'Technical'");
  db.exec(`UPDATE interview_sessions AS s SET
    active_prompt = (SELECT a.question_text FROM session_answers a WHERE a.session_id = s.id AND a.position = s.current_position),
    active_prompt_kind = (SELECT a.question_type FROM session_answers a WHERE a.session_id = s.id AND a.position = s.current_position),
    active_prompt_category = (SELECT a.category FROM session_answers a WHERE a.session_id = s.id AND a.position = s.current_position),
    stage = 'MAIN_QUESTIONS'
    WHERE s.status = 'in_progress' AND s.active_prompt IS NULL`);
  db.exec(fs.readFileSync(path.join(migrationsDir, '002_interview_portal.sql'), 'utf8'));
  return db;
})();
