import React from 'react';
import {
  BellRing,
  CheckCircle2,
  Droplets,
  FastForward,
  MessageCircle,
  MessageSquare,
  PhoneCall,
  Pill,
  ShieldAlert,
  Volume2,
  X,
} from 'lucide-react';
import {
  FamilyContact,
  Language,
  Medicine,
  MissedMedicineAlert,
  PatientProfile,
} from '../types';
import {
  formatDoseLabel,
  LANGUAGE_META,
  MEAL_TIMING_LABELS,
  UI_STRINGS,
} from '../data/translations';
import {
  buildSmsHref,
  buildTelHref,
  buildWhatsAppHref,
} from '../utils/phone';
import { formatCountdown, formatTime12h } from '../utils/time';

interface MedicineAlarmModalProps {
  medicine: Medicine;
  scheduledTime: string;
  profile: PatientProfile;
  primaryFamily: FamilyContact;
  language: Language;
  secondsRemaining: number;
  totalSeconds: number;
  expiredAlert: MissedMedicineAlert | null;
  onLanguageChange: (lang: Language) => void;
  onReplayVoice: (lang?: Language) => void;
  onPressTaken: () => void;
  onFastTestExpiry: () => void;
  onOpenAutoSetup: () => void;
  onMarkAlertChannelOpened: (alertId: string, channel: 'sms' | 'whatsapp') => void;
  onDismiss: () => void;
}

