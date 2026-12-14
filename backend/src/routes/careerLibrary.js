import { Router } from 'express';
import { z } from 'zod';
import { requireAuth } from '../middleware/requireAuth.js';
import { isMongoConnected } from '../db/mongo.js';
import {
  difficultyLevels,
  questionTypes,
  IndustryDomain,
  InterviewBook,
  InterviewQuestion,
  JobRole,
} from '../models/careerLibrary.js';

const objectIdPattern = /^[a-f\d]{24}$/i;
const objectIdSchema = z.string().regex(objectIdPattern);
const slugSchema = z.string().trim().min(1).max(140).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
const pageQuery = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  q: z.string().trim().max(100).optional(),
});
const domainInput = z.object({
  name: z.string().trim().min(1).max(120),
  slug: slugSchema,
  description: z.string().trim().max(2000).default(''),
  icon: z.string().trim().max(120).default(''),
  image: z.string().trim().max(2048).default(''),
  status: z.enum(['active', 'inactive']).default('active'),
  displayOrder: z.number().int().min(0).default(0),
});
const roleInput = z.object({
  domainId: objectIdSchema,
  roleName: z.string().trim().min(1).max(120),
  slug: slugSchema,
  description: z.string().trim().max(2000).default(''),
  requiredSkills: z.array(z.string().trim().min(1).max(80)).max(30).default([]),
  experienceLevel: z.enum(['entry', 'intermediate', 'senior']).default('entry'),
  difficultyLevels: z.array(z.enum(difficultyLevels)).min(1).max(3).default(difficultyLevels),
  status: z.enum(['active', 'inactive']).default('active'),
  displayOrder: z.number().int().min(0).default(0),
});
const questionInput = z.object({
  jobRoleId: objectIdSchema.nullable().optional(),
  chapterId: objectIdSchema.nullable().optional(),
  question: z.string().trim().min(1).max(2000),
  questionType: z.enum(questionTypes),
  difficulty: z.enum(difficultyLevels),
  expectedAnswer: z.string().trim().min(1).max(5000),
  evaluationCriteria: z.array(z.string().trim().min(1).max(500)).max(20).default([]),
  tags: z.array(z.string().trim().min(1).max(80)).max(30).default([]),
});

function requireAdmin(req, res, next) {
  return requireAuth(req, res, () => {
    if (req.user.role !== 'admin') {
      return res.status(403).json({ error: { code: 'FORBIDDEN', message: 'Administrator access is required.' } });
    }
    return next();
  });
}

function validate(schema, input, res) {
  const parsed = schema.safeParse(input);
  if (parsed.success) return parsed.data;
  res.status(400).json({
    error: { code: 'INVALID_REQUEST', message: 'Check the request fields.', details: parsed.error.flatten() },
  });
  return null;
}

function badId(res, label) {
  return res.status(400).json({ error: { code: 'INVALID_ID', message: `${label} must be a MongoDB ObjectId.` } });
}

function duplicateOrNext(error, res, next, label) {
  if (error?.code === 11000) {
    return res.status(409).json({ error: { code: 'DUPLICATE_RESOURCE', message: `${label} already exists.` } });
  }
  return next(error);
}

function withPagination(query, { page, limit }) {
  return query.skip((page - 1) * limit).limit(limit).lean();
}

function pagination(page, limit, total) {
  return { page, limit, total, totalPages: Math.ceil(total / limit) };
}

function questionConditions(roleId, chapterId, filters) {
  const roleConditions = [{ jobRoleId: roleId }];
  const commonCondition = { jobRoleId: null };
  if (chapterId) roleConditions[0].chapterId = chapterId;
  if (filters.difficulty) roleConditions[0].difficulty = filters.difficulty;
  if (filters.questionType) roleConditions[0].questionType = filters.questionType;
  if (filters.difficulty) commonCondition.difficulty = filters.difficulty;
  if (filters.questionType) commonCondition.questionType = filters.questionType;
  const roleFilter = { $or: [...roleConditions, commonCondition] };
  return filters.q
    ? { $and: [roleFilter, { $text: { $search: filters.q } }] }
    : roleFilter;
}

