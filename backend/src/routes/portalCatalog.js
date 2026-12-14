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
const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const pageQuerySchema = z.object({
  q: z.string().trim().max(120).optional(),
  category: z.string().trim().max(80).optional(),
});
const bookSchema = z.object({
  title: z.string().trim().min(2).max(160),
  slug: z.string().trim().min(2).max(180).regex(slugPattern).optional(),
  description: z.string().trim().max(2000).default(''),
  coverImageUrl: z.string().trim().max(1000).nullable().optional(),
  category: z.string().trim().min(2).max(80),
  displayOrder: z.number().int().min(0).max(100000).default(0),
  isPublished: z.boolean().default(false),
});
const bookUpdateSchema = bookSchema.partial().refine(value => Object.keys(value).length > 0, 'At least one field is required.');
const nodeSchema = z.object({
  title: z.string().trim().min(2).max(160),
  slug: z.string().trim().min(2).max(180).regex(slugPattern).optional(),
  description: z.string().trim().max(2000).default(''),
  displayOrder: z.number().int().min(0).max(100000).default(0),
  isPublished: z.boolean().default(false),
});
const nodeUpdateSchema = nodeSchema.partial().refine(value => Object.keys(value).length > 0, 'At least one field is required.');
const questionTypes = ['multiple_choice', 'technical', 'coding', 'practical', 'scenario_based', 'behavioral', 'hr'];
const difficulties = ['beginner', 'intermediate', 'advanced'];
const stages = ['L1', 'L2', 'L3', 'L4', 'L5', 'L6'];
const optionSchema = z.object({
  text: z.string().trim().min(1).max(1000),
  isCorrect: z.boolean().default(false),
});
const questionBaseSchema = z.object({
  bookId: uuid,
  primaryRoleId: uuid,
  subRoleId: uuid.nullable().optional(),
  specializationId: uuid.nullable().optional(),
  topicId: uuid.nullable().optional(),
  topic: z.string().trim().max(200).default(''),
  question: z.string().trim().min(5).max(10000),
  questionType: z.enum(questionTypes),
  difficulty: z.enum(difficulties),
  stage: z.enum(stages).default('L1'),
  expectedAnswer: z.string().trim().max(20000).default(''),
  explanation: z.string().trim().max(20000).default(''),
  example: z.string().trim().max(10000).default(''),
  codeSolution: z.string().max(30000).nullable().optional(),
  tags: z.array(z.string().trim().min(1).max(80)).max(30).default([]),
  isPublished: z.boolean().default(false),
  options: z.array(optionSchema).max(10).optional(),
});
const questionSchema = questionBaseSchema.superRefine((value, context) => {
  if (value.specializationId && !value.subRoleId) {
    context.addIssue({ code: 'custom', path: ['subRoleId'], message: 'A specialization must belong to a sub-role.' });
  }
  if (value.questionType === 'multiple_choice') {
    const options = value.options ?? [];
    if (options.length < 2) {
      context.addIssue({ code: 'custom', path: ['options'], message: 'Multiple-choice questions need at least two options.' });
    }
    if (options.filter(option => option.isCorrect).length !== 1) {
      context.addIssue({ code: 'custom', path: ['options'], message: 'Exactly one option must be correct.' });
    }
  }
});
const questionUpdateSchema = questionBaseSchema.partial().refine(value => Object.keys(value).length > 0, 'At least one field is required.');

