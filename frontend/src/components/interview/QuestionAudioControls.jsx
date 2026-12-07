import { useCallback, useEffect, useRef, useState } from 'react';

export default function QuestionAudioControls({ text, disabled = false }) {
  const [speaking, setSpeaking] = useState(false);
  const [message, setMessage] = useState('');
  const [messageIsError, setMessageIsError] = useState(false);
  const utteranceRef = useRef(null);

  const stopSpeech = useCallback((showMessage = true) => {
    if (!utteranceRef.current) {
      return;
    }
    utteranceRef.current = null;
    window.speechSynthesis.cancel();
    setSpeaking(false);
    if (showMessage) {
      setMessage('Playback stopped.');
      setMessageIsError(false);
    }
  }, []);

  useEffect(() => () => stopSpeech(false), [stopSpeech, text]);

  useEffect(() => {
    if (disabled) {
      stopSpeech();
    }
  }, [disabled, stopSpeech]);

  function handlePlayback() {
    if (speaking) {
      stopSpeech();
      return;
    }

    if (!('speechSynthesis' in window) || !('SpeechSynthesisUtterance' in window)) {
      setMessage('Text-to-speech is not supported in this browser.');
      setMessageIsError(true);
      return;
    }

    const utterance = new window.SpeechSynthesisUtterance(text);
    utteranceRef.current = utterance;
    utterance.onend = () => {
      if (utteranceRef.current !== utterance) return;
      utteranceRef.current = null;
      setSpeaking(false);
      setMessage('Playback finished.');
      setMessageIsError(false);
    };
    utterance.onerror = () => {
      if (utteranceRef.current !== utterance) return;
      utteranceRef.current = null;
      setSpeaking(false);
      setMessage('Could not play the question aloud. You can read it on screen.');
      setMessageIsError(true);
    };

    setMessage('Speaking question aloud.');
    setMessageIsError(false);
    setSpeaking(true);
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(utterance);
  }

  return (
    <div className="question-audio-controls">
      <button
        className="button button-text"
        type="button"
        onClick={handlePlayback}
        disabled={disabled}
      >
        {speaking ? 'Stop playback' : 'Read question aloud'}
      </button>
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
