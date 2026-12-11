import { Language } from '../types';
import { LANGUAGE_META } from '../data/translations';

let audioCtx: AudioContext | null = null;
let alarmIntervalId: number | null = null;
let cachedVoices: SpeechSynthesisVoice[] = [];

function refreshVoices(): SpeechSynthesisVoice[] {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    return [];
  }
  const list = window.speechSynthesis.getVoices();
  if (list.length > 0) {
    cachedVoices = list;
  }
  return cachedVoices;
}

if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
  refreshVoices();
  window.speechSynthesis.addEventListener?.('voiceschanged', () => {
    refreshVoices();
  });
}

export interface SpeechOptions {
  rate?: number;
  pitch?: number;
  voiceURI?: string;
}

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext })
      .webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) {
    audioCtx = new Ctx();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

/**
 * Plays a warm, gentle, unmistakable 3-note chime tailored for elderly ears
 * (pleasant sine/triangle harmony rather than a harsh siren).
 */
export function playGentleChime(): void {
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  const notes = [523.25, 659.25, 783.99]; // C5 -> E5 -> G5

  notes.forEach((freq, idx) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, now + idx * 0.22);

    gain.gain.setValueAtTime(0.001, now + idx * 0.22);
    gain.gain.exponentialRampToValueAtTime(0.18, now + idx * 0.22 + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.22 + 0.55);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now + idx * 0.22);
    osc.stop(now + idx * 0.22 + 0.6);
  });
}

export function playSuccessChime(): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  const now = ctx.currentTime;
  const notes = [587.33, 880]; // D5 -> A5
  notes.forEach((freq, idx) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now + idx * 0.14);
    gain.gain.setValueAtTime(0.001, now + idx * 0.14);
    gain.gain.exponentialRampToValueAtTime(0.16, now + idx * 0.14 + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.14 + 0.4);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now + idx * 0.14);
    osc.stop(now + idx * 0.14 + 0.45);
  });
}

export function playAlertPing(): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  const now = ctx.currentTime;
  const notes = [880, 660, 880];
  notes.forEach((freq, idx) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now + idx * 0.15);
    gain.gain.setValueAtTime(0.001, now + idx * 0.15);
    gain.gain.exponentialRampToValueAtTime(0.15, now + idx * 0.15 + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.15 + 0.14);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now + idx * 0.15);
    osc.stop(now + idx * 0.15 + 0.16);
  });
}

export function startRepeatingChime(): void {
  stopRepeatingChime();
  playGentleChime();
  alarmIntervalId = window.setInterval(() => {
    playGentleChime();
  }, 5500);
}

export function stopRepeatingChime(): void {
  if (alarmIntervalId !== null) {
    window.clearInterval(alarmIntervalId);
    alarmIntervalId = null;
  }
}

function scoreVoice(voice: SpeechSynthesisVoice, language: Language): number {
  const lang = voice.lang.toLowerCase();
  const name = voice.name.toLowerCase();
  const targetFull = LANGUAGE_META[language].speechLang.toLowerCase();
  const targetPrefix = targetFull.slice(0, 2);

  let score = 0;

  if (lang === targetFull || lang.replace('_', '-') === targetFull) {
    score += 100;
  } else if (lang.startsWith(targetPrefix)) {
    score += 70;
  } else if (language === 'te' && name.includes('telugu')) {
    score += 90;
  } else if (language === 'hi' && name.includes('hindi')) {
    score += 90;
  } else {
    return -1;
  }

  // Strongly prefer crisp Neural / Online / Google / Natural voices over robotic legacy SAPI voices
  if (name.includes('natural')) score += 60;
  if (name.includes('neural')) score += 55;
  if (name.includes('online')) score += 45;
  if (name.includes('google')) score += 50;

  // Known crystal-clear Indian regional voices across Edge, Chrome, Android, and iOS
  if (
    language === 'te' &&
    (name.includes('shruti') ||
      name.includes('mohan') ||
      name.includes('vani') ||
      name.includes('geeta'))
  ) {
    score += 45;
  }
  if (
    language === 'hi' &&
    (name.includes('swara') ||
      name.includes('madhur') ||
      name.includes('lekha'))
  ) {
    score += 45;
  }
  if (
    language === 'en' &&
    (name.includes('neerja') ||
      name.includes('prabhat') ||
      name.includes('rishi') ||
      name.includes('veena'))
  ) {
    score += 40;
  }

  if (!voice.localService) {
    // Cloud neural voices usually have far cleaner pitch & pronunciation
    score += 15;
  }

  return score;
}