export function createCareerLibraryRouter({
  models = { IndustryDomain, JobRole, InterviewBook, InterviewQuestion },
  mongoConnected = isMongoConnected,
} = {}) {
  const router = Router();
  const mongoRequired = (_req, res, next) => {
    if (!mongoConnected()) {
      return res.status(503).json({
        error: { code: 'CAREER_LIBRARY_UNAVAILABLE', message: 'Configure MONGODB_URI to use the career library.' },
      });
    }
    return next();
  };
  router.use('/domains', mongoRequired);
  router.use('/roles', mongoRequired);
  router.use('/interview-books', mongoRequired);
  router.use('/questions', mongoRequired);

  router.get('/domains', async (req, res, next) => {
    const filters = validate(pageQuery, req.query, res);
    if (!filters) return;
    try {
      const query = { status: 'active' };
      if (filters.q) query.$text = { $search: filters.q };
      const [domains, total] = await Promise.all([
        withPagination(models.IndustryDomain.find(query).sort({ displayOrder: 1, name: 1 }), filters),
        models.IndustryDomain.countDocuments(query),
      ]);
      return res.json({ domains, pagination: pagination(filters.page, filters.limit, total) });
    } catch (error) { return next(error); }
  });

  router.get('/domains/:domainId/roles', async (req, res, next) => {
    if (!objectIdPattern.test(req.params.domainId)) return badId(res, 'domainId');
    const filters = validate(pageQuery.extend({
      difficulty: z.enum(difficultyLevels).optional(),
    }), req.query, res);
    if (!filters) return;
    try {
      const query = { domainId: req.params.domainId, status: 'active' };
      if (filters.difficulty) query.difficultyLevels = filters.difficulty;
      if (filters.q) query.$text = { $search: filters.q };
      const [roles, total] = await Promise.all([
        withPagination(models.JobRole.find(query).sort({ displayOrder: 1, roleName: 1 }), filters),
        models.JobRole.countDocuments(query),
      ]);
      return res.json({ roles, pagination: pagination(filters.page, filters.limit, total) });
    } catch (error) { return next(error); }
  });

  router.get('/domains/:slug', async (req, res, next) => {
    if (!slugSchema.safeParse(req.params.slug).success) {
      return res.status(400).json({ error: { code: 'INVALID_SLUG', message: 'Domain slug is invalid.' } });
    }
    try {
      const domain = await models.IndustryDomain.findOne({ slug: req.params.slug, status: 'active' }).lean();
      if (!domain) return res.status(404).json({ error: { code: 'DOMAIN_NOT_FOUND', message: 'Domain was not found.' } });
      const roles = await models.JobRole.find({ domainId: domain._id, status: 'active' }).sort({ displayOrder: 1 }).lean();
      return res.json({ domain: { ...domain, roles } });
    } catch (error) { return next(error); }
  });

  router.post('/domains', requireAdmin, async (req, res, next) => {
    const input = validate(domainInput, req.body, res);
    if (!input) return;
    try {
      const domain = await models.IndustryDomain.create(input);
      return res.status(201).json({ domain });
    } catch (error) { return duplicateOrNext(error, res, next, 'Domain slug'); }
  });

  router.put('/domains/:id', requireAdmin, async (req, res, next) => {
    if (!objectIdPattern.test(req.params.id)) return badId(res, 'id');
    const input = validate(domainInput.partial().refine(value => Object.keys(value).length > 0), req.body, res);
    if (!input) return;
    try {
      const domain = await models.IndustryDomain.findByIdAndUpdate(req.params.id, { $set: input }, {
        returnDocument: 'after', runValidators: true,
      }).lean();
      if (!domain) return res.status(404).json({ error: { code: 'DOMAIN_NOT_FOUND', message: 'Domain was not found.' } });
      return res.json({ domain });
    } catch (error) { return duplicateOrNext(error, res, next, 'Domain slug'); }
  });

  router.delete('/domains/:id', requireAdmin, async (req, res, next) => {
    if (!objectIdPattern.test(req.params.id)) return badId(res, 'id');
    try {
      const domain = await models.IndustryDomain.findById(req.params.id);
      if (!domain) return res.status(404).json({ error: { code: 'DOMAIN_NOT_FOUND', message: 'Domain was not found.' } });
      const activeRoles = await models.JobRole.countDocuments({ domainId: domain._id, status: 'active' });
      if (activeRoles) {
        return res.status(409).json({ error: { code: 'DOMAIN_HAS_ROLES', message: 'Deactivate the domain roles before deleting this domain.' } });
      }
      domain.status = 'inactive';
      await domain.save();
      return res.status(204).end();
    } catch (error) { return next(error); }
  });

  router.get('/roles', async (req, res, next) => {
    const filters = validate(pageQuery.extend({
      domainId: objectIdSchema.optional(),
      difficulty: z.enum(difficultyLevels).optional(),
    }), req.query, res);
    if (!filters) return;
    try {
      const query = { status: 'active' };
      if (filters.domainId) query.domainId = filters.domainId;
      if (filters.difficulty) query.difficultyLevels = filters.difficulty;
      if (filters.q) query.$text = { $search: filters.q };
      const [roles, total] = await Promise.all([
        withPagination(models.JobRole.find(query).populate('domainId', 'name slug').sort({ displayOrder: 1, roleName: 1 }), filters),
        models.JobRole.countDocuments(query),
      ]);
      return res.json({ roles, pagination: pagination(filters.page, filters.limit, total) });
    } catch (error) { return next(error); }
  });

  router.get('/roles/:slug', async (req, res, next) => {
    if (!slugSchema.safeParse(req.params.slug).success) {
      return res.status(400).json({ error: { code: 'INVALID_SLUG', message: 'Role slug is invalid.' } });
    }
    try {
      const role = await models.JobRole.findOne({ slug: req.params.slug, status: 'active' })
        .populate('domainId', 'name slug description').lean();
      if (!role) return res.status(404).json({ error: { code: 'ROLE_NOT_FOUND', message: 'Role was not found.' } });
      return res.json({ role });
    } catch (error) { return next(error); }
  });

  router.post('/roles', requireAdmin, async (req, res, next) => {
    const input = validate(roleInput, req.body, res);
    if (!input) return;
    try {
      const domain = await models.IndustryDomain.findById(input.domainId);
      if (!domain || domain.status !== 'active') {
        return res.status(400).json({ error: { code: 'INVALID_DOMAIN', message: 'Select an active domain.' } });
      }
      const role = await models.JobRole.create(input);
      await models.InterviewBook.create({
        jobRoleId: role._id,
        title: `${role.roleName} Interview Guide`,
        description: `A structured interview guide for ${role.roleName}.`,
        chapters: [
          ['role-foundations', 'Role Foundations'],
          ['tools-and-practices', 'Tools and Practices'],
          ['applied-problem-solving', 'Applied Problem Solving'],
          ['quality-and-tradeoffs', 'Quality and Trade-offs'],
          ['career-conversations', 'Career Conversations'],
        ].map(([slug, title], index) => ({ slug, title, displayOrder: index + 1 })),
      });
      domain.subRoleCount = await models.JobRole.countDocuments({ domainId: domain._id, status: 'active' });
      await domain.save();
      return res.status(201).json({ role });
    } catch (error) { return duplicateOrNext(error, res, next, 'Role slug'); }
  });

  router.put('/roles/:id', requireAdmin, async (req, res, next) => {
    if (!objectIdPattern.test(req.params.id)) return badId(res, 'id');
    const input = validate(roleInput.partial().refine(value => Object.keys(value).length > 0), req.body, res);
    if (!input) return;
    try {
      const current = await models.JobRole.findById(req.params.id);
      if (!current) return res.status(404).json({ error: { code: 'ROLE_NOT_FOUND', message: 'Role was not found.' } });
      if (input.domainId && !await models.IndustryDomain.exists({ _id: input.domainId, status: 'active' })) {
        return res.status(400).json({ error: { code: 'INVALID_DOMAIN', message: 'Select an active domain.' } });
      }
      const previousDomainId = current.domainId.toString();
      const role = await models.JobRole.findByIdAndUpdate(req.params.id, { $set: input }, {
        returnDocument: 'after', runValidators: true,
      }).lean();
      const affectedDomains = new Set([previousDomainId, role.domainId.toString()]);
      await Promise.all([...affectedDomains].map(async domainId => {
        const subRoleCount = await models.JobRole.countDocuments({ domainId, status: 'active' });
        await models.IndustryDomain.updateOne({ _id: domainId }, { $set: { subRoleCount } });
      }));
      return res.json({ role });
    } catch (error) { return duplicateOrNext(error, res, next, 'Role slug'); }
  });

  router.delete('/roles/:id', requireAdmin, async (req, res, next) => {
    if (!objectIdPattern.test(req.params.id)) return badId(res, 'id');
    try {
      const role = await models.JobRole.findById(req.params.id);
      if (!role) return res.status(404).json({ error: { code: 'ROLE_NOT_FOUND', message: 'Role was not found.' } });
      role.status = 'inactive';
      await role.save();
      role.domainId && await models.IndustryDomain.updateOne({ _id: role.domainId }, {
        $set: { subRoleCount: await models.JobRole.countDocuments({ domainId: role.domainId, status: 'active' }) },
      });
      return res.status(204).end();
    } catch (error) { return next(error); }
  });

  router.get('/interview-books/:roleSlug/chapters/:chapterId', async (req, res, next) => {
    if (!objectIdPattern.test(req.params.chapterId)) return badId(res, 'chapterId');
    try {
      const role = await models.JobRole.findOne({ slug: req.params.roleSlug, status: 'active' }).lean();
      if (!role) return res.status(404).json({ error: { code: 'ROLE_NOT_FOUND', message: 'Role was not found.' } });
      const book = await models.InterviewBook.findOne({ jobRoleId: role._id }).lean();
      const chapter = book?.chapters.find(item => item._id.toString() === req.params.chapterId);
      if (!chapter) return res.status(404).json({ error: { code: 'CHAPTER_NOT_FOUND', message: 'Chapter was not found.' } });
      const questions = await models.InterviewQuestion.find(questionConditions(role._id, chapter._id, {}))
        .select('-expectedAnswer -evaluationCriteria -seedKey').sort({ difficulty: 1, _id: 1 }).lean();
      return res.json({ role, book, chapter, questions });
    } catch (error) { return next(error); }
  });

  router.get('/interview-books/:roleSlug/chapters', async (req, res, next) => {
    try {
      const role = await models.JobRole.findOne({ slug: req.params.roleSlug, status: 'active' }).lean();
      if (!role) return res.status(404).json({ error: { code: 'ROLE_NOT_FOUND', message: 'Role was not found.' } });
      const book = await models.InterviewBook.findOne({ jobRoleId: role._id }).lean();
      if (!book) return res.status(404).json({ error: { code: 'BOOK_NOT_FOUND', message: 'Interview book was not found.' } });
      return res.json({ role, book: { ...book, chapters: [...book.chapters].sort((a, b) => a.displayOrder - b.displayOrder) } });
    } catch (error) { return next(error); }
  });

  router.get('/interview-books/:roleSlug', async (req, res, next) => {
    try {
      const role = await models.JobRole.findOne({ slug: req.params.roleSlug, status: 'active' }).lean();
      if (!role) return res.status(404).json({ error: { code: 'ROLE_NOT_FOUND', message: 'Role was not found.' } });
      const book = await models.InterviewBook.findOne({ jobRoleId: role._id }).lean();
      if (!book) return res.status(404).json({ error: { code: 'BOOK_NOT_FOUND', message: 'Interview book was not found.' } });
      return res.json({ role, book });
    } catch (error) { return next(error); }
  });

  router.get('/questions/:roleSlug/:chapterId', async (req, res, next) => {
    if (!objectIdPattern.test(req.params.chapterId)) return badId(res, 'chapterId');
    return listQuestions(req, res, next, models, req.params.chapterId);
  });

  router.get('/questions/:roleSlug', async (req, res, next) => listQuestions(req, res, next, models));

  router.post('/questions', requireAdmin, async (req, res, next) => {
    const input = validate(questionInput, req.body, res);
    if (!input) return;
    try {
      if (input.jobRoleId && !await models.JobRole.exists({ _id: input.jobRoleId })) {
        return res.status(400).json({ error: { code: 'INVALID_ROLE', message: 'Select an existing role.' } });
      }
      if (input.chapterId) {
        if (!input.jobRoleId) return res.status(400).json({ error: { code: 'INVALID_CHAPTER', message: 'A chapter requires a job role.' } });
        const book = await models.InterviewBook.findOne({ jobRoleId: input.jobRoleId, 'chapters._id': input.chapterId }).select('_id').lean();
        if (!book) return res.status(400).json({ error: { code: 'INVALID_CHAPTER', message: 'Chapter does not belong to this role.' } });
      }
      const question = await models.InterviewQuestion.create(input);
      if (input.jobRoleId) {
        await models.InterviewBook.updateOne({ jobRoleId: input.jobRoleId }, {
          $inc: { totalQuestions: 1 },
        });
      }
      return res.status(201).json({ question });
    } catch (error) { return duplicateOrNext(error, res, next, 'Question seed key'); }
  });

  router.put('/questions/:id', requireAdmin, async (req, res, next) => {
    if (!objectIdPattern.test(req.params.id)) return badId(res, 'id');
    const input = validate(questionInput.partial().refine(value => Object.keys(value).length > 0), req.body, res);
    if (!input) return;
    try {
      const current = await models.InterviewQuestion.findById(req.params.id);
      if (!current) return res.status(404).json({ error: { code: 'QUESTION_NOT_FOUND', message: 'Question was not found.' } });
      if (input.jobRoleId && !await models.JobRole.exists({ _id: input.jobRoleId })) {
        return res.status(400).json({ error: { code: 'INVALID_ROLE', message: 'Select an existing role.' } });
      }
      const effectiveRoleId = Object.hasOwn(input, 'jobRoleId') ? input.jobRoleId : current.jobRoleId;
      const effectiveChapterId = Object.hasOwn(input, 'chapterId') ? input.chapterId : current.chapterId;
      if (effectiveChapterId) {
        if (!effectiveRoleId) return res.status(400).json({ error: { code: 'INVALID_CHAPTER', message: 'A chapter requires a job role.' } });
        const book = await models.InterviewBook.findOne({
          jobRoleId: effectiveRoleId,
          'chapters._id': effectiveChapterId,
        }).select('_id').lean();
        if (!book) return res.status(400).json({ error: { code: 'INVALID_CHAPTER', message: 'Chapter does not belong to this role.' } });
      }
      const question = await models.InterviewQuestion.findByIdAndUpdate(req.params.id, { $set: input }, {
        returnDocument: 'after', runValidators: true,
      }).lean();
      if (!question) return res.status(404).json({ error: { code: 'QUESTION_NOT_FOUND', message: 'Question was not found.' } });
      return res.json({ question });
    } catch (error) { return duplicateOrNext(error, res, next, 'Question seed key'); }
  });

  router.delete('/questions/:id', requireAdmin, async (req, res, next) => {
    if (!objectIdPattern.test(req.params.id)) return badId(res, 'id');
    try {
      const question = await models.InterviewQuestion.findByIdAndDelete(req.params.id);
      if (!question) return res.status(404).json({ error: { code: 'QUESTION_NOT_FOUND', message: 'Question was not found.' } });
      if (question.jobRoleId) {
        const totalQuestions = await models.InterviewQuestion.countDocuments({ jobRoleId: question.jobRoleId });
        await models.InterviewBook.updateOne({ jobRoleId: question.jobRoleId }, { $set: { totalQuestions } });
      }
      return res.status(204).end();
    } catch (error) { return next(error); }
  });

  return router;
}

