import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { z } from 'zod';
import { generateQuestions } from '../../../aiservice/src/questions/generator.js';
import { evaluateAnswer } from '../../../aiservice/src/answers/evaluator.js';
import { generateWithConfiguredModel, getConfiguredModelStatus } from '../../../aiservice/src/models/manager.js';
import { isMongoConnected } from '../db/mongo.js';
import { requireAuth } from '../middleware/requireAuth.js';
import {
  IndustryDomain,
  InterviewBook,
  InterviewQuestion,
  InterviewReport,
  InterviewSession,
  JobRole,
} from '../models/careerLibrary.js';

const SESSION_PREFIX = 'career_';
const sessionIdPattern = /^career_([a-f\d]{24})$/i;
const modes = ['technical', 'hr', 'behavioral', 'mixed', 'resume', 'project'];
const typeByMode = {
  technical: ['technical'],
  hr: ['hr', 'behavioral', 'self_introduction', 'communication', 'resume_based', 'project_explanation'],
  behavioral: ['behavioral', 'communication', 'self_introduction', 'hr', 'resume_based', 'project_explanation'],
  mixed: ['technical', 'hr', 'behavioral', 'self_introduction', 'communication', 'resume_based', 'project_explanation'],
  resume: ['resume_based', 'project_explanation', 'behavioral', 'self_introduction', 'hr', 'communication'],
  project: ['project_explanation', 'technical'],
};

const startSchema = z.object({
  roleSlug: z.string().trim().min(1).max(140).optional(),
  jobRoleId: z.string().regex(/^[a-f\d]{24}$/i).optional(),
  domainSlug: z.string().trim().min(1).max(140).optional(),
  chapterId: z.string().regex(/^[a-f\d]{24}$/i).optional(),
  interviewMode: z.enum(modes).default('mixed'),
  difficulty: z.enum(['beginner', 'intermediate', 'advanced']).default('intermediate'),
  questionCount: z.coerce.number().int().min(1).max(20).default(5),
}).refine(value => Boolean(value.roleSlug || value.jobRoleId), {
  message: 'Provide roleSlug or jobRoleId.',
  path: ['roleSlug'],
});

const answerSchema = z.object({
  answer: z.string().trim().min(1).max(20000),
  inputType: z.enum(['text', 'transcription']).default('text'),
});

const historySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

const generatedQuestionSchema = z.object({
  question: z.string().trim().min(1).max(2000),
  expectedAnswer: z.string().trim().min(1).max(5000),
  evaluationCriteria: z.array(z.string().trim().min(1).max(500)).min(1).max(10),
});

const generatedQuestionsSchema = z.object({
  questions: z.array(generatedQuestionSchema).min(1).max(20),
});

const aiQuestionLimiter = rateLimit({
  windowMs: 60_000,
  limit: 10,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: { code: 'RATE_LIMITED', message: 'Too many interview requests. Try again shortly.' } },
});

function parseSessionId(value) {
  const match = sessionIdPattern.exec(value);
  return match ? match[1] : null;
}

function isCareerSession(req, _res, next) {
  if (!parseSessionId(req.params.sessionId)) return next('route');
  return next();
}

function requireMongo(_req, res, next) {
  if (!isMongoConnected()) {
    return res.status(503).json({
      error: { code: 'CAREER_LIBRARY_UNAVAILABLE', message: 'Configure MONGODB_URI to use career interview sessions.' },
    });
  }
  return next();
}

function validationError(res, error) {
  return res.status(400).json({
    error: { code: 'INVALID_REQUEST', message: 'Check the request fields.', details: error.flatten() },
  });
}

function publicQuestion(question, index) {
  return {
    id: question.questionId ? String(question.questionId) : `dynamic-${index + 1}`,
    text: question.question,
    type: question.questionType,
    difficulty: question.difficulty,
  };
}