export function getVoicesForLanguage(
  language: Language
): SpeechSynthesisVoice[] {
  const voices = refreshVoices();
  return voices
    .map((v) => ({ v, score: scoreVoice(v, language) }))
    .filter((item) => item.score >= 0)
    .sort((a, b) => b.score - a.score)
    .map((item) => item.v);
}

export function getBestVoice(
  language: Language,
  preferredURI?: string
): SpeechSynthesisVoice | null {
  const voices = refreshVoices();
  if (preferredURI) {
    const match = voices.find((v) => v.voiceURI === preferredURI);
    if (match) return match;
  }
  const ranked = getVoicesForLanguage(language);
  return ranked[0] ?? null;
}

const TELUGU_DIGITS: Record<string, string> = {
  '0': 'సున్నా',
  '1': 'ఒక',
  '2': 'రెండు',
  '3': 'మూడు',
  '4': 'నాలుగు',
  '5': 'అయిదు',
  '6': 'ఆరు',
  '7': 'ఏడు',
  '8': 'ఎనిమిది',
  '9': 'తొమ్మిది',
  '10': 'పది',
};

const HINDI_DIGITS: Record<string, string> = {
  '0': 'शून्य',
  '1': 'एक',
  '2': 'दो',
  '3': 'तीन',
  '4': 'चार',
  '5': 'पाँच',
  '6': 'छह',
  '7': 'सात',
  '8': 'आठ',
  '9': 'नौ',
  '10': 'दस',
};

/**
 * Cleans punctuation and converts standalone numbers into pure Telugu/Hindi words
 * so regional TTS engines never code-switch mid-sentence (the #1 cause of harsh pitch jumps).
 */
function normalizeTextForSpeech(text: string, language: Language): string {
  let clean = text
    .replace(/[()[\]"]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (language === 'te') {
    clean = clean.replace(/\b(10|[0-9])\b/g, (m) => TELUGU_DIGITS[m] ?? m);
  } else if (language === 'hi') {
    clean = clean.replace(/\b(10|[0-9])\b/g, (m) => HINDI_DIGITS[m] ?? m);
  }

  return clean;
}

/**
 * Splits text into short natural sentences so Telugu/Hindi voices maintain
 * clean, warm pitch and clear breath pauses instead of drifting flat.
 */
function splitIntoClearPhrases(text: string): string[] {
  const parts = text
    .split(/(?<=[.!?।])\s+/)
    .map((p) => p.trim())
    .filter(Boolean);
  return parts.length > 0 ? parts : [text];
}

export function speakText(
  text: string,
  language: Language,
  options: SpeechOptions = {}
): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
    const targetLang = LANGUAGE_META[language].speechLang;
    const selectedVoice = getBestVoice(language, options.voiceURI);

    // Calibrated defaults: Telugu & Hindi sound clearest at natural ~0.95-0.98 rate & 1.0 pitch
    // (over-slowing Telugu TTS below 0.90 introduces robotic pitch artifacts).
    const defaultRate = language === 'en' ? 0.92 : 0.96;
    const rate = Math.min(1.2, Math.max(0.75, options.rate ?? defaultRate));
    const pitch = Math.min(1.25, Math.max(0.8, options.pitch ?? 1.0));

    const normalized = normalizeTextForSpeech(text, language);
    const phrases = splitIntoClearPhrases(normalized);

    phrases.forEach((phrase) => {
      const utterance = new SpeechSynthesisUtterance(phrase);
      utterance.lang = selectedVoice?.lang || targetLang;
      utterance.rate = rate;
      utterance.pitch = pitch;
      utterance.volume = 1.0;

      if (selectedVoice) {
        utterance.voice = selectedVoice;
      }

      window.speechSynthesis.speak(utterance);
    });
  } catch {
    // Gracefully ignore speech synthesis failures on headless browsers
  }
}

