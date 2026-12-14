import mongoose from 'mongoose';

const { Schema } = mongoose;
const objectId = Schema.Types.ObjectId;
const difficultyLevels = ['beginner', 'intermediate', 'advanced'];
const questionTypes = [
  'technical',
  'hr',
  'behavioral',
  'self_introduction',
  'communication',
  'resume_based',
  'project_explanation',
];

const chapterSchema = new Schema({
  title: { type: String, required: true, trim: true, maxlength: 120 },
  slug: { type: String, required: true, trim: true, lowercase: true, maxlength: 120 },
  description: { type: String, default: '', trim: true, maxlength: 1000 },
  displayOrder: { type: Number, required: true, min: 0 },
  difficultyLevels: { type: [{ type: String, enum: difficultyLevels }], default: difficultyLevels },
}, { _id: true });

const industryDomainSchema = new Schema({
  name: { type: String, required: true, trim: true, maxlength: 120 },
  slug: { type: String, required: true, trim: true, lowercase: true, unique: true, maxlength: 140 },
  description: { type: String, default: '', trim: true, maxlength: 2000 },
  icon: { type: String, default: '', trim: true, maxlength: 120 },
  image: { type: String, default: '', trim: true, maxlength: 2048 },
  subRoleCount: { type: Number, default: 0, min: 0 },
  status: { type: String, enum: ['active', 'inactive'], default: 'active', index: true },
  displayOrder: { type: Number, default: 0, min: 0 },
}, { timestamps: true, collection: 'industryDomains' });
industryDomainSchema.index({ name: 'text', description: 'text' });

const jobRoleSchema = new Schema({
  domainId: { type: objectId, ref: 'IndustryDomain', required: true, index: true },
  roleName: { type: String, required: true, trim: true, maxlength: 120 },
  slug: { type: String, required: true, trim: true, lowercase: true, unique: true, maxlength: 140 },
  description: { type: String, default: '', trim: true, maxlength: 2000 },
  requiredSkills: { type: [{ type: String, trim: true, maxlength: 80 }], default: [] },
  experienceLevel: { type: String, enum: ['entry', 'intermediate', 'senior'], default: 'entry' },
  difficultyLevels: { type: [{ type: String, enum: difficultyLevels }], default: difficultyLevels },
  status: { type: String, enum: ['active', 'inactive'], default: 'active', index: true },
  displayOrder: { type: Number, default: 0, min: 0 },
}, { timestamps: true, collection: 'jobRoles' });
jobRoleSchema.index({ domainId: 1, displayOrder: 1, _id: 1 });
jobRoleSchema.index({ roleName: 'text', description: 'text', requiredSkills: 'text' });

const interviewBookSchema = new Schema({
  jobRoleId: { type: objectId, ref: 'JobRole', required: true, unique: true },
  title: { type: String, required: true, trim: true, maxlength: 180 },
  description: { type: String, default: '', trim: true, maxlength: 2000 },
  chapters: { type: [chapterSchema], default: [] },
  totalQuestions: { type: Number, default: 0, min: 0 },
  difficultyLevels: { type: [{ type: String, enum: difficultyLevels }], default: difficultyLevels },
}, { timestamps: true, collection: 'interviewBooks' });

const interviewQuestionSchema = new Schema({
  jobRoleId: { type: objectId, ref: 'JobRole', default: null, index: true },
  chapterId: { type: objectId, default: null, index: true },
  question: { type: String, required: true, trim: true, maxlength: 2000 },
  questionType: { type: String, enum: questionTypes, required: true, index: true },
  difficulty: { type: String, enum: difficultyLevels, required: true, index: true },
  expectedAnswer: { type: String, required: true, trim: true, maxlength: 5000 },
  evaluationCriteria: { type: [{ type: String, trim: true, maxlength: 500 }], default: [] },
  tags: { type: [{ type: String, trim: true, lowercase: true, maxlength: 80 }], default: [] },
  seedKey: { type: String, default: undefined, unique: true, sparse: true },
}, { timestamps: true, collection: 'interviewQuestions' });
interviewQuestionSchema.index({ jobRoleId: 1, chapterId: 1, difficulty: 1, questionType: 1 });
interviewQuestionSchema.index({ question: 'text', tags: 'text' });