async function listQuestions(req, res, next, models, pathChapterId = null) {
  const filters = validate(pageQuery.extend({
    chapterId: objectIdSchema.optional(),
    difficulty: z.enum(difficultyLevels).optional(),
    questionType: z.enum(questionTypes).optional(),
  }), req.query, res);
  if (!filters) return;
  if (filters.chapterId && pathChapterId && filters.chapterId !== pathChapterId) {
    return res.status(400).json({ error: { code: 'INVALID_CHAPTER', message: 'Chapter filters do not match.' } });
  }
  try {
    const role = await models.JobRole.findOne({ slug: req.params.roleSlug, status: 'active' }).lean();
    if (!role) return res.status(404).json({ error: { code: 'ROLE_NOT_FOUND', message: 'Role was not found.' } });
    const chapterId = filters.chapterId || pathChapterId;
    if (chapterId) {
      const book = await models.InterviewBook.findOne({ jobRoleId: role._id, 'chapters._id': chapterId }).select('_id').lean();
      if (!book) return res.status(404).json({ error: { code: 'CHAPTER_NOT_FOUND', message: 'Chapter was not found for this role.' } });
    }
    const query = questionConditions(role._id, chapterId, filters);
    const [questions, total] = await Promise.all([
      withPagination(models.InterviewQuestion.find(query).select('-expectedAnswer -evaluationCriteria -seedKey')
        .sort({ difficulty: 1, _id: 1 }), filters),
      models.InterviewQuestion.countDocuments(query),
    ]);
    return res.json({ questions, pagination: pagination(filters.page, filters.limit, total) });
  } catch (error) { return next(error); }
}
