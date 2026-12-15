import React, { useMemo } from 'react';
import {
  AlertTriangle,
  BellRing,
  CheckCircle2,
  Clock,
  Droplets,
  MessageCircle,
  MessageSquare,
  Pill,
  PlusCircle,
  RefreshCw,
  ShieldAlert,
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

  // Expand medicines into sorted daily dose entries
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

  // Refill reminders: before last 5 tablets (or 5 syrup doses) finish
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

  return (
    <div className="space-y-5">
      {/* Patient Live Status & Digital Clock Card */}
      <section className="rounded-3xl border border-[#D4E4E6] bg-gradient-to-r from-[#084C52] via-[#0D7377] to-[#118086] p-5 text-white shadow-sm sm:p-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <p className="text-xs font-extrabold tracking-wider text-[#99F6E4] uppercase">
              Patient Schedule • Live Alarm Active
            </p>
            <h2 className="mt-1 text-2xl font-extrabold sm:text-3xl">
              {profile.patientName}
            </h2>
            <p className="mt-1 text-xs font-semibold text-white/85 sm:text-sm">
              {scheduledEntries.length === 0
                ? 'Register tablets or syrups to activate real-time voice alarms'
                : `${takenCount} of ${scheduledEntries.length} doses taken today • Family Alert: ${primaryFamily.name} (${primaryFamily.phone})`}
            </p>
          </div>

          <div className="flex items-center gap-3 self-start rounded-2xl bg-white/15 px-4 py-3 ring-1 ring-white/20 sm:self-auto">
            <Clock className="h-6 w-6 text-[#99F6E4]" />
            <div>
              <p className="text-[10px] font-bold tracking-wider text-white/75 uppercase">
                Current Time
              </p>
              <p className="font-mono text-xl font-extrabold tracking-tight tabular-nums sm:text-2xl">
                {formatLiveClock(now)}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* URGENT: 5-MINUTE MISSED MEDICINE ALERTS (SMS & WHATSAPP TO FAMILY) */}
      {unresolvedAlerts.length > 0 && (
        <section className="space-y-3 rounded-3xl border-2 border-[#DC2626] bg-[#FEF2F2] p-4 shadow-xs sm:p-5">
          <div className="flex items-center gap-2.5 text-[#991B1B]">
            <ShieldAlert className="h-6 w-6 shrink-0 text-[#DC2626]" />
            <div>
              <h3 className="text-base font-extrabold sm:text-lg">
                5-Minute Missed Medicine Alert — Notify {primaryFamily.name}
              </h3>
              <p className="text-xs font-semibold text-[#7F1D1D]">
                Send the missed medicine message to {primaryFamily.phone} on both SMS &amp; WhatsApp
              </p>
            </div>
          </div>

          <div className="space-y-3">
            {unresolvedAlerts.map((alert) => (
              <div
                key={alert.id}
                className="rounded-2xl border border-[#FCA5A5] bg-white p-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-sm font-extrabold text-[#991B1B]">
                    Missed: {alert.medicineName} ({alert.doseLabel})
                  </span>
                  <span className="rounded-full bg-[#FEE2E2] px-2.5 py-0.5 text-[11px] font-extrabold text-[#B91C1C]">
                    Scheduled {formatTime12h(alert.scheduledTime)}
                  </span>
                </div>
                <p className="mt-1.5 rounded-xl bg-[#FEF2F2] p-2.5 text-xs font-semibold text-[#7F1D1D]">
                  &ldquo;{alert.message}&rdquo;
                </p>

                <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <a
                    href={buildSmsHref(primaryFamily.phone, alert.message)}
                    onClick={() => onMarkAlertChannelOpened(alert.id, 'sms')}
                    className="flex items-center justify-center gap-2 rounded-xl bg-[#0D7377] px-4 py-2.5 text-xs font-extrabold text-white hover:bg-[#084C52] sm:text-sm"
                  >
                    <MessageSquare className="h-4 w-4" />
                    <span>
                      {alert.smsOpened
                        ? `SMS Opened ✓ (${primaryFamily.name})`
                        : `Send SMS to ${primaryFamily.name}`}
                    </span>
                  </a>
                  <a
                    href={buildWhatsAppHref(primaryFamily.phone, alert.message)}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => onMarkAlertChannelOpened(alert.id, 'whatsapp')}
                    className="flex items-center justify-center gap-2 rounded-xl bg-[#16A34A] px-4 py-2.5 text-xs font-extrabold text-white hover:bg-[#15803D] sm:text-sm"
                  >
                    <MessageCircle className="h-4 w-4" />
                    <span>
                      {alert.whatsappOpened
                        ? `WhatsApp Opened ✓ (${primaryFamily.name})`
                        : `Send WhatsApp to ${primaryFamily.name}`}
                    </span>
                  </a>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* REFILL REMINDER BANNER (BEFORE LAST 5 TABLETS / 5 SYRUP DOSES) */}
      {lowStockMeds.length > 0 && (
        <section className="space-y-2.5 rounded-3xl border-2 border-[#F59E0B] bg-[#FFFBEB] p-4 shadow-xs sm:p-5">
          <div className="flex items-center gap-2.5 text-[#92400E]">
            <AlertTriangle className="h-6 w-6 shrink-0 text-[#D97706]" />
            <div>
              <h3 className="text-base font-extrabold">
                Refill Reminder — Before Last 5 {lowStockMeds.some((m) => m.kind === 'syrup') ? 'Tablets / Doses' : 'Tablets'} Finish!
              </h3>
              <p className="text-xs font-semibold text-[#78350F]">
                Buy a new sheet/bottle soon so no doses are missed.
              </p>
            </div>
          </div>

          <div className="grid gap-2.5 md:grid-cols-2">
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
                  className="flex flex-col justify-between gap-3 rounded-2xl border border-[#FDE68A] bg-white p-3.5"
                >
                  <div className="flex items-center gap-3">
                    <img
                      src={med.imageUrl}
                      alt={med.name}
                      className="h-14 w-14 shrink-0 rounded-xl object-cover"
                    />
                    <div className="min-w-0 flex-1">
                      <h4 className="truncate text-sm font-extrabold text-[#12262A]">
                        {med.name}
                      </h4>
                      <p className="text-xs font-extrabold text-[#B45309]">
                        {med.kind === 'syrup'
                          ? `Only ${med.remainingCount} ml (${syrupDosesLeft} doses) left out of ${med.sheetTotalCount} ml`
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
                      className="inline-flex flex-1 items-center justify-center gap-1 rounded-xl bg-[#0D7377] px-3 py-2 text-xs font-extrabold text-white hover:bg-[#084C52] cursor-pointer"
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                      <span>Refill +{med.sheetTotalCount}{med.kind === 'syrup' ? 'ml' : ''}</span>
                    </button>
                    <a
                      href={buildSmsHref(primaryFamily.phone, refillMsg)}
                      className="inline-flex items-center justify-center gap-1 rounded-xl border border-[#0D7377]/30 bg-[#E6F4F3] px-2.5 py-2 text-xs font-extrabold text-[#084C52]"
                    >
                      <MessageSquare className="h-3.5 w-3.5" />
                      <span>SMS</span>
                    </a>
                    <a
                      href={buildWhatsAppHref(primaryFamily.phone, refillMsg)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center justify-center gap-1 rounded-xl border border-[#16A34A]/30 bg-[#F0FDF4] px-2.5 py-2 text-xs font-extrabold text-[#166534]"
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

      {/* TODAY'S MEDICINE SCHEDULE CARDS */}
      {scheduledEntries.length === 0 ? (
        <section className="rounded-3xl border-2 border-dashed border-[#B7D4D6] bg-white p-8 text-center shadow-xs sm:p-12">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-3xl bg-[#E6F4F3] text-[#0D7377]">
            <Pill className="h-8 w-8" />
          </div>
          <h3 className="mt-4 text-xl font-extrabold text-[#12262A] sm:text-2xl">
            No Medicines Registered Yet
          </h3>
          <p className="mx-auto mt-2 max-w-md text-sm font-medium text-[#526D73]">
            Register {profile.patientName}&rsquo;s tablets or syrups with total sheet count, photo, and times. The alarm will pop up automatically with clear voice guidance!
          </p>
          <button
            type="button"
            onClick={onGoToRegister}
            className="mt-5 inline-flex items-center gap-2 rounded-2xl bg-[#0D7377] px-6 py-3.5 text-base font-extrabold text-white shadow-sm transition hover:bg-[#084C52] cursor-pointer"
          >
            <PlusCircle className="h-5 w-5" />
            <span>Register First Medicine</span>
          </button>
        </section>
      ) : (
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-extrabold text-[#12262A] sm:text-xl">
              Today&rsquo;s Medicines ({scheduledEntries.length})
            </h3>
            <button
              type="button"
              onClick={onGoToRegister}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#E6F4F3] px-3 py-2 text-xs font-extrabold text-[#084C52] hover:bg-[#D2ECEA] cursor-pointer"
            >
              <PlusCircle className="h-4 w-4" />
              <span>Add Medicine</span>
            </button>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            {scheduledEntries.map(({ key, medicine, time, log }) => {
              const isTaken = log?.status === 'taken';
              const isMissed = log?.status === 'missed_alert_sent';
              const low =
                medicine.kind === 'syrup'
                  ? Math.floor(medicine.remainingCount / Math.max(1, medicine.doseAmount)) <=
                    medicine.refillAlertAt
                  : medicine.remainingCount <= medicine.refillAlertAt;

              return (
                <div
                  key={key}
                  className={`flex flex-col justify-between overflow-hidden rounded-3xl border-2 bg-white shadow-xs transition ${
                    isTaken
                      ? 'border-[#16A34A]/45'
                      : isMissed
                      ? 'border-[#DC2626]/60'
                      : 'border-[#DCEAEA]'
                  }`}
                >
                  <div className="flex gap-4 p-4 sm:p-5">
                    <div className="relative h-28 w-28 shrink-0 overflow-hidden rounded-2xl border border-[#DCE6E8] bg-[#F4F8F8] sm:h-32 sm:w-32">
                      <img
                        src={medicine.imageUrl}
                        alt={medicine.name}
                        className="h-full w-full object-cover"
                      />
                      <span
                        className={`absolute top-2 left-2 inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-[10px] font-extrabold text-white shadow-xs ${
                          medicine.kind === 'syrup' ? 'bg-[#0284C7]' : 'bg-[#0D7377]'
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
                        <div className="flex flex-wrap items-center justify-between gap-1.5">
                          <span className="inline-flex items-center gap-1 rounded-lg bg-[#E6F4F3] px-2.5 py-1 text-xs font-extrabold text-[#084C52]">
                            <Clock className="h-3.5 w-3.5" />
                            {formatTime12h(time)}
                          </span>

                          {isTaken && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-[#DCFCE7] px-2.5 py-0.5 text-xs font-extrabold text-[#166534]">
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              {ui.takenDone} {log?.actionAt}
                            </span>
                          )}
                          {isMissed && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-[#FEE2E2] px-2.5 py-0.5 text-xs font-extrabold text-[#B91C1C]">
                              <AlertTriangle className="h-3.5 w-3.5" />
                              Not Taken (5m Alert)
                            </span>
                          )}
                        </div>

                        <h4 className="mt-1.5 truncate text-xl font-extrabold text-[#12262A]">
                          {medicine.name}
                        </h4>

                        <p className="mt-0.5 text-sm font-extrabold text-[#0D7377]">
                          {formatDoseLabel(medicine.kind, medicine.doseAmount, language)}
                        </p>
                        <p className="text-xs font-semibold text-[#526D73]">
                          {MEAL_TIMING_LABELS[language][medicine.mealTiming]}
                          {medicine.notes ? ` • ${medicine.notes}` : ''}
                        </p>
                      </div>

                      <div className="mt-2 flex items-center justify-between gap-2 text-xs font-bold">
                        <span
                          className={
                            low ? 'font-extrabold text-[#B45309]' : 'text-[#526D73]'
                          }
                        >
                          {medicine.kind === 'syrup'
                            ? `${medicine.remainingCount}/${medicine.sheetTotalCount} ml left`
                            : `${medicine.remainingCount}/${medicine.sheetTotalCount} tablets in sheet`}
                        </span>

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
                          className="inline-flex items-center gap-1 rounded-lg bg-[#F1F7F7] px-2 py-1 text-[11px] font-extrabold text-[#084C52] hover:bg-[#E0EFEF] cursor-pointer"
                        >
                          <Volume2 className="h-3.5 w-3.5" />
                          <span>Voice</span>
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Action Footer: BIG GREEN TAKEN BUTTON + Alarm Preview */}
                  {!isTaken && (
                    <div className="flex gap-2 border-t border-[#E8F1F1] bg-[#F7FAFA] p-3.5">
                      <button
                        type="button"
                        onClick={() => onMarkTaken(medicine.id, time)}
                        className="flex flex-1 items-center justify-center gap-2 rounded-2xl bg-[#16A34A] px-4 py-3.5 text-base font-extrabold text-white shadow-sm transition hover:bg-[#15803D] active:scale-[0.98] cursor-pointer"
                      >
                        <CheckCircle2 className="h-6 w-6" />
                        <span>{ui.takenButton}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => onTriggerAlarm(medicine.id, time)}
                        title="Open Medicine Alarm Popup"
                        className="inline-flex items-center justify-center gap-1.5 rounded-2xl border border-[#F59E0B]/50 bg-[#FEF3C7] px-3.5 py-3.5 text-xs font-extrabold text-[#92400E] transition hover:bg-[#FDE68A] cursor-pointer"
                      >
                        <BellRing className="h-5 w-5" />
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
