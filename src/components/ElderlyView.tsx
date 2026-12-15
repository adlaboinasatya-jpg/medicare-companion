import React, { useMemo } from 'react';
import {
  BellRing,
  CheckCircle2,
  Clock,
  Mic,
  MicOff,
  Moon,
  PhoneCall,
  Sun,
  Sunrise,
  Volume2,
  AlertTriangle,
  Sparkles,
} from 'lucide-react';
import {
  AppSettings,
  CallLogEntry,
  DoseRecord,
  FamilyContact,
  Medicine,
  TimeSlot,
} from '../types';
import { TRANSLATIONS } from '../data/translations';
import { formatTime12h, getCurrentTimeSlot, SLOT_ORDER } from '../utils/time';
import { buildTelHref } from '../utils/phone';
import { PillVisualCount } from './PillVisualCount';
import { SupportCallPanel } from './SupportCallPanel';

interface ElderlyViewProps {
  medicines: Medicine[];
  doses: DoseRecord[];
  settings: AppSettings;
  callLogs: CallLogEntry[];
  isListening: boolean;
  lastVoiceTranscript: string;
  lastVoiceReply: string;
  onStartVoice: () => void;
  onSimulateVoiceCommand: (phrase: string) => void;
  onConfirmDose: (doseId: string, via?: 'elderly' | 'voice') => void;
  onSnoozeDose: (doseId: string) => void;
  onTriggerAlarmForDose: (doseId: string) => void;
  onSpeakText: (text: string) => void;
  onCallFamily: (skipDialTrigger?: boolean) => void;
  onUpdateElderlyContact: (data: {
    elderlyName: string;
    elderlyPhone: string;
    elderlyNotes: string;
  }) => void;
  onAddFamilyContact: (contact: Omit<FamilyContact, 'id'>) => void;
  onUpdateFamilyContact: (id: string, updates: Partial<FamilyContact>) => void;
  onDeleteFamilyContact: (id: string) => void;
  onSetPrimaryFamilyContact: (id: string) => void;
  onInitiateRealCall: (target: {
    name: string;
    relation: string;
    phone: string;
    role: 'elderly' | 'family';
    channel: 'Phone Call' | 'SMS' | 'WhatsApp';
    skipDialTrigger?: boolean;
  }) => void;
}

const SlotIcon: React.FC<{ slot: TimeSlot; className?: string }> = ({
  slot,
  className = 'h-6 w-6',
}) => {
  if (slot === 'morning') return <Sunrise className={className} />;
  if (slot === 'afternoon') return <Sun className={className} />;
  return <Moon className={className} />;
};

const SLOT_THEME: Record<
  TimeSlot,
  { bg: string; border: string; iconBg: string; text: string }
> = {
  morning: {
    bg: 'bg-[#FFFBF0]',
    border: 'border-[#FDE68A]',
    iconBg: 'bg-[#FEF3C7] text-[#B45309]',
    text: 'text-[#92400E]',
  },
  afternoon: {
    bg: 'bg-[#FFF8F1]',
    border: 'border-[#FED7AA]',
    iconBg: 'bg-[#FFEDD5] text-[#C2410C]',
    text: 'text-[#9A3412]',
  },
  night: {
    bg: 'bg-[#F5F7FF]',
    border: 'border-[#C7D2FE]',
    iconBg: 'bg-[#E0E7FF] text-[#3730A3]',
    text: 'text-[#312E81]',
  },
};

