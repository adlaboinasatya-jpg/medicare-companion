import React, { useMemo } from 'react';
import {
  AlertTriangle,
  BellRing,
  CheckCircle2,
  Clock,
  Droplets,
  MessageCircle,
  MessageSquare,
  Moon,
  Pill,
  PlusCircle,
  RefreshCw,
  ShieldAlert,
  Sun,
  Sunrise,
  Volume2,
} from 'lucide-react';
import {
  DoseLog,
  FamilyContact,
  Language,
  Medicine,
  MissedMedicineAlert,
  PatientProfile,
} from '../types';
import {
  buildAlarmVoiceMessage,
  formatDoseLabel,
  MEAL_TIMING_LABELS,
  UI_STRINGS,
} from '../data/translations';
import {
  buildRefillReminderMessage,
  buildSmsHref,
  buildWhatsAppHref,
} from '../utils/phone';
import {
  formatLiveClock,
  formatTime12h,
  getTodayDateKey,
  makeDoseLogKey,
} from '../utils/time';

interface ScheduleViewProps {
  now: Date;
  profile: PatientProfile;
  primaryFamily: FamilyContact;
  medicines: Medicine[];
  doseLogs: Record<string, DoseLog>;
  unresolvedAlerts: MissedMedicineAlert[];
  language: Language;
  onMarkTaken: (medicineId: string, scheduledTime: string) => void;
  onTriggerAlarm: (medicineId: string, scheduledTime: string) => void;
  onSpeakText: (text: string) => void;
  onRefillMedicine: (medicineId: string) => void;
  onMarkAlertChannelOpened: (alertId: string, channel: 'sms' | 'whatsapp') => void;
  onGoToRegister: () => void;
}

function getTimePeriodMeta(hhmm: string) {
  const hour = Number(hhmm.split(':')[0] ?? 8);
  if (hour < 12) {
    return {
      label: 'Morning',
      badgeClass: 'bg-[#FEF3C7] text-[#92400E] ring-1 ring-[#FDE68A]',
      Icon: Sunrise,
    };
  }
  if (hour < 17) {
    return {
      label: 'Afternoon',
      badgeClass: 'bg-[#FFEDD5] text-[#9A3412] ring-1 ring-[#FED7AA]',
      Icon: Sun,
    };
  }
  return {
    label: 'Evening / Night',
    badgeClass: 'bg-[#E0E7FF] text-[#3730A3] ring-1 ring-[#C7D2FE]',
    Icon: Moon,
  };
}