function publicSession(session, role, chapter = null, questionGeneration = null) {
  const currentQuestion = session.sessionStatus === 'in_progress'
    ? session.questions[session.candidateAnswers.length]
    : null;
  return {
    sessionId: `${SESSION_PREFIX}${session._id}`,
    sessionStatus: session.sessionStatus,
    interviewMode: session.interviewMode,
    difficulty: session.difficulty,
    questionCount: session.targetQuestionCount,
    questionNumber: Math.min(session.candidateAnswers.length + 1, session.targetQuestionCount),
    role: { id: String(role._id), name: role.roleName, slug: role.slug },
    chapter: chapter ? { id: String(chapter._id), title: chapter.title } : null,
    questions: session.questions.slice(0, session.candidateAnswers.length + 1).map(publicQuestion),
    currentQuestion: currentQuestion
      ? publicQuestion(currentQuestion, session.candidateAnswers.length)
      : null,
    candidateAnswers: session.candidateAnswers.map(answer => ({
      questionIndex: answer.questionIndex,
      answerText: answer.answerText,
      inputType: answer.inputType,
      score: answer.score,
      feedback: answer.feedback,
      answeredAt: answer.answeredAt,
    })),
    startedAt: session.startedAt,
    completedAt: session.completedAt,
    ...(questionGeneration ? { questionGeneration } : {}),
  };
}

function questionTypesForMode(mode) {
  return typeByMode[mode];
}

function shuffle(items) {
  const shuffled = [...items];
  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    [shuffled[index], shuffled[swapIndex]] = [shuffled[swapIndex], shuffled[index]];
  }
  return shuffled;
}

function toQuestionSnapshot(question, difficulty) {
  return {
    questionId: question._id ?? null,
    question: question.question,
    questionType: question.questionType,
    difficulty: question.difficulty ?? difficulty,
    expectedAnswer: question.expectedAnswer,
    evaluationCriteria: question.evaluationCriteria?.length
      ? question.evaluationCriteria
      : [question.expectedAnswer],
  };
}

function parseModelJson(content) {
  const normalized = content.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
  return JSON.parse(normalized);
}

async function generateAiQuestions({ role, domain, chapter, difficulty, mode, count }) {
  if (count < 1) return [];
  try {
    const status = await getConfiguredModelStatus({ timeoutMs: 800 });
    if (!status.available || !status.models.length) return [];
    const model = status.provider === 'gemini'
      ? status.models[0].name
      : process.env.INTELLIMOCK_LOCAL_MODEL?.trim() || status.models[0].name;
    const result = await generateWithConfiguredModel({
      provider: status.provider,
      model,
      timeoutMs: 30_000,
      messages: [
        {
          role: 'system',
          content: 'Create interview questions for exactly the selected job role and domain. Do not ask about another role. Return only JSON shaped as {"questions":[{"question":"...","expectedAnswer":"...","evaluationCriteria":["..."]}]}. Generate distinct, answerable questions. Expected answers and criteria must match the selected role. Do not include markdown.',
        },
        {
          role: 'user',
          content: JSON.stringify({
            domain: domain.name,
            role: role.roleName,
            roleDescription: role.description,
            requiredSkills: role.requiredSkills,
            chapter: chapter?.title ?? null,
            chapterDescription: chapter?.description ?? null,
            difficulty,
            interviewMode: mode,
            questionCount: count,
          }),
        },
      ],
    });
    const parsed = generatedQuestionsSchema.safeParse(parseModelJson(result.content));
    if (!parsed.success) throw new Error('Configured AI provider returned an invalid question set.');
    const type = mode === 'hr' ? 'hr'
      : mode === 'behavioral' ? 'behavioral'
        : mode === 'resume' ? 'resume_based'
          : mode === 'project' ? 'project_explanation'
            : 'technical';
    return parsed.data.questions.map(question => ({
      ...question,
      questionType: type,
      difficulty,
      evaluationCriteria: question.evaluationCriteria,
    }));
  } catch (error) {
    console.warn('Career interview AI question generation unavailable; using the role question bank:', error.message);
    return [];
  }
}

function templateQuestions({ role, chapter, difficulty, mode, count, existing }) {
  if (!['technical', 'mixed', 'project'].includes(mode)) return [];
  const used = new Set(existing.map(question => question.question.toLowerCase()));
  const topic = chapter?.title ?? role.roleName;
  const generated = generateQuestions({
    chunks: [{
      id: `career-${role._id}`,
      topic,
      text: `${role.roleName} work includes ${role.requiredSkills.join(', ')}. A ${role.roleName} validates decisions, handles constraints, and explains outcomes.`,
    }],
    role: role.roleName,
    skills: role.requiredSkills,
    difficulty,
    count: 15,
  });
  return generated.questions
    .filter(question => !used.has(question.question.toLowerCase()))
    .slice(0, count)
    .map(question => ({
      questionId: null,
      question: question.question,
      questionType: 'technical',
      difficulty,
      expectedAnswer: question.expectedAnswerPoints.join(' '),
      evaluationCriteria: question.expectedAnswerPoints,
    }));
}

