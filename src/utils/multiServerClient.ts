import { AutoAlertConfig } from '../types';
import { sanitizePhoneForTel } from './phone';

export interface AndroidMediCareBridge {
  isAutoSmsReady?: () => boolean;
  requestSmsPermission?: () => void;
  sendAutoSms?: (phone: string, message: string) => string;
  speakNative?: (
    text: string,
    langCode: string,
    pitch: number,
    rate: number,
    voiceName?: string
  ) => boolean;
  getNativeVoices?: (langCode: string) => string;
  stopNativeSpeech?: () => void;
  syncAlarmsJson?: (json: string) => number;
  consumePendingLockscreenEvents?: () => string;
  getBackgroundAlarmStatus?: () => string;
  requestBackgroundPermissions?: () => void;
}

export interface NativeBackgroundAlarmStatus {
  exactAlarmAllowed: boolean;
  notificationsAllowed: boolean;
  batteryUnrestricted: boolean;
  scheduledCount: number;
}

export interface NativeLockscreenEvent {
  medicineId: string;
  scheduledTime: string;
  status: 'taken' | 'missed_alert_sent';
  actionAt: string;
  alertMessage?: string;
  smsSent?: boolean;
}

declare global {
  interface Window {
    AndroidMediCare?: AndroidMediCareBridge;
    __onNativeLockscreenSync?: () => void;
  }
}

export interface AutoSmsPayload {
  patientName: string;
  patientPhone: string;
  familyName: string;
  familyPhone: string;
  medicineName: string;
  doseLabel: string;
  scheduledTime: string;
  message: string;
}

export interface AutoSmsResult {
  smsDelivered: boolean;
  via?: 'android_sim' | 'webhook';
  error?: string;
}

export function isRunningInAndroidApp(): boolean {
  return typeof window !== 'undefined' && Boolean(window.AndroidMediCare?.sendAutoSms);
}

export function isAndroidAutoSmsGranted(): boolean {
  try {
    return Boolean(window.AndroidMediCare?.isAutoSmsReady?.());
  } catch {
    return false;
  }
}

export function requestAndroidSmsPermission(): void {
  try {
    window.AndroidMediCare?.requestSmsPermission?.();
  } catch {
    // ignore outside Android wrapper
  }
}

export function syncNativeAndroidAlarms(payload: {
  patientName: string;
  familyName: string;
  familyPhone: string;
  language: string;
  voiceName: string;
  pitch: number;
  rate: number;
  alarms: {
    medicineId: string;
    medicineName: string;
    doseLabel: string;
    mealLabel: string;
    spokenText: string;
    timeHHMM: string;
    time12h: string;
  }[];
}): number {
  try {
    if (typeof window === 'undefined' || !window.AndroidMediCare?.syncAlarmsJson) {
      return 0;
    }
    return window.AndroidMediCare.syncAlarmsJson(JSON.stringify(payload));
  } catch {
    return 0;
  }
}

export function consumeNativeLockscreenEvents(): NativeLockscreenEvent[] {
  try {
    if (
      typeof window === 'undefined' ||
      !window.AndroidMediCare?.consumePendingLockscreenEvents
    ) {
      return [];
    }
    const raw = window.AndroidMediCare.consumePendingLockscreenEvents();
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as NativeLockscreenEvent[]) : [];
  } catch {
    return [];
  }
}

export function getAndroidBackgroundAlarmStatus(): NativeBackgroundAlarmStatus | null {
  try {
    if (
      typeof window === 'undefined' ||
      !window.AndroidMediCare?.getBackgroundAlarmStatus
    ) {
      return null;
    }
    const raw = window.AndroidMediCare.getBackgroundAlarmStatus();
    return JSON.parse(raw) as NativeBackgroundAlarmStatus;
  } catch {
    return null;
  }
}

export function requestAndroidBackgroundPermissions(): void {
  try {
    window.AndroidMediCare?.requestBackgroundPermissions?.();
  } catch {
    // ignore
  }
}

function normalizePhone(phone: string): string {
  const clean = sanitizePhoneForTel(phone);
  if (clean.startsWith('+')) return clean;
  const digits = clean.replace(/\D/g, '');
  if (digits.length === 10 && /^[6-9]/.test(digits)) {
    return `+91${digits}`;
  }
  return digits ? `+${digits}` : '';
}

function isSafeHttpsUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

/**
 * Automatically sends a real SMS to the family contact with ZERO taps by the patient:
 *  1. Inside the MediCare Android App (APK): sends immediately via the phone's SIM card (SmsManager).
 *  2. In any web browser (optional): sends via a configured HTTPS SMS Webhook if provided.
 */
export async function dispatchAutomaticSms(
  config: AutoAlertConfig,
  payload: AutoSmsPayload
): Promise<AutoSmsResult> {
  const e164FamilyPhone = normalizePhone(payload.familyPhone);
  if (!e164FamilyPhone) {
    return { smsDelivered: false, error: 'Invalid family phone number.' };
  }

  // 1. Native Android SIM Automatic SMS (Zero servers, zero Twilio, zero taps!)
  if (typeof window !== 'undefined' && window.AndroidMediCare?.sendAutoSms) {
    try {
      const status = window.AndroidMediCare.sendAutoSms(
        e164FamilyPhone,
        payload.message
      );
      if (status === 'OK') {
        return { smsDelivered: true, via: 'android_sim' };
      }
      return {
        smsDelivered: false,
        error:
          status === 'ERR:NO_PERMISSION'
            ? 'SMS permission not granted. Tap Allow SMS Permission in Alerts.'
            : `Android SIM SMS error (${status}).`,
      };
    } catch {
      return { smsDelivered: false, error: 'Could not send SIM SMS.' };
    }
  }

  // 2. Optional HTTPS SMS Webhook fallback for web browsers
  const webhookUrl = (config.webhookUrl || '').trim();
  if (config.enabled && isSafeHttpsUrl(webhookUrl)) {
    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 7000);
    try {
      const resp = await fetch(webhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          event: 'missed_medicine_5min',
          patientName: payload.patientName,
          familyName: payload.familyName,
          familyPhone: e164FamilyPhone,
          medicineName: payload.medicineName,
          doseLabel: payload.doseLabel,
          scheduledTime: payload.scheduledTime,
          message: payload.message,
          timestamp: new Date().toISOString(),
        }),
        signal: controller.signal,
      });
      window.clearTimeout(timeoutId);
      if (resp.ok) {
        return { smsDelivered: true, via: 'webhook' };
      }
      return { smsDelivered: false, error: `Webhook returned HTTP ${resp.status}.` };
    } catch {
      window.clearTimeout(timeoutId);
      return { smsDelivered: false, error: 'Could not reach SMS webhook URL.' };
    }
  }

  return { smsDelivered: false };
}
