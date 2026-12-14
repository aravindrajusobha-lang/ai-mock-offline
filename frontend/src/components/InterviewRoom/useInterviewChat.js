import { useCallback, useEffect, useRef, useState } from 'react';

const STORAGE_KEY = 'intellimock-live-interview';
const DEFAULTS = {
  sessionId: null,
  role: 'Coding Fundamentals',
  level: 'Fresher',
  mode: 'Technical',
  questionNumber: 1,
  messages: [],
  scores: [],
  status: 'setup',
  summary: null,
  summaryPending: false,
  error: '',
};

function readSession() {
  try {
    const saved = window.sessionStorage.getItem(STORAGE_KEY);
    if (!saved) return DEFAULTS;
    const parsed = JSON.parse(saved);
    if (!parsed || !Array.isArray(parsed.messages)) return DEFAULTS;
    const interrupted = ['loading', 'streaming'].includes(parsed.status);
    const messages = interrupted && !parsed.summaryPending
      ? parsed.messages.filter((message, index) => index !== parsed.messages.length - 1 || message.role !== 'assistant')
      : parsed.messages;
    return {
      ...DEFAULTS,
      ...parsed,
      messages,
      status: parsed.status === 'complete' ? 'complete' : interrupted ? 'error' : parsed.sessionId ? 'listening' : 'setup',
      error: interrupted ? 'Your previous response was interrupted. Retry to continue the interview.' : '',
    };
  } catch (error) {
    console.warn('Unable to restore the interview session from sessionStorage.', error);
    return DEFAULTS;
  }
}