function average(values) {
  return values.length ? Math.round(values.reduce((sum, value) => sum + value, 0) / values.length) : 0;
}

function uniqueStrings(values) {
  return [...new Set(values.map(value => String(value ?? '').trim()).filter(Boolean))];
}

async function createReport(session, reportModel = InterviewReport) {
  const scored = session.candidateAnswers.filter(answer => Number.isFinite(answer.score));
  const technicalAnswers = scored.filter(answer => session.questions[answer.questionIndex]?.questionType === 'technical');
  const technicalScore = average(technicalAnswers.map(answer => answer.score));
  const communicationScore = average(scored.map(answer => answer.feedback?.dimensionScores?.clarity ?? 0));
  const confidenceScore = average(scored.map(answer => answer.feedback?.dimensionScores?.completeness ?? 0));
  const problemSolvingScore = average(technicalAnswers.map(answer => (
    answer.feedback?.dimensionScores?.expectedPointCoverage ?? answer.score
  )));
  const overallComponents = [
    ...(technicalAnswers.length ? [technicalScore, problemSolvingScore] : []),
    ...(scored.length ? [communicationScore, confidenceScore] : []),
  ];
  const overallScore = average(overallComponents);
  const report = await reportModel.findOneAndUpdate(
    { sessionId: session._id },
    {
      $set: {
        userId: session.userId,
        jobRoleId: session.jobRoleId,
        technicalScore,
        communicationScore,
        confidenceScore,
        problemSolvingScore,
        overallScore,
        strengths: uniqueStrings(scored.flatMap(answer => answer.feedback?.matchedPoints ?? [])).slice(0, 8),
        weaknesses: uniqueStrings(scored.flatMap(answer => answer.feedback?.missedPoints ?? [])).slice(0, 8),
        improvementSuggestions: uniqueStrings(scored.map(answer => answer.feedback?.improvement)).slice(0, 8),
      },
    },
    { upsert: true, returnDocument: 'after', runValidators: true },
  );
  return report;
}

function responseError(res, status, code, message) {
  return res.status(status).json({ error: { code, message } });
}

