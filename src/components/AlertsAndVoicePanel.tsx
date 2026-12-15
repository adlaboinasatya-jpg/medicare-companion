import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  Laptop,
  MessageSquare,
  Radio,
  RefreshCw,
  Send,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  Volume2,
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
import { getVoiceModelOptions, VoiceModelOption } from '../utils/audio';
import {
  AutoSmsResult,
  getAndroidBackgroundAlarmStatus,
  isAndroidAutoSmsGranted,
  isRunningInAndroidApp,
  NativeBackgroundAlarmStatus,
  requestAndroidBackgroundPermissions,
  requestAndroidSmsPermission,
} from '../utils/multiServerClient';
import { buildRefillReminderMessage, buildSmsHref } from '../utils/phone';
import { formatTime12h } from '../utils/time';

const ANDROID_APK_DOWNLOAD_URL =
  'https://github.com/adlaboinasatya-jpg/medicare-companion/releases/latest/download/CAREPLUSE.apk';

interface AlertsAndVoicePanelProps {
  profile: PatientProfile;
  primaryFamily: FamilyContact;
  medicines: Medicine[];
  missedAlerts: MissedMedicineAlert[];
  voiceSettings: VoiceSettings;
  autoAlertConfig: AutoAlertConfig;
  onUpdateVoiceSettings: (partial: Partial<VoiceSettings>) => void;
  onUpdateAutoAlertConfig: (partial: Partial<AutoAlertConfig>) => void;
  onTestAutoSend: () => Promise<AutoSmsResult>;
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
  const [voiceModels, setVoiceModels] = useState<VoiceModelOption[]>(() =>
    getVoiceModelOptions('en')
  );
  const [testingAuto, setTestingAuto] = useState(false);
  const [lastTestResult, setLastTestResult] = useState<AutoSmsResult | null>(null);
  const [androidPermissionGranted, setAndroidPermissionGranted] = useState(() =>
    isAndroidAutoSmsGranted()
  );
  const [bgStatus, setBgStatus] = useState<NativeBackgroundAlarmStatus | null>(() =>
    getAndroidBackgroundAlarmStatus()
  );

  const inAndroidApp = isRunningInAndroidApp();
  const isAndroidBrowser =
    typeof navigator !== 'undefined' &&
    /android/i.test(navigator.userAgent) &&
    !inAndroidApp;

  useEffect(() => {
    if (!inAndroidApp) return;
    const refresh = () => {
      setAndroidPermissionGranted(isAndroidAutoSmsGranted());
      setBgStatus(getAndroidBackgroundAlarmStatus());
    };
    refresh();
    const id = window.setInterval(refresh, 3000);
    return () => window.clearInterval(id);
  }, [inAndroidApp]);

  useEffect(() => {
    const sync = () => setVoiceModels(getVoiceModelOptions('en'));
    sync();
    // Re-sync briefly after mount so Android native TTS & mobile/desktop browser voices finish loading
    const t1 = window.setTimeout(sync, 600);
    const t2 = window.setTimeout(sync, 1800);
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.addEventListener?.('voiceschanged', sync);
      return () => {
        window.clearTimeout(t1);
        window.clearTimeout(t2);
        window.speechSynthesis.removeEventListener?.('voiceschanged', sync);
      };
    }
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, []);

  const lowStockMeds = medicines.filter((med) =>
    med.kind === 'syrup'
      ? Math.floor(med.remainingCount / Math.max(1, med.doseAmount)) <=
        med.refillAlertAt
      : med.remainingCount <= med.refillAlertAt
  );

