CREATE TABLE IF NOT EXISTS portal_books (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  description TEXT NOT NULL DEFAULT '',
  cover_image_url TEXT,
  category TEXT NOT NULL,
  display_order INTEGER NOT NULL DEFAULT 0,
  is_published INTEGER NOT NULL DEFAULT 0 CHECK (is_published IN (0, 1)),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  deleted_at TEXT
);

CREATE TABLE IF NOT EXISTS portal_primary_roles (
  id TEXT PRIMARY KEY,
  book_id TEXT NOT NULL REFERENCES portal_books(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  slug TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  display_order INTEGER NOT NULL DEFAULT 0,
  is_published INTEGER NOT NULL DEFAULT 0 CHECK (is_published IN (0, 1)),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  deleted_at TEXT,
  UNIQUE (book_id, slug)
);

CREATE TABLE IF NOT EXISTS portal_sub_roles (
  id TEXT PRIMARY KEY,
  primary_role_id TEXT NOT NULL REFERENCES portal_primary_roles(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  slug TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  display_order INTEGER NOT NULL DEFAULT 0,
  is_published INTEGER NOT NULL DEFAULT 0 CHECK (is_published IN (0, 1)),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  deleted_at TEXT,
  UNIQUE (primary_role_id, slug)
);

CREATE TABLE IF NOT EXISTS portal_specializations (
  id TEXT PRIMARY KEY,
  sub_role_id TEXT NOT NULL REFERENCES portal_sub_roles(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  slug TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  display_order INTEGER NOT NULL DEFAULT 0,
  is_published INTEGER NOT NULL DEFAULT 0 CHECK (is_published IN (0, 1)),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  deleted_at TEXT,
  UNIQUE (sub_role_id, slug)
);

CREATE TABLE IF NOT EXISTS portal_topics (
  id TEXT PRIMARY KEY,
  specialization_id TEXT NOT NULL REFERENCES portal_specializations(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  slug TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  display_order INTEGER NOT NULL DEFAULT 0,
  is_published INTEGER NOT NULL DEFAULT 0 CHECK (is_published IN (0, 1)),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  deleted_at TEXT,
  UNIQUE (specialization_id, slug)
);

CREATE TABLE IF NOT EXISTS portal_questions (
  id TEXT PRIMARY KEY,
  book_id TEXT NOT NULL REFERENCES portal_books(id) ON DELETE CASCADE,
  primary_role_id TEXT NOT NULL REFERENCES portal_primary_roles(id) ON DELETE CASCADE,
  sub_role_id TEXT REFERENCES portal_sub_roles(id) ON DELETE CASCADE,
  specialization_id TEXT REFERENCES portal_specializations(id) ON DELETE CASCADE,
  topic_id TEXT REFERENCES portal_topics(id) ON DELETE SET NULL,
  topic TEXT NOT NULL DEFAULT '',
  question TEXT NOT NULL,
  question_type TEXT NOT NULL CHECK (question_type IN (
    'multiple_choice', 'technical', 'coding', 'practical',
    'scenario_based', 'behavioral', 'hr'
  )),
  difficulty TEXT NOT NULL CHECK (difficulty IN ('beginner', 'intermediate', 'advanced')),
  stage TEXT NOT NULL DEFAULT 'L1' CHECK (stage IN ('L1', 'L2', 'L3', 'L4', 'L5', 'L6')),
  expected_answer TEXT NOT NULL DEFAULT '',
  explanation TEXT NOT NULL DEFAULT '',
  example TEXT NOT NULL DEFAULT '',
  code_solution TEXT,
  tags_json TEXT NOT NULL DEFAULT '[]',
  is_published INTEGER NOT NULL DEFAULT 0 CHECK (is_published IN (0, 1)),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  deleted_at TEXT
);

CREATE TABLE IF NOT EXISTS portal_question_answers (
  id TEXT PRIMARY KEY,
  question_id TEXT NOT NULL UNIQUE REFERENCES portal_questions(id) ON DELETE CASCADE,
  answer TEXT NOT NULL DEFAULT '',
  explanation TEXT NOT NULL DEFAULT '',
  example TEXT NOT NULL DEFAULT '',
  code_solution TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

CREATE TABLE IF NOT EXISTS portal_question_options (
  id TEXT PRIMARY KEY,
  question_id TEXT NOT NULL REFERENCES portal_questions(id) ON DELETE CASCADE,
  option_text TEXT NOT NULL,
  is_correct INTEGER NOT NULL DEFAULT 0 CHECK (is_correct IN (0, 1)),
  display_order INTEGER NOT NULL DEFAULT 0,
  UNIQUE (question_id, display_order)
);

CREATE TABLE IF NOT EXISTS portal_assessments (
  id TEXT PRIMARY KEY,
  book_id TEXT REFERENCES portal_books(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  is_published INTEGER NOT NULL DEFAULT 0 CHECK (is_published IN (0, 1)),
  created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  deleted_at TEXT
);

CREATE TABLE IF NOT EXISTS portal_assessment_questions (
  assessment_id TEXT NOT NULL REFERENCES portal_assessments(id) ON DELETE CASCADE,
  question_id TEXT NOT NULL REFERENCES portal_questions(id) ON DELETE CASCADE,
  display_order INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (assessment_id, question_id),
  UNIQUE (assessment_id, display_order)
);

CREATE TABLE IF NOT EXISTS portal_assessment_attempts (
  id TEXT PRIMARY KEY,
  assessment_id TEXT NOT NULL REFERENCES portal_assessments(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'in_progress' CHECK (status IN ('in_progress', 'completed')),
  score REAL,
  total_questions INTEGER NOT NULL DEFAULT 0,
  correct_answers INTEGER NOT NULL DEFAULT 0,
  started_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  completed_at TEXT,
  UNIQUE (id, user_id)
);

CREATE TABLE IF NOT EXISTS portal_user_answers (
  id TEXT PRIMARY KEY,
  attempt_id TEXT NOT NULL REFERENCES portal_assessment_attempts(id) ON DELETE CASCADE,
  question_id TEXT NOT NULL REFERENCES portal_questions(id) ON DELETE CASCADE,
  selected_option_id TEXT REFERENCES portal_question_options(id) ON DELETE SET NULL,
  answer_text TEXT NOT NULL DEFAULT '',
  is_correct INTEGER NOT NULL DEFAULT 0 CHECK (is_correct IN (0, 1)),
  score REAL NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  UNIQUE (attempt_id, question_id)
);

CREATE TABLE IF NOT EXISTS portal_user_progress (
  id TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  entity_type TEXT NOT NULL CHECK (entity_type IN (
    'book', 'role', 'sub_role', 'specialization', 'topic', 'question', 'assessment'
  )),
  entity_id TEXT NOT NULL,
  is_completed INTEGER NOT NULL DEFAULT 0 CHECK (is_completed IN (0, 1)),
  attempts INTEGER NOT NULL DEFAULT 0,
  correct_answers INTEGER NOT NULL DEFAULT 0,
  incorrect_answers INTEGER NOT NULL DEFAULT 0,
  score REAL,
  last_activity_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  UNIQUE (user_id, entity_type, entity_id)
);

CREATE TABLE IF NOT EXISTS portal_enrollments (
  id TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  book_id TEXT NOT NULL REFERENCES portal_books(id) ON DELETE CASCADE,
  enrolled_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  UNIQUE (user_id, book_id)
);

CREATE TABLE IF NOT EXISTS portal_saved_questions (
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  question_id TEXT NOT NULL REFERENCES portal_questions(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  PRIMARY KEY (user_id, question_id)
);

CREATE TABLE IF NOT EXISTS portal_mock_interviews (
  id TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  book_id TEXT REFERENCES portal_books(id) ON DELETE SET NULL,
  primary_role_id TEXT REFERENCES portal_primary_roles(id) ON DELETE SET NULL,
  sub_role_id TEXT REFERENCES portal_sub_roles(id) ON DELETE SET NULL,
  specialization_id TEXT REFERENCES portal_specializations(id) ON DELETE SET NULL,
  interview_type TEXT NOT NULL DEFAULT 'technical' CHECK (
    interview_type IN ('technical', 'hr', 'coding', 'behavioral')
  ),
  difficulty TEXT NOT NULL CHECK (difficulty IN ('beginner', 'intermediate', 'advanced')),
  question_count INTEGER NOT NULL CHECK (question_count BETWEEN 1 AND 50),
  status TEXT NOT NULL DEFAULT 'in_progress' CHECK (status IN ('in_progress', 'completed')),
  score REAL,
  started_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  completed_at TEXT
);

CREATE TABLE IF NOT EXISTS portal_mock_interview_questions (
  interview_id TEXT NOT NULL REFERENCES portal_mock_interviews(id) ON DELETE CASCADE,
  question_id TEXT NOT NULL REFERENCES portal_questions(id) ON DELETE CASCADE,
  display_order INTEGER NOT NULL,
  PRIMARY KEY (interview_id, question_id),
  UNIQUE (interview_id, display_order)
);

CREATE TABLE IF NOT EXISTS portal_mock_interview_answers (
  id TEXT PRIMARY KEY,
  interview_id TEXT NOT NULL REFERENCES portal_mock_interviews(id) ON DELETE CASCADE,
  question_id TEXT NOT NULL REFERENCES portal_questions(id) ON DELETE CASCADE,
  answer_text TEXT NOT NULL DEFAULT '',
  selected_option_id TEXT REFERENCES portal_question_options(id) ON DELETE SET NULL,
  is_correct INTEGER NOT NULL DEFAULT 0 CHECK (is_correct IN (0, 1)),
  score REAL NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  UNIQUE (interview_id, question_id)
);

CREATE INDEX IF NOT EXISTS idx_portal_primary_roles_book_order
  ON portal_primary_roles(book_id, is_published, display_order);
CREATE INDEX IF NOT EXISTS idx_portal_sub_roles_parent_order
  ON portal_sub_roles(primary_role_id, is_published, display_order);
CREATE INDEX IF NOT EXISTS idx_portal_specializations_parent_order
  ON portal_specializations(sub_role_id, is_published, display_order);
CREATE INDEX IF NOT EXISTS idx_portal_topics_parent_order
  ON portal_topics(specialization_id, is_published, display_order);
CREATE INDEX IF NOT EXISTS idx_portal_questions_filters
  ON portal_questions(book_id, primary_role_id, sub_role_id, specialization_id, is_published);
CREATE INDEX IF NOT EXISTS idx_portal_assessment_attempts_user
  ON portal_assessment_attempts(user_id, started_at DESC);
CREATE INDEX IF NOT EXISTS idx_portal_mock_interviews_user
  ON portal_mock_interviews(user_id, started_at DESC);
CREATE INDEX IF NOT EXISTS idx_portal_user_progress_user
  ON portal_user_progress(user_id, entity_type, last_activity_at DESC);
