import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  MessageCircle,
  MessageSquare,
  RefreshCw,
  ShieldAlert,
  Volume2,
} from 'lucide-react';
import {
  FamilyContact,
  Language,
  Medicine,
  MissedMedicineAlert,
  PatientProfile,
  VoiceSettings,
} from '../types';
import { LANGUAGE_META } from '../data/translations';
import { getVoicesForLanguage } from '../utils/audio';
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
  onUpdateVoiceSettings: (partial: Partial<VoiceSettings>) => void;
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
  onUpdateVoiceSettings,
  onTestVoice,
  onRefillMedicine,
  onMarkAlertChannelOpened,
  onResolveAlert,
}) => {
  const [availableVoices, setAvailableVoices] = useState<SpeechSynthesisVoice[]>(
    () => getVoicesForLanguage(voiceSettings.language)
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

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      {/* LEFT: 5-MIN MISSED MEDICINE ALERTS & REFILL REMINDERS */}
      <div className="space-y-5 lg:col-span-7">
        {/* 5-Minute Missed Medicine Alerts */}
        <section className="card-elevated rounded-[1.75rem] border border-white/80 p-5 sm:p-6">
          <div className="mb-4 flex items-center gap-2.5">
            <ShieldAlert className="h-6 w-6 text-[#DC2626]" />
            <div>
              <h3 className="text-lg font-extrabold text-[#12262A]">
                5-Minute Missed Medicine Alerts ({missedAlerts.length})
              </h3>
              <p className="text-xs font-semibold text-[#526D73]">
                Notifies {primaryFamily.name} ({primaryFamily.phone}) via both SMS &amp; WhatsApp
              </p>
            </div>
          </div>

          {missedAlerts.length === 0 ? (
            <div className="rounded-2xl border border-[#DCEAEA] bg-[#F8FBFB] p-6 text-center">
              <CheckCircle2 className="mx-auto h-8 w-8 text-[#16A34A]" />
              <p className="mt-2 text-sm font-bold text-[#12262A]">
                No missed medicine alerts yet!
              </p>
              <p className="mt-0.5 text-xs font-medium text-[#526D73]">
                If a medicine is not marked Taken within 5 minutes of its scheduled time, the alert appears here ready to send on SMS &amp; WhatsApp.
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
                    <span className="text-sm font-extrabold text-[#12262A]">
                      {alert.medicineName} ({alert.doseLabel})
                    </span>
                    <span className="text-xs font-bold text-[#64748B]">
                      {formatTime12h(alert.scheduledTime)} • Triggered {alert.triggeredAt}
                    </span>
                  </div>
                  <p className="mt-1.5 text-xs font-semibold leading-relaxed text-[#475569]">
                    {alert.message}
                  </p>

                  <div className="mt-3 flex flex-wrap gap-2">
                    <a
                      href={buildSmsHref(primaryFamily.phone, alert.message)}
                      onClick={() => onMarkAlertChannelOpened(alert.id, 'sms')}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#0D7377] px-3 py-2 text-xs font-extrabold text-white hover:bg-[#084C52]"
                    >
                      <MessageSquare className="h-3.5 w-3.5" />
                      <span>{alert.smsOpened ? 'SMS Opened ✓' : 'Send SMS'}</span>
                    </a>

                    <a
                      href={buildWhatsAppHref(primaryFamily.phone, alert.message)}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => onMarkAlertChannelOpened(alert.id, 'whatsapp')}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#16A34A] px-3 py-2 text-xs font-extrabold text-white hover:bg-[#15803D]"
                    >
                      <MessageCircle className="h-3.5 w-3.5" />
                      <span>
                        {alert.whatsappOpened ? 'WhatsApp Opened ✓' : 'Send WhatsApp'}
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
              <h3 className="text-lg font-extrabold text-[#12262A]">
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
                      <h4 className="text-sm font-extrabold text-[#12262A]">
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
                        className="inline-flex items-center gap-1 rounded-xl bg-[#0D7377] px-3 py-1.5 text-xs font-extrabold text-white cursor-pointer"
                      >
                        <RefreshCw className="h-3.5 w-3.5" />
                        <span>Refill</span>
                      </button>
                      <a
                        href={buildSmsHref(primaryFamily.phone, msg)}
                        className="inline-flex items-center gap-1 rounded-xl bg-white px-2.5 py-1.5 text-xs font-extrabold text-[#084C52] ring-1 ring-[#0D7377]/30"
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
            <Volume2 className="h-6 w-6 text-[#0D7377]" />
            <div>
              <h3 className="text-lg font-extrabold text-[#12262A]">
                Clear Voice &amp; Pitch Settings
              </h3>
              <p className="text-xs font-semibold text-[#526D73]">
                English, Telugu (తెలుగు), and Hindi (हिन्दी)
              </p>
            </div>
          </div>

          <div className="space-y-4">
            {/* Active Language */}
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
                        ? 'border-[#0D7377] bg-[#E6F4F3] text-[#084C52]'
                        : 'border-[#DCE6E8] bg-[#F8FBFB] text-[#526D73]'
                    }`}
                  >
                    {LANGUAGE_META[lang].nativeLabel}
                  </button>
                ))}
              </div>
            </div>

            {/* Test All 3 Voices */}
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
                    className="inline-flex items-center justify-center gap-1 rounded-xl bg-[#0D7377] px-2.5 py-2 text-xs font-extrabold text-white hover:bg-[#084C52] cursor-pointer"
                  >
                    <Volume2 className="h-3.5 w-3.5" />
                    <span>{LANGUAGE_META[lang].nativeLabel}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Voice Engine Selector */}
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
                  className="w-full rounded-xl border border-[#CBD9DC] bg-[#F8FBFB] px-3 py-2.5 text-xs font-bold text-[#12262A]"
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

            {/* Pitch Slider */}
            <div>
              <div className="flex justify-between text-xs font-extrabold text-[#334E55]">
                <span>Voice Pitch (Suitable Natural Tone)</span>
                <span className="text-[#0D7377]">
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
                className="mt-1.5 w-full accent-[#0D7377]"
              />
              <div className="flex justify-between text-[10px] font-bold text-[#64748B]">
                <span>Calm Deep (0.85)</span>
                <span>Natural (1.00)</span>
                <span>Bright (1.20)</span>
              </div>
            </div>

            {/* Speed Slider */}
            <div>
              <div className="flex justify-between text-xs font-extrabold text-[#334E55]">
                <span>Speaking Clarity Speed</span>
                <span className="text-[#0D7377]">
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
                className="mt-1.5 w-full accent-[#0D7377]"
              />
              <div className="flex justify-between text-[10px] font-bold text-[#64748B]">
                <span>Slow &amp; Clear</span>
                <span>Natural (0.94x)</span>
                <span>Faster</span>
              </div>
            </div>

            <label className="flex items-center justify-between rounded-2xl border border-[#DCEAEA] bg-[#F8FBFB] p-3.5 cursor-pointer">
              <div>
                <p className="text-sm font-extrabold text-[#12262A]">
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
                className="h-5 w-5 accent-[#0D7377]"
              />
            </label>
          </div>
        </section>
      </div>
    </div>
  );
};
