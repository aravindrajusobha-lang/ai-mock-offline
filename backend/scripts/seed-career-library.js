import { createHash } from 'node:crypto';
import mongoose from 'mongoose';
import { chapterDefinitions, commonInterviewModules, domains, roleQuestionTemplates } from '../src/data/careerLibrarySeed.js';
import { connectMongo } from '../src/db/mongo.js';
import { config } from '../src/config.js';
import { InterviewBook, InterviewQuestion, IndustryDomain, JobRole } from '../src/models/careerLibrary.js';

function slugify(value) {
  return value.toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

function stableObjectId(value) {
  return new mongoose.Types.ObjectId(createHash('sha256').update(value).digest('hex').slice(0, 24));
}

async function seedCareerLibrary() {
  if (!config.mongoUri) {
    throw new Error('Set MONGODB_URI before running the career-library seed script.');
  }
  await connectMongo(config.mongoUri);
  let rolesSeeded = 0;
  let questionsSeeded = 0;

  for (const [domainIndex, domainData] of domains.entries()) {
    const domainSlug = slugify(domainData.name);
    const domain = await IndustryDomain.findOneAndUpdate(
      { slug: domainSlug },
      {
        $set: {
          name: domainData.name,
          description: domainData.description,
          icon: domainData.icon,
          status: 'active',
          displayOrder: domainIndex + 1,
          subRoleCount: domainData.roles.length,
        },
        $setOnInsert: { slug: domainSlug, image: '' },
      },
      { upsert: true, returnDocument: 'after', runValidators: true },
    );

    for (const [roleIndex, [roleName, requiredSkills]] of domainData.roles.entries()) {
      const roleSlug = slugify(roleName);
      const role = await JobRole.findOneAndUpdate(
        { slug: roleSlug },
        {
          $set: {
            domainId: domain._id,
            roleName,
            description: `${roleName} roles apply ${requiredSkills.slice(0, 2).join(' and ')} to deliver reliable outcomes.`,
            requiredSkills,
            experienceLevel: roleIndex < 2 ? 'entry' : roleIndex < 4 ? 'intermediate' : 'senior',
            difficultyLevels: ['beginner', 'intermediate', 'advanced'],
            status: 'active',
            displayOrder: roleIndex + 1,
          },
          $setOnInsert: { slug: roleSlug },
        },
        { upsert: true, returnDocument: 'after', runValidators: true },
      );
      rolesSeeded += 1;

      const chapters = chapterDefinitions.map(([slug, title, description], index) => ({
        _id: stableObjectId(`${roleSlug}:${slug}`),
        slug,
        title,
        description,
        displayOrder: index + 1,
        difficultyLevels: ['beginner', 'intermediate', 'advanced'],
      }));
      await InterviewBook.findOneAndUpdate(
        { jobRoleId: role._id },
        {
          $set: {
            title: `${roleName} Interview Guide`,
            description: `A structured interview guide for ${roleName}, spanning core skills, applied scenarios, quality, and career conversations.`,
            chapters,
            difficultyLevels: ['beginner', 'intermediate', 'advanced'],
          },
          $setOnInsert: { jobRoleId: role._id, totalQuestions: 0 },
        },
        { upsert: true, returnDocument: 'after', runValidators: true },
      );

      for (const [questionIndex, template] of roleQuestionTemplates.entries()) {
        const chapter = chapters[questionIndex];
        const baseQuestion = template({ role: roleName, skill: requiredSkills[questionIndex % requiredSkills.length] });
        for (const difficulty of ['beginner', 'intermediate', 'advanced']) {
          const questionData = {
            ...baseQuestion,
            question: difficulty === 'beginner'
              ? `${baseQuestion.question} Explain your reasoning in clear steps.`
              : difficulty === 'advanced'
                ? `${baseQuestion.question} Discuss edge cases and competing trade-offs.`
                : baseQuestion.question,
          };
          const seedKey = `${roleSlug}:${chapter.slug}:${difficulty}`;
          await InterviewQuestion.findOneAndUpdate(
            { seedKey },
            {
              $set: {
                jobRoleId: role._id,
                chapterId: chapter._id,
                ...questionData,
                questionType: 'technical',
                difficulty,
                tags: [domainSlug, roleSlug, chapter.slug],
              },
              $setOnInsert: { seedKey },
            },
            { upsert: true, returnDocument: 'after', runValidators: true },
          );
          questionsSeeded += 1;
        }
      }

      const totalQuestions = await InterviewQuestion.countDocuments({ jobRoleId: role._id });
      await InterviewBook.updateOne({ jobRoleId: role._id }, { $set: { totalQuestions } });
    }
  }

  for (const module of commonInterviewModules) {
    for (const difficulty of ['beginner', 'intermediate', 'advanced']) {
      const question = difficulty === 'beginner'
        ? `${module.question} Explain your reasoning in clear steps.`
        : difficulty === 'advanced'
          ? `${module.question} Include relevant constraints, trade-offs, or measurable impact.`
          : module.question;
      const seedKey = `common:${module.slug}:${difficulty}`;
      await InterviewQuestion.findOneAndUpdate(
        { seedKey },
        {
          $set: {
            jobRoleId: null,
            chapterId: null,
            question,
            questionType: module.type,
            difficulty,
            expectedAnswer: module.expectedAnswer,
            evaluationCriteria: module.evaluationCriteria,
            tags: ['common-module', `module:${module.slug}`],
          },
          $setOnInsert: { seedKey },
        },
        { upsert: true, returnDocument: 'after', runValidators: true },
      );
      questionsSeeded += 1;
    }
  }

  return { domains: await IndustryDomain.countDocuments(), roles: rolesSeeded, questions: questionsSeeded };
}

try {
  const result = await seedCareerLibrary();
  console.log(JSON.stringify({ event: 'career-library-seeded', ...result }));
} catch (error) {
  console.error('Career library seed failed:', error);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
