export type Language = 'en' | 'te' | 'hi';

export type MedicineKind = 'tablet' | 'syrup';

export type MealTiming =
  | 'after_breakfast'
  | 'before_meal'
  | 'after_meal'
  | 'before_sleep'
  | 'anytime';

export interface FamilyContact {
  id: string;
  name: string;
  relation: string;
  phone: string;
  isPrimary?: boolean;
}

export interface PatientProfile {
  patientName: string;
  patientPhone: string;
  patientAge?: string;
  patientNotes?: string;
  familyContacts: FamilyContact[];
}

export interface Medicine {
  id: string;
  kind: MedicineKind;
  name: string;
  imageUrl: string;
  /** For tablet: pills per dose (e.g., 1, 2). For syrup: ml per dose (e.g., 5, 10). */
  doseAmount: number;
  /** For tablet: total tablets in one full sheet (e.g., 10, 15, 30). For syrup: total ml in one full bottle (e.g., 100, 150). */
  sheetTotalCount: number;
  /** Current remaining tablets (or ml for syrup). */
  remainingCount: number;
  /** Alert threshold: default 5 (before last 5 tablets or 5 syrup doses finish). */
  refillAlertAt: number;
  /** Daily reminder times in 24h HH:mm format, e.g. ['08:00', '20:30'] */
  times: string[];
  mealTiming: MealTiming;
  notes?: string;
  createdAt: string;
}

export interface DoseLog {
  /** Unique key: YYYY-MM-DD__medicineId__HH:mm */
  id: string;
  date: string;
  medicineId: string;
  scheduledTime: string;
  status: 'taken' | 'missed_alert_sent';
  actionAt: string;
}

export interface MissedMedicineAlert {
  id: string;
  doseLogKey: string;
  medicineId: string;
  medicineName: string;
  medicineKind: MedicineKind;
  doseLabel: string;
  scheduledTime: string;
  triggeredAt: string;
  message: string;
  smsOpened: boolean;
  whatsappOpened: boolean;
  autoStatus?: 'idle' | 'sending' | 'sent' | 'not_configured' | 'failed';
  autoSmsDelivered?: boolean;
  autoWhatsappDelivered?: boolean;
  autoVoiceCallPlaced?: boolean;
  autoStatusNote?: string;
  resolved: boolean;
}

export interface AutoAlertConfig {
  enabled: boolean;
  primaryServerUrl: string;
  backupServerUrl: string;
  apiKey: string;
  webhookUrl: string;
  autoPlaceVoiceCall: boolean;
}

export interface VoiceSettings {
  language: Language;
  pitch: number;
  rate: number;
  autoSpeak: boolean;
  preferredVoiceURI: Partial<Record<Language, string>>;
}

export interface ActiveAlarm {
  doseLogKey: string;
  medicineId: string;
  scheduledTime: string;
  startedAtMs: number;
  /** Real 5 minutes = 300 seconds */
  totalSeconds: number;
}
