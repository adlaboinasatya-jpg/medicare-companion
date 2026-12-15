import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  KeyRound,
  MessageCircle,
  MessageSquare,
  PhoneCall,
  Radio,
  RefreshCw,
  Send,
  Server,
  ShieldAlert,
  Volume2,
  Webhook,
} from 'lucide-react';
import {
  AutoAlertConfig,
  FamilyContact,
  Language,
  Medicine,
  MissedMedicineAlert,
  PatientProfile,
  VoiceSettings,
} from '../types';
import { LANGUAGE_META } from '../data/translations';
import { getVoicesForLanguage } from '../utils/audio';
import { AutoDispatchResult } from '../utils/multiServerClient';
import {
  buildRefillReminderMessage,
  buildSmsHref,
  buildWhatsAppHref,
} from '../utils/phone';
import { formatTime12h } from '../utils/time';

interface AlertsAndVoicePanelProps {
  profile: PatientProfile;
  primaryFamily: FamilyContact;
  medicines: Medicine[];
  missedAlerts: MissedMedicineAlert[];
  voiceSettings: VoiceSettings;
  autoAlertConfig: AutoAlertConfig;
  onUpdateVoiceSettings: (partial: Partial<VoiceSettings>) => void;
  onUpdateAutoAlertConfig: (partial: Partial<AutoAlertConfig>) => void;
  onTestAutoSend: () => Promise<AutoDispatchResult>;
  onTestVoice: (lang: Language) => void;
  onRefillMedicine: (medicineId: string) => void;
  onMarkAlertChannelOpened: (alertId: string, channel: 'sms' | 'whatsapp') => void;
  onResolveAlert: (alertId: string) => void;
}