export const ScheduleView: React.FC<ScheduleViewProps> = ({
  now,
  profile,
  primaryFamily,
  medicines,
  doseLogs,
  unresolvedAlerts,
  language,
  onMarkTaken,
  onTriggerAlarm,
  onSpeakText,
  onRefillMedicine,
  onMarkAlertChannelOpened,
  onGoToRegister,
}) => {
  const ui = UI_STRINGS[language];
  const todayKey = getTodayDateKey(now);

  const scheduledEntries = useMemo(() => {
    const items: {
      key: string;
      medicine: Medicine;
      time: string;
      log?: DoseLog;
    }[] = [];

    medicines.forEach((med) => {
      med.times.forEach((time) => {
        const key = makeDoseLogKey(todayKey, med.id, time);
        items.push({
          key,
          medicine: med,
          time,
          log: doseLogs[key],
        });
      });
    });

    return items.sort((a, b) => a.time.localeCompare(b.time));
  }, [medicines, doseLogs, todayKey]);

  const lowStockMeds = useMemo(() => {
    return medicines.filter((med) => {
      if (med.kind === 'syrup') {
        const dosesLeft =
          med.doseAmount > 0 ? Math.floor(med.remainingCount / med.doseAmount) : 0;
        return dosesLeft <= med.refillAlertAt;
      }
      return med.remainingCount <= med.refillAlertAt;
    });
  }, [medicines]);

  const takenCount = scheduledEntries.filter((e) => e.log?.status === 'taken').length;
  const totalCount = scheduledEntries.length;
  const progressPct = totalCount > 0 ? Math.round((takenCount / totalCount) * 100) : 0;

  // SVG Circular Progress Ring geometry
  const radius = 34;
  const circumference = 2 * Math.PI * radius;
  const strokeOffset = circumference - (progressPct / 100) * circumference;

  const currentHour = now.getHours();
  const greeting =
    currentHour < 12
      ? 'Good Morning'
      : currentHour < 17
      ? 'Good Afternoon'
      : 'Good Evening';

  return (
    <div className="space-y-6">
      {/* PREMIUM CLINICAL HERO WITH CIRCULAR ADHERENCE RING & LIVE CLOCK */}
      <section className="relative overflow-hidden rounded-[2rem] bg-gradient-to-br from-[#063B3F] via-[#0B5D60] to-[#0F766E] p-6 text-white shadow-xl shadow-[#0B5D60]/15 sm:p-7">
        {/* Soft ambient depth orbs */}
        <div className="pointer-events-none absolute -top-16 -right-12 h-56 w-56 rounded-full bg-[#2DD4BF]/20 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-20 left-1/3 h-48 w-48 rounded-full bg-[#FBBF24]/15 blur-3xl" />

        <div className="relative flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
          <div className="flex items-center gap-5">
            {/* Circular Progress Ring */}
            <div className="relative flex h-22 w-22 shrink-0 items-center justify-center">
              <svg className="h-22 w-22 -rotate-90" viewBox="0 0 84 84">
                <circle
                  cx="42"
                  cy="42"
                  r={radius}
                  fill="none"
                  stroke="rgba(255,255,255,0.16)"
                  strokeWidth="7"
                />
                <circle
                  cx="42"
                  cy="42"
                  r={radius}
                  fill="none"
                  stroke="#4ADE80"
                  strokeWidth="7"
                  strokeLinecap="round"
                  strokeDasharray={circumference}
                  strokeDashoffset={strokeOffset}
                  className="transition-all duration-700"
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-lg font-extrabold tabular-nums">
                  {takenCount}/{totalCount}
                </span>
                <span className="text-[9px] font-bold tracking-wider text-white/75 uppercase">
                  Taken
                </span>
              </div>
            </div>

            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-[11px] font-extrabold text-[#A7F3D0] ring-1 ring-white/20">
                <span className="h-2 w-2 animate-pulse rounded-full bg-[#4ADE80]" />
                {greeting} • Live Alarm Monitoring
              </span>
              <h2 className="mt-2 text-2xl font-extrabold tracking-tight sm:text-3xl">
                {profile.patientName}
              </h2>
              <p className="mt-1 text-xs font-medium text-white/80 sm:text-sm">
                Family Alert Contact: <span className="font-extrabold text-white">{primaryFamily.name}</span> ({primaryFamily.phone})
              </p>
            </div>
          </div>

          {/* Live Clock & Quick Metrics */}
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-3 rounded-2xl bg-white/12 px-4 py-3 backdrop-blur-md ring-1 ring-white/20">
              <Clock className="h-6 w-6 text-[#5EEAD4]" />
              <div>
                <p className="text-[10px] font-bold tracking-wider text-white/70 uppercase">
                  Live Time
                </p>
                <p className="font-mono text-xl font-extrabold tracking-tight tabular-nums sm:text-2xl">
                  {formatLiveClock(now)}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div className="rounded-2xl bg-white/10 px-3.5 py-2.5 text-center ring-1 ring-white/15">
                <p className="text-lg font-extrabold tabular-nums">{medicines.length}</p>
                <p className="text-[10px] font-bold text-white/75 uppercase">Medicines</p>
              </div>
              <div
                className={`rounded-2xl px-3.5 py-2.5 text-center ring-1 ${
                  lowStockMeds.length > 0
                    ? 'bg-[#F59E0B]/25 ring-[#FCD34D]/40'
                    : 'bg-white/10 ring-white/15'
                }`}
              >
                <p className="text-lg font-extrabold tabular-nums">{lowStockMeds.length}</p>
                <p className="text-[10px] font-bold text-white/85 uppercase">Low Stock</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* URGENT: 5-MINUTE MISSED MEDICINE ALERTS */}
      {unresolvedAlerts.length > 0 && (
        <section className="space-y-3 rounded-3xl border-2 border-[#DC2626] bg-[#FEF2F2] p-5 shadow-md shadow-[#DC2626]/10">
          <div className="flex items-center gap-3 text-[#991B1B]">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#DC2626] text-white">
              <ShieldAlert className="h-6 w-6" />
            </div>
            <div>
              <h3 className="text-base font-extrabold sm:text-lg">
                5-Minute Missed Medicine Alert — Notify {primaryFamily.name}
              </h3>
              <p className="text-xs font-semibold text-[#7F1D1D]">
                Send to {primaryFamily.phone} via both SMS and WhatsApp
              </p>
            </div>
          </div>

          <div className="space-y-3">
            {unresolvedAlerts.map((alert) => (
              <div
                key={alert.id}
                className="rounded-2xl border border-[#FCA5A5] bg-white p-4 shadow-2xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-sm font-extrabold text-[#991B1B]">
                    Missed: {alert.medicineName} ({alert.doseLabel})
                  </span>
                  <span className="rounded-full bg-[#FEE2E2] px-2.5 py-0.5 text-[11px] font-extrabold tabular-nums text-[#B91C1C]">
                    {formatTime12h(alert.scheduledTime)}
                  </span>
                </div>
                <p className="mt-2 rounded-xl bg-[#FEF2F2] p-3 text-xs font-semibold text-[#7F1D1D]">
                  &ldquo;{alert.message}&rdquo;
                </p>

                <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <a
                    href={buildSmsHref(primaryFamily.phone, alert.message)}
                    onClick={() => onMarkAlertChannelOpened(alert.id, 'sms')}
                    className="flex items-center justify-center gap-2 rounded-xl bg-[#0B5D60] px-4 py-2.5 text-xs font-extrabold text-white transition hover:bg-[#084648] sm:text-sm"
                  >
                    <MessageSquare className="h-4 w-4" />
                    <span>
                      {alert.smsOpened
                        ? `SMS Opened (${primaryFamily.name})`
                        : `Send SMS to ${primaryFamily.name}`}
                    </span>
                  </a>
                  <a
                    href={buildWhatsAppHref(primaryFamily.phone, alert.message)}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => onMarkAlertChannelOpened(alert.id, 'whatsapp')}
                    className="flex items-center justify-center gap-2 rounded-xl bg-[#16A34A] px-4 py-2.5 text-xs font-extrabold text-white transition hover:bg-[#15803D] sm:text-sm"
                  >
                    <MessageCircle className="h-4 w-4" />
                    <span>
                      {alert.whatsappOpened
                        ? `WhatsApp Opened (${primaryFamily.name})`
                        : `Send WhatsApp to ${primaryFamily.name}`}
                    </span>
                  </a>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* REFILL REMINDER BANNER (<= 5 TABLETS OR 5 SYRUP DOSES) */}
      {lowStockMeds.length > 0 && (
        <section className="space-y-3 rounded-3xl border-2 border-[#F59E0B]/70 bg-gradient-to-br from-[#FFFBEB] to-[#FEF3C7]/40 p-5 shadow-sm">
          <div className="flex items-center gap-3 text-[#92400E]">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#F59E0B] text-white">
              <AlertTriangle className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-extrabold">
                Refill Reminder — Before Last 5 {lowStockMeds.some((m) => m.kind === 'syrup') ? 'Tablets / Doses' : 'Tablets'} Finish
              </h3>
              <p className="text-xs font-semibold text-[#78350F]">
                Arrange a new sheet or bottle before stock runs out
              </p>
            </div>
          </div>

          <div className="grid gap-3 md:grid-cols-2">
            {lowStockMeds.map((med) => {
              const refillMsg = buildRefillReminderMessage({
                patientName: profile.patientName,
                medicineName: med.name,
                kind: med.kind,
                remainingCount: med.remainingCount,
                sheetTotalCount: med.sheetTotalCount,
                doseAmount: med.doseAmount,
              });
              const syrupDosesLeft =
                med.kind === 'syrup' && med.doseAmount > 0
                  ? Math.floor(med.remainingCount / med.doseAmount)
                  : null;

              return (
                <div
                  key={med.id}
                  className="flex flex-col justify-between gap-3 rounded-2xl border border-[#FDE68A] bg-white p-4 shadow-2xs"
                >
                  <div className="flex items-center gap-3">
                    <img
                      src={med.imageUrl}
                      alt={med.name}
                      className="h-14 w-14 shrink-0 rounded-xl object-cover ring-1 ring-[#FDE68A]"
                    />
                    <div className="min-w-0 flex-1">
                      <h4 className="truncate text-sm font-extrabold text-[#102427]">
                        {med.name}
                      </h4>
                      <p className="text-xs font-extrabold text-[#B45309]">
                        {med.kind === 'syrup'
                          ? `Only ${med.remainingCount} ml (${syrupDosesLeft} doses) left`
                          : `Only ${med.remainingCount} tablet${
                              med.remainingCount === 1 ? '' : 's'
                            } left in sheet of ${med.sheetTotalCount}`}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => onRefillMedicine(med.id)}
                      className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#0B5D60] px-3 py-2 text-xs font-extrabold text-white transition hover:bg-[#084648] cursor-pointer"
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                      <span>Refill +{med.sheetTotalCount}{med.kind === 'syrup' ? 'ml' : ''}</span>
                    </button>
                    <a
                      href={buildSmsHref(primaryFamily.phone, refillMsg)}
                      className="inline-flex items-center justify-center gap-1 rounded-xl border border-[#0B5D60]/30 bg-[#E6F4F3] px-3 py-2 text-xs font-extrabold text-[#084C52]"
                    >
                      <MessageSquare className="h-3.5 w-3.5" />
                      <span>SMS</span>
                    </a>
                    <a
                      href={buildWhatsAppHref(primaryFamily.phone, refillMsg)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center justify-center gap-1 rounded-xl border border-[#16A34A]/30 bg-[#F0FDF4] px-3 py-2 text-xs font-extrabold text-[#166534]"
                    >
                      <MessageCircle className="h-3.5 w-3.5" />
                      <span>WhatsApp</span>
                    </a>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* TODAY'S MEDICINE CARDS */}
      {scheduledEntries.length === 0 ? (
        <section className="card-elevated rounded-[2rem] border-2 border-dashed border-[#B7D4D3] p-10 text-center sm:p-14">
          <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-3xl bg-gradient-to-br from-[#E6F6F5] to-[#CCFBF1] text-[#0B5D60] shadow-sm">
            <Pill className="h-10 w-10" />
          </div>
          <h3 className="mt-5 text-2xl font-extrabold text-[#102427]">
            Ready for Your First Medicine
          </h3>
          <p className="mx-auto mt-2 max-w-md text-sm font-medium text-[#526D73]">
            Register {profile.patientName}&rsquo;s tablets or syrups with AM / PM times, photo, and total sheet count. Clear voice alarms will pop up automatically on schedule.
          </p>
          <button
            type="button"
            onClick={onGoToRegister}
            className="mt-6 inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-[#0B5D60] to-[#0F766E] px-7 py-4 text-base font-extrabold text-white shadow-lg shadow-[#0B5D60]/20 transition hover:brightness-105 active:scale-[0.985] cursor-pointer"
          >
            <PlusCircle className="h-5 w-5" />
            <span>Register First Medicine</span>
          </button>
        </section>
      ) : (
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-xl font-extrabold text-[#102427] sm:text-2xl">
                Today&rsquo;s Schedule
              </h3>
              <p className="text-xs font-semibold text-[#526D73]">
                Press the green Taken button after taking each medicine
              </p>
            </div>
            <button
              type="button"
              onClick={onGoToRegister}
              className="inline-flex items-center gap-1.5 rounded-2xl bg-[#0B5D60] px-4 py-2.5 text-xs font-extrabold text-white shadow-xs transition hover:bg-[#084648] cursor-pointer"
            >
              <PlusCircle className="h-4 w-4" />
              <span>Add Medicine</span>
            </button>
          </div>

          <div className="grid gap-5 md:grid-cols-2">
            {scheduledEntries.map(({ key, medicine, time, log }) => {
              const isTaken = log?.status === 'taken';
              const isMissed = log?.status === 'missed_alert_sent';
              const periodMeta = getTimePeriodMeta(time);
              const PeriodIcon = periodMeta.Icon;

              const low =
                medicine.kind === 'syrup'
                  ? Math.floor(medicine.remainingCount / Math.max(1, medicine.doseAmount)) <=
                    medicine.refillAlertAt
                  : medicine.remainingCount <= medicine.refillAlertAt;

              const stockPct = Math.min(
                100,
                Math.round(
                  (medicine.remainingCount / Math.max(1, medicine.sheetTotalCount)) * 100
                )
              );

              return (
                <div
                  key={key}
                  className={`card-elevated card-interactive flex flex-col justify-between overflow-hidden rounded-[1.75rem] border-2 ${
                    isTaken
                      ? 'border-[#16A34A]/40'
                      : isMissed
                      ? 'border-[#DC2626]/60'
                      : 'border-white'
                  }`}
                >
                  <div className="p-5">
                    {/* Top Time & Period Row */}
                    <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1 text-xs font-extrabold ${periodMeta.badgeClass}`}
                        >
                          <PeriodIcon className="h-3.5 w-3.5" />
                          <span className="tabular-nums">{formatTime12h(time)}</span>
                        </span>
                      </div>

                      {isTaken ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#DCFCE7] px-3 py-1 text-xs font-extrabold text-[#166534]">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          {ui.takenDone} • {log?.actionAt}
                        </span>
                      ) : isMissed ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#FEE2E2] px-3 py-1 text-xs font-extrabold text-[#B91C1C]">
                          <AlertTriangle className="h-3.5 w-3.5" />
                          Not Taken (5m Alert)
                        </span>
                      ) : (
                        <span className="rounded-full bg-[#EFF5F5] px-2.5 py-1 text-[11px] font-bold text-[#526D73]">
                          {periodMeta.label}
                        </span>
                      )}
                    </div>

                    {/* Photo + Medicine Details */}
                    <div className="flex gap-4">
                      <div className="relative h-28 w-28 shrink-0 overflow-hidden rounded-2xl border-2 border-[#E4EFEF] bg-[#F4F8F8] shadow-xs sm:h-32 sm:w-32">
                        <img
                          src={medicine.imageUrl}
                          alt={medicine.name}
                          className="h-full w-full object-cover"
                        />
                        <span
                          className={`absolute top-2 left-2 inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-[10px] font-extrabold text-white shadow-xs ${
                            medicine.kind === 'syrup'
                              ? 'bg-[#0284C7]'
                              : 'bg-[#0B5D60]'
                          }`}
                        >
                          {medicine.kind === 'syrup' ? (
                            <Droplets className="h-3 w-3" />
                          ) : (
                            <Pill className="h-3 w-3" />
                          )}
                          {medicine.kind === 'syrup' ? 'Syrup' : 'Tablet'}
                        </span>
                      </div>

                      <div className="flex min-w-0 flex-1 flex-col justify-between">
                        <div>
                          <h4 className="truncate text-xl font-extrabold text-[#102427]">
                            {medicine.name}
                          </h4>
                          <div className="mt-1.5 inline-flex items-center gap-1.5 rounded-xl bg-[#E6F6F5] px-3 py-1 text-sm font-extrabold text-[#084C52]">
                            {medicine.kind === 'syrup' ? (
                              <Droplets className="h-4 w-4 text-[#0284C7]" />
                            ) : (
                              <Pill className="h-4 w-4 text-[#0B5D60]" />
                            )}
                            <span>
                              {formatDoseLabel(medicine.kind, medicine.doseAmount, language)}
                            </span>
                          </div>
                          <p className="mt-1.5 text-xs font-semibold text-[#526D73]">
                            {MEAL_TIMING_LABELS[language][medicine.mealTiming]}
                            {medicine.notes ? ` • ${medicine.notes}` : ''}
                          </p>
                        </div>

                        {/* Mini Stock Progress Bar + Voice */}
                        <div className="mt-3 flex items-center justify-between gap-2">
                          <div className="flex-1">
                            <div className="flex items-center justify-between text-[11px] font-bold">
                              <span
                                className={`tabular-nums ${
                                  low ? 'font-extrabold text-[#B45309]' : 'text-[#526D73]'
                                }`}
                              >
                                {medicine.kind === 'syrup'
                                  ? `${medicine.remainingCount}/${medicine.sheetTotalCount} ml`
                                  : `${medicine.remainingCount}/${medicine.sheetTotalCount} in sheet`}
                              </span>
                            </div>
                            <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-[#E4EFEF]">
                              <div
                                className={`h-full rounded-full ${
                                  low ? 'bg-[#F59E0B]' : 'bg-[#0B5D60]'
                                }`}
                                style={{ width: `${stockPct}%` }}
                              />
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() =>
                              onSpeakText(
                                buildAlarmVoiceMessage({
                                  language,
                                  patientName: profile.patientName,
                                  medicineName: medicine.name,
                                  kind: medicine.kind,
                                  doseAmount: medicine.doseAmount,
                                  mealTiming: medicine.mealTiming,
                                })
                              )
                            }
                            title="Speak reminder aloud"
                            className="inline-flex items-center gap-1 rounded-xl bg-[#EEF6F6] px-2.5 py-1.5 text-[11px] font-extrabold text-[#0B5D60] transition hover:bg-[#DCF0EF] cursor-pointer"
                          >
                            <Volume2 className="h-3.5 w-3.5" />
                            <span>Voice</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Action Footer: BOLD GREEN TAKEN BUTTON + Alarm Preview */}
                  {!isTaken && (
                    <div className="flex gap-2.5 border-t border-[#EAF2F2] bg-[#F7FAFA] p-4">
                      <button
                        type="button"
                        onClick={() => onMarkTaken(medicine.id, time)}
                        className="flex flex-1 items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#15803D] to-[#16A34A] px-4 py-3.5 text-base font-extrabold text-white shadow-md shadow-[#16A34A]/20 transition hover:brightness-105 active:scale-[0.98] cursor-pointer"
                      >
                        <CheckCircle2 className="h-6 w-6" />
                        <span>{ui.takenButton}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => onTriggerAlarm(medicine.id, time)}
                        title="Preview Medicine Alarm Popup"
                        className="inline-flex items-center justify-center gap-1.5 rounded-2xl border border-[#F59E0B]/40 bg-[#FFFBEB] px-4 py-3.5 text-xs font-extrabold text-[#92400E] transition hover:bg-[#FEF3C7] cursor-pointer"
                      >
                        <BellRing className="h-5 w-5 text-[#D97706]" />
                        <span className="hidden sm:inline">Alarm</span>
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
};
