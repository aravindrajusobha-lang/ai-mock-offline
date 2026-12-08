import { useCallback, useEffect, useRef, useState } from 'react';
import { Mic, MicOff } from 'lucide-react';

const speechRecognitionSupported = typeof window !== 'undefined'
  && Boolean(window.SpeechRecognition || window.webkitSpeechRecognition);

function getRecognitionErrorMessage(error) {
  switch (error) {
    case 'not-allowed':
    case 'service-not-allowed':
      return 'Microphone access was denied. Allow microphone access in your browser settings, then try again.';
    case 'audio-capture':
      return 'No microphone was found or it could not be opened.';
    case 'network':
      return 'Speech recognition is unavailable right now. Check your connection or type your answer.';
    case 'no-speech':
      return "No speech was detected. Try again or type your answer.";
    default:
      return 'Speech recognition failed. Try again or type your answer.';
  }
}

export default function AnswerBox({
  answer,
  disabled,
  inputRef,
  onAnswerChange,
  onSubmit,
  questionKey,
  submitting,
}) {
  const [recording, setRecording] = useState(false);
  const [interimTranscript, setInterimTranscript] = useState('');
  const [voiceMessage, setVoiceMessage] = useState(
    speechRecognitionSupported
      ? 'Browser speech recognition may use an online service; offline support depends on your browser.'
      : 'Speech recognition is not supported in this browser. You can still type your answer.',
  );
  const [voiceMessageIsError, setVoiceMessageIsError] = useState(!speechRecognitionSupported);
  const recognitionRef = useRef(null);

  const stopRecognition = useCallback((showMessage = true) => {
    const recognition = recognitionRef.current;
    if (!recognition) return;

    recognitionRef.current = null;
    let stopFailed = false;
    try {
      recognition.stop();
    } catch (error) {
      if (error?.name !== 'InvalidStateError') {
        stopFailed = true;
      }
    }
    setRecording(false);
    setInterimTranscript('');
    if (showMessage) {
      setVoiceMessage(stopFailed
        ? 'Could not stop speech recognition. Check microphone access or type your answer.'
        : 'Recording stopped.');
      setVoiceMessageIsError(stopFailed);
    }
  }, []);

  useEffect(() => {
    setVoiceMessage(speechRecognitionSupported
      ? 'Browser speech recognition may use an online service; offline support depends on your browser.'
      : 'Speech recognition is not supported in this browser. You can still type your answer.');
    setVoiceMessageIsError(!speechRecognitionSupported);
    setInterimTranscript('');
    return () => stopRecognition(false);
  }, [questionKey, stopRecognition]);

  useEffect(() => {
    if (disabled) {
      stopRecognition();
    }
  }, [disabled, stopRecognition]);

  function startRecognition() {
    if (disabled || !speechRecognitionSupported) return;

    const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    const recognition = new Recognition();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognitionRef.current = recognition;

    recognition.onstart = () => {
      if (recognitionRef.current !== recognition) return;
      setVoiceMessage('Listening... speak your answer.');
      setVoiceMessageIsError(false);
    };
    recognition.onresult = (event) => {
      if (recognitionRef.current !== recognition) return;
      let finalTranscript = '';
      let interim = '';
      for (let index = event.resultIndex; index < event.results.length; index += 1) {
        const transcript = event.results[index][0].transcript;
        if (event.results[index].isFinal) {
          finalTranscript += transcript;
        } else {
          interim += transcript;
        }
      }
      if (finalTranscript.trim()) {
        onAnswerChange((currentAnswer) => {
          const existingAnswer = currentAnswer.trimEnd();
          return existingAnswer ? `${existingAnswer} ${finalTranscript.trim()}` : finalTranscript.trim();
        });
      }
      setInterimTranscript(interim.trim());
    };
    recognition.onerror = (event) => {
      if (recognitionRef.current !== recognition) return;
      recognitionRef.current = null;
      setRecording(false);
      setInterimTranscript('');
      setVoiceMessage(getRecognitionErrorMessage(event.error));
      setVoiceMessageIsError(true);
    };
    recognition.onend = () => {
      if (recognitionRef.current !== recognition) return;
      recognitionRef.current = null;
      setRecording(false);
      setInterimTranscript('');
      setVoiceMessage('Recording ended. Start again to continue.');
      setVoiceMessageIsError(false);
    };

    setRecording(true);
    setVoiceMessage('Requesting microphone access...');
    setVoiceMessageIsError(false);
    try {
      recognition.start();
    } catch (error) {
      if (recognitionRef.current === recognition) {
        recognitionRef.current = null;
        setRecording(false);
        setVoiceMessage(error.name === 'NotAllowedError'
          ? getRecognitionErrorMessage('not-allowed')
          : 'Could not start speech recognition. Try again or type your answer.');
        setVoiceMessageIsError(true);
      }
    }
  }

  function handleSubmit(event) {
    stopRecognition();
    onSubmit(event);
  }

  return (
    <form className="answer-form" onSubmit={handleSubmit}>
      <label htmlFor="answer-text">Your answer</label>
      <textarea
        ref={inputRef}
        id="answer-text"
        rows="7"
        value={answer}
        onChange={(event) => onAnswerChange(event.target.value)}
        disabled={disabled}
        placeholder="Take a breath and explain what you know..."
        aria-describedby="answer-help voice-input-status"
      />
      <div className="answer-voice-controls">
        <button
          className="button button-text"
          type="button"
          onClick={recording ? () => stopRecognition() : startRecognition}
          disabled={disabled || !speechRecognitionSupported}
          aria-pressed={recording}
        >
          {recording ? <MicOff size={17} aria-hidden="true" /> : <Mic size={17} aria-hidden="true" />}
          {recording ? 'Stop recording' : 'Answer by voice'}
        </button>
        <p
          id="voice-input-status"
          className={`voice-control-status${voiceMessageIsError ? ' voice-control-status-error' : ''}`}
          role={voiceMessageIsError ? 'alert' : 'status'}
          aria-live="polite"
        >
          {voiceMessage}
        </p>
        {interimTranscript && (
          <p className="voice-interim" aria-live="polite">
            Hearing: {interimTranscript}
          </p>
        )}
      </div>
      <div className="answer-form-footer">
        <span id="answer-help">You can write in your own words. Take your time.</span>
        <button className="button button-primary" type="submit" disabled={disabled || !answer.trim()}>
          {submitting ? 'Thinking...' : 'Submit answer'}
        </button>
      </div>
      {submitting && (
        <p className="thinking-message" role="status" aria-live="polite">
          AI Mock Interview is reviewing your answer...
        </p>
      )}
    </form>
  );
}
