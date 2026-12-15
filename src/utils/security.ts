import {
  AutoAlertConfig,
  DoseLog,
  FamilyContact,
  Language,
  MealTiming,
  Medicine,
  MedicineKind,
  MissedMedicineAlert,
  PatientProfile,
  VoiceSettings,
} from '../types';

const SAFE_LANGUAGES: Language[] = ['en', 'te', 'hi'];
const SAFE_MEAL_TIMINGS: MealTiming[] = [
  'after_breakfast',
  'before_meal',
  'after_meal',
  'before_sleep',
  'anytime',
];
const SAFE_KINDS: MedicineKind[] = ['tablet', 'syrup'];

/**
 * Strips HTML angle brackets, control characters, and trims length to prevent
 * injection or malformed state storage.
 */
export function sanitizeText(input: unknown, maxLength = 80): string {
  if (typeof input !== 'string') return '';
  return input
    .replace(/[<>]/g, '')
    .replace(/[\u0000-\u001F\u007F]/g, '')
    .trim()
    .slice(0, maxLength);
}

/**
 * Validates that an image URL is either a trusted local app asset or a safe
 * raster data URI (JPEG/PNG/WebP). Blocks javascript:, SVG scripts, and external trackers.
 */
export function isSafeImageUrl(url: unknown): url is string {
  if (typeof url !== 'string' || !url.trim()) return false;
  const trimmed = url.trim();

  if (
    trimmed.startsWith('./medicines/') ||
    trimmed.startsWith('/medicines/') ||
    trimmed.startsWith('medicines/') ||
    trimmed.startsWith('/medicare-companion/medicines/')
  ) {
    return !trimmed.includes('..');
  }

  // Only allow safe raster data URIs (never data:image/svg+xml or data:text/html)
  if (/^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/i.test(trimmed)) {
    return trimmed.length <= 1_500_000;
  }

  return false;
}

export function isValidHHMM(value: unknown): value is string {
  return typeof value === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
}

export function sanitizeImageFileUpload(file: File): string | null {
  const allowedTypes = ['image/jpeg', 'image/png', 'image/webp'];
  if (!allowedTypes.includes(file.type)) {
    return 'Please choose a JPG, PNG, or WebP photo.';
  }
  if (file.size > 6 * 1024 * 1024) {
    return 'Image must be smaller than 6 MB.';
  }
  return null;
}

export interface ValidatedAppState {
  profile: PatientProfile | null;
  medicines: Medicine[];
  doseLogs: Record<string, DoseLog>;
  missedAlerts: MissedMedicineAlert[];
  voiceSettings: VoiceSettings;
  autoAlertConfig: AutoAlertConfig;
}

export const DEFAULT_VOICE_SETTINGS: VoiceSettings = {
  language: 'en',
  pitch: 1.0,
  rate: 0.95,
  autoSpeak: true,
  preferredVoiceURI: {},
};

export const DEFAULT_AUTO_ALERT_CONFIG: AutoAlertConfig = {
  enabled: false,
  primaryServerUrl: '',
  backupServerUrl: '',
  apiKey: '',
  webhookUrl: '',
  autoPlaceVoiceCall: true,
};

/**
 * Strictly validates and recovers persisted localStorage state so corrupted
 * or tampered storage can never crash the application.
 */