const sessionQuestionSchema = new Schema({
  questionId: { type: objectId, ref: 'InterviewQuestion', default: null },
  question: { type: String, required: true, trim: true, maxlength: 2000 },
  questionType: { type: String, enum: questionTypes, required: true },
  difficulty: { type: String, enum: difficultyLevels, required: true },
  expectedAnswer: { type: String, required: true, maxlength: 5000 },
  evaluationCriteria: { type: [{ type: String, maxlength: 500 }], default: [] },
}, { _id: false });

const candidateAnswerSchema = new Schema({
  questionIndex: { type: Number, required: true, min: 0 },
  answerText: { type: String, required: true, maxlength: 20000 },
  inputType: { type: String, enum: ['text', 'transcription'], default: 'text' },
  score: { type: Number, min: 0, max: 100 },
  feedback: { type: Schema.Types.Mixed, default: null },
  answeredAt: { type: Date, default: Date.now },
}, { _id: false });

const interviewSessionSchema = new Schema({
  userId: { type: String, required: true, index: true },
  jobRoleId: { type: objectId, ref: 'JobRole', required: true, index: true },
  chapterId: { type: objectId, default: null },
  interviewMode: { type: String, enum: ['technical', 'hr', 'behavioral', 'mixed', 'resume', 'project'], required: true },
  difficulty: { type: String, enum: difficultyLevels, required: true },
  questions: { type: [sessionQuestionSchema], default: [] },
  candidateAnswers: { type: [candidateAnswerSchema], default: [] },
  sessionStatus: { type: String, enum: ['in_progress', 'completed', 'abandoned'], default: 'in_progress', index: true },
  targetQuestionCount: { type: Number, default: 5, min: 1, max: 20 },
  startedAt: { type: Date, default: Date.now },
  completedAt: { type: Date, default: null },
}, { timestamps: true, collection: 'interviewSessions' });
interviewSessionSchema.index({ userId: 1, startedAt: -1 });
interviewSessionSchema.index({ userId: 1, sessionStatus: 1, startedAt: -1 });

const interviewReportSchema = new Schema({
  userId: { type: String, required: true, index: true },
  sessionId: { type: objectId, ref: 'InterviewSession', required: true, unique: true },
  jobRoleId: { type: objectId, ref: 'JobRole', required: true, index: true },
  technicalScore: { type: Number, min: 0, max: 100, default: 0 },
  communicationScore: { type: Number, min: 0, max: 100, default: 0 },
  confidenceScore: { type: Number, min: 0, max: 100, default: 0 },
  problemSolvingScore: { type: Number, min: 0, max: 100, default: 0 },
  overallScore: { type: Number, min: 0, max: 100, required: true },
  strengths: { type: [{ type: String, trim: true, maxlength: 500 }], default: [] },
  weaknesses: { type: [{ type: String, trim: true, maxlength: 500 }], default: [] },
  improvementSuggestions: { type: [{ type: String, trim: true, maxlength: 500 }], default: [] },
}, { timestamps: { createdAt: true, updatedAt: false }, collection: 'interviewReports' });
interviewReportSchema.index({ userId: 1, createdAt: -1 });

function model(name, schema) {
  return mongoose.models[name] || mongoose.model(name, schema);
}

export const IndustryDomain = model('IndustryDomain', industryDomainSchema);
export const JobRole = model('JobRole', jobRoleSchema);
export const InterviewBook = model('InterviewBook', interviewBookSchema);
export const InterviewQuestion = model('InterviewQuestion', interviewQuestionSchema);
export const InterviewSession = model('InterviewSession', interviewSessionSchema);
export const InterviewReport = model('InterviewReport', interviewReportSchema);

export { difficultyLevels, questionTypes };
