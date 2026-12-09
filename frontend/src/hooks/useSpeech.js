import { useCallback, useEffect, useRef, useState } from 'react';

function supportsSpeechSynthesis() {
  return typeof window !== 'undefined'
    && 'speechSynthesis' in window
    && 'SpeechSynthesisUtterance' in window;
}

function isEnglishVoice(voice) {
  return /^en(?:[-_]|$)/i.test(voice.lang);
}

function findOfflineEnglishVoice(voices) {
  const englishVoices = voices.filter(
    (voice) => isEnglishVoice(voice) && voice.localService === true,
  );
  return englishVoices.find((voice) => voice.default)
    ?? englishVoices.find((voice) => /^en[-_]US(?:[-_]|$)/i.test(voice.lang))
    ?? englishVoices[0]
    ?? null;
}

export default function useSpeech({ text, autoPlay = true, disabled = false }) {
  const supported = supportsSpeechSynthesis();
  const [voices, setVoices] = useState([]);
  const [voiceDiscoveryComplete, setVoiceDiscoveryComplete] = useState(false);
  const [playbackState, setPlaybackState] = useState('idle');
  const [message, setMessage] = useState('');
  const [messageIsError, setMessageIsError] = useState(false);
  const utteranceRef = useRef(null);
  const voiceRef = useRef(null);
  const lastAutoPlayedTextRef = useRef(null);
  const englishVoice = findOfflineEnglishVoice(voices);
  const canSpeak = supported && Boolean(englishVoice);

  voiceRef.current = englishVoice;

  useEffect(() => {
    if (!supported) {
      setVoiceDiscoveryComplete(true);
      setMessage('Offline text-to-speech is not supported in this browser.');
      setMessageIsError(true);
      return undefined;
    }

    const synthesis = window.speechSynthesis;
    const updateVoices = () => {
      const availableVoices = synthesis.getVoices();
      setVoices(availableVoices);
      if (availableVoices.length > 0) {
        setVoiceDiscoveryComplete(true);
      }
    };

    updateVoices();
    synthesis.addEventListener('voiceschanged', updateVoices);
    const discoveryTimer = window.setTimeout(() => setVoiceDiscoveryComplete(true), 1500);

    return () => {
      synthesis.removeEventListener('voiceschanged', updateVoices);
      window.clearTimeout(discoveryTimer);
    };
  }, [supported]);

  const cancelUtterance = useCallback(() => {
    if (utteranceRef.current) {
      utteranceRef.current = null;
      if (supportsSpeechSynthesis()) {
        window.speechSynthesis.cancel();
      }
    }
  }, []);

  const stop = useCallback((announce = true) => {
    cancelUtterance();
    setPlaybackState('idle');
    if (announce) {
      setMessage('Playback stopped.');
      setMessageIsError(false);
    }
  }, [cancelUtterance]);

  const speak = useCallback((value = text) => {
    const questionText = typeof value === 'string' ? value.trim() : '';
    if (!questionText) {
      return;
    }
    if (!supportsSpeechSynthesis()) {
      setMessage('Offline text-to-speech is not supported in this browser.');
      setMessageIsError(true);
      return;
    }

    const voice = voiceRef.current;
    if (!voice) {
      setMessage('No installed offline English voice was found. Install an English system voice to hear questions offline.');
      setMessageIsError(true);
      return;
    }

    let utterance;
    try {
      window.speechSynthesis.cancel();
      utterance = new window.SpeechSynthesisUtterance(questionText);
    } catch (error) {
      setPlaybackState('idle');
      setMessage(`Could not prepare offline speech: ${error.message}`);
      setMessageIsError(true);
      return;
    }
    utterance.voice = voice;
    utterance.lang = voice.lang;
    utterance.rate = 0.96;
    utterance.pitch = 1;
    utteranceRef.current = utterance;
    utterance.onstart = () => {
      if (utteranceRef.current !== utterance) return;
      setPlaybackState('speaking');
      setMessage(`Speaking with installed ${voice.name} voice.`);
      setMessageIsError(false);
    };
    utterance.onpause = () => {
      if (utteranceRef.current === utterance) setPlaybackState('paused');
    };
    utterance.onresume = () => {
      if (utteranceRef.current === utterance) setPlaybackState('speaking');
    };
    utterance.onend = () => {
      if (utteranceRef.current !== utterance) return;
      utteranceRef.current = null;
      setPlaybackState('idle');
      setMessage('Question playback finished.');
      setMessageIsError(false);
    };
    utterance.onerror = (event) => {
      if (utteranceRef.current !== utterance) return;
      utteranceRef.current = null;
      setPlaybackState('idle');
      setMessage(event.error === 'voice-unavailable'
        ? 'The selected offline voice is unavailable. Choose another installed English voice.'
        : 'Could not play the question aloud. Check your installed offline voice settings.');
      setMessageIsError(true);
    };

    setPlaybackState('speaking');
    setMessage(`Speaking with installed ${voice.name} voice.`);
    setMessageIsError(false);
    try {
      window.speechSynthesis.speak(utterance);
    } catch (error) {
      utteranceRef.current = null;
      setPlaybackState('idle');
      setMessage(`Could not start offline speech: ${error.message}`);
      setMessageIsError(true);
    }
  }, [text]);

  const pause = useCallback(() => {
    if (playbackState !== 'speaking' || !utteranceRef.current) return;
    window.speechSynthesis.pause();
    setPlaybackState('paused');
    setMessage('Question playback paused.');
    setMessageIsError(false);
  }, [playbackState]);

  const resume = useCallback(() => {
    if (playbackState !== 'paused' || !utteranceRef.current) return;
    window.speechSynthesis.resume();
    setPlaybackState('speaking');
    setMessage('Question playback resumed.');
    setMessageIsError(false);
  }, [playbackState]);

  useEffect(() => {
    if (!text?.trim() || !autoPlay || disabled) {
      if (disabled) stop();
      return undefined;
    }
    if (!supported) {
      setMessage('Offline text-to-speech is not supported in this browser.');
      setMessageIsError(true);
      return undefined;
    }
    if (!canSpeak) {
      if (voiceDiscoveryComplete) {
        setMessage('No installed offline English voice was found. Install an English system voice to hear questions offline.');
        setMessageIsError(true);
      } else {
        setMessage('Checking for an installed offline English voice...');
        setMessageIsError(false);
      }
      return undefined;
    }
    if (lastAutoPlayedTextRef.current === text) return undefined;

    const timer = window.setTimeout(() => {
      lastAutoPlayedTextRef.current = text;
      speak(text);
    }, 0);

    return () => {
      window.clearTimeout(timer);
      cancelUtterance();
    };
  }, [
    autoPlay,
    canSpeak,
    cancelUtterance,
    disabled,
    speak,
    stop,
    supported,
    text,
    voiceDiscoveryComplete,
  ]);

  useEffect(() => () => cancelUtterance(), [cancelUtterance]);

  return {
    canSpeak,
    message,
    messageIsError,
    pause,
    playbackState,
    resume,
    speak,
    stop,
  };
}
