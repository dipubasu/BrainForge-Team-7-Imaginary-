import { useEffect, useRef, useState } from 'react';

export function isSafariBrowser() {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  return /^((?!chrome|crios|chromium|edg|opr|android).)*safari/i.test(ua);
}

const MESSAGES = {
  bn: {
    'not-allowed':
      'মাইক্রোফোনের অনুমতি বন্ধ আছে। ব্রাউজারের অ্যাড্রেস বার এবং System Settings → Privacy & Security → Microphone থেকে মাইক্রোফোন চালু করে আবার চেষ্টা করুন।',
    'service-not-allowed-safari':
      'Safari ব্রাউজার Apple Dictation ব্যবহার করে, তাই এখানে বাংলা (bn-BD) ভয়েস ইনপুট সমর্থিত নয়। বাংলায় বলার জন্য Google Chrome বা Microsoft Edge ব্যবহার করুন, অথবা নিচের বাটন থেকে ইংরেজিতে চেষ্টা করুন।',
    'service-not-allowed':
      'এই ব্রাউজারে ভয়েস সার্ভিসটি বন্ধ আছে। বাংলায় ভয়েস ইনপুট ব্যবহার করতে Google Chrome অথবা Microsoft Edge দিয়ে চেষ্টা করুন।',
    'audio-capture':
      'কোনো মাইক্রোফোন পাওয়া যায়নি। মাইক্রোফোন সংযুক্ত বা আনমিউট করে আবার চেষ্টা করুন।',
    'no-speech':
      'কোনো কথা শোনা যায়নি। মাইক্রোফোনের কাছে এসে স্পষ্টভাবে বলে আবার চেষ্টা করুন।',
    network:
      'ভয়েস ইনপুটের জন্য ইন্টারনেট সংযোগ প্রয়োজন। সংযোগ পরীক্ষা করে আবার চেষ্টা করুন অথবা Google Chrome ব্যবহার করুন।',
    'language-not-supported':
      'এই ব্রাউজারটি বাংলা (bn-BD) ভয়েস ইনপুট সমর্থন করে না। ইংরেজিতে চেষ্টা করতে EN বাটনে ক্লিক করুন অথবা Google Chrome ব্যবহার করুন।',
    unsupported:
      'এই ব্রাউজারটি ভয়েস ইনপুট সমর্থন করে না। ভয়েস ব্যবহার করতে Google Chrome অথবা Microsoft Edge ব্যবহার করুন।',
    'start-failed':
      'মাইক্রোফোন চালু করা যায়নি। পেজটি রিফ্রেশ করে আবার চেষ্টা করুন অথবা সরাসরি টাইপ করুন।',
    fallback: (code) =>
      `ভয়েস ইনপুটে সমস্যা হয়েছে (${code})। Google Chrome দিয়ে চেষ্টা করুন অথবা সরাসরি টাইপ করুন।`,
  },
  en: {
    'not-allowed':
      'Microphone access is blocked. Please allow microphone permission in your browser address bar and System Settings → Privacy & Security → Microphone, then try again.',
    'service-not-allowed-safari':
      'Safari blocks voice input because Dictation is turned off. Please enable Dictation in System Settings → Keyboard → Dictation, or use Google Chrome or Microsoft Edge.',
    'service-not-allowed':
      'The voice recognition service is blocked in this browser. Please try using Google Chrome or Microsoft Edge instead.',
    'audio-capture':
      'No microphone was detected. Please connect or unmute your microphone and try again.',
    'no-speech':
      'No speech was detected. Please speak clearly closer to your microphone and try again.',
    network:
      'An active internet connection is required for voice input. Please check your connection and try again, or use Google Chrome.',
    'language-not-supported':
      'This language is not supported for voice input in your browser. Please switch languages or use Google Chrome.',
    unsupported:
      'Your browser does not support voice input. Please use Google Chrome or Microsoft Edge to dictate your description.',
    'start-failed':
      'Could not start the microphone. Please refresh the page and try again, or type your description instead.',
    fallback: (code) =>
      `Voice input encountered an error (${code}). Please try using Google Chrome or type your description instead.`,
  },
};

function getLocalizedMessage(code, lang, isSafari) {
  const pack = (lang || 'bn-BD').startsWith('bn') ? MESSAGES.bn : MESSAGES.en;
  if (code === 'service-not-allowed' && isSafari) {
    return pack['service-not-allowed-safari'];
  }
  return pack[code] || pack.fallback(code);
}

export function useBanglaVoice(onText) {
  const [listening, setListening] = useState(false);
  const [voiceError, setVoiceError] = useState('');
  const [lastErrorCode, setLastErrorCode] = useState('');
  const [voiceLang, setVoiceLang] = useState('bn-BD');
  const recRef = useRef(null);
  const onTextRef = useRef(onText);
  const isSafari = isSafariBrowser();

  useEffect(() => {
    onTextRef.current = onText;
  }, [onText]);

  useEffect(() => {
    return () => {
      if (recRef.current) {
        try {
          recRef.current.abort();
        } catch {}
      }
    };
  }, []);

  const stop = () => {
    if (recRef.current) {
      try {
        recRef.current.stop();
      } catch {}
    }
    setListening(false);
  };

  const runRecognition = (langToUse, didFallback = false) => {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) {
      setLastErrorCode('unsupported');
      setVoiceError(getLocalizedMessage('unsupported', langToUse, isSafari));
      return;
    }

    const rec = new SR();
    rec.lang = langToUse;
    rec.interimResults = true;
    rec.continuous = false;
    rec.maxAlternatives = 1;
    recRef.current = rec;

    rec.onstart = () => {
      setListening(true);
      setVoiceError('');
      setLastErrorCode('');
    };

    rec.onresult = (e) => {
      let text = '';
      for (let i = 0; i < e.results.length; i += 1) {
        text += e.results[i][0].transcript;
      }
      onTextRef.current?.(text.trim());
    };

    rec.onerror = (e) => {
      const code = e?.error || 'unknown';
      if (code === 'aborted') {
        setListening(false);
        return;
      }

      if (
        !isSafari &&
        code === 'language-not-supported' &&
        langToUse === 'bn-BD' &&
        !didFallback
      ) {
        setListening(false);
        runRecognition('bn-IN', true);
        return;
      }

      setListening(false);
      setLastErrorCode(code);
      setVoiceError(getLocalizedMessage(code, langToUse, isSafari));
    };

    rec.onend = () => {
      setListening(false);
      recRef.current = null;
    };

    try {
      rec.start();
    } catch {
      setListening(false);
      setLastErrorCode('start-failed');
      setVoiceError(getLocalizedMessage('start-failed', langToUse, isSafari));
    }
  };

  const start = () => {
    setVoiceError('');
    setLastErrorCode('');
    runRecognition(voiceLang);
  };

  const startWithLang = (lang) => {
    stop();
    setVoiceLang(lang);
    setVoiceError('');
    setLastErrorCode('');
    runRecognition(lang, true);
  };

  const toggle = () => {
    if (listening) stop();
    else start();
  };

  const clearError = () => {
    setVoiceError('');
    setLastErrorCode('');
  };

  return {
    start,
    startWithLang,
    stop,
    toggle,
    listening,
    voiceError,
    lastErrorCode,
    voiceLang,
    setVoiceLang,
    clearError,
    isSafari,
  };
}
