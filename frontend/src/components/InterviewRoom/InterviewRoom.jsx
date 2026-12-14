import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { ArrowRight, Bot, Check, Sparkles, Volume2, VolumeX } from 'lucide-react';
import { Link } from 'react-router-dom';
import ChatInput from './ChatInput.jsx';
import ChatWindow from './ChatWindow.jsx';
import SetupPanel from './SetupPanel.jsx';
import useInterviewChat from './useInterviewChat.js';
import './InterviewRoom.css';

const InterviewRoom = forwardRef(function InterviewRoom({ appPath }, ref) {
  const roomRef = useRef(null);
  const answerRef = useRef(null);
  const [readAloud, setReadAloud] = useState(false);
  const {
    session,
    feedbackPulse,
    updateSetup,
    startInterview,
    sendAnswer,
    retry,
    startNewInterview,
  } = useInterviewChat();

  const statusText = {
    setup: 'Ready to guide your practice',
    loading: 'Thinking…',
    streaming: 'Thinking…',
    listening: 'Listening…',
    complete: 'Session complete',
    error: 'Ready to retry',
  }[session.status] || 'Ready to guide your practice';
  const speechAvailable = typeof window !== 'undefined' && 'speechSynthesis' in window;
  const isOffline = typeof navigator !== 'undefined' && !navigator.onLine;
  const canAnswer = session.sessionId && session.status !== 'complete';
  const isWorking = session.status === 'loading' || session.status === 'streaming';

  useImperativeHandle(ref, () => ({
    startInterview() {
      roomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      roomRef.current?.focus({ preventScroll: true });
      if (session.status === 'error') retry();
      else if (session.status === 'complete') startInterview();
      else if (!session.sessionId) startInterview();
      else answerRef.current?.focus();
    },
  }), [retry, session.sessionId, session.status, startInterview]);

  useEffect(() => {
    if (!readAloud || !speechAvailable || !['listening', 'complete'].includes(session.status)) return;
    const latest = session.messages.at(-1);
    if (!latest || latest.role !== 'assistant' || !latest.content) return;
    const nextQuestion = latest.content.match(/Next question:\s*([\s\S]*)/i)?.[1];
    const text = nextQuestion || latest.content;
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(new SpeechSynthesisUtterance(text));
  }, [readAloud, session.messages, session.status, speechAvailable]);

  const startNew = () => {
    window.speechSynthesis?.cancel();
    startNewInterview();
  };

  return (
    <div
      className="interview-preview-card live-interview-room"
      aria-label="Live AI interview room"
      ref={roomRef}
      tabIndex={-1}
    >
      <div className="preview-topbar">
        <div className="preview-title-wrap">
          <span className="preview-live-dot" />
          <span>Interview room</span>
        </div>
        <span className="preview-session-tag"><span /> Practice session</span>
      </div>
      <div className="preview-content live-interview-content">
        <div className="preview-interviewer">
          <div className="preview-avatar">
            <span className="avatar-glow" />
            <Bot size={29} strokeWidth={1.6} />
          </div>
          <div className="preview-interviewer-copy">
            <strong>Your AI interview agent</strong>
            <span>{statusText}</span>
          </div>
          <span className={`preview-online${isWorking ? ' is-thinking' : ''}${isOffline ? ' is-offline' : ''}`}>
            <i /> {isOffline ? 'Offline' : 'Online'}
          </span>
        </div>

        {session.sessionId ? (
          <div className="interview-progress">
            <span>Question {Math.min(session.questionNumber, 5)} of 5</span>
            {speechAvailable && (
              <button
                className="chat-icon-button speaker-toggle"
                type="button"
                aria-label={readAloud ? 'Turn off read aloud' : 'Read AI questions aloud'}
                aria-pressed={readAloud}
                onClick={() => setReadAloud(value => !value)}
              >
                {readAloud ? <Volume2 size={15} /> : <VolumeX size={15} />}
              </button>
            )}
            <div className="interview-progress-track" aria-hidden="true">
              <span style={{ width: `${Math.min(session.questionNumber / 5, 1) * 100}%` }} />
            </div>
          </div>
        ) : null}

        {!session.sessionId ? (
          <SetupPanel
            session={session}
            onChange={updateSetup}
            onStart={startInterview}
            loading={isWorking}
          />
        ) : (
          <div className="interview-active-panel">
            <ChatWindow session={session} onRetry={retry} onRestart={startNew} />
            {canAnswer && (
              <ChatInput
                inputRef={answerRef}
                disabled={isWorking}
                onSend={sendAnswer}
              />
            )}
          </div>
        )}
      </div>
      <div className="preview-bottom">
        <Link to={appPath} className="preview-end-link">Open your practice space <ArrowRight size={14} /></Link>
      </div>
      <div className={`floating-note floating-note-top${feedbackPulse ? ' feedback-pulse' : ''}`}>
        <span className="note-icon"><Sparkles size={15} /></span>
        <span><b>Thoughtful feedback</b><small>After every session</small></span>
      </div>
      <div className="floating-note floating-note-bottom">
        <span className="note-check"><Check size={14} /></span>
        <span><b>Practice at your pace</b><small>One answer at a time</small></span>
      </div>
    </div>
  );
});

export default InterviewRoom;
