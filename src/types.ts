export type Language = 'en' | 'te' | 'hi';

export type TimeSlot = 'morning' | 'afternoon' | 'night';

export type DoseStatus =
  | 'upcoming'
  | 'ringing'
  | 'snoozed'
  | 'taken'
  | 'unconfirmed'
  | 'missed';

export interface MedicineSchedule {
  slot: TimeSlot;
  time: string; // HH:mm (24h)
}

export interface Medicine {
  id: string;
  name: string;
  purpose: string;
  imageUrl: string;
  totalInitialStock: number;
  remainingStock: number;
  confirmedDosesCount: number;
  lowStockThreshold: number;
  doseQuantity: number;
  doseUnit: 'tablet' | 'capsule' | 'softgel';
  schedules: MedicineSchedule[];
  instruction: Record<Language, string>;
  startDate: string;
  endDate?: string;
  prescriptionVerified: boolean;
  visualCue: string; // e.g., "Small blue-white round tablet"
}

export interface DoseRecord {
  id: string;
  medicineId: string;
  slot: TimeSlot;
  scheduledTime: string;
  status: DoseStatus;
  confirmedAt?: string;
  confirmedBy?: 'elderly' | 'caregiver' | 'voice';
  alertSentAt?: string;
  snoozeCount: number;
}

export interface FamilyNotification {
  id: string;
  type:
    | 'unconfirmed_dose'
    | 'low_stock'
    | 'dose_confirmed'
    | 'call_requested'
    | 'refill_done';
  title: string;
  message: string;
  timestamp: string;
  read: boolean;
  doseId?: string;
  medicineId?: string;
  severity: 'critical' | 'warning' | 'info' | 'success';
  channel: 'Push & SMS' | 'App Alert' | 'Emergency Call';
}

export interface HistoryEntry {
  id: string;
  timestamp: string;
  medicineName: string;
  action: string;
  actor: string;
  stockChange?: string;
  type: 'taken' | 'missed' | 'alert' | 'refill' | 'registered' | 'call';
}

export interface FamilyContact {
  id: string;
  name: string;
  relation: string;
  phone: string;
  isPrimary?: boolean;
  notes?: string;
}

export interface CallLogEntry {
  id: string;
  timestamp: string;
  targetName: string;
  targetRelation: string;
  targetPhone: string;
  targetRole: 'elderly' | 'family';
  channel: 'Phone Call' | 'SMS' | 'WhatsApp';
  initiatedFrom: 'elderly' | 'caregiver' | 'voice' | 'alarm';
  durationSeconds?: number;
}

export interface AppSettings {
  language: Language;
  elderlyName: string;
  elderlyPhone: string;
  elderlyNotes: string;
  caregiverName: string;
  caregiverRelation: string;
  caregiverPhone: string;
  familyContacts: FamilyContact[];
  gracePeriodMinutes: number;
  demoFastGraceMode: boolean; // When true, grace timer is 15 seconds for live demo
  voiceAutoSpeak: boolean;
  voiceRate: number; // 0.8 to 1.15
  voicePitch: number; // 0.8 to 1.25
  preferredVoiceURI: Partial<Record<Language, string>>;
  consentGranted: boolean;
}