export const ElderlyView: React.FC<ElderlyViewProps> = ({
  medicines,
  doses,
  settings,
  callLogs,
  isListening,
  lastVoiceTranscript,
  lastVoiceReply,
  onStartVoice,
  onSimulateVoiceCommand,
  onConfirmDose,
  onSnoozeDose,
  onTriggerAlarmForDose,
  onSpeakText,
  onCallFamily,
  onUpdateElderlyContact,
  onAddFamilyContact,
  onUpdateFamilyContact,
  onDeleteFamilyContact,
  onSetPrimaryFamilyContact,
  onInitiateRealCall,
}) => {
  const t = TRANSLATIONS[settings.language];
  const currentSlot = getCurrentTimeSlot();
  const medMap = useMemo(
    () => new Map(medicines.map((m) => [m.id, m])),
    [medicines]
  );

  const sortedDoses = useMemo(() => {
    return [...doses].sort((a, b) => {
      if (SLOT_ORDER[a.slot] !== SLOT_ORDER[b.slot]) {
        return SLOT_ORDER[a.slot] - SLOT_ORDER[b.slot];
      }
      return a.scheduledTime.localeCompare(b.scheduledTime);
    });
  }, [doses]);

  // Priority dose to spotlight for the elderly user
  const featuredDose = useMemo(() => {
    return (
      sortedDoses.find((d) => d.status === 'ringing') ||
      sortedDoses.find((d) => d.status === 'unconfirmed') ||
      sortedDoses.find((d) => d.status === 'snoozed') ||
      sortedDoses.find((d) => d.status === 'upcoming') ||
      null
    );
  }, [sortedDoses]);

  const featuredMed = featuredDose ? medMap.get(featuredDose.medicineId) : null;

  const takenCount = doses.filter((d) => d.status === 'taken').length;
  const pendingCount = doses.filter(
    (d) => d.status !== 'taken' && d.status !== 'missed'
  ).length;

  const greeting =
    currentSlot === 'morning'
      ? t.greetingMorning
      : currentSlot === 'afternoon'
      ? t.greetingAfternoon
      : t.greetingNight;

  const handleHearToday = () => {
    const summary = t.voiceResponses.show(pendingCount, doses.length);
    if (featuredDose && featuredMed) {
      const nextPart = t.alarmSpoken(
        t.slotLabels[featuredDose.slot],
        featuredMed.doseQuantity,
        featuredMed.doseUnit,
        featuredMed.instruction[settings.language]
      );
      onSpeakText(`${summary} ${nextPart}`);
    } else {
      onSpeakText(summary);
    }
  };

  const slots: TimeSlot[] = ['morning', 'afternoon', 'night'];

  return (
    <main className="mx-auto max-w-5xl space-y-8 px-4 py-6 pb-16 sm:px-6">
      {/* Warm High-Contrast Greeting Header */}
      <section className="rounded-3xl border border-[#E6DFD3] bg-white p-6 shadow-sm sm:p-8">
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-center">
          <div className="flex items-center gap-4">
            <div
              className={`flex h-16 w-16 shrink-0 items-center justify-center rounded-3xl ${SLOT_THEME[currentSlot].iconBg}`}
            >
              <SlotIcon slot={currentSlot} className="h-9 w-9" />
            </div>
            <div>
              <p className="text-lg font-bold text-[#0D7377]">{greeting},</p>
              <h2 className="text-3xl font-extrabold tracking-tight text-[#1C252C] sm:text-4xl">
                {settings.elderlyName}
              </h2>
              <p className="mt-1 text-base font-semibold text-[#5B6B76]">
                {takenCount} of {doses.length} medicines taken today
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={handleHearToday}
              className="flex items-center gap-2.5 rounded-2xl bg-[#0D7377] px-5 py-4 text-base font-extrabold text-white shadow-sm transition hover:bg-[#084C52] active:scale-[0.98] cursor-pointer"
            >
              <Volume2 className="h-6 w-6" />
              <span>{t.hearSchedule}</span>
            </button>

            <a
              href={buildTelHref(settings.caregiverPhone)}
              onClick={() => onCallFamily(true)}
              className="flex items-center gap-2.5 rounded-2xl border-2 border-[#15803D]/35 bg-[#F0FDF4] px-5 py-4 text-base font-extrabold text-[#166534] transition hover:bg-[#DCFCE7] active:scale-[0.98] cursor-pointer"
            >
              <PhoneCall className="h-6 w-6" />
              <span>
                {t.callFamilyButton(
                  `${settings.caregiverName.split(' ')[0]} (${settings.caregiverRelation})`
                )}
              </span>
            </a>
          </div>
        </div>
      </section>

      {/* Spotlight Card: Next Medicine to Take (Photo-First for Non-Readers) */}
      {featuredDose && featuredMed ? (
        <section className="overflow-hidden rounded-3xl border-2 border-[#0D7377]/30 bg-white shadow-md">
          <div className="flex flex-wrap items-center justify-between gap-2 bg-[#0D7377] px-6 py-4 text-white">
            <div className="flex items-center gap-2.5">
              <SlotIcon slot={featuredDose.slot} className="h-6 w-6 text-[#FDE68A]" />
              <span className="text-lg font-extrabold tracking-wide">
                {t.slotLabels[featuredDose.slot]} •{' '}
                {formatTime12h(featuredDose.scheduledTime)}
              </span>
            </div>
            <div className="flex items-center gap-2">
              {featuredDose.status === 'unconfirmed' && (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#DC2626] px-3.5 py-1 text-sm font-extrabold text-white">
                  <AlertTriangle className="h-4 w-4" />
                  {t.unconfirmedBadge}
                </span>
              )}
              <button
                type="button"
                onClick={() => onTriggerAlarmForDose(featuredDose.id)}
                className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3.5 py-1.5 text-sm font-bold text-white transition hover:bg-white/25 cursor-pointer"
              >
                <BellRing className="h-4 w-4" />
                <span>Full-Screen Alarm</span>
              </button>
            </div>
          </div>

          <div className="grid gap-6 p-6 md:grid-cols-12 md:items-center sm:p-8">
            {/* Large Real Medicine Photograph */}
            <div className="md:col-span-5">
              <div className="relative overflow-hidden rounded-3xl border-2 border-[#E6DFD3] bg-[#F7F4EE] aspect-[4/3]">
                <img
                  src={featuredMed.imageUrl}
                  alt={featuredMed.name}
                  className="h-full w-full object-cover"
                />
                <div className="absolute bottom-3 left-3 rounded-xl bg-black/70 px-3 py-1.5 text-xs font-bold text-white backdrop-blur-xs">
                  {featuredMed.visualCue}
                </div>
              </div>
            </div>

            {/* Huge Visual Dose Guidance & Confirm Controls */}
            <div className="space-y-5 md:col-span-7">
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-3xl font-extrabold text-[#1C252C]">
                    {featuredMed.name}
                  </h3>
                  <span className="rounded-xl bg-[#F3EFE6] px-3 py-1 text-sm font-bold text-[#475569]">
                    {t.remainingLabel(featuredMed.remainingStock)}
                  </span>
                </div>
                <p className="mt-1 text-base font-semibold text-[#5B6B76]">
                  {featuredMed.purpose}
                </p>
              </div>

              {/* Visual Pill Count Indicator */}
              <div className="flex flex-wrap items-center gap-3">
                <PillVisualCount
                  quantity={featuredMed.doseQuantity}
                  unit={featuredMed.doseUnit}
                  label={t.tabletsLabel(
                    featuredMed.doseQuantity,
                    featuredMed.doseUnit
                  )}
                  size="lg"
                />
                <button
                  type="button"
                  onClick={() =>
                    onSpeakText(
                      t.alarmSpoken(
                        t.slotLabels[featuredDose.slot],
                        featuredMed.doseQuantity,
                        featuredMed.doseUnit,
                        featuredMed.instruction[settings.language]
                      )
                    )
                  }
                  className="inline-flex items-center gap-2 rounded-2xl border-2 border-[#0D7377]/25 bg-[#F7FBF9] px-4 py-3 text-base font-bold text-[#084C52] transition hover:bg-[#E6F4F3] cursor-pointer"
                >
                  <Volume2 className="h-5 w-5" />
                  <span>{t.replayVoice}</span>
                </button>
              </div>

              {/* Spoken / Multilingual Instruction */}
              <p className="rounded-2xl border border-[#E8E3D9] bg-[#FAF8F3] p-4 text-lg font-semibold leading-relaxed text-[#2C3A45]">
                {featuredMed.instruction[settings.language]}
              </p>

              {/* Oversized Senior-Friendly Action Buttons */}
              <div className="grid gap-3 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => onConfirmDose(featuredDose.id, 'elderly')}
                  className="flex items-center justify-center gap-3 rounded-2xl bg-[#15803D] px-6 py-5 text-xl font-extrabold text-white shadow-md transition hover:bg-[#166534] active:scale-[0.98] cursor-pointer"
                >
                  <CheckCircle2 className="h-7 w-7" />
                  <span>{t.iTookIt}</span>
                </button>

                <button
                  type="button"
                  onClick={() => onSnoozeDose(featuredDose.id)}
                  className="flex items-center justify-center gap-3 rounded-2xl border-2 border-[#D97706]/40 bg-[#FEF3C7] px-6 py-5 text-xl font-extrabold text-[#92400E] transition hover:bg-[#FDE68A] active:scale-[0.98] cursor-pointer"
                >
                  <Clock className="h-7 w-7" />
                  <span>{t.remindLater}</span>
                </button>
              </div>
            </div>
          </div>
        </section>
      ) : (
        <section className="flex flex-col items-center rounded-3xl border-2 border-[#16A34A]/30 bg-[#F0FDF4] p-8 text-center shadow-xs">
          <div className="flex h-20 w-20 items-center justify-center rounded-full bg-[#16A34A] text-white shadow-md">
            <CheckCircle2 className="h-11 w-11" />
          </div>
          <h3 className="mt-4 text-3xl font-extrabold text-[#14532D]">
            {t.allDoneTitle}
          </h3>
          <p className="mt-2 max-w-lg text-lg font-medium text-[#166534]">
            {t.allDoneSub}
          </p>
        </section>
      )}

      {/* Real-Time Support Call System (Elderly Person Contact & Family Contacts Columns) */}
      <SupportCallPanel
        mode="elderly"
        settings={settings}
        callLogs={callLogs}
        onUpdateElderlyContact={onUpdateElderlyContact}
        onAddFamilyContact={onAddFamilyContact}
        onUpdateFamilyContact={onUpdateFamilyContact}
        onDeleteFamilyContact={onDeleteFamilyContact}
        onSetPrimaryFamilyContact={onSetPrimaryFamilyContact}
        onInitiateRealCall={onInitiateRealCall}
      />

      {/* Feature 5: Voice-Based Interaction Dock */}
      <section className="rounded-3xl border border-[#D8E5E4] bg-gradient-to-br from-[#F2FAF9] to-white p-6 shadow-sm sm:p-8">
        <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={onStartVoice}
              className={`relative flex h-20 w-20 shrink-0 items-center justify-center rounded-full text-white shadow-lg transition active:scale-95 cursor-pointer ${
                isListening
                  ? 'bg-[#DC2626] animate-alarm-pulse'
                  : 'bg-[#0D7377] animate-pulse-ring hover:bg-[#084C52]'
              }`}
              aria-label={t.voiceTapToSpeak}
            >
              {isListening ? (
                <MicOff className="h-9 w-9" />
              ) : (
                <Mic className="h-9 w-9" />
              )}
            </button>

            <div>
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-[#0D7377]" />
                <span className="text-xs font-extrabold tracking-wider text-[#0D7377] uppercase">
                  Hands-Free Voice Control
                </span>
              </div>
              <h3 className="text-2xl font-extrabold text-[#1C252C]">
                {t.voicePromptTitle}
              </h3>
              <p className="text-base font-semibold text-[#5B6B76]">
                {isListening ? t.voiceListening : t.voiceTapToSpeak}
              </p>
            </div>
          </div>

          {isListening && (
            <div className="flex h-12 items-center gap-1.5 rounded-2xl bg-[#FEE2E2] px-5">
              {[0, 0.15, 0.3, 0.45, 0.2].map((delay, i) => (
                <span
                  key={i}
                  style={{ animationDelay: `${delay}s` }}
                  className="voice-bar h-7 w-1.5 rounded-full bg-[#DC2626]"
                />
              ))}
              <span className="ml-2 text-sm font-bold text-[#B91C1C]">
                Listening...
              </span>
            </div>
          )}
        </div>

        {/* One-Tap Voice Command Cards (for easy elderly use & reliable live demo) */}
        <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {[
            {
              key: 'taken',
              label: t.voiceCommands.taken,
              style:
                'border-[#15803D]/25 bg-[#F0FDF4] text-[#14532D] hover:bg-[#DCFCE7]',
            },
            {
              key: 'snooze',
              label: t.voiceCommands.snooze,
              style:
                'border-[#D97706]/25 bg-[#FFFBEB] text-[#92400E] hover:bg-[#FEF3C7]',
            },
            {
              key: 'call',
              label: t.voiceCommands.call,
              style:
                'border-[#0D7377]/25 bg-[#E6F4F3] text-[#084C52] hover:bg-[#D2ECEA]',
            },
            {
              key: 'show',
              label: t.voiceCommands.show,
              style:
                'border-[#4F46E5]/25 bg-[#EEF2FF] text-[#312E81] hover:bg-[#E0E7FF]',
            },
          ].map((cmd) => (
            <button
              key={cmd.key}
              type="button"
              onClick={() => onSimulateVoiceCommand(cmd.label)}
              className={`flex items-center justify-center gap-2 rounded-2xl border-2 px-4 py-4 text-center text-base font-extrabold transition active:scale-[0.98] cursor-pointer ${cmd.style}`}
            >
              <Mic className="h-4 w-4 shrink-0 opacity-75" />
              <span>&ldquo;{cmd.label}&rdquo;</span>
            </button>
          ))}
        </div>

        {/* Live Voice Feedback Transcript */}
        {(lastVoiceTranscript || lastVoiceReply) && (
          <div className="mt-5 rounded-2xl border border-[#DCE6E5] bg-white p-4">
            {lastVoiceTranscript && (
              <p className="text-sm font-bold text-[#5B6B76]">
                You said:{' '}
                <span className="text-[#1C252C]">
                  &ldquo;{lastVoiceTranscript}&rdquo;
                </span>
              </p>
            )}
            {lastVoiceReply && (
              <p className="mt-1 flex items-start gap-2 text-base font-bold text-[#084C52]">
                <Volume2 className="mt-0.5 h-5 w-5 shrink-0 text-[#0D7377]" />
                <span>{lastVoiceReply}</span>
              </p>
            )}
          </div>
        )}
      </section>

      {/* Today's Full Visual Schedule (Morning / Afternoon / Night) */}
      <section className="space-y-6">
        <div className="flex items-center justify-between">
          <h3 className="text-2xl font-extrabold text-[#1C252C]">
            {t.todayMedicines}
          </h3>
        </div>

        {slots.map((slot) => {
          const slotDoses = sortedDoses.filter((d) => d.slot === slot);
          if (slotDoses.length === 0) return null;
          const theme = SLOT_THEME[slot];

          return (
            <div
              key={slot}
              className={`rounded-3xl border ${theme.border} ${theme.bg} p-5 sm:p-6`}
            >
              <div className="mb-4 flex items-center gap-3">
                <div
                  className={`flex h-11 w-11 items-center justify-center rounded-2xl ${theme.iconBg}`}
                >
                  <SlotIcon slot={slot} className="h-6 w-6" />
                </div>
                <h4 className={`text-xl font-extrabold ${theme.text}`}>
                  {t.slotLabels[slot]}
                </h4>
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                {slotDoses.map((dose) => {
                  const med = medMap.get(dose.medicineId);
                  if (!med) return null;

                  const isTaken = dose.status === 'taken';
                  const isUnconfirmed = dose.status === 'unconfirmed';
                  const isSnoozed = dose.status === 'snoozed';

                  return (
                    <div
                      key={dose.id}
                      className={`flex flex-col justify-between overflow-hidden rounded-3xl border-2 bg-white shadow-xs transition ${
                        isTaken
                          ? 'border-[#16A34A]/35'
                          : isUnconfirmed
                          ? 'border-[#DC2626]/50'
                          : 'border-[#E6DFD3]'
                      }`}
                    >
                      <div className="flex gap-4 p-4">
                        <img
                          src={med.imageUrl}
                          alt={med.name}
                          className="h-28 w-28 shrink-0 rounded-2xl border border-[#E8E3D9] object-cover"
                        />
                        <div className="flex flex-1 flex-col justify-between">
                          <div>
                            <div className="flex flex-wrap items-center justify-between gap-1.5">
                              <span className="text-base font-extrabold text-[#0D7377]">
                                {formatTime12h(dose.scheduledTime)}
                              </span>
                              {isTaken && (
                                <span className="inline-flex items-center gap-1 rounded-full bg-[#DCFCE7] px-2.5 py-0.5 text-xs font-extrabold text-[#166534]">
                                  <CheckCircle2 className="h-3.5 w-3.5" />
                                  {t.takenBadge}
                                </span>
                              )}
                              {isUnconfirmed && (
                                <span className="inline-flex items-center gap-1 rounded-full bg-[#FEE2E2] px-2.5 py-0.5 text-xs font-extrabold text-[#B91C1C]">
                                  <AlertTriangle className="h-3.5 w-3.5" />
                                  {t.unconfirmedBadge}
                                </span>
                              )}
                              {isSnoozed && (
                                <span className="inline-flex items-center gap-1 rounded-full bg-[#FEF3C7] px-2.5 py-0.5 text-xs font-extrabold text-[#92400E]">
                                  <Clock className="h-3.5 w-3.5" />
                                  {t.snoozedBadge}
                                </span>
                              )}
                              {!isTaken && !isUnconfirmed && !isSnoozed && (
                                <span className="inline-flex items-center gap-1 rounded-full bg-[#F1F5F9] px-2.5 py-0.5 text-xs font-bold text-[#475569]">
                                  {t.upcomingBadge}
                                </span>
                              )}
                            </div>

                            <h5 className="mt-1 text-xl font-extrabold text-[#1C252C]">
                              {med.name}
                            </h5>
                            <p className="text-xs font-semibold text-[#5B6B76]">
                              {t.remainingLabel(med.remainingStock)}
                            </p>
                          </div>

                          <div className="mt-2">
                            <PillVisualCount
                              quantity={med.doseQuantity}
                              unit={med.doseUnit}
                              label={t.tabletsLabel(
                                med.doseQuantity,
                                med.doseUnit
                              )}
                              size="md"
                            />
                          </div>
                        </div>
                      </div>

                      {!isTaken && (
                        <div className="flex gap-2 border-t border-[#F0ECE3] bg-[#FAF8F4] p-3">
                          <button
                            type="button"
                            onClick={() => onConfirmDose(dose.id, 'elderly')}
                            className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#15803D] py-3 text-base font-extrabold text-white transition hover:bg-[#166534] cursor-pointer"
                          >
                            <CheckCircle2 className="h-5 w-5" />
                            <span>{t.iTookIt}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => onTriggerAlarmForDose(dose.id)}
                            title="Preview full-screen alarm"
                            className="flex items-center justify-center rounded-xl border border-[#D97706]/35 bg-[#FEF3C7] px-3.5 py-3 text-[#92400E] transition hover:bg-[#FDE68A] cursor-pointer"
                          >
                            <BellRing className="h-5 w-5" />
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </section>
    </main>
  );
};
