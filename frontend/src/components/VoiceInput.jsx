import { useState, useRef, useEffect, useCallback } from 'react';
import { Mic, MicOff, AlertTriangle, CheckCircle } from 'lucide-react';

const VOICE_ERROR_MESSAGES = {
  not_supported: 'Voice input is not supported in this browser. Please use Chrome, Edge, or Safari.',
  permission_denied: 'Microphone access was denied. Please enable microphone permissions in your browser settings.',
  permission_dismissed: 'Microphone permission was dismissed. Please reload the page and allow access.',
  no_speech: 'No speech detected. Please try speaking closer to the microphone.',
  audio_capture: 'Audio capture failed. Please check your microphone connection.',
  network: 'Network error occurred during recognition. Please check your connection.',
  aborted: 'Voice recognition was aborted. Please try again.',
  language_not_supported: 'The selected language is not supported for voice recognition.',
  unknown: 'An unknown error occurred. Please try again.',
};

export default function VoiceInput({ locale, onTranscript, onError, disabled = false }) {
  const [state, setState] = useState('idle'); // 'idle' | 'listening' | 'error' | 'unsupported'
  const [errorMessage, setErrorMessage] = useState('');
  const recognitionRef = useRef(null);
  const isListeningRef = useRef(false);
  const [isSupported, setIsSupported] = useState(false);

  // Check browser support on mount
  useEffect(() => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (SpeechRecognition) {
      setIsSupported(true);
      recognitionRef.current = new SpeechRecognition();
      recognitionRef.current.continuous = true;
      recognitionRef.current.interimResults = true;
      recognitionRef.current.lang = locale;

      recognitionRef.current.onstart = () => {
        isListeningRef.current = true;
        setState('listening');
        setErrorMessage('');
      };

      recognitionRef.current.onend = () => {
        isListeningRef.current = false;
        if (state === 'listening') {
          setState('idle');
        }
      };

      recognitionRef.current.onerror = (event) => {
        let message = VOICE_ERROR_MESSAGES[event.error] || VOICE_ERROR_MESSAGES.unknown;
        if (event.error === 'not-allowed') {
          message = VOICE_ERROR_MESSAGES.permission_denied;
        } else if (event.error === 'language-not-supported') {
          message = VOICE_ERROR_MESSAGES.language_not_supported;
        }
        setErrorMessage(message);
        setState('error');
        onError?.(message);
      };

      recognitionRef.current.onresult = (event) => {
        let finalTranscript = '';
        for (let i = event.resultIndex; i < event.results.length; i++) {
          if (event.results[i].isFinal) {
            finalTranscript += event.results[i][0].transcript;
          }
        }
        if (finalTranscript.trim()) {
          onTranscript(finalTranscript.trim());
        }
      };
    } else {
      setIsSupported(false);
      setState('unsupported');
      setErrorMessage(VOICE_ERROR_MESSAGES.not_supported);
    }

    return () => {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort();
        } catch (e) {
          // Ignore abort errors
        }
      }
    };
  }, []);

  // Update locale when it changes
  useEffect(() => {
    if (recognitionRef.current && isSupported) {
      recognitionRef.current.lang = locale;
    }
  }, [locale, isSupported]);

  const handleClick = useCallback(() => {
    if (!isSupported) {
      setErrorMessage(VOICE_ERROR_MESSAGES.not_supported);
      onError?.(VOICE_ERROR_MESSAGES.not_supported);
      return;
    }

    if (disabled) return;

    if (isListeningRef.current) {
      // Stop listening
      try {
        recognitionRef.current?.stop();
      } catch (e) {
        // Ignore
      }
      setState('idle');
    } else {
      // Start listening
      try {
        setErrorMessage('');
        recognitionRef.current?.start();
      } catch (e) {
        setErrorMessage(VOICE_ERROR_MESSAGES.unknown);
        setState('error');
        onError?.(VOICE_ERROR_MESSAGES.unknown);
      }
    }
  }, [isSupported, disabled, onError]);

  if (!isSupported || state === 'unsupported') {
    return (
      <div className="flex items-center gap-2">
        <button
          type="button"
          disabled
          className="p-3 rounded-lg bg-gray-100 text-gray-400 cursor-not-allowed transition-colors"
          aria-label="Voice input not supported"
          title={VOICE_ERROR_MESSAGES.not_supported}
        >
          <MicOff className="w-5 h-5" aria-hidden="true" />
        </button>
        <span className="text-xs text-gray-500 font-kannada font-devanagari">Voice input unavailable</span>
      </div>
    );
  }

  const isListening = state === 'listening';
  const hasError = state === 'error';

  return (
    <div className="flex items-center gap-2">
      <div className="relative">
        <button
          type="button"
          onClick={handleClick}
          disabled={disabled}
          className={`
            p-3 rounded-lg transition-all duration-200 flex items-center justify-center
            ${isListening
              ? 'bg-saffron-500 text-white shadow-lg shadow-saffron-500/30'
              : hasError
              ? 'bg-red-100 text-red-600 hover:bg-red-200'
              : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
            }
            ${disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}
          `}
          aria-label={isListening ? 'Stop voice input' : 'Start voice input'}
          aria-pressed={isListening}
        >
          {isListening ? (
            <>
              <Mic className="w-5 h-5" aria-hidden="true" />
              <span className="absolute inset-0 rounded-lg border-2 border-saffron-500/50 animate-pulse-ring" aria-hidden="true" />
            </>
          ) : hasError ? (
            <AlertTriangle className="w-5 h-5" aria-hidden="true" />
          ) : (
            <Mic className="w-5 h-5" aria-hidden="true" />
          )}
        </button>
        {isListening && (
          <span className="absolute -bottom-6 left-1/2 -translate-x-1/2 px-2 py-1 bg-gray-900 text-white text-xs rounded whitespace-nowrap">
            Listening... Click to stop
          </span>
        )}
      </div>

      {(hasError || isListening) && (
        <div className={`flex-1 min-w-0 px-2 py-1.5 rounded-lg text-xs transition-colors ${
          hasError ? 'bg-red-50 text-red-700 border border-red-200' : 'bg-saffron-50 text-saffron-700 border border-saffron-200'
        }`}>
          {hasError ? (
            <div className="flex items-center gap-1">
              <AlertTriangle className="w-3.5 h-3.5 flex-shrink-0" aria-hidden="true" />
              <span className="truncate font-kannada font-devanagari">{errorMessage}</span>
            </div>
          ) : (
            <div className="flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-saffron-500 animate-pulse" aria-hidden="true" />
              <span className="font-kannada font-devanagari">Listening... Speak now</span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}