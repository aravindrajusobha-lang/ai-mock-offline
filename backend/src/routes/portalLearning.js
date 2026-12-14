import { Router } from 'express';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { requireAuth } from '../middleware/requireAuth.js';
import { requireAdmin } from '../middleware/requireAdmin.js';
import {
  failure,
  paginationResult,
  parseBody,
  parsePagination,
  serializeRow,
  success,
  validationFailure,
} from '../utils/portalApi.js';

const uuid = z.string().uuid();
const difficulties = ['beginner', 'intermediate', 'advanced'];
const interviewTypes = ['technical', 'hr', 'coding', 'behavioral'];
const assessmentSchema = z.object({
  title: z.string().trim().min(2).max(160),
  description: z.string().trim().max(2000).default(''),
  bookId: uuid.nullable().optional(),
  questionIds: z.array(uuid).min(1).max(100),
  isPublished: z.boolean().default(false),
});
const assessmentSubmitSchema = z.object({
  attemptId: uuid,
  answers: z.array(z.object({
    questionId: uuid,
    answerText: z.string().trim().max(20000).default(''),
    selectedOptionId: uuid.nullable().optional(),
  })).min(1).max(100),
});
const progressSchema = z.object({
  entityType: z.enum(['book', 'role', 'sub_role', 'specialization', 'topic', 'question', 'assessment']),
  entityId: uuid,
  isCompleted: z.boolean().default(true),
});
const interviewSchema = z.object({
  bookId: uuid.optional(),
  primaryRoleId: uuid.optional(),
  subRoleId: uuid.optional(),
  specializationId: uuid.optional(),
  interviewType: z.enum(interviewTypes).default('technical'),
  difficulty: z.enum(difficulties).default('intermediate'),
  questionCount: z.coerce.number().int().min(1).max(50).default(5),
}).refine(value => value.bookId || value.primaryRoleId, {
  message: 'Select a book or primary role.',
  path: ['bookId'],
});
const interviewSubmitSchema = z.object({
  answers: z.array(z.object({
    questionId: uuid,
    answerText: z.string().trim().max(20000).default(''),
    selectedOptionId: uuid.nullable().optional(),
  })).min(1).max(50),
});

const progressTables = {
  book: 'portal_books',
  role: 'portal_primary_roles',
  sub_role: 'portal_sub_roles',
  specialization: 'portal_specializations',
  topic: 'portal_topics',
  question: 'portal_questions',
  assessment: 'portal_assessments',
};

function visibleRecord(db, table, id) {
  return db.prepare(`SELECT id FROM ${table}
    WHERE id = ? AND is_published = 1 AND deleted_at IS NULL`).get(id);
}

function upsertProgress(db, {
  userId,
  entityType,
  entityId,
  isCompleted = false,
  score,
  correctAnswers,
  incorrectAnswers,
}) {
  db.prepare(`INSERT INTO portal_user_progress
    (id, user_id, entity_type, entity_id, is_completed, attempts, correct_answers, incorrect_answers, score)
    VALUES (?, ?, ?, ?, ?, 1, ?, ?, ?)
    ON CONFLICT(user_id, entity_type, entity_id) DO UPDATE SET
      is_completed = MAX(portal_user_progress.is_completed, excluded.is_completed),
      attempts = portal_user_progress.attempts + 1,
      correct_answers = portal_user_progress.correct_answers + excluded.correct_answers,
      incorrect_answers = portal_user_progress.incorrect_answers + excluded.incorrect_answers,
      score = CASE WHEN excluded.score IS NULL THEN portal_user_progress.score ELSE excluded.score END,
      last_activity_at = strftime('%Y-%m-%dT%H:%M:%fZ','now'),
      updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now')`)
    .run(randomUUID(), userId, entityType, entityId, Number(isCompleted),
      correctAnswers ?? 0, incorrectAnswers ?? 0, score ?? null);
}

