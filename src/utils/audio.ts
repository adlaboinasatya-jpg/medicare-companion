import { Language } from '../types';
import { LANGUAGE_META } from '../data/translations';

let audioCtx: AudioContext | null = null;
let alarmIntervalId: number | null = null;
let cachedVoices: SpeechSynthesisVoice[] = [];
let pendingSpeechTimeoutId: number | null = null;

declare global {
  interface Window {
    __onNativeSpeechDone?: () => void;
  }
}

export interface VoiceModelOption {
  id: string;
  label: string;
  lang: string;
  source: 'preset' | 'native' | 'browser';
}

export const BUILTIN_INDIAN_VOICE_PROFILES: Record<Language, VoiceModelOption[]> = {
  te: [
    {
      id: 'preset:te-in-female',
      label: 'Indian Telugu — Female Natural (te-IN • Shruti / Google)',
      lang: 'te-IN',
      source: 'preset',
    },
    {
      id: 'preset:te-in-male',
      label: 'Indian Telugu — Male Calm Clear (te-IN • Mohan / Google)',
      lang: 'te-IN',
      source: 'preset',
    },
    {
      id: 'preset:te-in-elder',
      label: 'Indian Telugu — Extra Clear & Gentle (te-IN)',
      lang: 'te-IN',
      source: 'preset',
    },
  ],
  hi: [
    {
      id: 'preset:hi-in-female',
      label: 'Indian Hindi — Female Natural (hi-IN • Swara / Google)',
      lang: 'hi-IN',
      source: 'preset',
    },
    {
      id: 'preset:hi-in-male',
      label: 'Indian Hindi — Male Calm Clear (hi-IN • Madhur / Google)',
      lang: 'hi-IN',
      source: 'preset',
    },
  ],
  en: [
    {
      id: 'preset:en-in-female',
      label: 'Indian English — Female Natural (en-IN • Neerja / Veena)',
      lang: 'en-IN',
      source: 'preset',
    },
    {
      id: 'preset:en-in-male',
      label: 'Indian English — Male Calm Clear (en-IN • Prabhat / Rishi)',
      lang: 'en-IN',
      source: 'preset',
    },
  ],
};

function clearPendingSpeechCallback(): void {
  if (pendingSpeechTimeoutId !== null) {
    window.clearTimeout(pendingSpeechTimeoutId);
    pendingSpeechTimeoutId = null;
  }
  if (typeof window !== 'undefined') {
    window.__onNativeSpeechDone = undefined;
  }
}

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
  /** Fired strictly AFTER the full spoken message finishes */
  onDone?: () => void;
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

export function playGentleChime(): void {
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  const notes = [523.25, 659.25, 783.99, 1046.5];

  notes.forEach((freq, idx) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, now + idx * 0.18);

    gain.gain.setValueAtTime(0.001, now + idx * 0.18);
    gain.gain.exponentialRampToValueAtTime(0.24, now + idx * 0.18 + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.18 + 0.5);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now + idx * 0.18);
    osc.stop(now + idx * 0.18 + 0.55);
  });
}

export function playSuccessChime(): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  const now = ctx.currentTime;
  const notes = [587.33, 880];
  notes.forEach((freq, idx) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now + idx * 0.14);
    gain.gain.setValueAtTime(0.001, now + idx * 0.14);
    gain.gain.exponentialRampToValueAtTime(0.18, now + idx * 0.14 + 0.03);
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
    gain.gain.exponentialRampToValueAtTime(0.18, now + idx * 0.15 + 0.02);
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
  }, 4500);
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

  if (name.includes('natural')) score += 60;
  if (name.includes('neural')) score += 55;
  if (name.includes('online')) score += 45;
  if (name.includes('google')) score += 50;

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

/**
 * Returns unified Voice Model options for English, Indian Telugu (te-IN), and Hindi (hi-IN):
 * always includes the built-in Indian voice profiles PLUS all detected native Android TTS
 * and browser voices on the user's device.
 */
export function getVoiceModelOptions(language: Language): VoiceModelOption[] {
  const results: VoiceModelOption[] = [...BUILTIN_INDIAN_VOICE_PROFILES[language]];
  const seenIds = new Set<string>(results.map((r) => r.id));

  // 1. Native Android TTS voices (when running inside CAREPLUSE Android APK)
  if (typeof window !== 'undefined' && window.AndroidMediCare?.getNativeVoices) {
    try {
      const raw = window.AndroidMediCare.getNativeVoices(language);
      const parsed = JSON.parse(raw) as { id: string; label: string; lang: string }[];
      if (Array.isArray(parsed)) {
        parsed.forEach((v) => {
          if (v?.id && !seenIds.has(v.id)) {
            seenIds.add(v.id);
            results.push({
              id: v.id,
              label: v.label || v.id,
              lang: v.lang || LANGUAGE_META[language].speechLang,
              source: 'native',
            });
          }
        });
      }
    } catch {
      // ignore malformed native voice list
    }
  }

  // 2. Browser Web Speech voices (Chrome, Edge, Safari)
  const browserVoices = getVoicesForLanguage(language);
  browserVoices.forEach((v) => {
    if (!seenIds.has(v.voiceURI)) {
      seenIds.add(v.voiceURI);
      results.push({
        id: v.voiceURI,
        label: `${v.name} (${v.lang})`,
        lang: v.lang,
        source: 'browser',
      });
    }
  });

  return results;
}