export function stopSpeaking(): void {
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
}

export type VoiceIntent = 'taken' | 'snooze' | 'call' | 'show' | 'unknown';

export function parseVoiceCommand(transcript: string): VoiceIntent {
  const clean = transcript.toLowerCase().trim();

  // Medicine taken
  if (
    clean.includes('taken') ||
    clean.includes('took') ||
    clean.includes('done') ||
    clean.includes('yes') ||
    clean.includes('వేసుకున్నా') ||
    clean.includes('తీసుకున్నా') ||
    clean.includes('ले ली') ||
    clean.includes('खा ली') ||
    clean.includes('हो गया')
  ) {
    return 'taken';
  }

  // Remind later / Snooze
  if (
    clean.includes('later') ||
    clean.includes('snooze') ||
    clean.includes('remind') ||
    clean.includes('wait') ||
    clean.includes('తర్వాత') ||
    clean.includes('बाद में')
  ) {
    return 'snooze';
  }

  // Call family / son
  if (
    clean.includes('call') ||
    clean.includes('son') ||
    clean.includes('daughter') ||
    clean.includes('family') ||
    clean.includes('help') ||
    clean.includes('కాల్') ||
    clean.includes('అబ్బాయి') ||
    clean.includes('कॉल') ||
    clean.includes('बेटे') ||
    clean.includes('फ़ोन')
  ) {
    return 'call';
  }

  // Show today's medicines
  if (
    clean.includes('show') ||
    clean.includes('today') ||
    clean.includes('schedule') ||
    clean.includes('list') ||
    clean.includes('చూపించు') ||
    clean.includes('మందులు') ||
    clean.includes('दिखाओ') ||
    clean.includes('दवा')
  ) {
    return 'show';
  }

  return 'unknown';
}

interface SpeechRecognitionEventLike {
  results: {
    [index: number]: {
      [index: number]: {
        transcript: string;
      };
    };
  };
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  onresult: ((ev: SpeechRecognitionEventLike) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
}

export function isSpeechRecognitionSupported(): boolean {
  if (typeof window === 'undefined') return false;
  const w = window as unknown as {
    SpeechRecognition?: new () => SpeechRecognitionLike;
    webkitSpeechRecognition?: new () => SpeechRecognitionLike;
  };
  return Boolean(w.SpeechRecognition || w.webkitSpeechRecognition);
}

export function startVoiceRecognition(
  language: Language,
  onTranscript: (text: string) => void,
  onEnd: () => void
): (() => void) | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: new () => SpeechRecognitionLike;
    webkitSpeechRecognition?: new () => SpeechRecognitionLike;
  };
  const RecognitionCtor = w.SpeechRecognition || w.webkitSpeechRecognition;
  if (!RecognitionCtor) return null;

  const recognition = new RecognitionCtor();
  recognition.lang = LANGUAGE_META[language].speechLang;
  recognition.interimResults = false;
  recognition.maxAlternatives = 1;

  recognition.onresult = (event) => {
    const text = event.results?.[0]?.[0]?.transcript ?? '';
    if (text) {
      onTranscript(text);
    }
  };
  recognition.onerror = () => {
    onEnd();
  };
  recognition.onend = () => {
    onEnd();
  };

  try {
    recognition.start();
    return () => {
      try {
        recognition.stop();
      } catch {
        // ignore
      }
    };
  } catch {
    onEnd();
    return null;
  }
}