export const AlertsAndVoicePanel: React.FC<AlertsAndVoicePanelProps> = ({
  profile,
  primaryFamily,
  medicines,
  missedAlerts,
  voiceSettings,
  autoAlertConfig,
  onUpdateVoiceSettings,
  onUpdateAutoAlertConfig,
  onTestAutoSend,
  onTestVoice,
  onRefillMedicine,
  onMarkAlertChannelOpened,
  onResolveAlert,
}) => {
  const [availableVoices, setAvailableVoices] = useState<SpeechSynthesisVoice[]>(
    () => getVoicesForLanguage(voiceSettings.language)
  );
  const [testingAuto, setTestingAuto] = useState(false);
  const [lastTestResult, setLastTestResult] = useState<AutoDispatchResult | null>(
    null
  );

  useEffect(() => {
    const sync = () =>
      setAvailableVoices(getVoicesForLanguage(voiceSettings.language));
    sync();
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.addEventListener?.('voiceschanged', sync);
      return () =>
        window.speechSynthesis.removeEventListener?.('voiceschanged', sync);
    }
  }, [voiceSettings.language]);

  const lowStockMeds = medicines.filter((med) =>
    med.kind === 'syrup'
      ? Math.floor(med.remainingCount / Math.max(1, med.doseAmount)) <=
        med.refillAlertAt
      : med.remainingCount <= med.refillAlertAt
  );

  const hasEndpoint = Boolean(
    (autoAlertConfig.primaryServerUrl.trim() && autoAlertConfig.apiKey.trim()) ||
      autoAlertConfig.webhookUrl.trim()
  );

  const handleRunTest = async () => {
    setTestingAuto(true);
    try {
      const res = await onTestAutoSend();
      setLastTestResult(res);
    } finally {
      setTestingAuto(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* ZERO-TOUCH AUTOMATIC SMS, WHATSAPP & PHONE CALL GATEWAY */}
      <section className="card-elevated overflow-hidden rounded-[1.75rem] border border-white/80">
        <div className="relative overflow-hidden bg-gradient-to-br from-[#063B3F] via-[#0B5D60] to-[#0F766E] px-6 py-5 text-white sm:px-7">
          <div className="pointer-events-none absolute -top-10 -right-10 h-44 w-44 rounded-full bg-[#4ADE80]/20 blur-2xl" />
          <div className="relative flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-0.5 text-[11px] font-extrabold ring-1 ${
                    autoAlertConfig.enabled && hasEndpoint
                      ? 'bg-[#16A34A]/25 text-[#BBF7D0] ring-[#4ADE80]/40'
                      : 'bg-white/15 text-[#99F6E4] ring-white/25'
                  }`}
                >
                  <Radio
                    className={`h-3 w-3 ${
                      autoAlertConfig.enabled && hasEndpoint
                        ? 'animate-pulse text-[#4ADE80]'
                        : ''
                    }`}
                  />
                  {autoAlertConfig.enabled && hasEndpoint
                    ? '0-Tap Auto-Send Active'
                    : 'Connect for 0-Tap Automatic Sending'}
                </span>
              </div>
              <h2 className="mt-1.5 text-xl font-extrabold sm:text-2xl">
                Automatic SMS, WhatsApp &amp; Phone Call Gateway
              </h2>
              <p className="mt-0.5 text-xs font-medium text-white/80 sm:text-sm">
                Sends missed-medicine SMS, WhatsApp &amp; Phone Call to {primaryFamily.name} ({primaryFamily.phone}) automatically at 5 minutes — without the patient pressing Send.
              </p>
            </div>

            <label className="inline-flex items-center gap-2.5 rounded-2xl bg-white/15 px-4 py-2.5 text-xs font-extrabold text-white ring-1 ring-white/25 cursor-pointer sm:text-sm">
              <input
                type="checkbox"
                checked={autoAlertConfig.enabled}
                onChange={(e) =>
                  onUpdateAutoAlertConfig({ enabled: e.target.checked })
                }
                className="h-4 w-4 accent-[#4ADE80]"
              />
              <span>Enable Auto-Send</span>
            </label>
          </div>
        </div>

        <div className="space-y-5 p-5 sm:p-6">
          <div className="grid gap-5 lg:grid-cols-2">
            {/* Option 1: Multi-Server Hardened Alert Gateway */}
            <div className="space-y-3 rounded-2xl border border-[#DCEAEA] bg-[#F7FBFB] p-4">
              <div className="flex items-center gap-2">
                <Server className="h-4 w-4 text-[#0B5D60]" />
                <h3 className="text-sm font-extrabold text-[#102427]">
                  Option A: Multi-Server Alert Gateway (Twilio SMS + WhatsApp + Call)
                </h3>
              </div>

              <div>
                <label className="mb-1 block text-xs font-extrabold text-[#334E55]">
                  Primary Server URL (HTTPS)
                </label>
                <input
                  type="url"
                  value={autoAlertConfig.primaryServerUrl}
                  onChange={(e) =>
                    onUpdateAutoAlertConfig({ primaryServerUrl: e.target.value })
                  }
                  placeholder="https://medicare-primary.onrender.com"
                  className="w-full rounded-xl border border-[#CBD9DC] bg-white px-3.5 py-2.5 text-xs font-bold text-[#102427] sm:text-sm"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-extrabold text-[#334E55]">
                  Backup Failover Server URL (Optional, for zero downtime)
                </label>
                <input
                  type="url"
                  value={autoAlertConfig.backupServerUrl}
                  onChange={(e) =>
                    onUpdateAutoAlertConfig({ backupServerUrl: e.target.value })
                  }
                  placeholder="https://medicare-backup.up.railway.app"
                  className="w-full rounded-xl border border-[#CBD9DC] bg-white px-3.5 py-2.5 text-xs font-bold text-[#102427] sm:text-sm"
                />
              </div>

              <div>
                <label className="mb-1 flex items-center gap-1 text-xs font-extrabold text-[#334E55]">
                  <KeyRound className="h-3.5 w-3.5 text-[#0B5D60]" />
                  <span>Gateway API Key (Stored Only on This Device)</span>
                </label>
                <input
                  type="password"
                  value={autoAlertConfig.apiKey}
                  onChange={(e) =>
                    onUpdateAutoAlertConfig({ apiKey: e.target.value })
                  }
                  placeholder="Paste your 64-char ALERT_API_KEY"
                  className="w-full rounded-xl border border-[#CBD9DC] bg-white px-3.5 py-2.5 text-xs font-bold text-[#102427] sm:text-sm"
                />
              </div>
            </div>

            {/* Option 2: Direct Automation Webhook (Make / Zapier / n8n) */}
            <div className="flex flex-col justify-between space-y-3 rounded-2xl border border-[#DCEAEA] bg-[#F7FBFB] p-4">
              <div className="space-y-3">
                <div className="flex items-center gap-2">
                  <Webhook className="h-4 w-4 text-[#0B5D60]" />
                  <h3 className="text-sm font-extrabold text-[#102427]">
                    Option B: Automation Webhook (n8n / Make / Zapier)
                  </h3>
                </div>
                <p className="text-xs font-medium text-[#526D73]">
                  Connect any webhook that routes directly to SMS, WhatsApp, and Phone Call APIs. When 5 minutes pass, MediCare POSTs the missed medicine JSON automatically.
                </p>

                <div>
                  <label className="mb-1 block text-xs font-extrabold text-[#334E55]">
                    Webhook URL (HTTPS)
                  </label>
                  <input
                    type="url"
                    value={autoAlertConfig.webhookUrl}
                    onChange={(e) =>
                      onUpdateAutoAlertConfig({ webhookUrl: e.target.value })
                    }
                    placeholder="https://hook.eu2.make.com/your-webhook-id"
                    className="w-full rounded-xl border border-[#CBD9DC] bg-white px-3.5 py-2.5 text-xs font-bold text-[#102427] sm:text-sm"
                  />
                </div>
              </div>

              <label className="flex items-center justify-between rounded-xl border border-[#DCEAEA] bg-white p-3 cursor-pointer">
                <div className="flex items-center gap-2">
                  <PhoneCall className="h-4 w-4 text-[#16A34A]" />
                  <span className="text-xs font-extrabold text-[#102427]">
                    Also place automatic Phone Call to {primaryFamily.name}
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={autoAlertConfig.autoPlaceVoiceCall}
                  onChange={(e) =>
                    onUpdateAutoAlertConfig({
                      autoPlaceVoiceCall: e.target.checked,
                    })
                  }
                  className="h-4 w-4 accent-[#0B5D60]"
                />
              </label>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[#F2F8F8] px-4 py-3">
            <p className="text-xs font-semibold text-[#4B646B]">
              Note: Mobile browsers restrict silent background SMS/WhatsApp without a connected cloud gateway. Connecting Option A or B enables 100% automatic zero-tap delivery.
            </p>
            <button
              type="button"
              disabled={!autoAlertConfig.enabled || !hasEndpoint || testingAuto}
              onClick={handleRunTest}
              className="inline-flex items-center gap-2 rounded-xl bg-[#0B5D60] px-4 py-2.5 text-xs font-extrabold text-white shadow-xs transition hover:bg-[#084648] disabled:opacity-45 cursor-pointer"
            >
              <Send className="h-3.5 w-3.5" />
              <span>{testingAuto ? 'Sending Test...' : 'Send Test Auto-Alert Now'}</span>
            </button>
          </div>

          {lastTestResult && (
            <div
              className={`rounded-2xl border px-4 py-3 text-xs font-bold ${
                lastTestResult.smsDelivered ||
                lastTestResult.whatsappDelivered ||
                lastTestResult.webhookDelivered
                  ? 'border-[#BBF7D0] bg-[#F0FDF4] text-[#166534]'
                  : 'border-[#FCA5A5] bg-[#FEF2F2] text-[#991B1B]'
              }`}
            >
              {lastTestResult.smsDelivered ||
              lastTestResult.whatsappDelivered ||
              lastTestResult.webhookDelivered
                ? `Delivered automatically! SMS: ${
                    lastTestResult.smsDelivered ? 'Sent' : 'No'
                  } • WhatsApp: ${
                    lastTestResult.whatsappDelivered ? 'Sent' : 'No'
                  } • Phone Call: ${
                    lastTestResult.voiceCallPlaced ? 'Placed' : 'Off'
                  }`
                : lastTestResult.error ||
                  'Could not deliver test alert. Verify your HTTPS server/webhook URL and API key.'}
            </div>
          )}
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* LEFT: 5-MIN MISSED MEDICINE ALERTS & REFILL REMINDERS */}
        <div className="space-y-5 lg:col-span-7">
          {/* 5-Minute Missed Medicine Alerts */}
          <section className="card-elevated rounded-[1.75rem] border border-white/80 p-5 sm:p-6">
            <div className="mb-4 flex items-center gap-2.5">
              <ShieldAlert className="h-6 w-6 text-[#DC2626]" />
              <div>
                <h3 className="text-lg font-extrabold text-[#102427]">
                  5-Minute Missed Medicine Alerts ({missedAlerts.length})
                </h3>
                <p className="text-xs font-semibold text-[#526D73]">
                  Notifies {primaryFamily.name} ({primaryFamily.phone}) via SMS &amp; WhatsApp
                </p>
              </div>
            </div>

            {missedAlerts.length === 0 ? (
              <div className="rounded-2xl border border-[#DCEAEA] bg-[#F8FBFB] p-6 text-center">
                <CheckCircle2 className="mx-auto h-8 w-8 text-[#16A34A]" />
                <p className="mt-2 text-sm font-bold text-[#102427]">
                  No missed medicine alerts yet!
                </p>
                <p className="mt-0.5 text-xs font-medium text-[#526D73]">
                  If a medicine is not marked Taken within 5 minutes of its scheduled time, the alert is sent automatically and logged here.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {missedAlerts.map((alert) => (
                  <div
                    key={alert.id}
                    className={`rounded-2xl border p-4 ${
                      alert.resolved
                        ? 'border-[#BBF7D0] bg-[#F0FDF4]'
                        : 'border-[#FCA5A5] bg-[#FEF2F2]'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-sm font-extrabold text-[#102427]">
                        {alert.medicineName} ({alert.doseLabel})
                      </span>
                      <span className="text-xs font-bold tabular-nums text-[#64748B]">
                        {formatTime12h(alert.scheduledTime)} • {alert.triggeredAt}
                      </span>
                    </div>

                    {alert.autoStatus === 'sent' && (
                      <div className="mt-1.5 flex flex-wrap gap-1.5 text-[11px] font-extrabold text-[#166534]">
                        {alert.autoSmsDelivered && (
                          <span className="rounded-lg bg-[#DCFCE7] px-2 py-0.5">
                            Auto SMS Sent
                          </span>
                        )}
                        {alert.autoWhatsappDelivered && (
                          <span className="rounded-lg bg-[#DCFCE7] px-2 py-0.5">
                            Auto WhatsApp Sent
                          </span>
                        )}
                        {alert.autoVoiceCallPlaced && (
                          <span className="rounded-lg bg-[#DCFCE7] px-2 py-0.5">
                            Auto Phone Call Placed
                          </span>
                        )}
                      </div>
                    )}

                    <p className="mt-1.5 text-xs font-semibold leading-relaxed text-[#475569]">
                      {alert.message}
                    </p>

                    <div className="mt-3 flex flex-wrap gap-2">
                      <a
                        href={buildSmsHref(primaryFamily.phone, alert.message)}
                        onClick={() => onMarkAlertChannelOpened(alert.id, 'sms')}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[#0B5D60] px-3 py-2 text-xs font-extrabold text-white hover:bg-[#084648]"
                      >
                        <MessageSquare className="h-3.5 w-3.5" />
                        <span>{alert.smsOpened ? 'SMS Opened' : 'Send SMS'}</span>
                      </a>

                      <a
                        href={buildWhatsAppHref(primaryFamily.phone, alert.message)}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() =>
                          onMarkAlertChannelOpened(alert.id, 'whatsapp')
                        }
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[#16A34A] px-3 py-2 text-xs font-extrabold text-white hover:bg-[#15803D]"
                      >
                        <MessageCircle className="h-3.5 w-3.5" />
                        <span>
                          {alert.whatsappOpened
                            ? 'WhatsApp Opened'
                            : 'Send WhatsApp'}
                        </span>
                      </a>

                      {!alert.resolved && (
                        <button
                          type="button"
                          onClick={() => onResolveAlert(alert.id)}
                          className="inline-flex items-center gap-1 rounded-xl border border-[#CBD9DC] bg-white px-3 py-2 text-xs font-bold text-[#334E55] hover:bg-[#F1F5F9] cursor-pointer"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5 text-[#16A34A]" />
                          <span>Mark Resolved</span>
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Refill Reminders (Before Last 5 Tablets / Doses) */}
          <section className="card-elevated rounded-[1.75rem] border border-white/80 p-5 sm:p-6">
            <div className="mb-4 flex items-center gap-2.5">
              <AlertTriangle className="h-6 w-6 text-[#D97706]" />
              <div>
                <h3 className="text-lg font-extrabold text-[#102427]">
                  Low-Stock Refill Reminders (≤ 5 Left)
                </h3>
                <p className="text-xs font-semibold text-[#526D73]">
                  Automatic reminder before completing the full tablet sheet or syrup bottle
                </p>
              </div>
            </div>

            {lowStockMeds.length === 0 ? (
              <p className="rounded-2xl bg-[#F8FBFB] p-4 text-center text-xs font-bold text-[#526D73]">
                All registered medicines have more than 5 tablets/doses left.
              </p>
            ) : (
              <div className="space-y-3">
                {lowStockMeds.map((med) => {
                  const msg = buildRefillReminderMessage({
                    patientName: profile.patientName,
                    medicineName: med.name,
                    kind: med.kind,
                    remainingCount: med.remainingCount,
                    sheetTotalCount: med.sheetTotalCount,
                    doseAmount: med.doseAmount,
                  });
                  return (
                    <div
                      key={med.id}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#FDE68A] bg-[#FFFBEB] p-4"
                    >
                      <div>
                        <h4 className="text-sm font-extrabold text-[#102427]">
                          {med.name}
                        </h4>
                        <p className="text-xs font-bold text-[#B45309]">
                          {med.kind === 'syrup'
                            ? `${med.remainingCount} ml left (of ${med.sheetTotalCount} ml bottle)`
                            : `${med.remainingCount} tablets left (of ${med.sheetTotalCount} tablet sheet)`}
                        </p>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        <button
                          type="button"
                          onClick={() => onRefillMedicine(med.id)}
                          className="inline-flex items-center gap-1 rounded-xl bg-[#0B5D60] px-3 py-1.5 text-xs font-extrabold text-white cursor-pointer"
                        >
                          <RefreshCw className="h-3.5 w-3.5" />
                          <span>Refill</span>
                        </button>
                        <a
                          href={buildSmsHref(primaryFamily.phone, msg)}
                          className="inline-flex items-center gap-1 rounded-xl bg-white px-2.5 py-1.5 text-xs font-extrabold text-[#084C52] ring-1 ring-[#0B5D60]/30"
                        >
                          SMS
                        </a>
                        <a
                          href={buildWhatsAppHref(primaryFamily.phone, msg)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 rounded-xl bg-[#16A34A] px-2.5 py-1.5 text-xs font-extrabold text-white"
                        >
                          WhatsApp
                        </a>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>

        {/* RIGHT: CLEAR MULTILINGUAL VOICE & PITCH TUNER */}
        <div className="lg:col-span-5">
          <section className="card-elevated rounded-[1.75rem] border border-white/80 p-5 sm:p-6">
            <div className="mb-4 flex items-center gap-2.5">
              <Volume2 className="h-6 w-6 text-[#0B5D60]" />
              <div>
                <h3 className="text-lg font-extrabold text-[#102427]">
                  Clear Voice &amp; Pitch Settings
                </h3>
                <p className="text-xs font-semibold text-[#526D73]">
                  English, Telugu (తెలుగు), and Hindi (हिन्दी)
                </p>
              </div>
            </div>

            <div className="space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-extrabold text-[#334E55]">
                  Alarm Voice Language
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {(['en', 'te', 'hi'] as Language[]).map((lang) => (
                    <button
                      key={lang}
                      type="button"
                      onClick={() => onUpdateVoiceSettings({ language: lang })}
                      className={`rounded-xl border-2 py-2.5 text-xs font-extrabold transition cursor-pointer sm:text-sm ${
                        voiceSettings.language === lang
                          ? 'border-[#0B5D60] bg-[#E6F4F3] text-[#084C52]'
                          : 'border-[#DCE6E8] bg-[#F8FBFB] text-[#526D73]'
                      }`}
                    >
                      {LANGUAGE_META[lang].nativeLabel}
                    </button>
                  ))}
                </div>
              </div>

              <div className="rounded-2xl border border-[#DCEAEA] bg-[#F6FAFA] p-3.5">
                <p className="mb-2 text-xs font-extrabold text-[#084C52]">
                  Test Clear Voice Announcement
                </p>
                <div className="grid grid-cols-3 gap-2">
                  {(['en', 'te', 'hi'] as Language[]).map((lang) => (
                    <button
                      key={lang}
                      type="button"
                      onClick={() => onTestVoice(lang)}
                      className="inline-flex items-center justify-center gap-1 rounded-xl bg-[#0B5D60] px-2.5 py-2 text-xs font-extrabold text-white hover:bg-[#084648] cursor-pointer"
                    >
                      <Volume2 className="h-3.5 w-3.5" />
                      <span>{LANGUAGE_META[lang].nativeLabel}</span>
                    </button>
                  ))}
                </div>
              </div>

              {availableVoices.length > 0 && (
                <div>
                  <label className="mb-1.5 block text-xs font-extrabold text-[#334E55]">
                    Voice Model (Best Natural Voice Auto-Selected)
                  </label>
                  <select
                    value={
                      voiceSettings.preferredVoiceURI[voiceSettings.language] ?? ''
                    }
                    onChange={(e) =>
                      onUpdateVoiceSettings({
                        preferredVoiceURI: {
                          ...voiceSettings.preferredVoiceURI,
                          [voiceSettings.language]: e.target.value || undefined,
                        },
                      })
                    }
                    className="w-full rounded-xl border border-[#CBD9DC] bg-[#F8FBFB] px-3 py-2.5 text-xs font-bold text-[#102427]"
                  >
                    <option value="">
                      Auto (Clearest {LANGUAGE_META[voiceSettings.language].label} Voice)
                    </option>
                    {availableVoices.map((v) => (
                      <option key={v.voiceURI} value={v.voiceURI}>
                        {v.name} ({v.lang})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <div className="flex justify-between text-xs font-extrabold text-[#334E55]">
                  <span>Voice Pitch (Suitable Natural Tone)</span>
                  <span className="tabular-nums text-[#0B5D60]">
                    {voiceSettings.pitch.toFixed(2)}
                  </span>
                </div>
                <input
                  type="range"
                  min={0.85}
                  max={1.2}
                  step={0.05}
                  value={voiceSettings.pitch}
                  onChange={(e) =>
                    onUpdateVoiceSettings({ pitch: Number(e.target.value) })
                  }
                  className="mt-1.5 w-full accent-[#0B5D60]"
                />
                <div className="flex justify-between text-[10px] font-bold text-[#64748B]">
                  <span>Calm Deep (0.85)</span>
                  <span>Natural (1.00)</span>
                  <span>Bright (1.20)</span>
                </div>
              </div>

              <div>
                <div className="flex justify-between text-xs font-extrabold text-[#334E55]">
                  <span>Speaking Clarity Speed</span>
                  <span className="tabular-nums text-[#0B5D60]">
                    {voiceSettings.rate.toFixed(2)}x
                  </span>
                </div>
                <input
                  type="range"
                  min={0.8}
                  max={1.1}
                  step={0.02}
                  value={voiceSettings.rate}
                  onChange={(e) =>
                    onUpdateVoiceSettings({ rate: Number(e.target.value) })
                  }
                  className="mt-1.5 w-full accent-[#0B5D60]"
                />
                <div className="flex justify-between text-[10px] font-bold text-[#64748B]">
                  <span>Slow &amp; Clear</span>
                  <span>Natural (0.94x)</span>
                  <span>Faster</span>
                </div>
              </div>

              <label className="flex items-center justify-between rounded-2xl border border-[#DCEAEA] bg-[#F8FBFB] p-3.5 cursor-pointer">
                <div>
                  <p className="text-sm font-extrabold text-[#102427]">
                    Auto-Speak When Alarm Rings
                  </p>
                  <p className="text-xs font-medium text-[#526D73]">
                    Announces tablet/syrup name &amp; exact quantity aloud
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={voiceSettings.autoSpeak}
                  onChange={(e) =>
                    onUpdateVoiceSettings({ autoSpeak: e.target.checked })
                  }
                  className="h-5 w-5 accent-[#0B5D60]"
                />
              </label>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};
