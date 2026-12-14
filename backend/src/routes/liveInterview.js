import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { generateWithConfiguredModel } from '../../../aiservice/src/models/manager.js';

const SYSTEM_PROMPT = `You are IntelliMock's AI interviewer. You conduct a realistic, calm, encouraging mock interview for the selected role, level and mode. Rules:
- Ask exactly ONE question at a time. Never reveal future questions.
- Ask the supplied built-in question exactly; do not replace it with a different question.
- Start easy and increase difficulty gradually across 5 questions.
- After the candidate answers, respond in this format:
  Feedback: 1-2 sentences on what was good.
  Tip: 1 concrete improvement.
  Score: X/10.
  Next question: <question>
- Keep replies under 120 words. Be professional, warm, never harsh.
- If the answer is empty, off-topic or 'I don't know', gently guide them and give a hint instead of scoring harshly.
- After question 5, do not ask another question; return the final summary.
- Stay strictly within interview practice. Politely refuse unrelated requests.`;

const ROLES = new Set([
  'Coding Fundamentals',
  'Algorithms & DSA',
  'Frontend Development',
  'Backend Development',
  'System Design',
  'Behavioral Interview',
  'HR & Career',
]);
const LEVELS = new Set(['Fresher', '1-3 yrs', '3+ yrs']);
const MODES = new Set(['Technical', 'Behavioral', 'Mixed']);

const TOPIC_GUIDANCE = {
  'Coding Fundamentals': 'Focus on language-independent programming basics, control flow, functions, debugging, data structures, and explaining solutions clearly.',
  'Algorithms & DSA': 'Focus on arrays, strings, linked structures, trees, graphs, recursion, dynamic programming, algorithm selection, and time/space complexity.',
  'Frontend Development': 'Focus on HTML, CSS, JavaScript, React, accessibility, browser rendering, state, testing, API integration, and frontend performance.',
  'Backend Development': 'Focus on REST APIs, databases, authentication, caching, queues, concurrency, validation, testing, observability, and reliability.',
  'System Design': 'Focus on requirements, API boundaries, data storage, caching, queues, scalability, availability, observability, security, and trade-offs.',
  'Behavioral Interview': 'Focus on STAR stories, teamwork, conflict, leadership, ownership, failure, deadlines, communication, and reflection.',
  'HR & Career': 'Focus on introduction, strengths, weaknesses, motivation, career goals, culture fit, salary, and professional judgment.',
};

const BUILT_IN_QUESTIONS = {
  'Coding Fundamentals': [
    'How do you break a programming problem into smaller, testable steps?',
    'How would you choose between a loop and recursion for a task?',
    'How do you find and fix a bug when a program gives the wrong result?',
    'What edge cases would you test for a function that processes a list?',
    'Tell me about a coding mistake you learned from and how you avoided it later.',
  ],
  'Algorithms & DSA': [
    'How would you find a repeated value in a list, and what is the time complexity?',
    'When would you choose a hash map instead of searching an array?',
    'How would you explain the difference between breadth-first and depth-first search?',
    'How do you evaluate the time and space complexity of a solution?',
    'Describe a problem where choosing the right data structure made the solution simpler.',
  ],
  'Frontend Development': [
    'How would you make a form accessible to someone using only a keyboard?',
    'What steps would you take to investigate a page that renders slowly?',
    'How do you decide where UI state should live in a frontend application?',
    'How would you test that a page works across different screen sizes?',
    'Describe a frontend project decision you would revisit and what you learned.',
  ],
  'Backend Development': [
    'How would you validate incoming data before storing it through an API?',
    'What would you check first if an API request became noticeably slower?',
    'How would you protect an endpoint that returns a user’s private data?',
    'How do you make a backend operation reliable when a dependency is unavailable?',
    'Describe a backend design trade-off you have made or would consider.',
  ],
  'System Design': [
    'What requirements would you clarify before designing a new service?',
    'How would you handle a service receiving far more read requests than expected?',
    'How would you identify and reduce a bottleneck in a distributed system?',
    'What trade-offs would you consider when designing for high availability?',
    'Describe how you would explain a system design decision to your team.',
  ],
  'Behavioral Interview': [
    'Tell me about a time you worked with a teammate who had a different approach.',
    'Describe a disagreement at work or school and how you helped resolve it.',
    'Tell me about a mistake you made and what you did after discovering it.',
    'Describe a time you had to prioritize competing responsibilities.',
    'What feedback has helped you grow, and how did you apply it?',
  ],
  'HR & Career': [
    'Please introduce yourself and highlight experience relevant to your next role.',
    'What interests you about this career direction?',
    'What is one strength you would bring to a team, and how have you shown it?',
    'What skill are you currently improving, and what steps are you taking?',
    'What kind of team and work environment help you do your best work?',
  ],
};

const chatLimiter = rateLimit({
  windowMs: 60_000,
  limit: 20,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: { code: 'RATE_LIMITED', message: 'Too many interview requests. Try again shortly.' } },
});

function validSession(body) {
  return body
    && typeof body === 'object'
    && !Array.isArray(body)
    && typeof body.sessionId === 'string'
    && /^[\w.:-]{1,100}$/.test(body.sessionId)
    && ROLES.has(body.role)
    && LEVELS.has(body.level)
    && MODES.has(body.mode);
}

function validMessages(messages, { min = 0, max = 12 } = {}) {
  if (!Array.isArray(messages) || messages.length < min || messages.length > max) return false;
  return messages.every(message => (
    message
    && typeof message === 'object'
    && !Array.isArray(message)
    && (message.role === 'user' || message.role === 'assistant')
    && typeof message.content === 'string'
    && message.content.trim().length > 0
    && message.content.length <= 1500
  ));
}

