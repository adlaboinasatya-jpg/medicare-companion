/**
 * Real-Time Phone Call, SMS & WhatsApp Utilities
 * Connects directly to the user's native phone dialer (tel:), SMS app (sms:),
 * and WhatsApp (wa.me) on mobile phones, tablets, and linked laptops.
 */

export function sanitizePhoneForTel(phone: string): string {
  const trimmed = phone.trim();
  const hasPlus = trimmed.startsWith('+');
  const digits = trimmed.replace(/\D/g, '');
  if (!digits) return '';
  return hasPlus ? `+${digits}` : digits;
}

export function sanitizePhoneForWhatsApp(phone: string): string {
  return phone.replace(/\D/g, '');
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

/**
 * Triggers the native OS phone dialer directly from a user interaction.
 * Works on Android, iOS, macOS (FaceTime/Continuity), and Windows (Phone Link).
 */
export function triggerRealPhoneCall(phone: string): boolean {
  const clean = sanitizePhoneForTel(phone);
  if (!clean || typeof document === 'undefined') return false;
  const link = document.createElement('a');
  link.href = `tel:${clean}`;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  return true;
}
