import { useEffect, useRef, useState } from 'react';
import { Mic, Send, Square } from 'lucide-react';

function getSpeechRecognition() {
  return typeof window !== 'undefined'
    ? window.SpeechRecognition || window.webkitSpeechRecognition
    : null;
}

export default function ChatInput({ disabled, onSend, inputRef }) {
  const [value, setValue] = useState('');
  const [recording, setRecording] = useState(false);
  const [voiceError, setVoiceError] = useState('');
  const recognitionRef = useRef(null);
  const SpeechRecognition = getSpeechRecognition();

  useEffect(() => () => recognitionRef.current?.stop(), []);

  const submit = event => {
    event.preventDefault();
    if (!value.trim() || disabled) return;
    onSend(value);
    setValue('');
  };

  const toggleRecording = () => {
    if (recording) {
      recognitionRef.current?.stop();
      return;
    }
    if (!SpeechRecognition) return;
    setVoiceError('');
    const recognition = new SpeechRecognition();
    recognition.lang = navigator.language || 'en-US';
    recognition.interimResults = true;
    recognition.continuous = false;
    recognition.onresult = event => {
      let transcript = '';
      for (let index = event.resultIndex; index < event.results.length; index += 1) {
        if (event.results[index].isFinal) transcript += event.results[index][0].transcript;
      }
      if (transcript) {
        setVoiceError('');
        setValue(current => `${current}${current ? ' ' : ''}${transcript}`);
      }
    };
    recognition.onerror = () => {
      setRecording(false);
      setVoiceError('Voice input could not start. You can type your answer instead.');
    };
    recognition.onend = () => setRecording(false);
    recognitionRef.current = recognition;
    try {
      recognition.start();
      setRecording(true);
    } catch {
      setRecording(false);
      setVoiceError('Voice input is unavailable right now. You can type your answer instead.');
    }
  };

  return (
    <div className="chat-input-wrap">
      <form className="chat-input-form" onSubmit={submit}>
        <label className="interview-sr-only" htmlFor="interview-answer">Your interview answer</label>
        <textarea
          id="interview-answer"
          ref={inputRef}
          value={value}
          onChange={event => {
            setValue(event.target.value);
            setVoiceError('');
          }}
          onKeyDown={event => {
            if (event.key === 'Enter' && !event.shiftKey) {
              event.preventDefault();
              submit(event);
            }
          }}
          placeholder="Type your answer…"
          rows={1}
          maxLength={1500}
          disabled={disabled}
        />
        {SpeechRecognition && (
          <button
            className={`chat-icon-button chat-mic-button${recording ? ' is-recording' : ''}`}
            type="button"
            aria-label={recording ? 'Stop voice recording' : 'Record voice answer'}
            aria-pressed={recording}
            onClick={toggleRecording}
            disabled={disabled}
          >
            {recording ? <Square size={15} /> : <Mic size={17} />}
          </button>
        )}
        <button className="chat-send-button" type="submit" aria-label="Send answer" disabled={disabled || !value.trim()}>
          <Send size={16} />
        </button>
      </form>
      {voiceError && <span className="chat-voice-error" role="status">{voiceError}</span>}
    </div>
  );
}