function newSessionId() {
  return globalThis.crypto?.randomUUID?.()
    ?? `interview-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

async function readError(response) {
  try {
    const body = await response.json();
    return body?.error?.message || 'The interview service could not complete that request.';
  } catch {
    return 'The interview service could not complete that request.';
  }
}

export default function useInterviewChat() {
  const [session, setSession] = useState(readSession);
  const [feedbackPulse, setFeedbackPulse] = useState(false);
  const requestInProgress = useRef(false);

  useEffect(() => {
    try {
      window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(session));
    } catch (error) {
      console.warn('Unable to persist the interview session to sessionStorage.', error);
    }
  }, [session]);

  const requestChat = useCallback(async (baseMessages, questionNumber, sessionId, config) => {
    if (requestInProgress.current) return;
    requestInProgress.current = true;
    setSession(current => ({ ...current, status: 'loading', error: '' }));
    const withPlaceholder = [...baseMessages, { role: 'assistant', content: '' }];
    setSession(current => ({
      ...current,
      status: 'loading',
      messages: withPlaceholder,
      error: '',
    }));

    let receivedFinal = false;
    try {
      if (!navigator.onLine) throw new Error('You appear to be offline. Reconnect and try again.');
      const response = await fetch('/api/interview/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sessionId,
          role: config.role,
          level: config.level,
          mode: config.mode,
          questionNumber,
          messages: baseMessages,
        }),
      });
      if (!response.ok) throw new Error(await readError(response));
      if (!response.body) throw new Error('Your browser could not open the interview stream. Please try again.');

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      let finalEvent = null;
      let streamedContent = '';
      setSession(current => ({ ...current, status: 'streaming' }));

      const processEvent = eventText => {
        const data = eventText.split(/\r?\n/)
          .filter(line => line.startsWith('data:'))
          .map(line => line.slice(5).trim())
          .join('\n');
        if (!data) return;
        const event = JSON.parse(data);
        if (event.type === 'token') {
          streamedContent += event.text;
          setSession(current => {
            const messages = [...current.messages];
            const lastIndex = messages.length - 1;
            messages[lastIndex] = {
              ...messages[lastIndex],
              content: messages[lastIndex].content + event.text,
            };
            return { ...current, messages };
          });
        } else if (event.type === 'final') {
          finalEvent = event;
          receivedFinal = true;
        } else if (event.type === 'error') {
          throw new Error(event.message || 'The interview stream was interrupted.');
        }
      };

      while (true) {
        const { value, done } = await reader.read();
        buffer += decoder.decode(value || new Uint8Array(), { stream: !done });
        let boundary = buffer.indexOf('\n\n');
        while (boundary !== -1) {
          processEvent(buffer.slice(0, boundary));
          buffer = buffer.slice(boundary + 2);
          boundary = buffer.indexOf('\n\n');
        }
        if (done) break;
      }
      if (buffer.trim()) processEvent(buffer);
      if (!finalEvent) throw new Error('The interview stream ended unexpectedly. Please retry.');

      setSession(current => {
        const nextScores = finalEvent.score == null
          ? current.scores
          : [...current.scores, finalEvent.score];
        return {
          ...current,
          status: finalEvent.done ? 'loading' : 'listening',
          questionNumber: finalEvent.questionNumber,
          scores: nextScores,
          summaryPending: finalEvent.done,
        };
      });
      if (finalEvent.score != null) {
        setFeedbackPulse(true);
        window.setTimeout(() => setFeedbackPulse(false), 850);
      }

      if (finalEvent.done) {
        const completeMessages = [...baseMessages, {
          role: 'assistant',
          content: streamedContent,
        }];
        const summaryResponse = await fetch('/api/interview/summary', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            sessionId,
            role: config.role,
            level: config.level,
            mode: config.mode,
            messages: completeMessages,
          }),
        });
        if (!summaryResponse.ok) throw new Error(await readError(summaryResponse));
        const summary = await summaryResponse.json();
        setSession(current => ({ ...current, status: 'complete', summary, summaryPending: false, error: '' }));
      }
    } catch (error) {
      setSession(current => ({
        ...current,
        status: 'error',
        messages: current.messages.filter((message, index) => (
          receivedFinal || index !== current.messages.length - 1 || message.role !== 'assistant'
        )),
        error: error instanceof Error ? error.message : 'Something went wrong. Please try again.',
      }));
    } finally {
      requestInProgress.current = false;
    }
  }, []);

  const startInterview = useCallback(() => {
    if (requestInProgress.current || ['loading', 'streaming', 'listening'].includes(session.status)) return;
    const sessionId = newSessionId();
    const fresh = {
      ...DEFAULTS,
      sessionId,
      role: session.role,
      level: session.level,
      mode: session.mode,
      status: 'loading',
    };
    setSession(fresh);
    requestChat([], 1, sessionId, fresh);
  }, [requestChat, session]);

  const updateSetup = useCallback((key, value) => {
    setSession(current => ({ ...current, [key]: value }));
  }, []);

  const sendAnswer = useCallback(async content => {
    const answer = content.trim();
    if (!answer || requestInProgress.current || ['loading', 'streaming', 'complete'].includes(session.status)) return;
    const messages = [...session.messages, { role: 'user', content: answer }];
    setSession(current => ({ ...current, messages, status: 'loading', error: '' }));
    await requestChat(messages, session.questionNumber, session.sessionId, session);
  }, [requestChat, session]);

  const retry = useCallback(async () => {
    if (!session.sessionId) {
      startInterview();
      return;
    }
    if (session.questionNumber === 5 && session.messages.at(-1)?.role === 'assistant' && session.summary == null) {
      if (requestInProgress.current) return;
      requestInProgress.current = true;
      setSession(current => ({ ...current, status: 'loading', error: '' }));
      try {
        const response = await fetch('/api/interview/summary', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            sessionId: session.sessionId,
            role: session.role,
            level: session.level,
            mode: session.mode,
            messages: session.messages,
          }),
        });
        if (!response.ok) throw new Error(await readError(response));
        const summary = await response.json();
        setSession(current => ({ ...current, status: 'complete', summary, summaryPending: false, error: '' }));
      } catch (error) {
        setSession(current => ({
          ...current,
          status: 'error',
          error: error instanceof Error ? error.message : 'Could not load your feedback summary.',
        }));
      } finally {
        requestInProgress.current = false;
      }
      return;
    }
    const messages = session.messages.filter(message => message.content);
    await requestChat(messages, session.questionNumber, session.sessionId, session);
  }, [requestChat, session, startInterview]);

  const startNewInterview = useCallback(() => {
    setSession(current => ({
      ...DEFAULTS,
      role: current.role,
      level: current.level,
      mode: current.mode,
    }));
  }, []);

  useEffect(() => {
    const handleOffline = () => setSession(current => ({
      ...current,
      error: 'You are offline. Reconnect to continue your interview.',
    }));
    const handleOnline = () => setSession(current => (
      current.error.startsWith('You are offline')
        ? { ...current, error: '' }
        : current
    ));
    window.addEventListener('offline', handleOffline);
    window.addEventListener('online', handleOnline);
    return () => {
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('online', handleOnline);
    };
  }, []);

  return {
    session,
    feedbackPulse,
    updateSetup,
    startInterview,
    sendAnswer,
    retry,
    startNewInterview,
  };
}