export function validatePersistedState(raw: unknown): ValidatedAppState {
  const fallback: ValidatedAppState = {
    profile: null,
    medicines: [],
    doseLogs: {},
    missedAlerts: [],
    voiceSettings: DEFAULT_VOICE_SETTINGS,
    autoAlertConfig: DEFAULT_AUTO_ALERT_CONFIG,
  };

  if (!raw || typeof raw !== 'object') return fallback;
  const data = raw as Record<string, unknown>;

  // 1. Validate PatientProfile
  let profile: PatientProfile | null = null;
  if (data.profile && typeof data.profile === 'object') {
    const p = data.profile as Record<string, unknown>;
    const patientName = sanitizeText(p.patientName, 60);
    const patientPhone = sanitizeText(p.patientPhone, 24);
    const rawContacts = Array.isArray(p.familyContacts) ? p.familyContacts : [];
    const familyContacts: FamilyContact[] = rawContacts
      .filter((c): c is Record<string, unknown> => Boolean(c && typeof c === 'object'))
      .map((c, idx) => ({
        id: sanitizeText(c.id, 40) || `fam-${idx}`,
        name: sanitizeText(c.name, 60),
        relation: sanitizeText(c.relation, 30) || 'Family',
        phone: sanitizeText(c.phone, 24),
        isPrimary: Boolean(c.isPrimary),
      }))
      .filter((c) => Boolean(c.name && c.phone));

    if (patientName && patientPhone && familyContacts.length > 0) {
      if (!familyContacts.some((c) => c.isPrimary)) {
        familyContacts[0].isPrimary = true;
      }
      profile = {
        patientName,
        patientPhone,
        patientAge: sanitizeText(p.patientAge, 10) || undefined,
        patientNotes: sanitizeText(p.patientNotes, 100) || undefined,
        familyContacts,
      };
    }
  }

  // 2. Validate Medicines
  const defaultImg = `${import.meta.env.BASE_URL}medicines/bp-tablets.jpg`;
  const rawMeds = Array.isArray(data.medicines) ? data.medicines : [];
  const medicines: Medicine[] = rawMeds
    .filter((m): m is Record<string, unknown> => Boolean(m && typeof m === 'object'))
    .map((m, idx) => {
      const kind: MedicineKind = SAFE_KINDS.includes(m.kind as MedicineKind)
        ? (m.kind as MedicineKind)
        : 'tablet';
      const mealTiming: MealTiming = SAFE_MEAL_TIMINGS.includes(
        m.mealTiming as MealTiming
      )
        ? (m.mealTiming as MealTiming)
        : 'after_meal';
      const times = Array.isArray(m.times)
        ? m.times.filter(isValidHHMM)
        : [];
      const doseAmount = Number(m.doseAmount);
      const sheetTotalCount = Number(m.sheetTotalCount);
      const remainingCount = Number(m.remainingCount);

      return {
        id: sanitizeText(m.id, 40) || `med-${idx}`,
        kind,
        name: sanitizeText(m.name, 80),
        imageUrl: isSafeImageUrl(m.imageUrl) ? m.imageUrl : defaultImg,
        doseAmount: Number.isFinite(doseAmount) && doseAmount > 0 ? doseAmount : 1,
        sheetTotalCount:
          Number.isFinite(sheetTotalCount) && sheetTotalCount > 0
            ? sheetTotalCount
            : 10,
        remainingCount:
          Number.isFinite(remainingCount) && remainingCount >= 0
            ? remainingCount
            : 10,
        refillAlertAt: 5,
        times: times.length > 0 ? times : ['08:00'],
        mealTiming,
        notes: sanitizeText(m.notes, 120) || undefined,
        createdAt: sanitizeText(m.createdAt, 40) || new Date().toISOString(),
      };
    })
    .filter((m) => Boolean(m.name));

  // 3. Validate DoseLogs
  const doseLogs: Record<string, DoseLog> = {};
  if (data.doseLogs && typeof data.doseLogs === 'object') {
    for (const [k, v] of Object.entries(data.doseLogs as Record<string, unknown>)) {
      if (v && typeof v === 'object') {
        const d = v as Record<string, unknown>;
        if (
          (d.status === 'taken' || d.status === 'missed_alert_sent') &&
          typeof d.medicineId === 'string' &&
          isValidHHMM(d.scheduledTime)
        ) {
          doseLogs[k] = {
            id: sanitizeText(d.id, 80) || k,
            date: sanitizeText(d.date, 20),
            medicineId: sanitizeText(d.medicineId, 40),
            scheduledTime: d.scheduledTime,
            status: d.status,
            actionAt: sanitizeText(d.actionAt, 20),
          };
        }
      }
    }
  }

  // 4. Validate MissedAlerts
  const rawAlerts = Array.isArray(data.missedAlerts) ? data.missedAlerts : [];
  const missedAlerts: MissedMedicineAlert[] = rawAlerts
    .filter((a): a is Record<string, unknown> => Boolean(a && typeof a === 'object'))
    .map((a, idx) => ({
      id: sanitizeText(a.id, 50) || `alert-${idx}`,
      doseLogKey: sanitizeText(a.doseLogKey, 80),
      medicineId: sanitizeText(a.medicineId, 40),
      medicineName: sanitizeText(a.medicineName, 80),
      medicineKind: SAFE_KINDS.includes(a.medicineKind as MedicineKind)
        ? (a.medicineKind as MedicineKind)
        : 'tablet',
      doseLabel: sanitizeText(a.doseLabel, 40),
      scheduledTime: isValidHHMM(a.scheduledTime) ? a.scheduledTime : '08:00',
      triggeredAt: sanitizeText(a.triggeredAt, 20),
      message: sanitizeText(a.message, 320),
      smsOpened: Boolean(a.smsOpened),
      whatsappOpened: Boolean(a.whatsappOpened),
      autoStatus: (a.autoStatus === 'sending' ||
      a.autoStatus === 'sent' ||
      a.autoStatus === 'not_configured' ||
      a.autoStatus === 'failed'
        ? a.autoStatus
        : 'idle') as MissedMedicineAlert['autoStatus'],
      autoSmsDelivered: Boolean(a.autoSmsDelivered),
      autoWhatsappDelivered: Boolean(a.autoWhatsappDelivered),
      autoVoiceCallPlaced: Boolean(a.autoVoiceCallPlaced),
      autoStatusNote: sanitizeText(a.autoStatusNote, 160) || undefined,
      resolved: Boolean(a.resolved),
    }))
    .filter((a) => Boolean(a.medicineName && a.message))
    .slice(0, 100);

  // 5. Validate VoiceSettings
  const vs =
    data.voiceSettings && typeof data.voiceSettings === 'object'
      ? (data.voiceSettings as Record<string, unknown>)
      : {};
  const language: Language = SAFE_LANGUAGES.includes(vs.language as Language)
    ? (vs.language as Language)
    : 'en';
  const pitch = Number(vs.pitch);
  const rate = Number(vs.rate);

  const voiceSettings: VoiceSettings = {
    language,
    pitch: Number.isFinite(pitch) ? Math.min(1.2, Math.max(0.85, pitch)) : 1.0,
    rate: Number.isFinite(rate) ? Math.min(1.1, Math.max(0.8, rate)) : 0.95,
    autoSpeak: typeof vs.autoSpeak === 'boolean' ? vs.autoSpeak : true,
    preferredVoiceURI:
      vs.preferredVoiceURI && typeof vs.preferredVoiceURI === 'object'
        ? (vs.preferredVoiceURI as Partial<Record<Language, string>>)
        : {},
  };

  // 6. Validate AutoAlertConfig
  const ac =
    data.autoAlertConfig && typeof data.autoAlertConfig === 'object'
      ? (data.autoAlertConfig as Record<string, unknown>)
      : {};
  const autoAlertConfig: AutoAlertConfig = {
    enabled: Boolean(ac.enabled),
    primaryServerUrl: sanitizeText(ac.primaryServerUrl, 200),
    backupServerUrl: sanitizeText(ac.backupServerUrl, 200),
    apiKey: sanitizeText(ac.apiKey, 160),
    webhookUrl: sanitizeText(ac.webhookUrl, 260),
    autoPlaceVoiceCall:
      typeof ac.autoPlaceVoiceCall === 'boolean' ? ac.autoPlaceVoiceCall : true,
  };

  return {
    profile,
    medicines,
    doseLogs,
    missedAlerts,
    voiceSettings,
    autoAlertConfig,
  };
}
