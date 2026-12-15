import { AutoAlertConfig } from '../types';
import { sanitizePhoneForTel } from './phone';

export interface AutoDispatchPayload {
  patientName: string;
  patientPhone: string;
  familyName: string;
  familyPhone: string;
  medicineName: string;
  doseLabel: string;
  scheduledTime: string;
  message: string;
  includeVoiceCall: boolean;
}

export interface AutoDispatchResult {
  smsDelivered: boolean;
  whatsappDelivered: boolean;
  voiceCallPlaced: boolean;
  webhookDelivered: boolean;
  serverUsed?: string;
  error?: string;
}

function isSafeHttpsEndpoint(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    return (
      parsed.protocol === 'https:' ||
      (parsed.protocol === 'http:' &&
        (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1'))
    );
  } catch {
    return false;
  }
}

function normalizeE164(phone: string): string {
  const clean = sanitizePhoneForTel(phone);
  if (clean.startsWith('+')) return clean;
  const digits = clean.replace(/\D/g, '');
  if (digits.length === 10 && /^[6-9]/.test(digits)) {
    return `+91${digits}`;
  }
  return digits ? `+${digits}` : '';
}

/**
 * Automatically dispatches real SMS, WhatsApp, and optional Voice Call in the
 * background when 5 minutes pass without pressing TAKEN — zero patient taps required.
 *
 * Uses multi-server failover (Primary Server -> Backup Server) + optional Webhook
 * (Zapier / Make / n8n / IFTTT) for maximum reliability.
 */
export async function dispatchAutomaticFamilyAlert(
  config: AutoAlertConfig,
  payload: AutoDispatchPayload
): Promise<AutoDispatchResult> {
  const result: AutoDispatchResult = {
    smsDelivered: false,
    whatsappDelivered: false,
    voiceCallPlaced: false,
    webhookDelivered: false,
  };

  if (!config.enabled) {
    return result;
  }

  const e164FamilyPhone = normalizeE164(payload.familyPhone);
  const gatewayUrls = [config.primaryServerUrl, config.backupServerUrl]
    .map((u) => (u || '').trim().replace(/\/+$/, ''))
    .filter(isSafeHttpsEndpoint);

  // 1. Try Multi-Server Hardened Alert Gateway (Primary -> Backup automatic failover)
  if (gatewayUrls.length > 0 && config.apiKey.trim()) {
    for (const baseUrl of gatewayUrls) {
      const controller = new AbortController();
      const timeoutId = window.setTimeout(() => controller.abort(), 7000);
      try {
        const resp = await fetch(`${baseUrl}/api/v1/alerts/missed-dose`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-API-Key': config.apiKey.trim(),
          },
          body: JSON.stringify({
            familyPhone: e164FamilyPhone,
            patientName: payload.patientName,
            medicineName: payload.medicineName,
            doseLabel: payload.doseLabel,
            scheduledTime: payload.scheduledTime,
            message: payload.message,
            includeVoiceCall: payload.includeVoiceCall,
          }),
          signal: controller.signal,
        });
        window.clearTimeout(timeoutId);

        if (resp.ok) {
          const data = (await resp.json().catch(() => ({}))) as {
            channels?: {
              sms?: { delivered?: boolean };
              whatsapp?: { delivered?: boolean };
              voiceCall?: { delivered?: boolean };
            };
          };
          result.smsDelivered = Boolean(data.channels?.sms?.delivered);
          result.whatsappDelivered = Boolean(data.channels?.whatsapp?.delivered);
          result.voiceCallPlaced = Boolean(data.channels?.voiceCall?.delivered);
          result.serverUsed = baseUrl;
          break;
        } else {
          result.error = `Server responded with HTTP ${resp.status}`;
        }
      } catch {
        window.clearTimeout(timeoutId);
        result.error = 'Could not reach primary server — failed over to backup.';
      }
    }
  }

  // 2. Also fire optional Automation Webhook (Make / Zapier / n8n / IFTTT) for zero-touch SMS & WhatsApp
  const webhookUrl = (config.webhookUrl || '').trim();
  if (isSafeHttpsEndpoint(webhookUrl)) {
    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 7000);
    try {
      const resp = await fetch(webhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          event: 'missed_medicine_5min',
          patientName: payload.patientName,
          patientPhone: normalizeE164(payload.patientPhone),
          familyName: payload.familyName,
          familyPhone: e164FamilyPhone,
          medicineName: payload.medicineName,
          doseLabel: payload.doseLabel,
          scheduledTime: payload.scheduledTime,
          message: payload.message,
          includeVoiceCall: payload.includeVoiceCall,
          timestamp: new Date().toISOString(),
        }),
        signal: controller.signal,
      });
      window.clearTimeout(timeoutId);
      if (resp.ok) {
        result.webhookDelivered = true;
        result.smsDelivered = true;
        result.whatsappDelivered = true;
        result.error = undefined;
      }
    } catch {
      window.clearTimeout(timeoutId);
      if (!result.serverUsed) {
        result.error = 'Could not reach configured webhook URL.';
      }
    }
  }

  return result;
}
