import { MedicineKind } from '../types';

export function sanitizePhoneForTel(phone: string): string {
  const trimmed = phone.trim();
  const hasPlus = trimmed.startsWith('+');
  const digits = trimmed.replace(/\D/g, '');
  if (!digits) return '';
  return hasPlus ? `+${digits}` : digits;
}

export function sanitizePhoneForWhatsApp(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (!digits) return '';
  // If user entered a 10-digit Indian mobile number without country code, prefix 91 for WhatsApp wa.me compatibility
  if (digits.length === 10 && /^[6-9]/.test(digits)) {
    return `91${digits}`;
  }
  return digits;
}

export function isValidPhoneNumber(phone: string): boolean {
  const digits = phone.replace(/\D/g, '');
  return digits.length >= 7 && digits.length <= 15;
}

export function buildTelHref(phone: string): string {
  const clean = sanitizePhoneForTel(phone);
  return clean ? `tel:${clean}` : '#';
}

export function buildSmsHref(phone: string, message?: string): string {
  const clean = sanitizePhoneForTel(phone);
  if (!clean) return '#';
  if (!message) return `sms:${clean}`;
  return `sms:${clean}?body=${encodeURIComponent(message)}`;
}

export function buildWhatsAppHref(phone: string, message?: string): string {
  const digits = sanitizePhoneForWhatsApp(phone);
  if (!digits) return '#';
  const base = `https://wa.me/${digits}`;
  return message ? `${base}?text=${encodeURIComponent(message)}` : base;
}

export function buildMissedMedicineMessage(params: {
  patientName: string;
  medicineName: string;
  doseLabel: string;
  scheduledTime12h: string;
}): string {
  return `MediCare Alert: ${params.patientName} did NOT take "${params.medicineName}" (${params.doseLabel}) scheduled for ${params.scheduledTime12h} within 5 minutes. Please call or check on ${params.patientName} immediately.`;
}

export function buildRefillReminderMessage(params: {
  patientName: string;
  medicineName: string;
  kind: MedicineKind;
  remainingCount: number;
  sheetTotalCount: number;
  doseAmount: number;
}): string {
  if (params.kind === 'syrup') {
    const dosesLeft =
      params.doseAmount > 0
        ? Math.floor(params.remainingCount / params.doseAmount)
        : 0;
    return `MediCare Refill Reminder: Syrup "${params.medicineName}" for ${params.patientName} is running low — only ${params.remainingCount} ml (${dosesLeft} doses left out of ${params.sheetTotalCount} ml). Please buy a new bottle soon.`;
  }
  return `MediCare Refill Reminder: "${params.medicineName}" for ${params.patientName} is running low — only ${params.remainingCount} tablet${
    params.remainingCount === 1 ? '' : 's'
  } left in the sheet of ${params.sheetTotalCount}. Please buy a new sheet before it finishes!`;
}