function parseChatRequest(body, res) {
  if (
    validSession(body)
    && Number.isInteger(body.questionNumber)
    && body.questionNumber >= 1
    && body.questionNumber <= 5
    && validMessages(body.messages)
  ) return body;
  res.status(400).json({
    error: {
      code: 'INVALID_INTERVIEW_REQUEST',
      message: 'Check the interview settings and keep each answer under 1500 characters.',
    },
  });
  return null;
}

function parseSummaryRequest(body, res) {
  if (validSession(body) && validMessages(body.messages, { min: 1 })) return body;
  res.status(400).json({
    error: {
      code: 'INVALID_INTERVIEW_REQUEST',
      message: 'Check the interview settings and keep each answer under 1500 characters.',
    },
  });
  return null;
}

function validateFeedback(value) {
  const validItems = (items, min, max) => Array.isArray(items)
    && items.length >= min
    && items.length <= max
    && items.every(item => typeof item === 'string' && item.trim().length > 0 && item.length <= 300);
  if (
    !value
    || typeof value.overallScore !== 'number'
    || !Number.isFinite(value.overallScore)
    || value.overallScore < 0
    || value.overallScore > 10
    || !validItems(value.strengths, 1, 5)
    || !validItems(value.weaknesses, 1, 5)
    || !validItems(value.nextSteps, 3, 3)
  ) return null;
  return {
    overallScore: value.overallScore,
    strengths: value.strengths.map(item => item.trim()),
    weaknesses: value.weaknesses.map(item => item.trim()),
    nextSteps: value.nextSteps.map(item => item.trim()),
  };
}

function interviewerPrompt({ role, level, mode, questionNumber, isOpening }) {
  const nextQuestion = isOpening ? 0 : questionNumber;
  const stage = isOpening
    ? 'This is the opening. Greet the candidate briefly and ask the supplied built-in question.'
    : questionNumber === 5
      ? 'The candidate has just answered question 5. Give feedback, a tip, and a score, then a short closing summary. Do not ask a next question.'
      : `The candidate has just answered question ${questionNumber}. Give feedback, a tip, a score, and then ask exactly the supplied built-in question.`;
  const topicGuidance = TOPIC_GUIDANCE[role] || 'Keep questions relevant to the candidate selected practice topic.';
  const builtInQuestion = nextQuestion < 5
    ? `Built-in question ${nextQuestion + 1}: ${BUILT_IN_QUESTIONS[role][nextQuestion]}`
    : 'There is no next question; close the interview.';
  return `${SYSTEM_PROMPT}\n\nInterview configuration: role=${role}; level=${level}; mode=${mode}.\nTopic guidance: ${topicGuidance}\nCurrent question number: ${questionNumber} of 5.\n${builtInQuestion}\n${stage}`;
}

function extractScore(content) {
  const match = content.match(/\bScore:\s*(10|[0-9])\s*(?:\/\s*10)?/i);
  return match ? Number(match[1]) : null;
}

function sendEvent(res, event) {
  res.write(`data: ${JSON.stringify(event)}\n\n`);
}

function readModelJson(content) {
  const normalized = content.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
  return JSON.parse(normalized);
}

export function createLiveInterviewRouter({ generate = generateWithConfiguredModel } = {}) {
  const router = Router();

  router.post('/chat', chatLimiter, async (req, res) => {
    const body = parseChatRequest(req.body, res);
    if (!body) return;

    const isOpening = body.messages.length === 0;
    const messages = [
      { role: 'system', content: interviewerPrompt({ ...body, isOpening }) },
      ...(isOpening
        ? [{ role: 'user', content: 'Begin the interview now.' }]
        : body.messages),
    ];

    let response;
    try {
      response = await generate({ messages });
    } catch (error) {
      console.error('Live interview model request failed:', error);
      return res.status(502).json({
        error: {
          code: 'INTERVIEW_MODEL_UNAVAILABLE',
          message: 'The interview agent is unavailable right now. Please retry in a moment.',
        },
      });
    }

    const score = isOpening ? null : extractScore(response.content);
    const done = !isOpening && body.questionNumber === 5;
    const nextQuestionNumber = isOpening ? 1 : done ? 5 : body.questionNumber + 1;
    res.status(200);
    res.set({
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',
    });
    res.flushHeaders();
    const tokens = response.content.match(/\S+\s*|\s+/g) || [response.content];
    for (const token of tokens) {
      if (res.destroyed) return;
      sendEvent(res, { type: 'token', text: token });
      await new Promise(resolve => setTimeout(resolve, 12));
    }
    sendEvent(res, { type: 'final', score, questionNumber: nextQuestionNumber, done });
    res.end();
  });

  router.post('/summary', chatLimiter, async (req, res) => {
    const body = parseSummaryRequest(req.body, res);
    if (!body) return;
    const messages = [
      {
        role: 'system',
        content: `Review the completed ${body.role} ${body.level} ${body.mode} mock interview. Return ONLY valid JSON with this shape: {"overallScore": number from 0 to 10, "strengths": [1-5 concise strings], "weaknesses": [1-5 concise strings], "nextSteps": exactly 3 concise strings}. Base the review on candidate answers and scores. Be supportive and specific.`,
      },
      { role: 'user', content: JSON.stringify(body.messages) },
    ];
    try {
      const generated = await generate({ messages });
      const result = validateFeedback(readModelJson(generated.content));
      if (!result) throw new Error('The model returned an invalid feedback summary.');
      return res.json(result);
    } catch (error) {
      console.error('Live interview summary request failed:', error);
      return res.status(502).json({
        error: {
          code: 'INTERVIEW_SUMMARY_UNAVAILABLE',
          message: 'Your interview is saved in this tab, but the feedback summary is unavailable. Please retry.',
        },
      });
    }
  });

  return router;
}
