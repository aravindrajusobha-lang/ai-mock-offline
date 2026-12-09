import { createHash } from 'node:crypto';
import { generateQuestions } from '../../../aiservice/src/questions/generator.js';
import { evaluateAnswer } from '../../../aiservice/src/answers/evaluator.js';
import { generateWithConfiguredModel, getConfiguredModelStatus } from '../../../aiservice/src/models/manager.js';

const QUESTION_LIMITS = { min: 3, max: 15, default: 8 };
const MAX_FOLLOW_UPS = 2;
const STOP_WORDS = new Set('about after again against all also and any are because been before being between both but can could did do does doing down during each few for from further had has have having here how into its itself just more most other our out over own same she should some such than that the their them then there these they this those through too under until very was were what when where which while who whom why will with would you your'.split(' '));

const BUILT_IN_BANK = [
  { category: 'Introduction', type: 'interview_style', text: role => `What drew you to the ${role} role, and what experience would you bring to it?` },
  { category: 'Technical', type: 'scenario', text: role => `Describe a technical or practical problem relevant to ${role} that you would like to solve. How would you approach it?` },
  { category: 'Behavioral (STAR)', type: 'interview_style', text: () => 'Tell me about a time you had to work with someone who had a different approach. What did you do, and what happened?' },
  { category: 'Situational', type: 'scenario', text: () => 'Imagine you receive an urgent task while your current work is already behind. How would you decide what to do first?' },
  { category: 'Growth', type: 'why', text: () => 'What skill have you been developing recently, and how have you applied it?' },
  { category: 'HR', type: 'interview_style', text: () => 'What kind of team environment helps you do your best work?' },
  { category: 'Technical', type: 'compare', text: role => `How would you explain one important trade-off you might face as a ${role}?` },
  { category: 'Behavioral (STAR)', type: 'interview_style', text: () => 'Tell me about a time something did not go to plan. How did you respond, and what did you learn?' },
  { category: 'Situational', type: 'scenario', text: () => 'A teammate disagrees with your recommendation. How would you work through the disagreement?' },
  { category: 'Growth', type: 'why', text: () => 'What is a piece of feedback that changed how you work?' },
  { category: 'HR', type: 'interview_style', text: () => 'What would you like to learn or accomplish in your next role?' },
  { category: 'Introduction', type: 'interview_style', text: () => 'Which part of your background best prepares you for this kind of work?' },
  { category: 'Technical', type: 'scenario', text: () => 'How do you check that your solution is working as expected?' },
  { category: 'Behavioral (STAR)', type: 'interview_style', text: () => 'Describe a project where you took ownership of an important task. What was the result?' },
  { category: 'Situational', type: 'scenario', text: () => 'What would you do if you discovered a mistake shortly before a deadline?' },
];

const STYLE_LABELS = {
  friendly_coach: 'friendly coaching', standard: 'standard', strict: 'direct', rapidfire: 'rapid-fire',
};

function wordCount(value) {
  return String(value ?? '').trim().split(/\s+/).filter(Boolean).length;
}