function resolveBrowserVoiceForPreset(
  language: Language,
  presetId: string
): SpeechSynthesisVoice | null {
  const ranked = getVoicesForLanguage(language);
  if (ranked.length === 0) return null;

  const isMalePreset = presetId.includes('-male');
  const isFemalePreset = presetId.includes('-female') || presetId.includes('-elder');

  if (isMalePreset) {
    const male = ranked.find((v) => {
      const n = v.name.toLowerCase();
      return (
        n.includes('mohan') ||
        n.includes('madhur') ||
        n.includes('prabhat') ||
        n.includes('rishi') ||
        n.includes('male') ||
        n.includes('tem')
      );
    });
    if (male) return male;
  }

  if (isFemalePreset) {
    const female = ranked.find((v) => {
      const n = v.name.toLowerCase();
      return (
        n.includes('shruti') ||
        n.includes('vani') ||
        n.includes('geeta') ||
        n.includes('swara') ||
        n.includes('lekha') ||
        n.includes('neerja') ||
        n.includes('veena') ||
        n.includes('female') ||
        n.includes('tef')
      );
    });
    if (female) return female;
  }

  return ranked[0];
}

export function getBestVoice(
  language: Language,
  preferredURI?: string
): SpeechSynthesisVoice | null {
  const voices = refreshVoices();
  if (preferredURI) {
    if (preferredURI.startsWith('preset:')) {
      return resolveBrowserVoiceForPreset(language, preferredURI);
    }
    const match = voices.find((v) => v.voiceURI === preferredURI);
    if (match) return match;
  }
  const ranked = getVoicesForLanguage(language);
  return ranked[0] ?? null;
}

function splitIntoClearPhrases(text: string): string[] {
  const clean = text.replace(/[()[\]"]/g, ' ').replace(/\s+/g, ' ').trim();
  const parts = clean
    .split(/(?<=[.!?।])\s+/)
    .map((p) => p.trim())
    .filter(Boolean);
  return parts.length > 0 ? parts : [clean];
}

function calibratePresetTone(
  basePitch: number,
  baseRate: number,
  voiceURI?: string
): { pitch: number; rate: number } {
  if (!voiceURI || !voiceURI.startsWith('preset:')) {
    return { pitch: basePitch, rate: baseRate };
  }
  if (voiceURI.includes('-male')) {
    return {
      pitch: Math.max(0.85, basePitch - 0.08),
      rate: Math.max(0.84, baseRate - 0.02),
    };
  }
  if (voiceURI.includes('-elder')) {
    return {
      pitch: Math.min(1.12, basePitch + 0.02),
      rate: Math.max(0.84, baseRate - 0.06),
    };
  }
  if (voiceURI.includes('-female')) {
    return {
      pitch: Math.min(1.15, basePitch + 0.04),
      rate: baseRate,
    };
  }
  return { pitch: basePitch, rate: baseRate };
}

export function speakText(
  text: string,
  language: Language,
  options: SpeechOptions = {}
): void {
  if (typeof window === 'undefined') {
    options.onDone?.();
    return;
  }

  clearPendingSpeechCallback();

  const defaultRate = language === 'en' ? 0.93 : 0.96;
  const baseRate = Math.min(1.15, Math.max(0.78, options.rate ?? defaultRate));
  const basePitch = Math.min(1.2, Math.max(0.85, options.pitch ?? 1.0));
  const { pitch, rate } = calibratePresetTone(
    basePitch,
    baseRate,
    options.voiceURI
  );
  const cleanText = text.replace(/[()[\]"]/g, ' ').replace(/\s+/g, ' ').trim();

  let doneCalled = false;
  const fireDoneOnce = () => {
    if (doneCalled) return;
    doneCalled = true;
    clearPendingSpeechCallback();
    options.onDone?.();
  };

  // 1. Prefer Native Android TextToSpeech when running inside the CAREPLUSE Android App!
  const nativeBridge = window.AndroidMediCare;
  if (nativeBridge?.speakNative) {
    try {
      window.__onNativeSpeechDone = fireDoneOnce;
      const estimatedMs = Math.max(4500, Math.min(16000, cleanText.length * 95));
      pendingSpeechTimeoutId = window.setTimeout(fireDoneOnce, estimatedMs);
      const started = nativeBridge.speakNative(
        cleanText,
        language,
        pitch,
        rate,
        options.voiceURI || ''
      );
      if (started) {
        return;
      }
      clearPendingSpeechCallback();
    } catch {
      clearPendingSpeechCallback();
    }
  }

  // 2. Web Speech API for Chrome, Safari, Edge on Mobiles, Tablets & Laptops
  if (!('speechSynthesis' in window)) {
    fireDoneOnce();
    return;
  }

  try {
    window.speechSynthesis.cancel();
    const targetLang = LANGUAGE_META[language].speechLang;
    const selectedVoice = getBestVoice(language, options.voiceURI);
    const phrases = splitIntoClearPhrases(cleanText);

    const fallbackMs = Math.max(5000, Math.min(18000, cleanText.length * 105));
    pendingSpeechTimeoutId = window.setTimeout(fireDoneOnce, fallbackMs);

    phrases.forEach((phrase, idx) => {
      const utterance = new SpeechSynthesisUtterance(phrase);
      utterance.lang = selectedVoice?.lang || targetLang;
      utterance.rate = rate;
      utterance.pitch = pitch;
      utterance.volume = 1.0;

      if (selectedVoice) {
        utterance.voice = selectedVoice;
      }

      if (idx === phrases.length - 1) {
        utterance.onend = fireDoneOnce;
        utterance.onerror = fireDoneOnce;
      }

      window.speechSynthesis.speak(utterance);
    });
  } catch {
    fireDoneOnce();
  }
}

export function stopSpeaking(): void {
  clearPendingSpeechCallback();
  if (typeof window !== 'undefined') {
    try {
      window.AndroidMediCare?.stopNativeSpeech?.();
    } catch {
      // ignore
    }
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  }
}