  const handleRunTest = async () => {
    setTestingAuto(true);
    try {
      const res = await onTestAutoSend();
      setLastTestResult(res);
      setAndroidPermissionGranted(isAndroidAutoSmsGranted());
    } finally {
      setTestingAuto(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* ZERO-SETUP AUTOMATIC SMS CARD (ANDROID SIM APP — NO TWILIO, NO SERVERS!) */}
      <section className="card-elevated overflow-hidden rounded-[1.75rem] border border-white/80">
        <div className="relative overflow-hidden bg-gradient-to-br from-[#063B3F] via-[#0B5D60] to-[#0F766E] px-6 py-5 text-white sm:px-7">
          <div className="pointer-events-none absolute -top-10 -right-10 h-44 w-44 rounded-full bg-[#4ADE80]/20 blur-2xl" />
          <div className="relative flex flex-wrap items-center justify-between gap-3">
            <div>
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-0.5 text-[11px] font-extrabold ring-1 ${
                  inAndroidApp && androidPermissionGranted
                    ? 'bg-[#16A34A]/25 text-[#BBF7D0] ring-[#4ADE80]/40'
                    : 'bg-white/15 text-[#99F6E4] ring-white/25'
                }`}
              >
                <Radio
                  className={`h-3 w-3 ${
                    inAndroidApp && androidPermissionGranted
                      ? 'animate-pulse text-[#4ADE80]'
                      : ''
                  }`}
                />
                {inAndroidApp && androidPermissionGranted
                  ? 'Automatic SIM SMS Active (0 Taps)'
                  : 'Automatic 5-Minute SMS Delivery'}
              </span>
              <h2 className="mt-1.5 text-xl font-extrabold sm:text-2xl">
                Automatic SMS to Family Contact (No Twilio or Servers Needed)
              </h2>
              <p className="mt-0.5 text-xs font-medium text-white/80 sm:text-sm">
                Sends a real SMS to {primaryFamily.name} ({primaryFamily.phone}) automatically from the patient&rsquo;s SIM card if medicine is not taken within 5 minutes — without pressing Send.
              </p>
            </div>
          </div>
        </div>

        <div className="space-y-4 p-5 sm:p-6">
          {inAndroidApp ? (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border-2 border-[#BBF7D0] bg-[#F0FDF4] p-4">
                <div className="flex items-center gap-3">
                  <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#16A34A] text-white">
                    <ShieldCheck className="h-6 w-6" />
                  </div>
                  <div>
                    <p className="text-sm font-extrabold text-[#14532D]">
                      {androidPermissionGranted
                        ? 'CAREPLUSE 24/7 Lock-Screen Alarms & Auto SIM SMS Active!'
                        : 'Allow SMS & Alarm Permissions Once for 24/7 Automatic Operation'}
                    </p>
                    <p className="text-xs font-semibold text-[#166534]">
                      {bgStatus
                        ? `${bgStatus.scheduledCount} alarm(s) scheduled with Android AlarmManager — wakes locked phone even when app is closed.`
                        : 'Uses Android AlarmManager + phone SIM card directly.'}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2">
                  {(!androidPermissionGranted ||
                    (bgStatus &&
                      (!bgStatus.exactAlarmAllowed ||
                        !bgStatus.notificationsAllowed ||
                        !bgStatus.batteryUnrestricted))) && (
                    <button
                      type="button"
                      onClick={() => {
                        requestAndroidSmsPermission();
                        requestAndroidBackgroundPermissions();
                      }}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#D97706] px-4 py-2.5 text-xs font-extrabold text-white cursor-pointer"
                    >
                      <span>Enable 24/7 Lock-Screen &amp; Battery</span>
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={testingAuto}
                    onClick={handleRunTest}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#16A34A] px-4 py-2.5 text-xs font-extrabold text-white shadow-xs hover:bg-[#15803D] cursor-pointer"
                  >
                    <Send className="h-3.5 w-3.5" />
                    <span>{testingAuto ? 'Sending...' : 'Send Test Automatic SMS Now'}</span>
                  </button>
                </div>
              </div>
            </div>
          ) : isAndroidBrowser ? (
            <div className="flex flex-col justify-between gap-4 rounded-2xl border-2 border-[#0B5D60]/25 bg-[#F2FAFA] p-5 sm:flex-row sm:items-center">
              <div className="flex items-start gap-3.5">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#0B5D60] text-white shadow-xs">
                  <Smartphone className="h-6 w-6" />
                </div>
                <div>
                  <h3 className="text-base font-extrabold text-[#102427]">
                    Install the CAREPLUSE Android App (APK) for Automatic SIM SMS &amp; Voice
                  </h3>
                  <p className="mt-1 text-xs font-semibold leading-relaxed text-[#4B646B]">
                    Chrome &amp; Safari browsers block websites from sending silent SMS. Install our Android APK on the patient&rsquo;s phone, tap <strong>Allow SMS</strong> once, and 5-minute missed medicine SMS alerts will deliver automatically from the phone&rsquo;s SIM card — <strong>no Twilio, no servers, no pressing Send</strong>.
                  </p>
                </div>
              </div>

              <a
                href={ANDROID_APK_DOWNLOAD_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex shrink-0 items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#15803D] to-[#16A34A] px-5 py-3.5 text-sm font-extrabold text-white shadow-md shadow-[#16A34A]/20 transition hover:brightness-105"
              >
                <Download className="h-4 w-4" />
                <span>Download CAREPLUSE App (APK)</span>
              </a>
            </div>
          ) : (
            <div className="flex flex-col justify-between gap-4 rounded-2xl border border-[#CBE0DF] bg-[#F4FAFA] p-5 sm:flex-row sm:items-center">
              <div className="flex items-start gap-3.5">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#0B5D60] text-white shadow-xs">
                  <Laptop className="h-6 w-6" />
                </div>
                <div>
                  <h3 className="text-base font-extrabold text-[#102427]">
                    CAREPLUSE Web App Active on This Device
                  </h3>
                  <p className="mt-1 text-xs font-semibold leading-relaxed text-[#4B646B]">
                    All voice alarms (English, తెలుగు, हिन्दी), AM/PM schedules, tablet/syrup stock tracking, and refill alerts run directly here on your laptop or iPad. For <strong>automatic SIM-card SMS</strong>, install CAREPLUSE on the patient&rsquo;s Android phone (or connect an optional SMS webhook below).
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                {typeof window !== 'undefined' &&
                  'Notification' in window &&
                  Notification.permission !== 'granted' && (
                    <button
                      type="button"
                      onClick={() => Notification.requestPermission().catch(() => {})}
                      className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-[#0B5D60] px-4 py-2.5 text-xs font-extrabold text-white transition hover:bg-[#084648] cursor-pointer"
                    >
                      <span>Enable Desktop Alerts</span>
                    </button>
                  )}
                <a
                  href={ANDROID_APK_DOWNLOAD_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl border border-[#0B5D60]/30 bg-white px-4 py-2.5 text-xs font-extrabold text-[#0B5D60] transition hover:bg-[#E6F4F3]"
                >
                  <Smartphone className="h-4 w-4" />
                  <span>Android Phone APK</span>
                </a>
              </div>
            </div>
          )}

          {/* Optional Simple SMS Webhook for Laptop / iOS Users */}
          <details className="rounded-2xl border border-[#DCEAEA] bg-[#F8FBFB] p-4">
            <summary className="cursor-pointer text-xs font-extrabold text-[#334E55]">
              Optional: Browser SMS Webhook (Only if using a laptop or iPhone instead of the Android APK)
            </summary>
            <div className="mt-3 flex flex-col gap-2.5 sm:flex-row">
              <input
                type="url"
                value={autoAlertConfig.webhookUrl}
                onChange={(e) =>
                  onUpdateAutoAlertConfig({
                    webhookUrl: e.target.value,
                    enabled: Boolean(e.target.value.trim()),
                  })
                }
                placeholder="https://maker.ifttt.com/trigger/medicare_missed/with/key/..."
                className="flex-1 rounded-xl border border-[#CBD9DC] bg-white px-3.5 py-2.5 text-xs font-bold text-[#102427]"
              />
              <button
                type="button"
                disabled={!autoAlertConfig.webhookUrl.trim() || testingAuto}
                onClick={handleRunTest}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#0B5D60] px-4 py-2.5 text-xs font-extrabold text-white disabled:opacity-45 cursor-pointer"
              >
                <Send className="h-3.5 w-3.5" />
                <span>Test SMS</span>
              </button>
            </div>
          </details>

          {lastTestResult && (
            <div
              className={`rounded-2xl border px-4 py-3 text-xs font-bold ${
                lastTestResult.smsDelivered
                  ? 'border-[#BBF7D0] bg-[#F0FDF4] text-[#166534]'
                  : 'border-[#FCA5A5] bg-[#FEF2F2] text-[#991B1B]'
              }`}
            >
              {lastTestResult.smsDelivered
                ? `Automatic SMS delivered to ${primaryFamily.name} (${primaryFamily.phone})!`
                : lastTestResult.error || 'Could not send automatic SMS.'}
            </div>
          )}
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* LEFT: 5-MIN MISSED MEDICINE SMS ALERTS & REFILL REMINDERS */}
        <div className="space-y-5 lg:col-span-7">
          <section className="card-elevated rounded-[1.75rem] border border-white/80 p-5 sm:p-6">
            <div className="mb-4 flex items-center gap-2.5">
              <ShieldAlert className="h-6 w-6 text-[#DC2626]" />
              <div>
                <h3 className="text-lg font-extrabold text-[#102427]">
                  5-Minute Missed Medicine SMS Log ({missedAlerts.length})
                </h3>
                <p className="text-xs font-semibold text-[#526D73]">
                  Sends SMS to {primaryFamily.name} ({primaryFamily.phone})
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
                  If a medicine is not marked Taken within 5 minutes, the automatic SMS alert is sent and logged here.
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
                      <span className="mt-1.5 inline-flex items-center gap-1 rounded-lg bg-[#DCFCE7] px-2.5 py-0.5 text-[11px] font-extrabold text-[#166534]">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        {alert.autoStatusNote || 'Automatic SMS Sent'}
                      </span>
                    )}

                    <p className="mt-1.5 text-xs font-semibold leading-relaxed text-[#475569]">
                      {alert.message}
                    </p>

                    <div className="mt-3 flex flex-wrap gap-2">
                      {alert.autoStatus !== 'sent' && (
                        <a
                          href={buildSmsHref(primaryFamily.phone, alert.message)}
                          onClick={() => onMarkAlertChannelOpened(alert.id, 'sms')}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-[#0B5D60] px-3 py-2 text-xs font-extrabold text-white hover:bg-[#084648]"
                        >
                          <MessageSquare className="h-3.5 w-3.5" />
                          <span>{alert.smsOpened ? 'SMS Opened' : 'Send SMS'}</span>
                        </a>
                      )}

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

              {voiceSettings.language === 'en' && (
                <div>
                  <label className="mb-1.5 block text-xs font-extrabold text-[#334E55]">
                    English Voice Model (Mobile &amp; Laptop)
                  </label>
                  <select
                    value={voiceSettings.preferredVoiceURI.en ?? ''}
                    onChange={(e) =>
                      onUpdateVoiceSettings({
                        preferredVoiceURI: {
                          ...voiceSettings.preferredVoiceURI,
                          en: e.target.value || undefined,
                        },
                      })
                    }
                    className="w-full rounded-xl border border-[#CBD9DC] bg-[#F8FBFB] px-3 py-2.5 text-xs font-bold text-[#102427] focus:border-[#0B5D60] focus:bg-white focus:outline-none"
                  >
                    <option value="">
                      Auto (Best Natural English Voice • en-IN)
                    </option>
                    {voiceModels.map((model) => (
                      <option key={model.id} value={model.id}>
                        {model.label}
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