function tokens(value) {
  return String(value ?? '').toLowerCase().match(/[a-z0-9+#.-]{2,}/g) ?? [];
}

function answerReference(answer) {
  const phrase = String(answer ?? '').trim().replace(/\s+/g, ' ');
  if (!phrase) return 'taking a moment';
  const meaningful = phrase.split(/\s+/).filter(word => !STOP_WORDS.has(word.toLowerCase().replace(/[^a-z]/g, '')));
  if (!meaningful.length) return phrase.split(/\s+/).slice(0, 5).join(' ');
  return meaningful.slice(0, 4).join(' ').replace(/[.,!?;:]+$/, '');
}

function trimWords(value, max = 60) {
  const words = String(value ?? '').trim().split(/\s+/).filter(Boolean);
  return words.slice(0, max).join(' ');
}

function looksLikeCandidateQuestion(answer) {
  const value = String(answer ?? '').trim().toLowerCase();
  return /\?\s*$/.test(value)
    || /^(can|could|would|will|may|what|how|why|when|where|who|which|is it|do you|tell me|explain|i have a question)\b/.test(value)
    || /\b(can you repeat|what does this role involve|what is this role|can i take a moment|what do you mean)\b/.test(value);
}

function parseJson(value, fallback = []) {
  try {
    const parsed = JSON.parse(value ?? '[]');
    return Array.isArray(parsed) ? parsed : fallback;
  } catch (error) {
    console.warn(
      'Optional AI wording failed; using deterministic wording:',
      error instanceof Error ? error.message : 'Unknown provider error.',
    );
    return fallback;
  }
}

export function classifyAnswer(answer, question = {}) {
  const text = typeof answer === 'string' ? answer.trim() : '';
  const normalized = text.toLowerCase();
  const count = wordCount(text);
  const expected = [
    ...(Array.isArray(question.expectedAnswerPoints) ? question.expectedAnswerPoints : []),
    question.sourceText ?? '',
  ].flatMap(tokens).filter(token => token.length > 3 && !STOP_WORDS.has(token));
  const expectedSet = new Set(expected);
  const answerSet = new Set(tokens(text));
  const coverage = expectedSet.size
    ? [...expectedSet].filter(token => answerSet.has(token)).length / expectedSet.size
    : 0;
  const hasExample = /\b(for example|for instance|such as|one time|in my project|i worked on|we built|i led|i created|i implemented|i handled)\b/i.test(text);
  const hasResult = /\b(result|outcome|improved|increased|reduced|saved|delivered|learned|achieved|completed|because of this|as a result)\b/i.test(text)
    || /\b\d+\s*(%|percent|hours?|days?|weeks?|users?|customers?)\b/i.test(text);
  const hasSpecificDetail = /\b\d+\b/.test(text) || /\b(project|customer|client|team|launch|prototype|deadline|production)\b/i.test(text);

  if (!text) return { kind: 'silence', wordCount: 0, coverage, hasExample, hasResult };
  if (/\b(repeat|pardon|didn.t understand|did not understand|say that again|rephrase|what was the question)\b/i.test(normalized)) {
    return { kind: 'repeat', wordCount: count, coverage, hasExample, hasResult };
  }
  if (/\b(i don.t know|i do not know|not sure|no idea|can.t think of)\b/i.test(normalized)) {
    return { kind: 'dont_know', wordCount: count, coverage, hasExample, hasResult };
  }
  if (looksLikeCandidateQuestion(text)) return { kind: 'candidate_question', wordCount: count, coverage, hasExample, hasResult };
  if (count < 4 || (coverage < 0.03 && count < 12)) return { kind: 'unclear', wordCount: count, coverage, hasExample, hasResult };
  if (count >= 25 && hasSpecificDetail && coverage >= 0.12 && (hasExample || hasResult) && !(hasExample && hasResult)) {
    return { kind: 'interesting', wordCount: count, coverage, hasExample, hasResult };
  }
  if (count < 25 || !hasExample || !hasResult || coverage < 0.08) {
    return { kind: 'probe', wordCount: count, coverage, hasExample, hasResult };
  }
  return { kind: 'solid', wordCount: count, coverage, hasExample, hasResult };
}

export function buildFollowUp({ answer = '', question = '', reason = 'probe', followupNumber = 1, hint = '' } = {}) {
  const reference = answerReference(answer);
  if (reason === 'dont_know') {
    return `That's all right; ${reference} is a place to start. ${hint || 'Think about one specific example from your notes or experience.'} What is one part you can explain?`;
  }
  if (reason === 'unclear') {
    return `I heard ${reference}. Could you connect that to the question more directly: ${question}`;
  }
  if (reason === 'interesting') {
    return `You mentioned ${reference}. What was the main decision behind that, and what did you learn from the result?`;
  }
  if (followupNumber % 2 === 0) {
    return `You mentioned ${reference}. What was your specific role, and what changed because of your actions?`;
  }
  return `You mentioned ${reference}. Could you walk me through a concrete example and the result?`;
}

export function handleCandidateQuestion(answer, { role = 'this role', currentQuestion = '', atEnd = false } = {}) {
  const text = String(answer ?? '').trim();
  const normalized = text.toLowerCase();
  if (/\b(repeat|pardon|didn.t understand|did not understand|say that again|rephrase|what was the question)\b/i.test(normalized)) {
    return `Of course. Put simply: ${currentQuestion}`;
  }
  if (/\b(take a moment|take a minute|have a moment|think for a moment|more time)\b/i.test(normalized)) {
    return `Of course. Take your time; answer whenever you're ready. ${atEnd ? 'Would you like to ask anything else?' : `Here is the question again: ${currentQuestion}`}`;
  }
  if (/\b(what does|what is|tell me about).{0,35}\b(role|job|position|work)\b/i.test(normalized)) {
    return `This practice is for the ${role} role, and the questions draw from your notes. I don't have a specific employer's job description.`;
  }
  if (/\b(company|employer|organization|team)\b/i.test(normalized)) {
    return `I only know the role and notes provided for this practice, so I can't reliably describe a specific company. You can check the job description for those details.`;
  }
  if (!atEnd) {
    return `I can answer based on the information in this practice: the questions are tailored to ${role} and your notes. Let's return to this: ${currentQuestion}`;
  }
  return `That's a useful question. This practice is based on your selected role and notes, so I don't want to guess beyond that. What else would you like to ask?`;
}

function createReaction(kind, answer) {
  const reference = answerReference(answer);
  const variations = {
    ready: [`Thanks for confirming you're ready.`, `Great, we're set to begin.`, `Thanks, let's get started.`],
    warmup: [`I appreciate you sharing ${reference}.`, `That gives me helpful context about ${reference}.`, `Thanks for introducing ${reference}.`],
    solid: [`You described ${reference}; that gives us a useful example.`, `Your point about ${reference} helps make the situation clear.`, `I heard how you approached ${reference}; let's build on that.`],
    probe: [`You mentioned ${reference}; let's make that more specific.`, `I heard your point about ${reference}; one more detail would help.`, `Your reference to ${reference} gives us a starting point.`],
    unclear: [`I heard ${reference}; let's connect it more closely to the question.`, `Thanks for sharing ${reference}; I'll narrow the question down.`, `I caught ${reference}; let's try that from a more specific angle.`],
    dont_know: [`No problem; ${reference} can be a place to begin.`, `That's okay; we can approach ${reference} one step at a time.`, `No worries; let's use ${reference} as a starting point.`],
    closing: [`Thank you for talking through ${reference}; I appreciate the detail.`, `Thanks for sharing your thinking about ${reference}.`, `I appreciate your examples around ${reference}.`],
  };
  const choices = variations[kind] ?? variations.probe;
  const digest = createHash('sha1').update(`${kind}:${String(answer)}`).digest()[0];
  return choices[digest % choices.length];
}

async function optionalModelWording({ fallback, answer, nextQuestion, role, difficulty }) {
  try {
    const status = await getConfiguredModelStatus({ timeoutMs: 400 });
    if (!status.available || !status.models.length) return fallback;
    const model = status.provider === 'gemini'
      ? status.models[0].name
      : process.env.INTELLIMOCK_LOCAL_MODEL?.trim() || status.models[0].name;
    const result = await generateWithConfiguredModel({
      provider: status.provider,
      model,
      timeoutMs: 5000,
      messages: [
        { role: 'system', content: 'You are a warm, professional interview coach. Rewrite only the interviewer reaction and wording. Use only a keyword from the candidate answer. Do not score or criticize. Do not invent facts. Keep the reaction plus next question under 60 words. Do not repeat prior questions except when explicitly asked.' },
        { role: 'user', content: JSON.stringify({ fallback, candidateAnswer: answer, nextQuestion, role, difficulty }) },
      ],
    });
    const wording = trimWords(result.content, 16);
    return wording || fallback;
  } catch { return fallback; }
}

function readSession(db, sessionId, userId) {
  return db.prepare(`SELECT s.*, n.title AS note_title,
    (SELECT COALESCE(MAX(t.turn_index), 0) FROM interview_turns t WHERE t.session_id = s.id) AS turn_revision
    FROM interview_sessions s
    LEFT JOIN note_sets n ON n.id = s.note_set_id WHERE s.id = ? AND s.user_id = ?`).get(sessionId, userId);
}

function saveTurn(db, sessionId, stage, speaker, content, answerPosition = null) {
  const row = db.prepare('SELECT COALESCE(MAX(turn_index), 0) + 1 AS next FROM interview_turns WHERE session_id = ?').get(sessionId);
  db.prepare(`INSERT INTO interview_turns (session_id, turn_index, stage, speaker, content, answer_position)
    VALUES (?, ?, ?, ?, ?, ?)`).run(sessionId, row.next, stage, speaker, content, answerPosition);
}

function currentMainAnswer(db, session) {
  return db.prepare('SELECT * FROM session_answers WHERE session_id = ? AND position = ?').get(session.id, session.current_position);
}

function payload(session, reaction = null) {
  return {
    sessionId: String(session.id), status: session.status,
    finished: session.status === 'completed', stage: session.stage,
    roleTitle: session.role_title, difficulty: session.difficulty, style: session.interview_style ?? 'standard',
    questionNumber: session.current_position, questionCount: session.question_count,
    currentQuestion: session.active_prompt ? {
      id: `${session.active_prompt_kind ?? session.stage}-${session.current_position}-${session.followups_used ?? 0}-${session.turn_revision ?? 0}`,
      text: session.active_prompt, type: session.active_prompt_kind ?? session.stage,
      category: session.active_prompt_category ?? null,
    } : null,
    reaction,
  };
}

function chooseMainQuestions(db, note, topic, count, difficulty, role) {
  const chunks = db.prepare(`SELECT c.id, c.text, t.title AS topic FROM chunks c
    JOIN topics t ON t.id = c.topic_id WHERE c.note_set_id = ? ${topic ? 'AND c.topic_id = ?' : ''}
    ORDER BY t.position, c.position`).all(...(topic ? [note.id, topic.id] : [note.id]));
  const chunkById = new Map(chunks.map(chunk => [String(chunk.id), chunk]));
  let noteQuestions = [];
  if (chunks.length) {
    const level = { easy: 'beginner', medium: 'intermediate', hard: 'advanced' }[difficulty];
    const generated = generateQuestions({
      chunks: chunks.slice(0, 500).map(chunk => ({ id: String(chunk.id), text: chunk.text, topic: chunk.topic })),
      role, difficulty: level, count: 15,
    });
    noteQuestions = generated.questions.filter(item => item.sourceChunkId !== null).map(item => {
      const chunk = chunkById.get(String(item.sourceChunkId)) ?? chunks[0];
      return {
        category: ({
          definition: 'Technical', rapid_fire: 'Technical', explain_simple: 'Introduction',
          example: 'Behavioral (STAR)', why: 'Growth', compare: 'Situational', interview_style: 'HR',
        })[item.type] ?? 'Technical',
        type: item.type,
        text: item.question,
        source: chunk.text,
        expected: item.expectedAnswerPoints?.length ? item.expectedAnswerPoints : [chunk.text],
      };
    });
  }
  const selected = [];
  const seen = new Set();
  for (const item of [...noteQuestions, ...BUILT_IN_BANK.map(entry => ({
    category: entry.category, type: entry.type, text: entry.text(role),
    source: '', expected: ['specific example', 'actions you took', 'result or lesson'],
  }))]) {
    const key = item.text.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
    if (!key || seen.has(key)) continue;
    seen.add(key);
    selected.push(item);
    if (selected.length === count) break;
  }
  return selected;
}

function createReport(db, session) {
  const answers = db.prepare(`SELECT position, question_text, question_type, category, answer_text, score,
    feedback_json, missed_json FROM session_answers WHERE session_id = ? ORDER BY position`).all(session.id);
  const scored = answers.filter(item => Number.isFinite(item.score));
  const totalScore = scored.length ? Math.round(scored.reduce((sum, item) => sum + item.score, 0) / scored.length) : 0;
  const missedPoints = [...new Set(answers.flatMap(item => parseJson(item.missed_json)))].slice(0, 12);
  const report = {
    sessionId: String(session.id), status: 'completed', topicTitle: session.topic_title,
    roleTitle: session.role_title, difficulty: session.difficulty,
    questionCount: session.question_count, answeredCount: scored.length, totalScore,
    answers: answers.map(item => ({
      position: item.position, question: { id: `main-${item.position}`, text: item.question_text, type: item.question_type, category: item.category },
      questionId: `main-${item.position}`, answerText: item.answer_text, score: item.score,
      feedback: item.feedback_json ? JSON.parse(item.feedback_json) : null,
    })),
    coaching: {
      whatWentWell: totalScore >= 70 ? 'Your answers showed relevant understanding and clear examples.' : 'You completed the interview and gave the interviewer material to work with.',
      whatToImprove: missedPoints.length ? `Add more detail about ${missedPoints.slice(0, 3).join(', ')}.` : 'Strengthen examples by explaining the result of your actions.',
      missedPoints,
      structureTip: 'For behavioral answers, briefly set the situation, explain your task and actions, then state the result.',
      sayItBetter: 'Use one specific example, make your personal contribution clear, and finish with what changed or what you learned.',
    },
  };
  db.prepare("UPDATE interview_sessions SET status = 'completed', stage = 'REPORT', finished_at = strftime('%Y-%m-%dT%H:%M:%fZ','now'), total_score = ? WHERE id = ?")
    .run(totalScore, session.id);
  db.prepare(`INSERT INTO reports (session_id, user_id, total_score, report_json) VALUES (?, ?, ?, ?)
    ON CONFLICT(session_id) DO UPDATE SET total_score = excluded.total_score, report_json = excluded.report_json`)
    .run(session.id, session.user_id, totalScore, JSON.stringify(report));
  return report;
}

export function createInterviewEngine(db) {
  function endSession(sessionId, userId, finalAnswer = '') {
    let session = readSession(db, sessionId, userId);
    if (!session) return null;
    if (session.status === 'completed') return payload(session);
    const closeText = `Thank you for your time. Your interview report is ready.`;
    saveTurn(db, session.id, 'CLOSING', 'interviewer', closeText, session.current_position);
    db.prepare(`UPDATE interview_sessions SET active_prompt = ?, active_prompt_kind = 'closing', active_prompt_category = 'Closing', stage = 'REPORT'
      WHERE id = ?`).run(closeText, session.id);
    session = readSession(db, sessionId, userId);
    const report = createReport(db, session);
    session = readSession(db, sessionId, userId);
    const result = payload(session, finalAnswer ? createReaction('closing', finalAnswer) : null);
    return { ...result, report };
  }

  function startSession(userId, options = {}) {
    const noteId = Number(options.noteSetId);
    const note = db.prepare('SELECT id, title FROM note_sets WHERE id = ? AND owner_user_id = ?').get(noteId, userId);
    if (!note) {
      const error = new Error('Note set was not found.'); error.status = 404; error.code = 'NOTE_NOT_FOUND'; throw error;
    }
    const topic = options.topicId
      ? db.prepare('SELECT id, title FROM topics WHERE id = ? AND note_set_id = ?').get(Number(options.topicId), note.id)
      : null;
    if (options.topicId && !topic) {
      const error = new Error('Topic does not belong to this note set.'); error.status = 400; error.code = 'INVALID_TOPIC'; throw error;
    }
    const count = Number(options.questionCount ?? QUESTION_LIMITS.default);
    if (!Number.isInteger(count) || count < QUESTION_LIMITS.min || count > QUESTION_LIMITS.max) {
      const error = new Error(`Question count must be between ${QUESTION_LIMITS.min} and ${QUESTION_LIMITS.max}.`); error.status = 400; error.code = 'INVALID_QUESTION_COUNT'; throw error;
    }
    const difficulty = ['easy', 'medium', 'hard'].includes(options.difficulty) ? options.difficulty : 'medium';
    const role = String(options.role ?? options.roleTitle ?? 'General').trim().slice(0, 100) || 'General';
    const style = String(options.style ?? 'standard').slice(0, 40);
    const questions = chooseMainQuestions(db, note, topic, count, difficulty, role);
    const intro = `Hi ${String(options.displayName ?? 'there').trim().split(/\s+/)[0]}. I'll interview you for ${role} in a ${STYLE_LABELS[style] ?? 'standard'} format. We'll warm up, discuss ${count} main questions at ${difficulty} difficulty, and leave time for your questions. Ready to begin?`;
    const create = db.transaction(() => {
      const result = db.prepare(`INSERT INTO interview_sessions
        (user_id, note_set_id, topic_id, topic_title, question_count, current_position, rubric_version, role_title, difficulty, interview_style, stage, active_prompt, active_prompt_kind, active_prompt_category)
        VALUES (?, ?, ?, ?, ?, 1, 'conversational-offline-v1', ?, ?, ?, 'INTRO', ?, 'intro', 'Introduction')`)
        .run(userId, note.id, topic?.id ?? null, topic?.title ?? options.topicTitle ?? 'All topics', count, role, difficulty, style, intro);
      const sessionId = Number(result.lastInsertRowid);
      const insert = db.prepare(`INSERT INTO session_answers
        (session_id, position, question_type, category, question_text, source_passage, key_points_json, hints_json)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)`);
      questions.forEach((question, index) => {
        insert.run(sessionId, index + 1, question.type, question.category, question.text, question.source,
          JSON.stringify(question.expected), JSON.stringify([
            `Think about one specific detail related to ${question.category.toLowerCase()}.`,
            `Consider the action you took and why.`,
            question.source || `Use an example from your experience relevant to ${role}.`,
          ]));
      });
      saveTurn(db, sessionId, 'INTRO', 'interviewer', intro, null);
      return sessionId;
    });
    const sessionId = create();
    return payload(readSession(db, sessionId, userId));
  }

  async function getNextTurn(sessionId, candidateAnswer, userId) {
    let session = readSession(db, Number(sessionId), userId);
    if (!session) return null;
    if (session.status === 'completed') return payload(session);
    const answer = typeof candidateAnswer === 'string' ? candidateAnswer.trim().slice(0, 20_000) : '';
    const stage = session.stage;
    const current = ['MAIN_QUESTIONS', 'FOLLOW_UPS'].includes(stage) ? currentMainAnswer(db, session) : null;
    saveTurn(db, session.id, stage, 'candidate', answer, current?.position ?? null);

    if (!answer) {
      if (stage === 'INTRO' || stage === 'WARMUP' || stage === 'MAIN_QUESTIONS' || stage === 'FOLLOW_UPS') {
        if (!session.silence_prompted) {
          const reaction = `Take your time. You can answer when you're ready, or choose skip if you'd like to move on.`;
          db.prepare('UPDATE interview_sessions SET silence_prompted = 1 WHERE id = ?').run(session.id);
          saveTurn(db, session.id, stage, 'interviewer', reaction, current?.position ?? null);
          return payload(readSession(db, session.id, userId), reaction);
        }
        return skipActiveQuestion(session, userId, 'We can move on; you can return to this topic in your report.');
      }
      return payload(session, 'Whenever you are ready, let me know if you have a question or would like to wrap up.');
    }

    const classification = classifyAnswer(answer, current ? {
      expectedAnswerPoints: parseJson(current.key_points_json), sourceText: current.source_passage,
    } : {});

    if (stage === 'CANDIDATE_QUESTIONS') {
      if (/^(no|no thanks|none|nothing|that's all|that is all|i'm good|im good)\b/i.test(answer)) {
        const response = 'Thanks for your questions. That brings our conversation to a close.';
        saveTurn(db, session.id, 'CLOSING', 'interviewer', response, null);
        return endSession(session.id, userId, answer);
      }
      const response = looksLikeCandidateQuestion(answer)
        ? handleCandidateQuestion(answer, { role: session.role_title, atEnd: true })
        : 'I can clarify anything about this practice, or we can wrap up whenever you are ready.';
      const nextPrompt = 'Would you like to ask anything else, or shall we finish the interview?';
      db.prepare(`UPDATE interview_sessions SET active_prompt = ?, active_prompt_kind = 'candidate_questions', active_prompt_category = 'HR',
        candidate_questions_count = candidate_questions_count + 1 WHERE id = ?`).run(nextPrompt, session.id);
      saveTurn(db, session.id, 'CANDIDATE_QUESTIONS', 'interviewer', `${response} ${nextPrompt}`, null);
      session = readSession(db, session.id, userId);
      return { ...payload(session, trimWords(response, 35)), currentQuestion: { id: `candidate-${session.candidate_questions_count}`, text: nextPrompt, type: 'candidate_questions' } };
    }

    if (classification.kind === 'repeat') {
      const response = handleCandidateQuestion(answer, { role: session.role_title, currentQuestion: session.active_prompt });
      const repeat = response.includes(session.active_prompt) ? response : `${response} ${session.active_prompt}`;
      const prompt = trimWords(repeat, 45);
      db.prepare('UPDATE interview_sessions SET active_prompt = ?, active_prompt_kind = ? WHERE id = ?')
        .run(prompt, session.active_prompt_kind, session.id);
      saveTurn(db, session.id, stage, 'interviewer', prompt, current?.position ?? null);
      return payload(readSession(db, session.id, userId), null);
    }

    if (classification.kind === 'candidate_question') {
      const response = handleCandidateQuestion(answer, { role: session.role_title, currentQuestion: session.active_prompt });
      const prompt = session.active_prompt;
      saveTurn(db, session.id, 'CANDIDATE_QUESTIONS', 'interviewer', `${trimWords(response, 45)} ${prompt}`, current?.position ?? null);
      return payload(session, trimWords(response, 45));
    }

    if (stage === 'INTRO') {
      const warmup = 'To start, tell me about yourself and the experience that led you toward this role.';
      const reaction = `Thanks for confirming you're ready. ${warmup}`;
      db.prepare(`UPDATE interview_sessions SET stage = 'WARMUP', active_prompt = ?, active_prompt_kind = 'warmup', active_prompt_category = 'Introduction', silence_prompted = 0 WHERE id = ?`).run(warmup, session.id);
      saveTurn(db, session.id, 'WARMUP', 'interviewer', reaction, null);
      return payload(readSession(db, session.id, userId), createReaction('ready', answer));
    }

    if (stage === 'WARMUP') {
      const first = currentMainAnswer(db, { ...session, current_position: 1 });
      if (!first) return endSession(session.id, userId, answer);
      const reaction = `${createReaction('warmup', answer)} Let us move into a question based on your notes.`;
      db.prepare(`UPDATE interview_sessions SET stage = 'MAIN_QUESTIONS', current_position = 1,
        active_prompt = ?, active_prompt_kind = ?, active_prompt_category = ?, followups_used = 0, retry_used = 0, silence_prompted = 0 WHERE id = ?`)
        .run(first.question_text, first.question_type, first.category, session.id);
      saveTurn(db, session.id, 'MAIN_QUESTIONS', 'interviewer', `${reaction} ${first.question_text}`, 1);
      return payload(readSession(db, session.id, userId), reaction);
    }

    if (stage === 'MAIN_QUESTIONS' || stage === 'FOLLOW_UPS') {
      if (!current) return endSession(session.id, userId, answer);
      const combinedAnswer = [current.answer_text, answer].filter(Boolean).join('\n');
      db.prepare('UPDATE session_answers SET answer_text = ? WHERE id = ?').run(combinedAnswer, current.id);
      const answerClass = classifyAnswer(answer, { expectedAnswerPoints: parseJson(current.key_points_json), sourceText: current.source_passage });
      if (answerClass.kind === 'dont_know') {
        if (!session.retry_used) {
          const followup = buildFollowUp({ answer, question: current.question_text, reason: 'dont_know', followupNumber: (session.followups_used ?? 0) + 1, hint: parseJson(current.hints_json)[0] });
          const reaction = createReaction('dont_know', answer);
          const spoken = await optionalModelWording({ fallback: reaction, answer, nextQuestion: followup, role: session.role_title, difficulty: session.difficulty });
          db.prepare(`UPDATE interview_sessions SET stage = 'FOLLOW_UPS', active_prompt = ?, active_prompt_kind = 'follow_up',
            retry_used = 1, followups_used = followups_used + 1, silence_prompted = 0 WHERE id = ?`).run(followup, session.id);
          saveTurn(db, session.id, 'FOLLOW_UPS', 'interviewer', `${spoken} ${followup}`, current.position);
          return payload(readSession(db, session.id, userId), spoken);
        }
        return advanceMainQuestion(session, current, combinedAnswer, userId, createReaction('dont_know', answer));
      }

      if (answerClass.kind === 'silence') {
        return payload(session, 'Take your time. You may answer this question or choose skip when ready.');
      }

      const shouldProbe = ['unclear', 'probe', 'interesting'].includes(answerClass.kind);
      if (shouldProbe && (session.followups_used ?? 0) < MAX_FOLLOW_UPS) {
        const reason = answerClass.kind;
        const followup = buildFollowUp({ answer, question: current.question_text, reason, followupNumber: session.followups_used + 1 });
        const reaction = createReaction(answerClass.kind === 'unclear' ? 'unclear' : 'probe', answer);
        const spoken = await optionalModelWording({ fallback: reaction, answer, nextQuestion: followup, role: session.role_title, difficulty: session.difficulty });
        db.prepare(`UPDATE interview_sessions SET stage = 'FOLLOW_UPS', active_prompt = ?, active_prompt_kind = 'follow_up',
          followups_used = followups_used + 1, retry_used = 0, silence_prompted = 0 WHERE id = ?`).run(followup, session.id);
        saveTurn(db, session.id, 'FOLLOW_UPS', 'interviewer', `${spoken} ${followup}`, current.position);
        return payload(readSession(db, session.id, userId), spoken);
      }
      const reaction = createReaction(answerClass.kind === 'solid' ? 'solid' : 'probe', answer);
      const spoken = await optionalModelWording({ fallback: reaction, answer, nextQuestion: '', role: session.role_title, difficulty: session.difficulty });
      return advanceMainQuestion(session, current, combinedAnswer, userId, spoken);
    }

    return payload(session, 'I am listening. Tell me when you are ready to continue.');
  }

  function advanceMainQuestion(session, current, answer, userId, reaction) {
    const evaluation = evaluateAnswer({
      question: { type: current.question_type, expectedAnswerPoints: parseJson(current.key_points_json), topic: session.topic_title },
      answer: answer || 'No answer provided.', sourceText: current.source_passage,
    });
    db.prepare(`UPDATE session_answers SET status = 'answered', score = ?, covered_json = ?, missed_json = ?,
      completeness_json = ?, feedback_json = ?, answered_at = strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id = ?`)
      .run(evaluation.contentScore, JSON.stringify(evaluation.matchedPoints), JSON.stringify(evaluation.missedPoints), JSON.stringify(evaluation.dimensionScores), JSON.stringify(evaluation), current.id);
    const nextPosition = current.position + 1;
    if (nextPosition > session.question_count) {
      const prompt = `We've covered ${session.question_count} main questions. Do you have any questions for me?`;
      db.prepare(`UPDATE interview_sessions SET stage = 'CANDIDATE_QUESTIONS', active_prompt = ?, active_prompt_kind = 'candidate_questions', active_prompt_category = 'HR',
        current_position = ?, followups_used = 0, retry_used = 0, silence_prompted = 0 WHERE id = ?`)
        .run(prompt, session.question_count, session.id);
      saveTurn(db, session.id, 'CANDIDATE_QUESTIONS', 'interviewer', `${reaction} ${prompt}`, null);
      return payload(readSession(db, session.id, userId), reaction);
    }
    const next = db.prepare('SELECT * FROM session_answers WHERE session_id = ? AND position = ?').get(session.id, nextPosition);
    db.prepare(`UPDATE interview_sessions SET stage = 'MAIN_QUESTIONS', active_prompt = ?, active_prompt_kind = ?, active_prompt_category = ?, current_position = ?,
      followups_used = 0, retry_used = 0, silence_prompted = 0 WHERE id = ?`)
      .run(next.question_text, next.question_type, next.category, nextPosition, session.id);
    saveTurn(db, session.id, 'MAIN_QUESTIONS', 'interviewer', `${reaction} ${next.question_text}`, nextPosition);
    return payload(readSession(db, session.id, userId), reaction);
  }

  function skipActiveQuestion(session, userId, reaction = null) {
    if (session.stage === 'INTRO') {
      const warmup = 'To start, tell me about yourself and the experience that led you toward this role.';
      db.prepare(`UPDATE interview_sessions SET stage = 'WARMUP', active_prompt = ?, active_prompt_kind = 'warmup', active_prompt_category = 'Introduction', silence_prompted = 0 WHERE id = ?`).run(warmup, session.id);
      saveTurn(db, session.id, 'WARMUP', 'interviewer', warmup, null);
      return payload(readSession(db, session.id, userId), reaction);
    }
    if (session.stage === 'WARMUP') {
      const first = db.prepare('SELECT * FROM session_answers WHERE session_id = ? AND position = 1').get(session.id);
      db.prepare(`UPDATE interview_sessions SET stage = 'MAIN_QUESTIONS', current_position = 1,
        active_prompt = ?, active_prompt_kind = ?, active_prompt_category = ?, silence_prompted = 0 WHERE id = ?`)
        .run(first.question_text, first.question_type, first.category, session.id);
      saveTurn(db, session.id, 'MAIN_QUESTIONS', 'interviewer', first.question_text, 1);
      return payload(readSession(db, session.id, userId), reaction);
    }
    const current = currentMainAnswer(db, session);
    if (session.stage === 'CANDIDATE_QUESTIONS') return endSession(session.id, userId);
    if (!current) {
      const first = db.prepare('SELECT * FROM session_answers WHERE session_id = ? AND position = 1').get(session.id);
      db.prepare(`UPDATE interview_sessions SET stage = 'MAIN_QUESTIONS', current_position = 1, active_prompt = ?,
        active_prompt_kind = ?, active_prompt_category = ?, silence_prompted = 0 WHERE id = ?`).run(first.question_text, first.question_type, first.category, session.id);
      saveTurn(db, session.id, 'MAIN_QUESTIONS', 'interviewer', first.question_text, 1);
      return payload(readSession(db, session.id, userId), reaction);
    }
    db.prepare("UPDATE session_answers SET status = 'skipped' WHERE id = ? AND status = 'pending'").run(current.id);
    const nextPosition = current.position + 1;
    if (nextPosition > session.question_count) {
      const prompt = `We've covered ${session.question_count} main questions. Do you have any questions for me?`;
      db.prepare(`UPDATE interview_sessions SET stage = 'CANDIDATE_QUESTIONS', active_prompt = ?, active_prompt_kind = 'candidate_questions', active_prompt_category = 'HR',
        current_position = ?, followups_used = 0, retry_used = 0, silence_prompted = 0 WHERE id = ?`)
        .run(prompt, session.question_count, session.id);
      saveTurn(db, session.id, 'CANDIDATE_QUESTIONS', 'interviewer', prompt, null);
      return payload(readSession(db, session.id, userId), reaction);
    }
    const next = db.prepare('SELECT * FROM session_answers WHERE session_id = ? AND position = ?').get(session.id, nextPosition);
    db.prepare(`UPDATE interview_sessions SET stage = 'MAIN_QUESTIONS', active_prompt = ?, active_prompt_kind = ?, active_prompt_category = ?, current_position = ?,
      followups_used = 0, retry_used = 0, silence_prompted = 0 WHERE id = ?`)
      .run(next.question_text, next.question_type, next.category, nextPosition, session.id);
    saveTurn(db, session.id, 'MAIN_QUESTIONS', 'interviewer', `${reaction ?? 'We can move on.'} ${next.question_text}`, nextPosition);
    return payload(readSession(db, session.id, userId), reaction);
  }

  function skipQuestion(sessionId, userId) {
    const session = readSession(db, Number(sessionId), userId);
    if (!session) return null;
    if (session.status === 'completed') return payload(session);
    if (session.stage === 'INTRO' || session.stage === 'WARMUP') {
      const reaction = session.stage === 'INTRO' ? 'No rush; we can move to the opening question.' : 'Thanks, we can start with your notes.';
      if (session.stage === 'INTRO') {
        const warmup = 'To start, tell me about yourself and the experience that led you toward this role.';
        db.prepare(`UPDATE interview_sessions SET stage = 'WARMUP', active_prompt = ?, active_prompt_kind = 'warmup', active_prompt_category = 'Introduction', silence_prompted = 0 WHERE id = ?`).run(warmup, session.id);
        saveTurn(db, session.id, 'WARMUP', 'interviewer', warmup, null);
        return payload(readSession(db, session.id, userId), reaction);
      }
      const first = db.prepare('SELECT * FROM session_answers WHERE session_id = ? AND position = 1').get(session.id);
      db.prepare(`UPDATE interview_sessions SET stage = 'MAIN_QUESTIONS', current_position = 1, active_prompt = ?, active_prompt_kind = ?, active_prompt_category = ?, silence_prompted = 0 WHERE id = ?`).run(first.question_text, first.question_type, first.category, session.id);
      saveTurn(db, session.id, 'MAIN_QUESTIONS', 'interviewer', first.question_text, 1);
      return payload(readSession(db, session.id, userId), reaction);
    }
    if (!session.silence_prompted) {
      const reaction = 'Take your time. Would you like a moment, or should we move on from this question?';
      db.prepare('UPDATE interview_sessions SET silence_prompted = 1 WHERE id = ?').run(session.id);
      saveTurn(db, session.id, session.stage, 'interviewer', reaction, session.current_position);
      return payload(readSession(db, session.id, userId), reaction);
    }
    return skipActiveQuestion(session, userId, 'No problem, we can move on.');
  }

  function getSession(sessionId, userId) {
    const session = readSession(db, Number(sessionId), userId);
    if (!session) return null;
    return { ...payload(session), turns: db.prepare(`SELECT turn_index AS turnIndex, stage, speaker, content, created_at AS createdAt
      FROM interview_turns WHERE session_id = ? ORDER BY turn_index`).all(session.id) };
  }

  function requestHint(sessionId, userId, level) {
    const session = readSession(db, Number(sessionId), userId);
    if (!session || session.status === 'completed') return null;
    const current = ['MAIN_QUESTIONS', 'FOLLOW_UPS'].includes(session.stage) ? currentMainAnswer(db, session) : null;
    const hints = current ? parseJson(current.hints_json) : [];
    const index = ['nudge', 'clue', 'answer'].indexOf(level);
    if (index < 0) return { error: 'Choose a valid hint level.' };
    return { ...payload(session), hintLevel: index + 1, hint: hints[index] ?? 'Take a moment and think about one specific detail from your notes.' };
  }

  return { startSession, getNextTurn, classifyAnswer, buildFollowUp, handleCandidateQuestion, endSession, skipQuestion, getSession, requestHint };
}
