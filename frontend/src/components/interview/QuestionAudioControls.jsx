import { Pause, Play, Square, Volume2 } from 'lucide-react';
import useSpeech from '../../hooks/useSpeech.js';

export default function QuestionAudioControls({ text, disabled = false }) {
  const {
    canSpeak,
    message,
    messageIsError,
    pause,
    playbackState,
    resume,
    speak,
    stop,
  } = useSpeech({ text, autoPlay: true, disabled });

  return (
    <div className="question-audio-controls">
      <div className="question-audio-buttons" role="group" aria-label="Question voice controls">
        <button className="button button-text" type="button" onClick={() => speak(text)} disabled={disabled || !canSpeak}>
          <Volume2 size={17} aria-hidden="true" /> Replay question
        </button>
        <button className="button button-text" type="button" onClick={pause} disabled={disabled || playbackState !== 'speaking'}>
          <Pause size={16} aria-hidden="true" /> Pause
        </button>
        <button className="button button-text" type="button" onClick={resume} disabled={disabled || playbackState !== 'paused'}>
          <Play size={16} aria-hidden="true" /> Resume
        </button>
        <button className="button button-text" type="button" onClick={() => stop()} disabled={disabled || playbackState === 'idle'}>
          <Square size={15} aria-hidden="true" /> Stop
        </button>
      </div>
      {message && (
        <p
          className={`voice-control-status${messageIsError ? ' voice-control-status-error' : ''}`}
          role={messageIsError ? 'alert' : 'status'}
          aria-live="polite"
        >
          {message}
        </p>
      )}
    </div>
  );
}