export function createCareerInterviewsRouter({
  models = { IndustryDomain, JobRole, InterviewBook, InterviewQuestion, InterviewSession, InterviewReport },
  mongoConnected = isMongoConnected,
  generateQuestionsWithModel = generateAiQuestions,
} = {}) {
  const router = Router();
  const mongoRequired = (req, res, next) => {
    if (!mongoConnected()) {
      return res.status(503).json({
        error: { code: 'CAREER_LIBRARY_UNAVAILABLE', message: 'Configure MONGODB_URI to use career interview sessions.' },
      });
    }
    return next();
  };

  router.post('/start', requireAuth, mongoRequired, aiQuestionLimiter, async (req, res, next) => {
    const parsed = startSchema.safeParse(req.body);
    if (!parsed.success) return validationError(res, parsed.error);
    try {
      const input = parsed.data;
      const roleFilter = input.roleSlug ? { slug: input.roleSlug } : { _id: input.jobRoleId };
      const role = await models.JobRole.findOne({ ...roleFilter, status: 'active' }).lean();
      if (!role) return responseError(res, 404, 'ROLE_NOT_FOUND', 'The selected job role was not found.');
      const domain = await models.IndustryDomain.findById(role.domainId).lean();
      if (!domain || domain.status !== 'active') return responseError(res, 404, 'DOMAIN_NOT_FOUND', 'The selected domain was not found.');
      if (input.domainSlug && input.domainSlug !== domain.slug) {
        return responseError(res, 400, 'ROLE_DOMAIN_MISMATCH', 'The selected role does not belong to the requested domain.');
      }

      const book = await models.InterviewBook.findOne({ jobRoleId: role._id }).lean();
      let chapter = null;
      if (input.chapterId) {
        chapter = book?.chapters.find(item => item._id.toString() === input.chapterId) ?? null;
        if (!chapter) return responseError(res, 400, 'INVALID_CHAPTER', 'The selected chapter does not belong to this role.');
      }

      const roleQuestionFilter = {
        jobRoleId: role._id,
        difficulty: input.difficulty,
        questionType: { $in: questionTypesForMode(input.interviewMode) },
        ...(chapter ? { chapterId: chapter._id } : {}),
      };
      const commonQuestionFilter = {
        jobRoleId: null,
        difficulty: input.difficulty,
        questionType: { $in: questionTypesForMode(input.interviewMode) },
      };
      const libraryQuestions = shuffle(await models.InterviewQuestion.find({
        $or: [roleQuestionFilter, commonQuestionFilter],
      }).limit(100).lean());
      const aiQuestions = await generateQuestionsWithModel({
        role, domain, chapter, difficulty: input.difficulty, mode: input.interviewMode,
        count: Math.max(1, input.questionCount - Math.min(libraryQuestions.length, input.questionCount - 1)),
      });
      const selected = aiQuestions.slice(0, input.questionCount)
        .map(question => toQuestionSnapshot(question, input.difficulty));
      const selectedKeys = new Set(selected.map(question => question.question.toLowerCase()));
      for (const question of libraryQuestions) {
        if (selected.length >= input.questionCount) break;
        if (!selectedKeys.has(question.question.toLowerCase())) {
          selected.push(toQuestionSnapshot(question, input.difficulty));
          selectedKeys.add(question.question.toLowerCase());
        }
      }
      if (selected.length < input.questionCount) {
        for (const question of templateQuestions({
          role, chapter, difficulty: input.difficulty, mode: input.interviewMode,
          count: input.questionCount - selected.length, existing: selected,
        })) {
          if (selected.length >= input.questionCount) break;
          if (!selectedKeys.has(question.question.toLowerCase())) {
            selected.push(question);
            selectedKeys.add(question.question.toLowerCase());
          }
        }
      }
      if (!selected.length) {
        return responseError(res, 503, 'QUESTIONS_UNAVAILABLE', 'No questions are available for this role and mode yet.');
      }
      const session = await models.InterviewSession.create({
        userId: String(req.user.id),
        jobRoleId: role._id,
        chapterId: chapter?._id ?? null,
        interviewMode: input.interviewMode,
        difficulty: input.difficulty,
        questions: selected,
        targetQuestionCount: selected.length,
        sessionStatus: 'in_progress',
      });
      return res.status(201).json(publicSession(session, role, chapter, {
        source: aiQuestions.length ? 'ai_and_library' : 'role_library',
        aiGeneratedCount: aiQuestions.length,
        requestedQuestionCount: input.questionCount,
        actualQuestionCount: selected.length,
      }));
    } catch (error) { return next(error); }
  });

  router.get('/history', requireAuth, mongoRequired, async (req, res, next) => {
    const parsed = historySchema.safeParse(req.query);
    if (!parsed.success) return validationError(res, parsed.error);
    try {
      const { page, limit } = parsed.data;
      const query = { userId: String(req.user.id) };
      const [sessions, total] = await Promise.all([
        models.InterviewSession.find(query).sort({ startedAt: -1 }).skip((page - 1) * limit).limit(limit)
          .populate('jobRoleId', 'roleName slug').lean(),
        models.InterviewSession.countDocuments(query),
      ]);
      const reports = await models.InterviewReport.find({
        userId: String(req.user.id),
        sessionId: { $in: sessions.map(session => session._id) },
      }).select('sessionId overallScore').lean();
      const reportScores = new Map(reports.map(report => [report.sessionId.toString(), report.overallScore]));
      return res.json({
        sessions: sessions.map(session => ({
          sessionId: `${SESSION_PREFIX}${session._id}`,
          sessionStatus: session.sessionStatus,
          interviewMode: session.interviewMode,
          difficulty: session.difficulty,
          role: session.jobRoleId,
          questionCount: session.targetQuestionCount,
          answeredCount: session.candidateAnswers.length,
          overallScore: reportScores.get(session._id.toString()) ?? null,
          startedAt: session.startedAt,
          completedAt: session.completedAt,
        })),
        pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
      });
    } catch (error) { return next(error); }
  });

  router.get('/:sessionId/report', isCareerSession, requireAuth, mongoRequired, async (req, res, next) => {
    try {
      const sessionId = parseSessionId(req.params.sessionId);
      const report = await models.InterviewReport.findOne({
        sessionId,
        userId: String(req.user.id),
      }).populate('jobRoleId', 'roleName slug').lean();
      if (!report) return responseError(res, 404, 'REPORT_NOT_FOUND', 'Interview report was not found.');
      return res.json({ report });
    } catch (error) { return next(error); }
  });

  router.get('/:sessionId', isCareerSession, requireAuth, mongoRequired, async (req, res, next) => {
    try {
      const session = await models.InterviewSession.findOne({
        _id: parseSessionId(req.params.sessionId),
        userId: String(req.user.id),
      }).lean();
      if (!session) return responseError(res, 404, 'INTERVIEW_NOT_FOUND', 'Interview session was not found.');
      const role = await models.JobRole.findById(session.jobRoleId).lean();
      const book = await models.InterviewBook.findOne({ jobRoleId: session.jobRoleId }).lean();
      const chapter = book?.chapters.find(item => item._id.toString() === session.chapterId?.toString()) ?? null;
      return res.json(publicSession(session, role, chapter));
    } catch (error) { return next(error); }
  });

  router.post('/:sessionId/answer', isCareerSession, requireAuth, mongoRequired, aiQuestionLimiter, async (req, res, next) => {
    const parsed = answerSchema.safeParse(req.body);
    if (!parsed.success) return validationError(res, parsed.error);
    try {
      const session = await models.InterviewSession.findOne({
        _id: parseSessionId(req.params.sessionId),
        userId: String(req.user.id),
      });
      if (!session) return responseError(res, 404, 'INTERVIEW_NOT_FOUND', 'Interview session was not found.');
      if (session.sessionStatus !== 'in_progress') return responseError(res, 409, 'INTERVIEW_COMPLETED', 'This interview is already complete.');
      const questionIndex = session.candidateAnswers.length;
      const question = session.questions[questionIndex];
      if (!question) return responseError(res, 409, 'QUESTION_NOT_AVAILABLE', 'There is no unanswered question in this session.');
      const evaluation = evaluateAnswer({
        question: { type: question.questionType, topic: question.questionType, expectedAnswerPoints: question.evaluationCriteria },
        answer: parsed.data.answer,
        sourceText: question.expectedAnswer,
      });
      session.candidateAnswers.push({
        questionIndex,
        answerText: parsed.data.answer,
        inputType: parsed.data.inputType,
        score: evaluation.contentScore,
        feedback: evaluation,
      });

      let completed = false;
      if (session.candidateAnswers.length >= session.targetQuestionCount) {
        session.sessionStatus = 'completed';
        session.completedAt = new Date();
        completed = true;
      }
      await session.save();
      const report = completed ? await createReport(session, models.InterviewReport) : null;
      const role = await models.JobRole.findById(session.jobRoleId).lean();
      const book = await models.InterviewBook.findOne({ jobRoleId: session.jobRoleId }).lean();
      const chapter = book?.chapters.find(item => item._id.toString() === session.chapterId?.toString()) ?? null;
      return res.json({
        ...publicSession(session, role, chapter),
        latestFeedback: evaluation,
        ...(report ? { report } : {}),
      });
    } catch (error) { return next(error); }
  });

  router.post('/:sessionId/complete', isCareerSession, requireAuth, mongoRequired, async (req, res, next) => {
    try {
      const session = await models.InterviewSession.findOne({
        _id: parseSessionId(req.params.sessionId),
        userId: String(req.user.id),
      });
      if (!session) return responseError(res, 404, 'INTERVIEW_NOT_FOUND', 'Interview session was not found.');
      session.sessionStatus = 'completed';
      session.completedAt ??= new Date();
      await session.save();
      const report = await createReport(session, models.InterviewReport);
      return res.json({ sessionId: `${SESSION_PREFIX}${session._id}`, sessionStatus: session.sessionStatus, report });
    } catch (error) { return next(error); }
  });

  return router;
}
