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
  return db;
})();