function answerScore(db, question, answer) {
  if (question.question_type === 'multiple_choice') {
    const correct = db.prepare(`SELECT id FROM portal_question_options
      WHERE question_id = ? AND is_correct = 1`).get(question.id);
    const correctAnswer = Boolean(correct && answer.selectedOptionId === correct.id);
    return { score: correctAnswer ? 100 : 0, isCorrect: correctAnswer };
  }

  const expectedWords = new Set(String(question.expected_answer || '')
    .toLowerCase().match(/[a-z0-9]{4,}/g) ?? []);
  const answerWords = new Set(String(answer.answerText || '')
    .toLowerCase().match(/[a-z0-9]{4,}/g) ?? []);
  const stopWords = new Set(['this', 'that', 'with', 'from', 'have', 'will', 'when', 'where', 'what', 'which', 'should', 'would', 'could', 'their', 'there', 'about']);
  const keywords = [...expectedWords].filter(word => !stopWords.has(word));
  if (keywords.length === 0 || answerWords.size === 0) return { score: 0, isCorrect: false };
  const covered = keywords.filter(word => answerWords.has(word)).length;
  const score = Math.round((covered / keywords.length) * 100);
  return { score, isCorrect: score >= 60 };
}

function questionForAttempt(db, questionId, revealAnswer = false) {
  const row = db.prepare(`SELECT id, topic, question, question_type, difficulty, stage,
      expected_answer, explanation, example, code_solution
    FROM portal_questions WHERE id = ? AND deleted_at IS NULL`).get(questionId);
  if (!row) return null;
  const question = {
    id: row.id,
    topic: row.topic,
    question: row.question,
    questionType: row.question_type,
    difficulty: row.difficulty,
    stage: row.stage,
    options: db.prepare(`SELECT id, option_text AS text, display_order AS displayOrder
      FROM portal_question_options WHERE question_id = ? ORDER BY display_order`).all(questionId),
  };
  if (revealAnswer) {
    question.expectedAnswer = row.expected_answer;
    question.explanation = row.explanation;
    question.example = row.example;
    question.codeSolution = row.code_solution;
    question.options = db.prepare(`SELECT id, option_text AS text, display_order AS displayOrder, is_correct AS isCorrect
      FROM portal_question_options WHERE question_id = ? ORDER BY display_order`).all(questionId)
      .map(option => ({ ...option, isCorrect: Boolean(option.isCorrect) }));
  }
  return question;
}

function assessmentDetails(db, assessment, includeQuestions = false) {
  const result = {
    ...serializeRow(assessment),
    questionCount: db.prepare(`SELECT COUNT(*) AS count FROM portal_assessment_questions aq
      JOIN portal_questions q ON q.id = aq.question_id
      WHERE aq.assessment_id = ? AND q.is_published = 1 AND q.deleted_at IS NULL`).get(assessment.id).count,
  };
  if (includeQuestions) {
    const questions = db.prepare(`SELECT q.id FROM portal_assessment_questions aq
      JOIN portal_questions q ON q.id = aq.question_id
      WHERE aq.assessment_id = ? AND q.is_published = 1 AND q.deleted_at IS NULL
      ORDER BY aq.display_order`).all(assessment.id);
    result.questions = questions.map(({ id }) => questionForAttempt(db, id));
  }
  return result;
}

function mockInterviewDetails(db, interview, revealAnswers = false) {
  const questions = db.prepare(`SELECT q.id FROM portal_mock_interview_questions iq
    JOIN portal_questions q ON q.id = iq.question_id
    WHERE iq.interview_id = ? ORDER BY iq.display_order`).all(interview.id);
  const result = {
    ...serializeRow(interview),
    questions: questions.map(({ id }) => questionForAttempt(db, id, revealAnswers)),
  };
  if (revealAnswers) {
    result.answers = db.prepare(`SELECT question_id AS questionId, answer_text AS answerText,
      selected_option_id AS selectedOptionId, is_correct AS isCorrect, score
      FROM portal_mock_interview_answers WHERE interview_id = ?`).all(interview.id)
      .map(answer => ({ ...answer, isCorrect: Boolean(answer.isCorrect) }));
  }
  return result;
}

function validateInterviewHierarchy(db, input) {
  let bookId = input.bookId;
  if (input.primaryRoleId) {
    const role = db.prepare(`SELECT book_id FROM portal_primary_roles
      WHERE id = ? AND is_published = 1 AND deleted_at IS NULL`).get(input.primaryRoleId);
    if (!role) return { error: 'Primary role not found.' };
    if (bookId && role.book_id !== bookId) return { error: 'The primary role does not belong to this book.' };
    bookId = role.book_id;
  }
  if (bookId && !visibleRecord(db, 'portal_books', bookId)) return { error: 'Book not found.' };
  if (input.subRoleId) {
    const subRole = db.prepare(`SELECT primary_role_id FROM portal_sub_roles
      WHERE id = ? AND is_published = 1 AND deleted_at IS NULL`).get(input.subRoleId);
    if (!subRole || subRole.primary_role_id !== input.primaryRoleId) return { error: 'The sub-role does not belong to this primary role.' };
  }
  if (input.specializationId) {
    const specialization = db.prepare(`SELECT sub_role_id FROM portal_specializations
      WHERE id = ? AND is_published = 1 AND deleted_at IS NULL`).get(input.specializationId);
    if (!specialization || specialization.sub_role_id !== input.subRoleId) return { error: 'The specialization does not belong to this sub-role.' };
  }
  return { bookId };
}

