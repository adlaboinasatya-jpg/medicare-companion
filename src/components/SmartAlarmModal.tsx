import React from 'react';
import {
  BellRing,
  CheckCircle2,
  Clock,
  FastForward,
  Mic,
  Moon,
  PhoneCall,
  ShieldAlert,
  Sun,
  Sunrise,
  Volume2,
  X,
} from 'lucide-react';
import { AppSettings, DoseRecord, Medicine } from '../types';
import { TRANSLATIONS } from '../data/translations';
import { formatCountdown, formatTime12h } from '../utils/time';
import { buildTelHref } from '../utils/phone';
import { PillVisualCount } from './PillVisualCount';

interface SmartAlarmModalProps {
  dose: DoseRecord;
  medicine: Medicine;
  settings: AppSettings;
  secondsRemaining: number;
  totalGraceSeconds: number;
  graceExpired: boolean;
  isListening: boolean;
  onConfirm: () => void;
  onSnooze: () => void;
  onCallFamily: (skipDialTrigger?: boolean) => void;
  onReplayVoice: () => void;
  onStartVoice: () => void;
  onFastForwardGrace: () => void;
  onDismissWithoutConfirm: () => void;
}

export const SmartAlarmModal: React.FC<SmartAlarmModalProps> = ({
  dose,
  medicine,
  settings,
  secondsRemaining,
  totalGraceSeconds,
  graceExpired,
  isListening,
  onConfirm,
  onSnooze,
  onCallFamily,
  onReplayVoice,
  onStartVoice,
  onFastForwardGrace,
  onDismissWithoutConfirm,
}) => {
  const t = TRANSLATIONS[settings.language];
  const progressPct =
    totalGraceSeconds > 0
      ? Math.max(0, Math.min(100, (secondsRemaining / totalGraceSeconds) * 100))
      : 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/80 p-3 backdrop-blur-md sm:p-6 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label={t.alarmTitle}
    >
      <div className="relative my-auto w-full max-w-3xl overflow-hidden rounded-[2rem] border-4 border-[#F59E0B] bg-white shadow-2xl">
        {/* Pulsing Alarm Top Banner */}
        <div
          className={`flex flex-wrap items-center justify-between gap-3 px-6 py-4 text-white ${
            graceExpired ? 'bg-[#DC2626]' : 'bg-[#D97706]'
          }`}
        >
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/20 animate-alarm-pulse">
              <BellRing className="h-7 w-7 text-white" />
            </div>
            <div>
              <p className="text-xs font-extrabold tracking-widest uppercase opacity-90">
                Smart Medicine Alarm
              </p>
              <h2 className="text-2xl font-extrabold leading-tight sm:text-3xl">
                {t.alarmTitle}
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex items-center gap-2 rounded-2xl bg-black/20 px-4 py-2 text-lg font-extrabold">
              {dose.slot === 'morning' && <Sunrise className="h-5 w-5" />}
              {dose.slot === 'afternoon' && <Sun className="h-5 w-5" />}
              {dose.slot === 'night' && <Moon className="h-5 w-5" />}
              <span>
                {t.slotLabels[dose.slot]} • {formatTime12h(dose.scheduledTime)}
              </span>
            </div>
            <button
              type="button"
              onClick={onDismissWithoutConfirm}
              aria-label="Minimize alarm"
              className="rounded-xl bg-white/15 p-2 text-white transition hover:bg-white/25 cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="grid gap-6 p-6 md:grid-cols-12 md:items-center sm:p-8">
          {/* Huge Medicine Photograph */}
          <div className="md:col-span-6">
            <div className="relative overflow-hidden rounded-3xl border-4 border-[#E6DFD3] bg-[#F7F4EE] aspect-[4/3] shadow-inner">
              <img
                src={medicine.imageUrl}
                alt={medicine.name}
                className="h-full w-full object-cover"
              />
              <div className="absolute top-3 left-3 rounded-xl bg-[#0D7377] px-3 py-1.5 text-xs font-extrabold text-white shadow-sm">
                Visual Recognition Photo
              </div>
              <div className="absolute right-3 bottom-3 left-3 rounded-xl bg-black/70 px-3 py-2 text-center text-sm font-bold text-white backdrop-blur-xs">
                {medicine.visualCue}
              </div>
            </div>
          </div>

          {/* Right Panel: Pill Count, Spoken Voice, Stock Preview */}
          <div className="space-y-4 md:col-span-6">
            <div>
              <h3 className="text-3xl font-extrabold text-[#1C252C]">
                {medicine.name}
              </h3>
              <p className="text-base font-semibold text-[#5B6B76]">
                {medicine.purpose}
              </p>
            </div>

            <PillVisualCount
              quantity={medicine.doseQuantity}
              unit={medicine.doseUnit}
              label={t.tabletsLabel(medicine.doseQuantity, medicine.doseUnit)}
              size="lg"
            />

            <div className="rounded-2xl border border-[#D8E5E4] bg-[#F2FAF9] p-4">
              <p className="text-lg font-bold leading-snug text-[#084C52]">
                &ldquo;{medicine.instruction[settings.language]}&rdquo;
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={onReplayVoice}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#0D7377] px-4 py-2 text-sm font-extrabold text-white transition hover:bg-[#084C52] cursor-pointer"
                >
                  <Volume2 className="h-4 w-4" />
                  <span>{t.replayVoice}</span>
                </button>
                <button
                  type="button"
                  onClick={onStartVoice}
                  className={`inline-flex items-center gap-2 rounded-xl border-2 px-4 py-2 text-sm font-extrabold transition cursor-pointer ${
                    isListening
                      ? 'border-[#DC2626] bg-[#FEE2E2] text-[#B91C1C]'
                      : 'border-[#0D7377]/30 bg-white text-[#084C52] hover:bg-[#E6F4F3]'
                  }`}
                >
                  <Mic className="h-4 w-4" />
                  <span>
                    {isListening ? 'Listening...' : 'Say "Medicine Taken"'}
                  </span>
                </button>
              </div>
            </div>

            <p className="text-sm font-semibold text-[#5B6B76]">
              Stock will update after confirmation:{' '}
              <span className="font-extrabold text-[#1C252C]">
                {medicine.remainingStock} →{' '}
                {Math.max(0, medicine.remainingStock - medicine.doseQuantity)}{' '}
                {medicine.doseUnit}s
              </span>
            </p>
          </div>
        </div>

        {/* Feature 4: Live Grace-Period Family Escalation Bar */}
        <div
          className={`mx-6 mb-5 rounded-2xl border p-4 sm:mx-8 ${
            graceExpired
              ? 'border-[#FCA5A5] bg-[#FEF2F2]'
              : 'border-[#FDE68A] bg-[#FFFBEB]'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <ShieldAlert
                className={`h-5 w-5 shrink-0 ${
                  graceExpired ? 'text-[#DC2626]' : 'text-[#D97706]'
                }`}
              />
              <p
                className={`text-sm font-extrabold ${
                  graceExpired ? 'text-[#991B1B]' : 'text-[#92400E]'
                }`}
              >
                {graceExpired
                  ? `Family Alert Sent to ${settings.caregiverName} (${settings.caregiverRelation}) — No confirmation received in grace window!`
                  : t.graceCountdownNote(
                      `${settings.caregiverName} (${settings.caregiverRelation})`,
                      formatCountdown(secondsRemaining)
                    )}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <a
                href={buildTelHref(settings.caregiverPhone)}
                onClick={() => onCallFamily(true)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#0D7377] px-3 py-1.5 text-xs font-extrabold text-white transition hover:bg-[#084C52]"
              >
                <PhoneCall className="h-3.5 w-3.5" />
                <span>
                  Call {settings.caregiverName.split(' ')[0]} ({settings.caregiverPhone})
                </span>
              </a>
              {!graceExpired && secondsRemaining > 3 && (
                <button
                  type="button"
                  onClick={onFastForwardGrace}
                  className="inline-flex items-center gap-1 rounded-xl border border-[#D97706]/35 bg-white px-3 py-1 text-xs font-extrabold text-[#92400E] transition hover:bg-[#FEF3C7] cursor-pointer"
                >
                  <FastForward className="h-3.5 w-3.5" />
                  <span>Fast-Forward to 3s</span>
                </button>
              )}
            </div>
          </div>

          <div className="mt-2.5 h-2.5 w-full overflow-hidden rounded-full bg-black/10">
            <div
              className={`h-full rounded-full transition-all duration-1000 ${
                graceExpired ? 'bg-[#DC2626]' : 'bg-[#D97706]'
              }`}
              style={{ width: `${graceExpired ? 100 : progressPct}%` }}
            />
          </div>
          {graceExpired && (
            <p className="mt-2 text-xs font-medium text-[#7F1D1D]">
              Note: No confirmation does not automatically mean the medicine was
              missed — the phone may be unattended. You can still confirm below!
            </p>
          )}
        </div>

        {/* Giant Accessible Confirmation Actions */}
        <div className="grid gap-3 border-t border-[#ECE7DD] bg-[#FAF8F4] p-6 sm:grid-cols-2 sm:px-8">
          <button
            type="button"
            onClick={onConfirm}
            className="flex items-center justify-center gap-3 rounded-2xl bg-[#15803D] px-6 py-5 text-2xl font-extrabold text-white shadow-lg transition hover:bg-[#166534] active:scale-[0.98] cursor-pointer"
          >
            <CheckCircle2 className="h-8 w-8" />
            <span>{t.iTookIt}</span>
          </button>

          <button
            type="button"
            onClick={onSnooze}
            className="flex items-center justify-center gap-3 rounded-2xl border-2 border-[#D97706]/40 bg-[#FEF3C7] px-6 py-5 text-2xl font-extrabold text-[#92400E] transition hover:bg-[#FDE68A] active:scale-[0.98] cursor-pointer"
          >
            <Clock className="h-8 w-8" />
            <span>{t.remindLater}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
