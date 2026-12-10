import { useState, useRef, useEffect, useCallback } from 'react';
import { Mic, MicOff, Square, AlertTriangle } from 'lucide-react';

const VOICE_ERROR_MESSAGES = {
  not_supported: 'Voice dictation is not supported in this browser. Try Chrome or Edge.',
  'not-allowed': 'Microphone access was denied. Enable microphone permissions to dictate.',
  'service-not-allowed': 'Speech recognition service is not allowed in this browser.',
  'no-speech': 'No speech detected. Try speaking closer to the microphone.',
  'audio-capture': 'No microphone found. Check your audio input device.',
  network: 'Network error during voice recognition. Please try again.',
  aborted: 'Voice dictation stopped.',
  'language-not-supported': 'Selected language is not supported by this browser speech engine.',
  unknown: 'Voice input encountered an error. Please try again.',
};

export default function VoiceInput({ locale, onTranscript, onError, disabled = false }) {
  const [status, setStatus] = useState('idle'); // 'idle' | 'listening' | 'error' | 'unsupported'
  const [interimText, setInterimText] = useState('');
  const recognitionRef = useRef(null);
  const isListeningRef = useRef(false);
  const onTranscriptRef = useRef(onTranscript);
  const onErrorRef = useRef(onError);

  useEffect(() => {
    onTranscriptRef.current = onTranscript;
    onErrorRef.current = onError;
  }, [onTranscript, onError]);

  useEffect(() => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setStatus('unsupported');
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = locale;

    recognition.onstart = () => {
      isListeningRef.current = true;
      setStatus('listening');
      setInterimText('');
    };

    recognition.onend = () => {
      isListeningRef.current = false;
      setInterimText('');
      setStatus((prev) => (prev === 'listening' ? 'idle' : prev));
    };

    recognition.onerror = (event) => {
      isListeningRef.current = false;
      setInterimText('');
      if (event.error === 'aborted') {
        setStatus('idle');
        return;
      }
      const message = VOICE_ERROR_MESSAGES[event.error] || VOICE_ERROR_MESSAGES.unknown;
      setStatus('error');
      onErrorRef.current?.(message);
    };

    recognition.onresult = (event) => {
      let finalChunk = '';
      let interimChunk = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const transcript = event.results[i][0]?.transcript || '';
        if (event.results[i].isFinal) {
          finalChunk += transcript;
        } else {
          interimChunk += transcript;
        }
      }
      setInterimText(interimChunk);
      if (finalChunk.trim()) {
        onTranscriptRef.current?.(finalChunk.trim());
      }
    };

    recognitionRef.current = recognition;

    return () => {
      try {
        recognition.abort();
      } catch {
        // Ignore cleanup errors
      }
      recognitionRef.current = null;
      isListeningRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (recognitionRef.current) {
      recognitionRef.current.lang = locale;
    }
  }, [locale]);

  const toggleListening = useCallback(() => {
    if (disabled || status === 'unsupported') return;

    if (isListeningRef.current) {
      try {
        recognitionRef.current?.stop();
      } catch {
        // Ignore
      }
      isListeningRef.current = false;
      setInterimText('');
      setStatus('idle');
      return;
    }

    try {
      onErrorRef.current?.('');
      recognitionRef.current.lang = locale;
      recognitionRef.current.start();
    } catch {
      setStatus('error');
      onErrorRef.current?.(VOICE_ERROR_MESSAGES.unknown);
    }
  }, [disabled, locale, status]);

  if (status === 'unsupported') {
    return (
      <button
        type="button"
        disabled
        title={VOICE_ERROR_MESSAGES.not_supported}
        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-slate-100 text-slate-400 border border-slate-200 cursor-not-allowed"
        aria-label="Voice input not supported in this browser"
      >
        <MicOff className="w-3.5 h-3.5" aria-hidden="true" />
        <span>Voice N/A</span>
      </button>
    );
  }

  const isListening = status === 'listening';
  const hasError = status === 'error';

  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="relative inline-flex">
        {isListening && (
          <span
            className="absolute inset-0 rounded-xl bg-orange-500/40 animate-pulse-ring pointer-events-none"
            aria-hidden="true"
          />
        )}
        <button
          type="button"
          onClick={toggleListening}
          disabled={disabled}
          aria-pressed={isListening}
          aria-label={isListening ? 'Stop voice dictation' : 'Start voice dictation'}
          className={`relative inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold transition-all border ${
            isListening
              ? 'bg-orange-600 text-white border-orange-600 shadow-sm shadow-orange-600/30'
              : hasError
              ? 'bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100'
              : 'bg-slate-900 text-white border-slate-900 hover:bg-slate-800'
          } disabled:opacity-50 disabled:cursor-not-allowed`}
        >
          {isListening ? (
            <>
              <Square className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
              <span>Stop Listening</span>
            </>
          ) : hasError ? (
            <>
              <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Retry Voice</span>
            </>
          ) : (
            <>
              <Mic className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Voice Input ({locale})</span>
            </>
          )}
        </button>
      </div>

      {isListening && (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-orange-700 bg-orange-50 border border-orange-200 px-2.5 py-1 rounded-lg">
          <span className="w-2 h-2 rounded-full bg-orange-600 animate-pulse" aria-hidden="true" />
          <span className="font-multilingual max-w-[220px] truncate">
            {interimText ? `"${interimText}"` : 'Listening... speak now'}
          </span>
        </span>
      )}
    </div>
  );
}