export function createPortalLearningRouter() {
  const router = Router();

  router.get('/assessments', (req, res) => {
    const pagination = parsePagination(req.query, res);
    if (!pagination) return;
    const db = req.app.get('db');
    const total = db.prepare(`SELECT COUNT(*) AS total FROM portal_assessments
      WHERE is_published = 1 AND deleted_at IS NULL`).get().total;
    const rows = db.prepare(`SELECT * FROM portal_assessments
      WHERE is_published = 1 AND deleted_at IS NULL
      ORDER BY created_at DESC LIMIT ? OFFSET ?`).all(pagination.limit, pagination.offset);
    return success(res, rows.map(row => assessmentDetails(db, row)), 'Assessments retrieved successfully.',
      200, paginationResult(pagination.page, pagination.limit, total));
  });

  router.post('/assessments', requireAuth, requireAdmin, (req, res) => {
    const input = parseBody(assessmentSchema, req, res);
    if (!input) return;
    const db = req.app.get('db');
    if (input.bookId && !visibleRecord(db, 'portal_books', input.bookId)) return failure(res, 404, 'Book not found.');
    const uniqueQuestionIds = [...new Set(input.questionIds)];
    if (uniqueQuestionIds.length !== input.questionIds.length) return failure(res, 400, 'Question IDs must be unique.');
    const placeholders = uniqueQuestionIds.map(() => '?').join(', ');
    const found = db.prepare(`SELECT id FROM portal_questions WHERE id IN (${placeholders}) AND deleted_at IS NULL`).all(...uniqueQuestionIds);
    if (found.length !== uniqueQuestionIds.length) return failure(res, 400, 'One or more questions do not exist.');

    const id = randomUUID();
    const create = db.transaction(() => {
      db.prepare(`INSERT INTO portal_assessments
        (id, book_id, title, description, is_published, created_by)
        VALUES (?, ?, ?, ?, ?, ?)`)
        .run(id, input.bookId ?? null, input.title, input.description, Number(input.isPublished), req.user.id);
      const insert = db.prepare(`INSERT INTO portal_assessment_questions
        (assessment_id, question_id, display_order) VALUES (?, ?, ?)`);
      uniqueQuestionIds.forEach((questionId, index) => insert.run(id, questionId, index));
    });
    try {
      create();
    } catch (error) {
      if (String(error?.code).startsWith('SQLITE_CONSTRAINT')) return failure(res, 409, 'Assessment could not be created.');
      throw error;
    }
    return success(res, assessmentDetails(db, db.prepare('SELECT * FROM portal_assessments WHERE id = ?').get(id), true),
      'Assessment created successfully.', 201);
  });

  router.get('/assessments/:id', (req, res) => {
    if (!uuid.safeParse(req.params.id).success) return failure(res, 400, 'Invalid assessment ID.');
    const db = req.app.get('db');
    const assessment = db.prepare(`SELECT * FROM portal_assessments
      WHERE id = ? AND is_published = 1 AND deleted_at IS NULL`).get(req.params.id);
    if (!assessment) return failure(res, 404, 'Assessment not found.');
    return success(res, assessmentDetails(db, assessment, true), 'Assessment retrieved successfully.');
  });

  router.post('/assessments/:id/start', requireAuth, (req, res) => {
    if (!uuid.safeParse(req.params.id).success) return failure(res, 400, 'Invalid assessment ID.');
    const db = req.app.get('db');
    const assessment = db.prepare(`SELECT * FROM portal_assessments
      WHERE id = ? AND is_published = 1 AND deleted_at IS NULL`).get(req.params.id);
    if (!assessment) return failure(res, 404, 'Assessment not found.');
    const questions = db.prepare(`SELECT q.id FROM portal_assessment_questions aq
      JOIN portal_questions q ON q.id = aq.question_id
      WHERE aq.assessment_id = ? AND q.is_published = 1 AND q.deleted_at IS NULL
      ORDER BY aq.display_order`).all(assessment.id);
    if (questions.length === 0) return failure(res, 409, 'This assessment has no published questions.');
    const attemptId = randomUUID();
    db.prepare(`INSERT INTO portal_assessment_attempts
      (id, assessment_id, user_id, total_questions) VALUES (?, ?, ?, ?)`)
      .run(attemptId, assessment.id, req.user.id, questions.length);
    return success(res, {
      attemptId,
      assessment: serializeRow(assessment),
      questions: questions.map(({ id }) => questionForAttempt(db, id)),
    }, 'Assessment started successfully.', 201);
  });

  router.post('/assessments/:id/submit', requireAuth, (req, res) => {
    if (!uuid.safeParse(req.params.id).success) return failure(res, 400, 'Invalid assessment ID.');
    const input = parseBody(assessmentSubmitSchema, req, res);
    if (!input) return;
    const uniqueIds = new Set(input.answers.map(answer => answer.questionId));
    if (uniqueIds.size !== input.answers.length) return failure(res, 400, 'Each question may be answered only once.');
    const db = req.app.get('db');
    const attempt = db.prepare(`SELECT * FROM portal_assessment_attempts
      WHERE id = ? AND assessment_id = ? AND user_id = ?`)
      .get(input.attemptId, req.params.id, req.user.id);
    if (!attempt) return failure(res, 404, 'Assessment attempt not found.');
    if (attempt.status !== 'in_progress') return failure(res, 409, 'This assessment has already been submitted.');
    const questions = db.prepare(`SELECT q.* FROM portal_assessment_questions aq
      JOIN portal_questions q ON q.id = aq.question_id
      WHERE aq.assessment_id = ? AND q.is_published = 1 AND q.deleted_at IS NULL
      ORDER BY aq.display_order`).all(attempt.assessment_id);
    if (input.answers.length !== questions.length || questions.some(question => !uniqueIds.has(question.id))) {
      return failure(res, 400, 'Submit exactly one answer for every assessment question.');
    }

    const scored = questions.map(question => {
      const answer = input.answers.find(item => item.questionId === question.id);
      if (answer.selectedOptionId) {
        const option = db.prepare(`SELECT id FROM portal_question_options
          WHERE id = ? AND question_id = ?`).get(answer.selectedOptionId, question.id);
        if (!option) return null;
      }
      return { question, answer, ...answerScore(db, question, answer) };
    });
    if (scored.some(item => item === null)) return failure(res, 400, 'An answer option does not belong to its question.');
    const correctAnswers = scored.filter(item => item.isCorrect).length;
    const score = Math.round(scored.reduce((sum, item) => sum + item.score, 0) / scored.length);
    const complete = db.transaction(() => {
      const insert = db.prepare(`INSERT INTO portal_user_answers
        (id, attempt_id, question_id, selected_option_id, answer_text, is_correct, score)
        VALUES (?, ?, ?, ?, ?, ?, ?)`);
      for (const item of scored) {
        insert.run(randomUUID(), attempt.id, item.question.id, item.answer.selectedOptionId ?? null,
          item.answer.answerText, Number(item.isCorrect), item.score);
        upsertProgress(db, {
          userId: req.user.id,
          entityType: 'question',
          entityId: item.question.id,
          isCompleted: true,
          correctAnswers: Number(item.isCorrect),
          incorrectAnswers: Number(!item.isCorrect),
        });
      }
      db.prepare(`UPDATE portal_assessment_attempts SET status = 'completed', score = ?,
        correct_answers = ?, completed_at = strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id = ?`)
        .run(score, correctAnswers, attempt.id);
      upsertProgress(db, {
        userId: req.user.id,
        entityType: 'assessment',
        entityId: attempt.assessment_id,
        isCompleted: true,
        score,
        correctAnswers,
        incorrectAnswers: questions.length - correctAnswers,
      });
    });
    complete();

    const answers = scored.map(item => ({
      questionId: item.question.id,
      answerText: item.answer.answerText,
      selectedOptionId: item.answer.selectedOptionId ?? null,
      isCorrect: item.isCorrect,
      score: item.score,
      question: questionForAttempt(db, item.question.id, true),
    }));
    return success(res, {
      attemptId: attempt.id,
      score,
      totalQuestions: questions.length,
      correctAnswers,
      answers,
    }, 'Assessment submitted successfully.');
  });

  router.get('/progress/dashboard', requireAuth, (req, res) => {
    const db = req.app.get('db');
    const books = db.prepare(`SELECT b.*, e.enrolled_at AS enrolled_at,
      (SELECT COUNT(*) FROM portal_topics t
        JOIN portal_specializations s ON s.id = t.specialization_id
        JOIN portal_sub_roles sr ON sr.id = s.sub_role_id
        JOIN portal_primary_roles r ON r.id = sr.primary_role_id
        WHERE r.book_id = b.id AND t.is_published = 1 AND t.deleted_at IS NULL) AS total_topics,
      (SELECT COUNT(*) FROM portal_user_progress p
        JOIN portal_topics t ON t.id = p.entity_id
        JOIN portal_specializations s ON s.id = t.specialization_id
        JOIN portal_sub_roles sr ON sr.id = s.sub_role_id
        JOIN portal_primary_roles r ON r.id = sr.primary_role_id
        WHERE p.user_id = e.user_id AND p.entity_type = 'topic' AND p.is_completed = 1
          AND t.is_published = 1 AND t.deleted_at IS NULL AND r.book_id = b.id) AS completed_topics
      FROM portal_enrollments e JOIN portal_books b ON b.id = e.book_id
      WHERE e.user_id = ? AND b.deleted_at IS NULL ORDER BY e.enrolled_at DESC`)
      .all(req.user.id).map(book => ({
        ...serializeRow(book),
        totalTopics: book.total_topics,
        completedTopics: book.completed_topics,
        completionPercentage: book.total_topics === 0 ? 0 : Math.round((book.completed_topics / book.total_topics) * 100),
      }));
    const summary = db.prepare(`SELECT
      COUNT(*) AS trackedItems,
      COALESCE(SUM(CASE WHEN entity_type = 'question' THEN attempts ELSE 0 END), 0) AS attemptedQuestions,
      COALESCE(SUM(CASE WHEN entity_type = 'question' THEN correct_answers ELSE 0 END), 0) AS correctAnswers,
      COALESCE(SUM(CASE WHEN entity_type = 'question' THEN incorrect_answers ELSE 0 END), 0) AS incorrectAnswers
      FROM portal_user_progress WHERE user_id = ?`).get(req.user.id);
    const activeDates = db.prepare(`SELECT DISTINCT date(last_activity_at) AS active_date
      FROM portal_user_progress WHERE user_id = ? ORDER BY active_date DESC LIMIT 365`)
      .all(req.user.id).map(row => row.active_date);
    let learningStreak = 0;
    const expected = new Date();
    expected.setUTCHours(0, 0, 0, 0);
    if (activeDates[0] === expected.toISOString().slice(0, 10)) {
      for (const activeDate of activeDates) {
        if (activeDate !== expected.toISOString().slice(0, 10)) break;
        learningStreak += 1;
        expected.setUTCDate(expected.getUTCDate() - 1);
      }
    }
    return success(res, { books, summary, learningStreak }, 'Progress dashboard retrieved successfully.');
  });

  router.get('/progress/books/:bookId', requireAuth, (req, res) => {
    if (!uuid.safeParse(req.params.bookId).success) return failure(res, 400, 'Invalid book ID.');
    const db = req.app.get('db');
    if (!visibleRecord(db, 'portal_books', req.params.bookId)) return failure(res, 404, 'Book not found.');
    const rows = db.prepare(`SELECT * FROM portal_user_progress
      WHERE user_id = ? AND (
        (entity_type = 'book' AND entity_id = ?)
        OR entity_id IN (SELECT id FROM portal_primary_roles WHERE book_id = ?)
        OR entity_id IN (SELECT sr.id FROM portal_sub_roles sr JOIN portal_primary_roles r ON r.id = sr.primary_role_id WHERE r.book_id = ?)
        OR entity_id IN (SELECT s.id FROM portal_specializations s JOIN portal_sub_roles sr ON sr.id = s.sub_role_id JOIN portal_primary_roles r ON r.id = sr.primary_role_id WHERE r.book_id = ?)
        OR entity_id IN (SELECT t.id FROM portal_topics t JOIN portal_specializations s ON s.id = t.specialization_id JOIN portal_sub_roles sr ON sr.id = s.sub_role_id JOIN portal_primary_roles r ON r.id = sr.primary_role_id WHERE r.book_id = ?)
        OR entity_id IN (SELECT q.id FROM portal_questions q WHERE q.book_id = ?)
      ) ORDER BY last_activity_at DESC`).all(req.user.id, req.params.bookId, req.params.bookId,
      req.params.bookId, req.params.bookId, req.params.bookId, req.params.bookId);
    return success(res, rows.map(serializeRow), 'Book progress retrieved successfully.');
  });

  router.get('/progress/roles/:roleId', requireAuth, (req, res) => {
    if (!uuid.safeParse(req.params.roleId).success) return failure(res, 400, 'Invalid role ID.');
    const db = req.app.get('db');
    const role = db.prepare(`SELECT id FROM portal_primary_roles
      WHERE id = ? AND is_published = 1 AND deleted_at IS NULL`).get(req.params.roleId);
    if (!role) return failure(res, 404, 'Role not found.');
    const rows = db.prepare(`SELECT * FROM portal_user_progress
      WHERE user_id = ? AND (
        (entity_type = 'role' AND entity_id = ?)
        OR entity_id IN (SELECT id FROM portal_sub_roles WHERE primary_role_id = ?)
        OR entity_id IN (SELECT s.id FROM portal_specializations s JOIN portal_sub_roles sr ON sr.id = s.sub_role_id WHERE sr.primary_role_id = ?)
        OR entity_id IN (SELECT t.id FROM portal_topics t JOIN portal_specializations s ON s.id = t.specialization_id JOIN portal_sub_roles sr ON sr.id = s.sub_role_id WHERE sr.primary_role_id = ?)
        OR entity_id IN (SELECT q.id FROM portal_questions q WHERE q.primary_role_id = ?)
      ) ORDER BY last_activity_at DESC`).all(req.user.id, req.params.roleId, req.params.roleId,
      req.params.roleId, req.params.roleId, req.params.roleId);
    return success(res, rows.map(serializeRow), 'Role progress retrieved successfully.');
  });

  router.post('/progress/update', requireAuth, (req, res) => {
    const input = parseBody(progressSchema, req, res);
    if (!input) return;
    const db = req.app.get('db');
    const table = progressTables[input.entityType];
    if (!visibleRecord(db, table, input.entityId)) return failure(res, 404, 'Progress item was not found or is unpublished.');
    const update = db.transaction(() => {
      upsertProgress(db, { userId: req.user.id, entityType: input.entityType, entityId: input.entityId, isCompleted: input.isCompleted });
      if (input.entityType === 'book') {
        db.prepare(`INSERT INTO portal_enrollments (id, user_id, book_id) VALUES (?, ?, ?)
          ON CONFLICT(user_id, book_id) DO NOTHING`).run(randomUUID(), req.user.id, input.entityId);
      }
    });
    update();
    return success(res, { entityType: input.entityType, entityId: input.entityId, isCompleted: input.isCompleted },
      'Progress updated successfully.');
  });

  router.get('/saved-questions', requireAuth, (req, res) => {
    const pagination = parsePagination(req.query, res);
    if (!pagination) return;
    const db = req.app.get('db');
    const total = db.prepare(`SELECT COUNT(*) AS total FROM portal_saved_questions s
      JOIN portal_questions q ON q.id = s.question_id
      WHERE s.user_id = ? AND q.is_published = 1 AND q.deleted_at IS NULL`).get(req.user.id).total;
    const rows = db.prepare(`SELECT q.* FROM portal_saved_questions s
      JOIN portal_questions q ON q.id = s.question_id
      WHERE s.user_id = ? AND q.is_published = 1 AND q.deleted_at IS NULL
      ORDER BY s.created_at DESC LIMIT ? OFFSET ?`).all(req.user.id, pagination.limit, pagination.offset);
    return success(res, rows.map(serializeRow), 'Saved questions retrieved successfully.',
      200, paginationResult(pagination.page, pagination.limit, total));
  });

  router.post('/saved-questions/:questionId', requireAuth, (req, res) => {
    if (!uuid.safeParse(req.params.questionId).success) return failure(res, 400, 'Invalid question ID.');
    const db = req.app.get('db');
    if (!visibleRecord(db, 'portal_questions', req.params.questionId)) return failure(res, 404, 'Question not found.');
    db.prepare(`INSERT INTO portal_saved_questions (user_id, question_id)
      VALUES (?, ?) ON CONFLICT(user_id, question_id) DO NOTHING`).run(req.user.id, req.params.questionId);
    return success(res, { questionId: req.params.questionId }, 'Question saved successfully.', 201);
  });

  router.delete('/saved-questions/:questionId', requireAuth, (req, res) => {
    if (!uuid.safeParse(req.params.questionId).success) return failure(res, 400, 'Invalid question ID.');
    const result = req.app.get('db').prepare(`DELETE FROM portal_saved_questions
      WHERE user_id = ? AND question_id = ?`).run(req.user.id, req.params.questionId);
    if (!result.changes) return failure(res, 404, 'Saved question not found.');
    return success(res, { questionId: req.params.questionId }, 'Question removed from saved questions.');
  });

  router.post('/mock-interviews', requireAuth, (req, res) => {
    const input = parseBody(interviewSchema, req, res);
    if (!input) return;
    const db = req.app.get('db');
    const hierarchy = validateInterviewHierarchy(db, input);
    if (hierarchy.error) return failure(res, 400, hierarchy.error);
    const filterValues = [];
    const filters = ['q.is_published = 1', 'q.deleted_at IS NULL', 'q.difficulty = ?'];
    filterValues.push(input.difficulty);
    for (const [key, column] of [
      ['bookId', 'book_id'],
      ['primaryRoleId', 'primary_role_id'],
      ['subRoleId', 'sub_role_id'],
      ['specializationId', 'specialization_id'],
    ]) {
      const value = key === 'bookId' ? hierarchy.bookId : input[key];
      if (value) {
        filters.push(`q.${column} = ?`);
        filterValues.push(value);
      }
    }
    const typeMap = {
      technical: ['multiple_choice', 'technical', 'practical', 'scenario_based'],
      hr: ['hr', 'behavioral'],
      coding: ['coding'],
      behavioral: ['behavioral', 'scenario_based'],
    };
    const types = typeMap[input.interviewType];
    filters.push(`q.question_type IN (${types.map(() => '?').join(', ')})`);
    filterValues.push(...types);
    const questions = db.prepare(`SELECT q.id FROM portal_questions q
      WHERE ${filters.join(' AND ')} ORDER BY RANDOM() LIMIT ?`)
      .all(...filterValues, input.questionCount);
    if (questions.length < input.questionCount) {
      return failure(res, 422, `Only ${questions.length} matching published questions are available; ${input.questionCount} requested.`);
    }
    const interviewId = randomUUID();
    const create = db.transaction(() => {
      db.prepare(`INSERT INTO portal_mock_interviews
        (id, user_id, book_id, primary_role_id, sub_role_id, specialization_id,
         interview_type, difficulty, question_count)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`)
        .run(interviewId, req.user.id, hierarchy.bookId ?? null, input.primaryRoleId ?? null,
          input.subRoleId ?? null, input.specializationId ?? null, input.interviewType,
          input.difficulty, questions.length);
      const insertQuestion = db.prepare(`INSERT INTO portal_mock_interview_questions
        (interview_id, question_id, display_order) VALUES (?, ?, ?)`);
      questions.forEach((question, index) => insertQuestion.run(interviewId, question.id, index));
      if (hierarchy.bookId) {
        db.prepare(`INSERT INTO portal_enrollments (id, user_id, book_id)
          VALUES (?, ?, ?) ON CONFLICT(user_id, book_id) DO NOTHING`)
          .run(randomUUID(), req.user.id, hierarchy.bookId);
      }
    });
    create();
    const interview = db.prepare('SELECT * FROM portal_mock_interviews WHERE id = ?').get(interviewId);
    return success(res, mockInterviewDetails(db, interview), 'Mock interview started successfully.', 201);
  });

  router.get('/mock-interviews', requireAuth, (req, res) => {
    const pagination = parsePagination(req.query, res);
    if (!pagination) return;
    const db = req.app.get('db');
    const total = db.prepare('SELECT COUNT(*) AS total FROM portal_mock_interviews WHERE user_id = ?').get(req.user.id).total;
    const rows = db.prepare(`SELECT * FROM portal_mock_interviews WHERE user_id = ?
      ORDER BY started_at DESC LIMIT ? OFFSET ?`).all(req.user.id, pagination.limit, pagination.offset);
    return success(res, rows.map(row => ({
      ...serializeRow(row),
      questionCount: row.question_count,
    })), 'Mock interview history retrieved successfully.',
    200, paginationResult(pagination.page, pagination.limit, total));
  });

  router.get('/mock-interviews/:id/result', requireAuth, (req, res) => {
    if (!uuid.safeParse(req.params.id).success) return failure(res, 400, 'Invalid mock interview ID.');
    const db = req.app.get('db');
    const interview = db.prepare(`SELECT * FROM portal_mock_interviews
      WHERE id = ? AND user_id = ?`).get(req.params.id, req.user.id);
    if (!interview) return failure(res, 404, 'Mock interview not found.');
    if (interview.status !== 'completed') return failure(res, 409, 'This mock interview has not been submitted.');
    return success(res, mockInterviewDetails(db, interview, true), 'Mock interview result retrieved successfully.');
  });

  router.get('/mock-interviews/:id', requireAuth, (req, res) => {
    if (!uuid.safeParse(req.params.id).success) return failure(res, 400, 'Invalid mock interview ID.');
    const db = req.app.get('db');
    const interview = db.prepare(`SELECT * FROM portal_mock_interviews
      WHERE id = ? AND user_id = ?`).get(req.params.id, req.user.id);
    if (!interview) return failure(res, 404, 'Mock interview not found.');
    return success(res, mockInterviewDetails(db, interview, interview.status === 'completed'),
      'Mock interview retrieved successfully.');
  });

  router.post('/mock-interviews/:id/submit', requireAuth, (req, res) => {
    if (!uuid.safeParse(req.params.id).success) return failure(res, 400, 'Invalid mock interview ID.');
    const input = parseBody(interviewSubmitSchema, req, res);
    if (!input) return;
    const ids = new Set(input.answers.map(answer => answer.questionId));
    if (ids.size !== input.answers.length) return failure(res, 400, 'Each question may be answered only once.');
    const db = req.app.get('db');
    const interview = db.prepare(`SELECT * FROM portal_mock_interviews
      WHERE id = ? AND user_id = ?`).get(req.params.id, req.user.id);
    if (!interview) return failure(res, 404, 'Mock interview not found.');
    if (interview.status !== 'in_progress') return failure(res, 409, 'This mock interview has already been submitted.');
    const questions = db.prepare(`SELECT q.* FROM portal_mock_interview_questions iq
      JOIN portal_questions q ON q.id = iq.question_id
      WHERE iq.interview_id = ? AND q.deleted_at IS NULL ORDER BY iq.display_order`).all(interview.id);
    if (questions.length !== input.answers.length || questions.some(question => !ids.has(question.id))) {
      return failure(res, 400, 'Submit exactly one answer for every interview question.');
    }
    const scored = questions.map(question => {
      const answer = input.answers.find(item => item.questionId === question.id);
      if (answer.selectedOptionId) {
        const option = db.prepare(`SELECT id FROM portal_question_options
          WHERE id = ? AND question_id = ?`).get(answer.selectedOptionId, question.id);
        if (!option) return null;
      }
      return { question, answer, ...answerScore(db, question, answer) };
    });
    if (scored.some(item => item === null)) return failure(res, 400, 'An answer option does not belong to its question.');
    const correctAnswers = scored.filter(item => item.isCorrect).length;
    const score = Math.round(scored.reduce((sum, item) => sum + item.score, 0) / scored.length);
    const complete = db.transaction(() => {
      const insert = db.prepare(`INSERT INTO portal_mock_interview_answers
        (id, interview_id, question_id, answer_text, selected_option_id, is_correct, score)
        VALUES (?, ?, ?, ?, ?, ?, ?)`);
      for (const item of scored) {
        insert.run(randomUUID(), interview.id, item.question.id, item.answer.answerText,
          item.answer.selectedOptionId ?? null, Number(item.isCorrect), item.score);
        upsertProgress(db, {
          userId: req.user.id,
          entityType: 'question',
          entityId: item.question.id,
          isCompleted: true,
          correctAnswers: Number(item.isCorrect),
          incorrectAnswers: Number(!item.isCorrect),
        });
      }
      db.prepare(`UPDATE portal_mock_interviews SET status = 'completed', score = ?,
        completed_at = strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id = ?`)
        .run(score, interview.id);
    });
    complete();
    const updated = db.prepare('SELECT * FROM portal_mock_interviews WHERE id = ?').get(interview.id);
    return success(res, mockInterviewDetails(db, updated, true), 'Mock interview submitted successfully.');
  });

  return router;
}