function slugify(value) {
  return value.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

function isConstraintError(error) {
  return typeof error?.code === 'string' && error.code.startsWith('SQLITE_CONSTRAINT');
}

function getPublicNode(db, table, id) {
  return db.prepare(`SELECT * FROM ${table} WHERE id = ? AND is_published = 1 AND deleted_at IS NULL`).get(id);
}

function getQuestion(db, questionId, includeUnpublished = false) {
  const visibility = includeUnpublished ? '' : 'AND is_published = 1';
  const row = db.prepare(`SELECT * FROM portal_questions
    WHERE id = ? AND deleted_at IS NULL ${visibility}`).get(questionId);
  if (!row) return null;
  const answer = db.prepare(`SELECT answer, explanation, example, code_solution
    FROM portal_question_answers WHERE question_id = ?`).get(questionId);
  const options = db.prepare(`SELECT id, option_text, display_order${includeUnpublished ? ', is_correct' : ''}
    FROM portal_question_options WHERE question_id = ? ORDER BY display_order`).all(questionId)
    .map(option => ({
      ...serializeRow(option),
      ...(includeUnpublished ? { isCorrect: Boolean(option.is_correct) } : {}),
    }));
  return {
    ...serializeRow(row),
    answer: answer?.answer ?? row.expected_answer,
    explanation: answer?.explanation ?? row.explanation,
    example: answer?.example ?? row.example,
    codeSolution: answer?.code_solution ?? row.code_solution,
    options,
  };
}

function getHierarchyTree(db, book) {
  const roles = db.prepare(`SELECT * FROM portal_primary_roles
    WHERE book_id = ? AND is_published = 1 AND deleted_at IS NULL ORDER BY display_order, title`).all(book.id);
  const getSubRoles = db.prepare(`SELECT * FROM portal_sub_roles
    WHERE primary_role_id = ? AND is_published = 1 AND deleted_at IS NULL ORDER BY display_order, title`);
  const getSpecializations = db.prepare(`SELECT * FROM portal_specializations
    WHERE sub_role_id = ? AND is_published = 1 AND deleted_at IS NULL ORDER BY display_order, title`);
  const getTopics = db.prepare(`SELECT * FROM portal_topics
    WHERE specialization_id = ? AND is_published = 1 AND deleted_at IS NULL ORDER BY display_order, title`);
  return {
    ...serializeRow(book),
    roles: roles.map(role => ({
      ...serializeRow(role),
      subRoles: getSubRoles.all(role.id).map(subRole => ({
        ...serializeRow(subRole),
        specializations: getSpecializations.all(subRole.id).map(specialization => ({
          ...serializeRow(specialization),
          topics: getTopics.all(specialization.id).map(serializeRow),
        })),
      })),
    })),
  };
}

function getRoleDetails(db, role) {
  const subRoles = db.prepare(`SELECT * FROM portal_sub_roles
    WHERE primary_role_id = ? AND is_published = 1 AND deleted_at IS NULL
    ORDER BY display_order, title`).all(role.id);
  return {
    ...getRoleSummary(db, role),
    subRoles: subRoles.map(subRole => getSubRoleDetails(db, subRole)),
  };
}

function getRoleSummary(db, role) {
  return {
    ...serializeRow(role),
    book: serializeRow(db.prepare('SELECT * FROM portal_books WHERE id = ?').get(role.book_id)),
  };
}

function getSubRoleSummary(db, subRole) {
  const role = db.prepare('SELECT * FROM portal_primary_roles WHERE id = ?').get(subRole.primary_role_id);
  return { ...serializeRow(subRole), role: role ? getRoleSummary(db, role) : null };
}

function getSubRoleDetails(db, subRole) {
  const specializations = db.prepare(`SELECT * FROM portal_specializations
    WHERE sub_role_id = ? AND is_published = 1 AND deleted_at IS NULL
    ORDER BY display_order, title`).all(subRole.id);
  return {
    ...getSubRoleSummary(db, subRole),
    specializations: specializations.map(specialization => getSpecializationDetails(db, specialization)),
  };
}

function getSpecializationDetails(db, specialization) {
  const topics = db.prepare(`SELECT * FROM portal_topics
    WHERE specialization_id = ? AND is_published = 1 AND deleted_at IS NULL
    ORDER BY display_order, title`).all(specialization.id);
  const subRole = db.prepare('SELECT * FROM portal_sub_roles WHERE id = ?').get(specialization.sub_role_id);
  return {
    ...serializeRow(specialization),
    subRole: subRole ? getSubRoleSummary(db, subRole) : null,
    topics: topics.map(serializeRow),
  };
}

function getTopicDetails(db, topic) {
  const specialization = db.prepare('SELECT * FROM portal_specializations WHERE id = ?').get(topic.specialization_id);
  return {
    ...serializeRow(topic),
    specialization: getSpecializationDetails(db, specialization),
  };
}

function parentExists(db, table, id) {
  return Boolean(db.prepare(`SELECT id FROM ${table} WHERE id = ? AND deleted_at IS NULL`).get(id));
}

function registerHierarchyRoutes(router, {
  collectionPath,
  resourcePath,
  parentParam,
  parentTable,
  parentColumn,
  table,
  getDetails = (_db, row) => serializeRow(row),
}) {
  router.get(collectionPath, (req, res) => {
    const parentId = req.params[parentParam];
    if (!uuid.safeParse(parentId).success) return failure(res, 400, 'Invalid parent ID.', [{ field: parentParam, message: 'Expected a UUID.' }]);
    const pagination = parsePagination(req.query, res);
    if (!pagination) return;
    const parsedQuery = pageQuerySchema.safeParse(req.query);
    if (!parsedQuery.success) return validationFailure(res, parsedQuery.error);
    const parent = getPublicNode(req.app.get('db'), parentTable, parentId);
    if (!parent) return failure(res, 404, 'Parent record was not found.');
    const db = req.app.get('db');
    const search = parsedQuery.data.q ? `%${parsedQuery.data.q}%` : null;
    const filter = `${parentColumn} = ? AND is_published = 1 AND deleted_at IS NULL${search ? ' AND (title LIKE ? OR description LIKE ?)' : ''}`;
    const params = search ? [parentId, search, search] : [parentId];
    const total = db.prepare(`SELECT COUNT(*) AS total FROM ${table} WHERE ${filter}`).get(...params).total;
    const rows = db.prepare(`SELECT * FROM ${table} WHERE ${filter}
      ORDER BY display_order, title LIMIT ? OFFSET ?`).all(...params, pagination.limit, pagination.offset);
    return success(res, rows.map(serializeRow), `${table.replace('portal_', '')} retrieved.`, 200,
      paginationResult(pagination.page, pagination.limit, total));
  });

  router.post(collectionPath, requireAuth, requireAdmin, (req, res) => {
    const input = parseBody(nodeSchema, req, res);
    if (!input) return;
    const db = req.app.get('db');
    const parentId = req.params[parentParam];
    if (!uuid.safeParse(parentId).success) return failure(res, 400, 'Invalid parent ID.', [{ field: parentParam, message: 'Expected a UUID.' }]);
    if (!parentExists(db, parentTable, parentId)) return failure(res, 404, 'Parent record was not found.');
    const id = randomUUID();
    const slug = input.slug ?? slugify(input.title);
    try {
      db.prepare(`INSERT INTO ${table}
        (id, ${parentColumn}, title, slug, description, display_order, is_published)
        VALUES (?, ?, ?, ?, ?, ?, ?)`)
        .run(id, parentId, input.title, slug, input.description, input.displayOrder, Number(input.isPublished));
    } catch (error) {
      if (isConstraintError(error)) return failure(res, 409, 'A record with this title or slug already exists.');
      throw error;
    }
    return success(res, serializeRow(db.prepare(`SELECT * FROM ${table} WHERE id = ?`).get(id)), 'Record created.', 201);
  });

  router.get(`${resourcePath}/:id`, (req, res) => {
    if (!uuid.safeParse(req.params.id).success) return failure(res, 400, 'Invalid record ID.', [{ field: 'id', message: 'Expected a UUID.' }]);
    const row = getPublicNode(req.app.get('db'), table, req.params.id);
    if (!row) return failure(res, 404, 'Record was not found.');
    return success(res, getDetails(req.app.get('db'), row), 'Record retrieved.');
  });

  router.put(`${resourcePath}/:id`, requireAuth, requireAdmin, (req, res) => {
    if (!uuid.safeParse(req.params.id).success) return failure(res, 400, 'Invalid record ID.', [{ field: 'id', message: 'Expected a UUID.' }]);
    const input = parseBody(nodeUpdateSchema, req, res);
    if (!input) return;
    const db = req.app.get('db');
    const existing = db.prepare(`SELECT * FROM ${table} WHERE id = ? AND deleted_at IS NULL`).get(req.params.id);
    if (!existing) return failure(res, 404, 'Record was not found.');
    const columns = {
      title: 'title',
      slug: 'slug',
      description: 'description',
      displayOrder: 'display_order',
      isPublished: 'is_published',
    };
    const assignments = [];
    const values = [];
    for (const [key, column] of Object.entries(columns)) {
      if (input[key] !== undefined) {
        assignments.push(`${column} = ?`);
        values.push(key === 'isPublished' ? Number(input[key]) : input[key]);
      }
    }
    assignments.push("updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now')");
    try {
      db.prepare(`UPDATE ${table} SET ${assignments.join(', ')} WHERE id = ?`).run(...values, req.params.id);
    } catch (error) {
      if (isConstraintError(error)) return failure(res, 409, 'A record with this title or slug already exists.');
      throw error;
    }
    return success(res, serializeRow(db.prepare(`SELECT * FROM ${table} WHERE id = ?`).get(req.params.id)), 'Record updated.');
  });

  router.delete(`${resourcePath}/:id`, requireAuth, requireAdmin, (req, res) => {
    if (!uuid.safeParse(req.params.id).success) return failure(res, 400, 'Invalid record ID.', [{ field: 'id', message: 'Expected a UUID.' }]);
    const result = req.app.get('db').prepare(`UPDATE ${table} SET
      is_published = 0, deleted_at = strftime('%Y-%m-%dT%H:%M:%fZ','now'),
      updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now')
      WHERE id = ? AND deleted_at IS NULL`).run(req.params.id);
    if (result.changes === 0) return failure(res, 404, 'Record was not found.');
    return success(res, { id: req.params.id }, 'Record deleted.');
  });
}

function validateQuestionHierarchy(db, input) {
  const role = db.prepare(`SELECT id, book_id FROM portal_primary_roles
    WHERE id = ? AND deleted_at IS NULL`).get(input.primaryRoleId);
  if (!role || role.book_id !== input.bookId) return 'The primary role does not belong to this book.';
  if (input.subRoleId) {
    const subRole = db.prepare(`SELECT id, primary_role_id FROM portal_sub_roles
      WHERE id = ? AND deleted_at IS NULL`).get(input.subRoleId);
    if (!subRole || subRole.primary_role_id !== input.primaryRoleId) return 'The sub-role does not belong to this primary role.';
  }
  if (input.specializationId) {
    const specialization = db.prepare(`SELECT id, sub_role_id FROM portal_specializations
      WHERE id = ? AND deleted_at IS NULL`).get(input.specializationId);
    if (!specialization || specialization.sub_role_id !== input.subRoleId) return 'The specialization does not belong to this sub-role.';
  }
  if (input.topicId) {
    const topic = db.prepare(`SELECT id, specialization_id FROM portal_topics
      WHERE id = ? AND deleted_at IS NULL`).get(input.topicId);
    if (!topic || topic.specialization_id !== input.specializationId) return 'The topic does not belong to this specialization.';
  }
  return null;
}

function replaceQuestionDetails(db, id, input, isUpdate = false) {
  const fields = {
    book_id: input.bookId,
    primary_role_id: input.primaryRoleId,
    sub_role_id: input.subRoleId ?? null,
    specialization_id: input.specializationId ?? null,
    topic_id: input.topicId ?? null,
    topic: input.topic,
    question: input.question,
    question_type: input.questionType,
    difficulty: input.difficulty,
    stage: input.stage,
    expected_answer: input.expectedAnswer,
    explanation: input.explanation,
    example: input.example,
    code_solution: input.codeSolution ?? null,
    tags_json: JSON.stringify(input.tags),
    is_published: Number(input.isPublished),
  };
  if (isUpdate) {
    const columns = Object.keys(fields);
    const inputKeys = {
      book_id: 'bookId',
      primary_role_id: 'primaryRoleId',
      sub_role_id: 'subRoleId',
      specialization_id: 'specializationId',
      topic_id: 'topicId',
      topic: 'topic',
      question: 'question',
      question_type: 'questionType',
      difficulty: 'difficulty',
      stage: 'stage',
      expected_answer: 'expectedAnswer',
      explanation: 'explanation',
      example: 'example',
      code_solution: 'codeSolution',
      tags_json: 'tags',
      is_published: 'isPublished',
    };
    const updates = columns.filter(column => input[inputKeys[column]] !== undefined);
    const assignments = updates.map(column => `${column} = ?`);
    const values = updates.map(column => fields[column]);
    assignments.push("updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now')");
    db.prepare(`UPDATE portal_questions SET ${assignments.join(', ')} WHERE id = ?`).run(...values, id);
  } else {
    db.prepare(`INSERT INTO portal_questions
      (id, book_id, primary_role_id, sub_role_id, specialization_id, topic_id, topic, question,
       question_type, difficulty, stage, expected_answer, explanation, example, code_solution, tags_json, is_published)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
      .run(id, ...Object.values(fields));
  }

  db.prepare(`INSERT INTO portal_question_answers
    (id, question_id, answer, explanation, example, code_solution)
    VALUES (?, ?, ?, ?, ?, ?)
    ON CONFLICT(question_id) DO UPDATE SET answer = excluded.answer,
      explanation = excluded.explanation, example = excluded.example,
      code_solution = excluded.code_solution, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now')`)
    .run(randomUUID(), id, input.expectedAnswer ?? '', input.explanation ?? '', input.example ?? '', input.codeSolution ?? null);
  if (input.options !== undefined) {
    db.prepare('DELETE FROM portal_question_options WHERE question_id = ?').run(id);
    const insertOption = db.prepare(`INSERT INTO portal_question_options
      (id, question_id, option_text, is_correct, display_order) VALUES (?, ?, ?, ?, ?)`);
    input.options.forEach((option, index) => insertOption.run(randomUUID(), id, option.text, Number(option.isCorrect), index));
  }
}

export function createPortalCatalogRouter() {
  const router = Router();

  router.get('/books', (req, res) => {
    const pagination = parsePagination(req.query, res);
    if (!pagination) return;
    const parsedQuery = pageQuerySchema.safeParse(req.query);
    if (!parsedQuery.success) return validationFailure(res, parsedQuery.error);
    const db = req.app.get('db');
    const filters = ['is_published = 1', 'deleted_at IS NULL'];
    const params = [];
    if (parsedQuery.data.q) {
      filters.push('(title LIKE ? OR description LIKE ? OR category LIKE ?)');
      const pattern = `%${parsedQuery.data.q}%`;
      params.push(pattern, pattern, pattern);
    }
    if (parsedQuery.data.category) {
      filters.push('category = ?');
      params.push(parsedQuery.data.category);
    }
    const where = filters.join(' AND ');
    const total = db.prepare(`SELECT COUNT(*) AS total FROM portal_books WHERE ${where}`).get(...params).total;
    const rows = db.prepare(`SELECT * FROM portal_books WHERE ${where}
      ORDER BY display_order, title LIMIT ? OFFSET ?`).all(...params, pagination.limit, pagination.offset);
    return success(res, rows.map(book => getHierarchyTree(db, book)), 'Books retrieved successfully.',
      200, paginationResult(pagination.page, pagination.limit, total));
  });

  router.get('/books/:slug', (req, res) => {
    const book = req.app.get('db').prepare(`SELECT * FROM portal_books
      WHERE slug = ? AND is_published = 1 AND deleted_at IS NULL`).get(req.params.slug);
    if (!book) return failure(res, 404, 'Book not found.');
    return success(res, getHierarchyTree(req.app.get('db'), book), 'Book retrieved successfully.');
  });

  router.post('/books', requireAuth, requireAdmin, (req, res) => {
    const input = parseBody(bookSchema, req, res);
    if (!input) return;
    const id = randomUUID();
    const slug = input.slug ?? slugify(input.title);
    try {
      req.app.get('db').prepare(`INSERT INTO portal_books
        (id, title, slug, description, cover_image_url, category, display_order, is_published)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)`)
        .run(id, input.title, slug, input.description, input.coverImageUrl ?? null,
          input.category, input.displayOrder, Number(input.isPublished));
    } catch (error) {
      if (isConstraintError(error)) return failure(res, 409, 'A book with this title or slug already exists.');
      throw error;
    }
    const row = req.app.get('db').prepare('SELECT * FROM portal_books WHERE id = ?').get(id);
    return success(res, serializeRow(row), 'Book created successfully.', 201);
  });

  router.put('/books/:id', requireAuth, requireAdmin, (req, res) => {
    if (!uuid.safeParse(req.params.id).success) return failure(res, 400, 'Invalid book ID.', [{ field: 'id', message: 'Expected a UUID.' }]);
    const input = parseBody(bookUpdateSchema, req, res);
    if (!input) return;
    const db = req.app.get('db');
    const existing = db.prepare('SELECT * FROM portal_books WHERE id = ? AND deleted_at IS NULL').get(req.params.id);
    if (!existing) return failure(res, 404, 'Book not found.');
    const columns = {
      title: 'title', slug: 'slug', description: 'description',
      coverImageUrl: 'cover_image_url', category: 'category',
      displayOrder: 'display_order', isPublished: 'is_published',
    };
    const assignments = [];
    const values = [];
    for (const [key, column] of Object.entries(columns)) {
      if (input[key] !== undefined) {
        assignments.push(`${column} = ?`);
        values.push(key === 'isPublished' ? Number(input[key]) : input[key]);
      }
    }
    assignments.push("updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now')");
    try {
      db.prepare(`UPDATE portal_books SET ${assignments.join(', ')} WHERE id = ?`).run(...values, req.params.id);
    } catch (error) {
      if (isConstraintError(error)) return failure(res, 409, 'A book with this title or slug already exists.');
      throw error;
    }
    return success(res, serializeRow(db.prepare('SELECT * FROM portal_books WHERE id = ?').get(req.params.id)), 'Book updated successfully.');
  });

  router.delete('/books/:id', requireAuth, requireAdmin, (req, res) => {
    if (!uuid.safeParse(req.params.id).success) return failure(res, 400, 'Invalid book ID.', [{ field: 'id', message: 'Expected a UUID.' }]);
    const result = req.app.get('db').prepare(`UPDATE portal_books SET
      is_published = 0, deleted_at = strftime('%Y-%m-%dT%H:%M:%fZ','now'),
      updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now')
      WHERE id = ? AND deleted_at IS NULL`).run(req.params.id);
    if (result.changes === 0) return failure(res, 404, 'Book not found.');
    return success(res, { id: req.params.id }, 'Book deleted successfully.');
  });

  registerHierarchyRoutes(router, {
    collectionPath: '/books/:bookId/roles', resourcePath: '/roles',
    parentParam: 'bookId', parentTable: 'portal_books', parentColumn: 'book_id', table: 'portal_primary_roles',
    getDetails: getRoleDetails,
  });
  registerHierarchyRoutes(router, {
    collectionPath: '/roles/:roleId/sub-roles', resourcePath: '/sub-roles',
    parentParam: 'roleId', parentTable: 'portal_primary_roles', parentColumn: 'primary_role_id', table: 'portal_sub_roles',
    getDetails: getSubRoleDetails,
  });
  registerHierarchyRoutes(router, {
    collectionPath: '/sub-roles/:subRoleId/specializations', resourcePath: '/specializations',
    parentParam: 'subRoleId', parentTable: 'portal_sub_roles', parentColumn: 'sub_role_id', table: 'portal_specializations',
    getDetails: getSpecializationDetails,
  });
  registerHierarchyRoutes(router, {
    collectionPath: '/specializations/:specializationId/topics', resourcePath: '/topics',
    parentParam: 'specializationId', parentTable: 'portal_specializations', parentColumn: 'specialization_id', table: 'portal_topics',
    getDetails: getTopicDetails,
  });

  router.get('/specializations/:id/questions', (req, res) => {
    if (!uuid.safeParse(req.params.id).success) return failure(res, 400, 'Invalid specialization ID.', [{ field: 'id', message: 'Expected a UUID.' }]);
    if (!getPublicNode(req.app.get('db'), 'portal_specializations', req.params.id)) return failure(res, 404, 'Specialization not found.');
    const pagination = parsePagination(req.query, res);
    if (!pagination) return;
    const db = req.app.get('db');
    const filters = ['specialization_id = ?', 'is_published = 1', 'deleted_at IS NULL'];
    const params = [req.params.id];
    for (const field of ['difficulty', 'question_type', 'stage']) {
      if (req.query[field] !== undefined) {
        const allowed = field === 'difficulty' ? difficulties : field === 'question_type' ? questionTypes : stages;
        if (!allowed.includes(req.query[field])) return failure(res, 400, `Invalid ${field}.`, [{ field, message: `Allowed values: ${allowed.join(', ')}.` }]);
        filters.push(`${field} = ?`);
        params.push(req.query[field]);
      }
    }
    const where = filters.join(' AND ');
    const total = db.prepare(`SELECT COUNT(*) AS total FROM portal_questions WHERE ${where}`).get(...params).total;
    const rows = db.prepare(`SELECT * FROM portal_questions WHERE ${where}
      ORDER BY created_at DESC LIMIT ? OFFSET ?`).all(...params, pagination.limit, pagination.offset);
    return success(res, rows.map(row => getQuestion(db, row.id)), 'Questions retrieved successfully.',
      200, paginationResult(pagination.page, pagination.limit, total));
  });

  router.get('/questions', (req, res) => {
    const pagination = parsePagination(req.query, res);
    if (!pagination) return;
    const db = req.app.get('db');
    const filters = ['is_published = 1', 'deleted_at IS NULL'];
    const params = [];
    const allowedFilters = [
      ['bookId', 'book_id', uuid],
      ['primaryRoleId', 'primary_role_id', uuid],
      ['subRoleId', 'sub_role_id', uuid],
      ['specializationId', 'specialization_id', uuid],
      ['topicId', 'topic_id', uuid],
      ['questionType', 'question_type', z.enum(questionTypes)],
      ['difficulty', 'difficulty', z.enum(difficulties)],
      ['stage', 'stage', z.enum(stages)],
    ];
    for (const [key, column, schema] of allowedFilters) {
      if (req.query[key] !== undefined) {
        const parsed = schema.safeParse(req.query[key]);
        if (!parsed.success) return validationFailure(res, parsed.error);
        filters.push(`${column} = ?`);
        params.push(parsed.data);
      }
    }
    if (req.query.q !== undefined) {
      const parsed = z.string().trim().min(1).max(120).safeParse(req.query.q);
      if (!parsed.success) return validationFailure(res, parsed.error);
      filters.push('(question LIKE ? OR topic LIKE ? OR expected_answer LIKE ?)');
      const pattern = `%${parsed.data}%`;
      params.push(pattern, pattern, pattern);
    }
    const where = filters.join(' AND ');
    const total = db.prepare(`SELECT COUNT(*) AS total FROM portal_questions WHERE ${where}`).get(...params).total;
    const rows = db.prepare(`SELECT * FROM portal_questions WHERE ${where}
      ORDER BY created_at DESC LIMIT ? OFFSET ?`).all(...params, pagination.limit, pagination.offset);
    return success(res, rows.map(row => getQuestion(db, row.id)), 'Questions retrieved successfully.',
      200, paginationResult(pagination.page, pagination.limit, total));
  });

  router.get('/questions/:id', (req, res) => {
    if (!uuid.safeParse(req.params.id).success) return failure(res, 400, 'Invalid question ID.', [{ field: 'id', message: 'Expected a UUID.' }]);
    const question = getQuestion(req.app.get('db'), req.params.id);
    if (!question) return failure(res, 404, 'Question not found.');
    return success(res, question, 'Question retrieved successfully.');
  });

  router.post('/questions', requireAuth, requireAdmin, (req, res) => {
    const input = parseBody(questionSchema, req, res);
    if (!input) return;
    const db = req.app.get('db');
    const hierarchyError = validateQuestionHierarchy(db, input);
    if (hierarchyError) return failure(res, 400, hierarchyError);
    const id = randomUUID();
    const insertQuestion = db.transaction(() => replaceQuestionDetails(db, id, input));
    insertQuestion();
    return success(res, getQuestion(db, id, true), 'Question created successfully.', 201);
  });

  router.put('/questions/:id', requireAuth, requireAdmin, (req, res) => {
    if (!uuid.safeParse(req.params.id).success) return failure(res, 400, 'Invalid question ID.', [{ field: 'id', message: 'Expected a UUID.' }]);
    const input = parseBody(questionUpdateSchema, req, res);
    if (!input) return;
    const db = req.app.get('db');
    const current = db.prepare('SELECT * FROM portal_questions WHERE id = ? AND deleted_at IS NULL').get(req.params.id);
    if (!current) return failure(res, 404, 'Question not found.');
    const merged = {
      bookId: input.bookId ?? current.book_id,
      primaryRoleId: input.primaryRoleId ?? current.primary_role_id,
      subRoleId: input.subRoleId === undefined ? current.sub_role_id : input.subRoleId,
      specializationId: input.specializationId === undefined ? current.specialization_id : input.specializationId,
      topicId: input.topicId === undefined ? current.topic_id : input.topicId,
      topic: input.topic ?? current.topic,
      question: input.question ?? current.question,
      questionType: input.questionType ?? current.question_type,
      difficulty: input.difficulty ?? current.difficulty,
      stage: input.stage ?? current.stage,
      expectedAnswer: input.expectedAnswer ?? current.expected_answer,
      explanation: input.explanation ?? current.explanation,
      example: input.example ?? current.example,
      codeSolution: input.codeSolution === undefined ? current.code_solution : input.codeSolution,
      tags: input.tags ?? JSON.parse(current.tags_json),
      isPublished: input.isPublished ?? Boolean(current.is_published),
      options: input.options ?? db.prepare(`SELECT option_text AS text, is_correct AS isCorrect
        FROM portal_question_options WHERE question_id = ? ORDER BY display_order`).all(req.params.id).map(option => ({
        ...option,
        isCorrect: Boolean(option.isCorrect),
      })),
    };
    const validation = questionSchema.safeParse(merged);
    if (!validation.success) return validationFailure(res, validation.error);
    const hierarchyError = validateQuestionHierarchy(db, merged);
    if (hierarchyError) return failure(res, 400, hierarchyError);
    db.transaction(() => replaceQuestionDetails(db, req.params.id, merged, true))();
    return success(res, getQuestion(db, req.params.id, true), 'Question updated successfully.');
  });

  router.delete('/questions/:id', requireAuth, requireAdmin, (req, res) => {
    if (!uuid.safeParse(req.params.id).success) return failure(res, 400, 'Invalid question ID.', [{ field: 'id', message: 'Expected a UUID.' }]);
    const result = req.app.get('db').prepare(`UPDATE portal_questions SET
      is_published = 0, deleted_at = strftime('%Y-%m-%dT%H:%M:%fZ','now'),
      updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now')
      WHERE id = ? AND deleted_at IS NULL`).run(req.params.id);
    if (result.changes === 0) return failure(res, 404, 'Question not found.');
    return success(res, { id: req.params.id }, 'Question deleted successfully.');
  });

  return router;
}