export const MedicineAlarmModal: React.FC<MedicineAlarmModalProps> = ({
  medicine,
  scheduledTime,
  profile,
  primaryFamily,
  language,
  secondsRemaining,
  totalSeconds,
  expiredAlert,
  onLanguageChange,
  onReplayVoice,
  onPressTaken,
  onFastTestExpiry,
  onOpenAutoSetup,
  onMarkAlertChannelOpened,
  onDismiss,
}) => {
  const ui = UI_STRINGS[language];
  const isExpired = Boolean(expiredAlert);
  const progressPct =
    totalSeconds > 0
      ? Math.max(0, Math.min(100, (secondsRemaining / totalSeconds) * 100))
      : 0;

  // Visual count badges (pills or droplets)
  const visualCount =
    medicine.kind === 'syrup'
      ? Math.min(6, Math.max(1, Math.round(medicine.doseAmount / 5)))
      : Math.min(6, Math.max(1, Math.ceil(medicine.doseAmount)));

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-[#082428]/85 p-3 backdrop-blur-md sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label={ui.alarmHeading}
    >
      <div
        className={`relative my-auto w-full max-w-2xl overflow-hidden rounded-[2rem] border-4 bg-white shadow-2xl ${
          isExpired ? 'border-[#DC2626]' : 'border-[#F59E0B]'
        }`}
      >
        {/* Top Alarm Header */}
        <div
          className={`flex flex-wrap items-center justify-between gap-3 px-5 py-4 text-white sm:px-6 ${
            isExpired ? 'bg-[#DC2626]' : 'bg-[#D97706]'
          }`}
        >
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white/20 animate-alarm-glow">
              <BellRing className="h-7 w-7 text-white" />
            </div>
            <div>
              <p className="text-[11px] font-extrabold tracking-widest uppercase opacity-90">
                {formatTime12h(scheduledTime)} • {profile.patientName}
              </p>
              <h2 className="text-xl font-extrabold leading-tight sm:text-2xl">
                {isExpired ? ui.notTakenIn5Min : ui.alarmHeading}
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={onDismiss}
            aria-label="Minimize alarm"
            className="rounded-xl bg-white/15 p-2 text-white transition hover:bg-white/25 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Medicine Image + Exact Quantity & Language Voice Controls */}
        <div className="grid gap-5 p-5 sm:grid-cols-12 sm:items-center sm:p-6">
          {/* Medicine Image */}
          <div className="sm:col-span-5">
            <div className="relative aspect-[4/3] overflow-hidden rounded-3xl border-4 border-[#DCEAEA] bg-[#F4F8F8] shadow-inner">
              <img
                src={medicine.imageUrl}
                alt={medicine.name}
                className="h-full w-full object-cover"
              />
              <span
                className={`absolute top-2.5 left-2.5 inline-flex items-center gap-1 rounded-xl px-2.5 py-1 text-xs font-extrabold text-white shadow-sm ${
                  medicine.kind === 'syrup' ? 'bg-[#0284C7]' : 'bg-[#0D7377]'
                }`}
              >
                {medicine.kind === 'syrup' ? (
                  <Droplets className="h-3.5 w-3.5" />
                ) : (
                  <Pill className="h-3.5 w-3.5" />
                )}
                {medicine.kind === 'syrup' ? 'Syrup' : 'Tablet'}
              </span>
            </div>
          </div>

          {/* Medicine Details & Clear Voice Controls */}
          <div className="space-y-3.5 sm:col-span-7">
            <div>
              <h3 className="text-2xl font-extrabold text-[#12262A] sm:text-3xl">
                {medicine.name}
              </h3>
              <p className="mt-0.5 text-sm font-bold text-[#526D73]">
                {MEAL_TIMING_LABELS[language][medicine.mealTiming]}
                {medicine.notes ? ` • ${medicine.notes}` : ''}
              </p>
            </div>

            {/* Big Visual Quantity Pill / Syrup Badge */}
            <div className="inline-flex flex-wrap items-center gap-3 rounded-2xl border-2 border-[#0D7377]/30 bg-[#E6F4F3] px-4 py-3">
              <div className="flex items-center gap-1.5">
                {Array.from({ length: visualCount }).map((_, idx) => (
                  <span
                    key={idx}
                    className={`flex h-8 w-8 items-center justify-center rounded-full text-white shadow-xs ${
                      medicine.kind === 'syrup' ? 'bg-[#0284C7]' : 'bg-[#0D7377]'
                    }`}
                  >
                    {medicine.kind === 'syrup' ? (
                      <Droplets className="h-4 w-4" />
                    ) : (
                      <Pill className="h-4 w-4" />
                    )}
                  </span>
                ))}
              </div>
              <span className="text-xl font-extrabold text-[#084C52]">
                {formatDoseLabel(medicine.kind, medicine.doseAmount, language)}
              </span>
            </div>

            {/* 3-Language Voice Switcher + Repeat Voice */}
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1 rounded-xl border border-[#CBD9DC] bg-[#F6FAFA] p-1">
                {(['en', 'te', 'hi'] as Language[]).map((lang) => (
                  <button
                    key={lang}
                    type="button"
                    onClick={() => {
                      onLanguageChange(lang);
                      onReplayVoice(lang);
                    }}
                    className={`rounded-lg px-2.5 py-1 text-xs font-extrabold transition cursor-pointer ${
                      language === lang
                        ? 'bg-[#0D7377] text-white'
                        : 'text-[#4B646B] hover:bg-white'
                    }`}
                  >
                    {LANGUAGE_META[lang].nativeLabel}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => onReplayVoice()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#0D7377] px-3.5 py-2 text-xs font-extrabold text-white transition hover:bg-[#084C52] cursor-pointer"
              >
                <Volume2 className="h-4 w-4" />
                <span>{ui.hearAgain}</span>
              </button>
            </div>

            <p className="text-xs font-bold text-[#526D73]">
              Remaining in {medicine.kind === 'syrup' ? 'bottle' : 'sheet'}:{' '}
              <span className="font-extrabold text-[#12262A]">
                {medicine.remainingCount} {medicine.kind === 'syrup' ? 'ml' : 'tablets'}
              </span>{' '}
              →{' '}
              <span className="font-extrabold text-[#16A34A]">
                {Math.max(0, medicine.remainingCount - medicine.doseAmount)}{' '}
                {medicine.kind === 'syrup' ? 'ml' : 'tablets'}
              </span>{' '}
              after pressing Taken
            </p>
          </div>
        </div>

        {/* 5-MINUTE COUNTDOWN & FAMILY SMS + WHATSAPP ESCALATION BOX */}
        <div
          className={`mx-5 mb-4 rounded-2xl border-2 p-4 sm:mx-6 ${
            isExpired
              ? 'border-[#FCA5A5] bg-[#FEF2F2]'
              : 'border-[#FDE68A] bg-[#FFFBEB]'
          }`}
        >
          {!isExpired ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-extrabold text-[#92400E] sm:text-sm">
                  <ShieldAlert className="h-5 w-5 shrink-0 text-[#D97706]" />
                  <span>
                    If not taken in{' '}
                    <span className="font-mono text-base tabular-nums text-[#B45309]">
                      {formatCountdown(secondsRemaining)}
                    </span>
                    , SMS &amp; WhatsApp alert goes to {primaryFamily.name}
                  </span>
                </div>

                {secondsRemaining > 5 && (
                  <button
                    type="button"
                    onClick={onFastTestExpiry}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#D97706]/35 bg-white px-2.5 py-1 text-[11px] font-extrabold text-[#92400E] hover:bg-[#FEF3C7] cursor-pointer"
                  >
                    <FastForward className="h-3.5 w-3.5" />
                    <span>Test 5s Alert</span>
                  </button>
                )}
              </div>

              <div className="mt-2.5 h-2.5 w-full overflow-hidden rounded-full bg-black/10">
                <div
                  className="h-full rounded-full bg-[#D97706] transition-all duration-1000"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
            </>
          ) : (
            <div className="space-y-3">
              <div className="flex items-start gap-2.5">
                <ShieldAlert className="mt-0.5 h-6 w-6 shrink-0 text-[#DC2626]" />
                <div className="flex-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-sm font-extrabold text-[#991B1B]">
                      5 Minutes Passed — Family Alert ({primaryFamily.name})
                    </p>
                    {expiredAlert?.autoStatus === 'sending' && (
                      <span className="rounded-full bg-[#FEF3C7] px-2.5 py-0.5 text-[11px] font-extrabold text-[#92400E]">
                        Auto-Sending SMS &amp; WhatsApp...
                      </span>
                    )}
                    {expiredAlert?.autoStatus === 'sent' && (
                      <span className="rounded-full bg-[#DCFCE7] px-2.5 py-0.5 text-[11px] font-extrabold text-[#166534]">
                        Auto-Sent Successfully (0 Taps)
                      </span>
                    )}
                  </div>
                  <p className="mt-1 rounded-xl bg-white p-2.5 text-xs font-bold text-[#7F1D1D] ring-1 ring-[#FCA5A5]">
                    &ldquo;{expiredAlert?.message}&rdquo;
                  </p>

                  {expiredAlert?.autoStatus === 'sent' && (
                    <div className="mt-2 flex flex-wrap gap-1.5 text-[11px] font-extrabold text-[#166534]">
                      {expiredAlert.autoSmsDelivered && (
                        <span className="rounded-lg bg-[#DCFCE7] px-2 py-1">
                          Auto SMS Sent
                        </span>
                      )}
                      {expiredAlert.autoWhatsappDelivered && (
                        <span className="rounded-lg bg-[#DCFCE7] px-2 py-1">
                          Auto WhatsApp Sent
                        </span>
                      )}
                      {expiredAlert.autoVoiceCallPlaced && (
                        <span className="rounded-lg bg-[#DCFCE7] px-2 py-1">
                          Auto Phone Call Placed
                        </span>
                      )}
                    </div>
                  )}

                  {expiredAlert?.autoStatus === 'not_configured' && (
                    <div className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-white/90 px-3 py-2 text-[11px] font-bold text-[#7F1D1D]">
                      <span>
                        Enable 0-tap automatic SMS, WhatsApp &amp; Phone Call delivery in Alerts &amp; Voice.
                      </span>
                      <button
                        type="button"
                        onClick={onOpenAutoSetup}
                        className="rounded-lg bg-[#0B5D60] px-2.5 py-1 text-[11px] font-extrabold text-white hover:bg-[#084648] cursor-pointer"
                      >
                        Connect Auto-Send
                      </button>
                    </div>
                  )}
                </div>
              </div>

              {/* Backup Direct SMS, WhatsApp & Call Controls */}
              <div className="grid gap-2 sm:grid-cols-3">
                <a
                  href={buildSmsHref(primaryFamily.phone, expiredAlert?.message)}
                  onClick={() =>
                    expiredAlert && onMarkAlertChannelOpened(expiredAlert.id, 'sms')
                  }
                  className="flex items-center justify-center gap-1.5 rounded-xl bg-[#0D7377] px-3 py-3 text-xs font-extrabold text-white shadow-xs hover:bg-[#084C52]"
                >
                  <MessageSquare className="h-4 w-4" />
                  <span>
                    {expiredAlert?.smsOpened ? 'SMS Opened ✓' : 'Send SMS Alert'}
                  </span>
                </a>

                <a
                  href={buildWhatsAppHref(primaryFamily.phone, expiredAlert?.message)}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() =>
                    expiredAlert &&
                    onMarkAlertChannelOpened(expiredAlert.id, 'whatsapp')
                  }
                  className="flex items-center justify-center gap-1.5 rounded-xl bg-[#16A34A] px-3 py-3 text-xs font-extrabold text-white shadow-xs hover:bg-[#15803D]"
                >
                  <MessageCircle className="h-4 w-4" />
                  <span>
                    {expiredAlert?.whatsappOpened
                      ? 'WhatsApp Opened ✓'
                      : 'Send WhatsApp Alert'}
                  </span>
                </a>

                <a
                  href={buildTelHref(primaryFamily.phone)}
                  className="flex items-center justify-center gap-1.5 rounded-xl bg-[#1E293B] px-3 py-3 text-xs font-extrabold text-white shadow-xs hover:bg-[#0F172A]"
                >
                  <PhoneCall className="h-4 w-4" />
                  <span>Call {primaryFamily.name.split(' ')[0]}</span>
                </a>
              </div>
            </div>
          )}
        </div>

        {/* GIANT GREEN TAKEN BUTTON */}
        <div className="border-t border-[#E6EEEE] bg-[#F5FAF8] p-5 sm:px-6">
          <button
            type="button"
            onClick={onPressTaken}
            className="flex w-full items-center justify-center gap-3 rounded-2xl bg-gradient-to-r from-[#15803D] to-[#16A34A] px-6 py-5 text-2xl font-extrabold text-white shadow-lg transition hover:brightness-105 active:scale-[0.98] animate-green-pulse cursor-pointer"
          >
            <CheckCircle2 className="h-9 w-9" />
            <span>{ui.takenButton}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
