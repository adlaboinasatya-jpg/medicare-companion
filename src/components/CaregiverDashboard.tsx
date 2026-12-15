import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  BellRing,
  CalendarClock,
  CheckCheck,
  CheckCircle2,
  ClipboardList,
  Clock,
  Package,
  PhoneCall,
  PlusCircle,
  RefreshCw,
  Settings,
  ShieldCheck,
  Trash2,
  Volume2,
  XCircle,
} from 'lucide-react';
import {
  AppSettings,
  CallLogEntry,
  DoseRecord,
  FamilyContact,
  FamilyNotification,
  HistoryEntry,
  Language,
  Medicine,
} from '../types';
import { formatTime12h, SLOT_ORDER } from '../utils/time';
import { getVoicesForLanguage } from '../utils/audio';
import { buildTelHref } from '../utils/phone';
import { MedicineRegistrationForm } from './MedicineRegistrationForm';
import { SupportCallPanel } from './SupportCallPanel';

interface CaregiverDashboardProps {
  medicines: Medicine[];
  doses: DoseRecord[];
  notifications: FamilyNotification[];
  history: HistoryEntry[];
  callLogs: CallLogEntry[];
  settings: AppSettings;
  supportFocusSignal: number;
  onConfirmDoseByCaregiver: (doseId: string) => void;
  onMarkDoseMissed: (doseId: string) => void;
  onTriggerAlarmForDose: (doseId: string) => void;
  onRefillMedicine: (medicineId: string, amount: number) => void;
  onDeleteMedicine: (medicineId: string) => void;
  onAddMedicine: (med: Omit<Medicine, 'id' | 'confirmedDosesCount'>) => void;
  onMarkAllRead: () => void;
  onUpdateSettings: (partial: Partial<AppSettings>) => void;
  onTestVoice: (language: Language) => void;
  onCallElderly: (skipDialTrigger?: boolean) => void;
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

type TabKey = 'overview' | 'support' | 'stock' | 'register' | 'history';

export const CaregiverDashboard: React.FC<CaregiverDashboardProps> = ({
  medicines,
  doses,
  notifications,
  history,
  callLogs,
  settings,
  supportFocusSignal,
  onConfirmDoseByCaregiver,
  onMarkDoseMissed,
  onTriggerAlarmForDose,
  onRefillMedicine,
  onDeleteMedicine,
  onAddMedicine,
  onMarkAllRead,
  onUpdateSettings,
  onTestVoice,
  onCallElderly,
  onUpdateElderlyContact,
  onAddFamilyContact,
  onUpdateFamilyContact,
  onDeleteFamilyContact,
  onSetPrimaryFamilyContact,
  onInitiateRealCall,
}) => {
  const [activeTab, setActiveTab] = useState<TabKey>('overview');
  const [availableVoices, setAvailableVoices] = useState<SpeechSynthesisVoice[]>(
    () => getVoicesForLanguage(settings.language)
  );

  useEffect(() => {
    if (supportFocusSignal > 0) {
      setActiveTab('support');
    }
  }, [supportFocusSignal]);

  useEffect(() => {
    const sync = () => setAvailableVoices(getVoicesForLanguage(settings.language));
    sync();
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.addEventListener?.('voiceschanged', sync);
      return () =>
        window.speechSynthesis.removeEventListener?.('voiceschanged', sync);
    }
  }, [settings.language]);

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

  const confirmedCount = doses.filter((d) => d.status === 'taken').length;
  const unconfirmedOrMissed = doses.filter(
    (d) => d.status === 'unconfirmed' || d.status === 'missed'
  ).length;
  const lowStockMeds = medicines.filter(
    (m) => m.remainingStock <= m.lowStockThreshold
  );
  const unreadCount = notifications.filter((n) => !n.read).length;
  const adherencePct =
    doses.length > 0 ? Math.round((confirmedCount / doses.length) * 100) : 100;

  return (
    <main className="mx-auto max-w-6xl space-y-6 px-4 py-6 pb-16 sm:px-6">
      {/* Authorized Caregiver Banner */}
      <section className="flex flex-col justify-between gap-4 rounded-3xl border border-[#D4E6E5] bg-gradient-to-r from-[#084C52] to-[#0D7377] p-6 text-white shadow-sm sm:flex-row sm:items-center">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-xs font-bold text-[#CCFBF1]">
            <ShieldCheck className="h-3.5 w-3.5" />
            <span>
              Authorized Caregiver Access • Consent Active for{' '}
              {settings.elderlyName}
            </span>
          </div>
          <h2 className="mt-2 text-2xl font-extrabold sm:text-3xl">
            Caregiver Dashboard — {settings.caregiverName} (
            {settings.caregiverRelation})
          </h2>
          <p className="mt-1 text-sm font-medium text-white/80">
            Real-time medication adherence, live 5-minute escalation alerts, and
            automatic refill tracking.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <a
            href={buildTelHref(settings.elderlyPhone)}
            onClick={() => onCallElderly(true)}
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-2xl bg-[#16A34A] px-5 py-3 text-sm font-extrabold text-white shadow-sm transition hover:bg-[#15803D]"
          >
            <PhoneCall className="h-4 w-4" />
            <span>
              Call {settings.elderlyName.split(' ')[0]} ({settings.elderlyPhone})
            </span>
          </a>
          <button
            type="button"
            onClick={() => setActiveTab('support')}
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-2xl bg-white/15 px-4 py-3 text-sm font-extrabold text-white ring-1 ring-white/25 transition hover:bg-white/25 cursor-pointer"
          >
            <span>Change Contacts</span>
          </button>
        </div>
      </section>

      {/* KPI Metrics Row */}
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-3xl border border-[#E6DFD3] bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-extrabold tracking-wide text-[#5B6B76] uppercase">
              Today&rsquo;s Schedule
            </span>
            <CalendarClock className="h-5 w-5 text-[#0D7377]" />
          </div>
          <p className="mt-2 text-3xl font-extrabold text-[#1C252C]">
            {doses.length} Doses
          </p>
          <p className="mt-1 text-xs font-semibold text-[#5B6B76]">
            Across {medicines.length} registered medicines
          </p>
        </div>

        <div className="rounded-3xl border border-[#BBF7D0] bg-[#F0FDF4] p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-extrabold tracking-wide text-[#166534] uppercase">
              Confirmed Today
            </span>
            <CheckCircle2 className="h-5 w-5 text-[#15803D]" />
          </div>
          <p className="mt-2 text-3xl font-extrabold text-[#14532D]">
            {confirmedCount} / {doses.length}
          </p>
          <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-[#DCFCE7]">
            <div
              className="h-full rounded-full bg-[#16A34A] transition-all"
              style={{ width: `${adherencePct}%` }}
            />
          </div>
        </div>

        <div
          className={`rounded-3xl border p-5 shadow-xs ${
            unconfirmedOrMissed > 0
              ? 'border-[#FCA5A5] bg-[#FEF2F2]'
              : 'border-[#E6DFD3] bg-white'
          }`}
        >
          <div className="flex items-center justify-between">
            <span
              className={`text-xs font-extrabold tracking-wide uppercase ${
                unconfirmedOrMissed > 0 ? 'text-[#991B1B]' : 'text-[#5B6B76]'
              }`}
            >
              Unconfirmed / Alerts
            </span>
            <AlertTriangle
              className={`h-5 w-5 ${
                unconfirmedOrMissed > 0 ? 'text-[#DC2626]' : 'text-[#94A3B8]'
              }`}
            />
          </div>
          <p
            className={`mt-2 text-3xl font-extrabold ${
              unconfirmedOrMissed > 0 ? 'text-[#991B1B]' : 'text-[#1C252C]'
            }`}
          >
            {unconfirmedOrMissed}
          </p>
          <p className="mt-1 text-xs font-semibold text-[#5B6B76]">
            Grace period: {settings.gracePeriodMinutes} min
            {settings.demoFastGraceMode ? ' (15s demo)' : ''}
          </p>
        </div>

        <div
          className={`rounded-3xl border p-5 shadow-xs ${
            lowStockMeds.length > 0
              ? 'border-[#FDE68A] bg-[#FFFBEB]'
              : 'border-[#E6DFD3] bg-white'
          }`}
        >
          <div className="flex items-center justify-between">
            <span
              className={`text-xs font-extrabold tracking-wide uppercase ${
                lowStockMeds.length > 0 ? 'text-[#92400E]' : 'text-[#5B6B76]'
              }`}
            >
              Low-Stock Refills
            </span>
            <Package
              className={`h-5 w-5 ${
                lowStockMeds.length > 0 ? 'text-[#D97706]' : 'text-[#94A3B8]'
              }`}
            />
          </div>
          <p
            className={`mt-2 text-3xl font-extrabold ${
              lowStockMeds.length > 0 ? 'text-[#92400E]' : 'text-[#1C252C]'
            }`}
          >
            {lowStockMeds.length}
          </p>
          <p className="mt-1 text-xs font-semibold text-[#78350F]">
            {lowStockMeds.length > 0
              ? `Refill needed: ${lowStockMeds.map((m) => m.name.split(' ')[0]).join(', ')}`
              : 'All medicines well stocked'}
          </p>
        </div>
      </section>

      {/* Dashboard Navigation Tabs */}
      <nav className="flex flex-wrap gap-2 rounded-2xl border border-[#E6DFD3] bg-white p-1.5 shadow-xs">
        {[
          {
            key: 'overview' as TabKey,
            label: "Today's Doses & Family Alerts",
            icon: Bell,
            badge: unreadCount > 0 ? unreadCount : undefined,
          },
          {
            key: 'support' as TabKey,
            label: 'Support Calls & Contacts',
            icon: PhoneCall,
            badge: 1 + (settings.familyContacts?.length ?? 0),
          },
          {
            key: 'stock' as TabKey,
            label: 'Stock & Refill Manager',
            icon: Package,
            badge: lowStockMeds.length > 0 ? lowStockMeds.length : undefined,
          },
          {
            key: 'register' as TabKey,
            label: 'Register Medicine',
            icon: PlusCircle,
          },
          {
            key: 'history' as TabKey,
            label: 'History & Settings',
            icon: Settings,
          },
        ].map(({ key, label, icon: Icon, badge }) => (
          <button
            key={key}
            type="button"
            onClick={() => setActiveTab(key)}
            className={`flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-extrabold transition cursor-pointer ${
              activeTab === key
                ? 'bg-[#0D7377] text-white shadow-xs'
                : 'text-[#475569] hover:bg-[#F5F1E9]'
            }`}
          >
            <Icon className="h-4 w-4" />
            <span>{label}</span>
            {badge !== undefined && (
              <span
                className={`rounded-full px-2 py-0.5 text-[11px] font-extrabold ${
                  activeTab === key
                    ? 'bg-white text-[#0D7377]'
                    : 'bg-[#DC2626] text-white'
                }`}
              >
                {badge}
              </span>
            )}
          </button>
        ))}
      </nav>

      {/* TAB 1: OVERVIEW & FAMILY ALERTS */}
      {activeTab === 'overview' && (
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Left: Today's Medication Schedule */}
          <div className="space-y-4 lg:col-span-7">
            <div className="rounded-3xl border border-[#E6DFD3] bg-white p-6 shadow-xs">
              <div className="mb-4 flex items-center justify-between">
                <h3 className="text-lg font-extrabold text-[#1C252C]">
                  Today&rsquo;s Medication Schedule
                </h3>
                <span className="text-xs font-bold text-[#5B6B76]">
                  Stock deducts only after confirmation
                </span>
              </div>

              <div className="space-y-3">
                {sortedDoses.map((dose) => {
                  const med = medMap.get(dose.medicineId);
                  if (!med) return null;

                  return (
                    <div
                      key={dose.id}
                      className={`flex flex-col gap-4 rounded-2xl border p-4 sm:flex-row sm:items-center sm:justify-between ${
                        dose.status === 'unconfirmed'
                          ? 'border-[#FCA5A5] bg-[#FEF2F2]'
                          : dose.status === 'taken'
                          ? 'border-[#BBF7D0] bg-[#F7FEF9]'
                          : 'border-[#EAE4D9] bg-[#FCFBF8]'
                      }`}
                    >
                      <div className="flex items-center gap-3.5">
                        <img
                          src={med.imageUrl}
                          alt={med.name}
                          className="h-16 w-16 shrink-0 rounded-2xl border border-[#E6DFD3] object-cover"
                        />
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="rounded-lg bg-[#E6F4F3] px-2 py-0.5 text-xs font-extrabold text-[#084C52] capitalize">
                              {dose.slot} • {formatTime12h(dose.scheduledTime)}
                            </span>
                            {dose.status === 'taken' && (
                              <span className="inline-flex items-center gap-1 rounded-full bg-[#DCFCE7] px-2.5 py-0.5 text-xs font-extrabold text-[#166534]">
                                <CheckCircle2 className="h-3.5 w-3.5" />
                                Confirmed ({dose.confirmedAt})
                              </span>
                            )}
                            {dose.status === 'unconfirmed' && (
                              <span className="inline-flex items-center gap-1 rounded-full bg-[#DC2626] px-2.5 py-0.5 text-xs font-extrabold text-white">
                                <AlertTriangle className="h-3.5 w-3.5" />
                                Unconfirmed • Alert Sent
                              </span>
                            )}
                            {dose.status === 'snoozed' && (
                              <span className="inline-flex items-center gap-1 rounded-full bg-[#FEF3C7] px-2.5 py-0.5 text-xs font-extrabold text-[#92400E]">
                                <Clock className="h-3.5 w-3.5" />
                                Snoozed
                              </span>
                            )}
                            {dose.status === 'missed' && (
                              <span className="inline-flex items-center gap-1 rounded-full bg-[#E2E8F0] px-2.5 py-0.5 text-xs font-extrabold text-[#475569]">
                                <XCircle className="h-3.5 w-3.5" />
                                Marked Missed
                              </span>
                            )}
                          </div>
                          <h4 className="mt-1 text-base font-extrabold text-[#1C252C]">
                            {med.name}
                          </h4>
                          <p className="text-xs font-semibold text-[#5B6B76]">
                            {med.doseQuantity} {med.doseUnit}
                            {med.doseQuantity > 1 ? 's' : ''} •{' '}
                            {med.remainingStock} left in stock
                            {dose.confirmedBy
                              ? ` • Confirmed by ${dose.confirmedBy}`
                              : ''}
                          </p>
                        </div>
                      </div>

                      {dose.status !== 'taken' && dose.status !== 'missed' && (
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => onConfirmDoseByCaregiver(dose.id)}
                            className="inline-flex items-center gap-1.5 rounded-xl bg-[#15803D] px-3 py-2 text-xs font-extrabold text-white transition hover:bg-[#166534] cursor-pointer"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            <span>Confirm Taken</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => onTriggerAlarmForDose(dose.id)}
                            className="inline-flex items-center gap-1 rounded-xl border border-[#D97706]/40 bg-[#FEF3C7] px-3 py-2 text-xs font-extrabold text-[#92400E] transition hover:bg-[#FDE68A] cursor-pointer"
                          >
                            <BellRing className="h-3.5 w-3.5" />
                            <span>Ring</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => onMarkDoseMissed(dose.id)}
                            className="inline-flex items-center gap-1 rounded-xl border border-[#CBD5E1] bg-white px-2.5 py-2 text-xs font-bold text-[#64748B] transition hover:bg-[#F1F5F9] cursor-pointer"
                          >
                            <span>Missed</span>
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Right: Feature 4 Family Member Notifications */}
          <div className="lg:col-span-5">
            <div className="rounded-3xl border border-[#E6DFD3] bg-white p-6 shadow-xs">
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <h3 className="text-lg font-extrabold text-[#1C252C]">
                    Family Notification Center
                  </h3>
                  <p className="text-xs font-medium text-[#5B6B76]">
                    Simulated Push &amp; SMS alerts to {settings.caregiverName}
                  </p>
                </div>
                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={onMarkAllRead}
                    className="inline-flex items-center gap-1 rounded-xl bg-[#F3EFE6] px-3 py-1.5 text-xs font-bold text-[#084C52] transition hover:bg-[#E6F4F3] cursor-pointer"
                  >
                    <CheckCheck className="h-3.5 w-3.5" />
                    <span>Mark Read</span>
                  </button>
                )}
              </div>

              <div className="space-y-3 max-h-[540px] overflow-y-auto pr-1">
                {notifications.map((notif) => (
                  <div
                    key={notif.id}
                    className={`rounded-2xl border p-4 transition ${
                      notif.severity === 'critical'
                        ? 'border-[#FCA5A5] bg-[#FEF2F2]'
                        : notif.severity === 'warning'
                        ? 'border-[#FDE68A] bg-[#FFFBEB]'
                        : notif.severity === 'success'
                        ? 'border-[#BBF7D0] bg-[#F0FDF4]'
                        : 'border-[#E2E8F0] bg-[#F8FAFC]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-extrabold ${
                          notif.severity === 'critical'
                            ? 'bg-[#DC2626] text-white'
                            : notif.severity === 'warning'
                            ? 'bg-[#D97706] text-white'
                            : notif.severity === 'success'
                            ? 'bg-[#16A34A] text-white'
                            : 'bg-[#0D7377] text-white'
                        }`}
                      >
                        {notif.channel}
                      </span>
                      <span className="text-xs font-bold text-[#64748B]">
                        {notif.timestamp}
                      </span>
                    </div>
                    <h4 className="mt-2 text-sm font-extrabold text-[#1C252C]">
                      {notif.title}
                    </h4>
                    <p className="mt-1 text-xs font-medium leading-relaxed text-[#475569]">
                      {notif.message}
                    </p>

                    {notif.type === 'unconfirmed_dose' && notif.doseId && (
                      <div className="mt-3 flex flex-wrap gap-2">
                        <a
                          href={buildTelHref(settings.elderlyPhone)}
                          onClick={() => onCallElderly(true)}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-[#DC2626] px-3 py-1.5 text-xs font-extrabold text-white transition hover:bg-[#B91C1C]"
                        >
                          <PhoneCall className="h-3.5 w-3.5" />
                          <span>Call {settings.elderlyName.split(' ')[0]}</span>
                        </a>
                        <button
                          type="button"
                          onClick={() =>
                            onConfirmDoseByCaregiver(notif.doseId!)
                          }
                          className="inline-flex items-center gap-1.5 rounded-xl bg-[#15803D] px-3 py-1.5 text-xs font-extrabold text-white transition hover:bg-[#166534] cursor-pointer"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          <span>Verified Taken</span>
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Real-Time Support Call System right inside Overview */}
          <div className="lg:col-span-12">
            <SupportCallPanel
              mode="caregiver"
              settings={settings}
              callLogs={callLogs}
              onUpdateElderlyContact={onUpdateElderlyContact}
              onAddFamilyContact={onAddFamilyContact}
              onUpdateFamilyContact={onUpdateFamilyContact}
              onDeleteFamilyContact={onDeleteFamilyContact}
              onSetPrimaryFamilyContact={onSetPrimaryFamilyContact}
              onInitiateRealCall={onInitiateRealCall}
            />
          </div>
        </div>
      )}

      {/* TAB: DEDICATED REAL-TIME SUPPORT CALLS & CONTACTS */}
      {activeTab === 'support' && (
        <SupportCallPanel
          mode="caregiver"
          settings={settings}
          callLogs={callLogs}
          onUpdateElderlyContact={onUpdateElderlyContact}
          onAddFamilyContact={onAddFamilyContact}
          onUpdateFamilyContact={onUpdateFamilyContact}
          onDeleteFamilyContact={onDeleteFamilyContact}
          onSetPrimaryFamilyContact={onSetPrimaryFamilyContact}
          onInitiateRealCall={onInitiateRealCall}
        />
      )}

      {/* TAB 2: FEATURE 3 MEDICINE STOCK & INVENTORY MANAGER */}
      {activeTab === 'stock' && (
        <section className="grid gap-5 md:grid-cols-2">
          {medicines.map((med) => {
            const pct = Math.min(
              100,
              Math.round((med.remainingStock / med.totalInitialStock) * 100)
            );
            const isLow = med.remainingStock <= med.lowStockThreshold;
            const dailyUse = med.schedules.length * med.doseQuantity;
            const daysLeft =
              dailyUse > 0 ? Math.floor(med.remainingStock / dailyUse) : 0;

            return (
              <div
                key={med.id}
                className={`overflow-hidden rounded-3xl border-2 bg-white shadow-xs ${
                  isLow ? 'border-[#F59E0B]' : 'border-[#E6DFD3]'
                }`}
              >
                <div className="flex gap-4 p-5">
                  <img
                    src={med.imageUrl}
                    alt={med.name}
                    className="h-28 w-28 shrink-0 rounded-2xl border border-[#E6DFD3] object-cover"
                  />
                  <div className="flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="text-xl font-extrabold text-[#1C252C]">
                          {med.name}
                        </h3>
                        <p className="text-xs font-semibold text-[#5B6B76]">
                          {med.purpose}
                        </p>
                      </div>
                      {isLow && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#FEF3C7] px-2.5 py-1 text-xs font-extrabold text-[#B45309]">
                          <AlertTriangle className="h-3.5 w-3.5" />
                          Refill Soon
                        </span>
                      )}
                    </div>

                    {/* Exact Inventory Breakdown: Initial / Confirmed / Remaining */}
                    <div className="mt-3 grid grid-cols-3 gap-2 rounded-2xl bg-[#FAF8F4] p-2.5 text-center">
                      <div>
                        <p className="text-[11px] font-bold text-[#64748B]">
                          Initial
                        </p>
                        <p className="text-base font-extrabold text-[#1C252C]">
                          {med.totalInitialStock}
                        </p>
                      </div>
                      <div>
                        <p className="text-[11px] font-bold text-[#64748B]">
                          Confirmed
                        </p>
                        <p className="text-base font-extrabold text-[#0D7377]">
                          {med.confirmedDosesCount}
                        </p>
                      </div>
                      <div>
                        <p className="text-[11px] font-bold text-[#64748B]">
                          Remaining
                        </p>
                        <p
                          className={`text-base font-extrabold ${
                            isLow ? 'text-[#DC2626]' : 'text-[#15803D]'
                          }`}
                        >
                          {med.remainingStock}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Stock Progress Bar & Actions */}
                <div className="border-t border-[#EFEBE2] bg-[#FCFBF8] px-5 py-4">
                  <div className="mb-1.5 flex items-center justify-between text-xs font-bold">
                    <span className="text-[#475569]">
                      Approx. {daysLeft} day{daysLeft === 1 ? '' : 's'} of
                      supply left
                    </span>
                    <span className="text-[#084C52]">{pct}% remaining</span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#E8E3D9]">
                    <div
                      className={`h-full rounded-full transition-all ${
                        isLow ? 'bg-[#D97706]' : 'bg-[#0D7377]'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap gap-1.5">
                      {med.schedules.map((s, idx) => (
                        <span
                          key={idx}
                          className="rounded-lg bg-[#E6F4F3] px-2.5 py-1 text-xs font-bold text-[#084C52] capitalize"
                        >
                          {s.slot} {formatTime12h(s.time)}
                        </span>
                      ))}
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onRefillMedicine(med.id, 30)}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[#0D7377] px-3.5 py-2 text-xs font-extrabold text-white transition hover:bg-[#084C52] cursor-pointer"
                      >
                        <RefreshCw className="h-3.5 w-3.5" />
                        <span>Refill +30</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteMedicine(med.id)}
                        title="Remove medicine"
                        className="rounded-xl border border-[#E2DCD0] bg-white p-2 text-[#64748B] transition hover:border-[#FCA5A5] hover:bg-[#FEF2F2] hover:text-[#DC2626] cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </section>
      )}

      {/* TAB 3: FEATURE 1 MEDICINE REGISTRATION */}
      {activeTab === 'register' && (
        <MedicineRegistrationForm
          onAddMedicine={(med) => {
            onAddMedicine(med);
          }}
        />
      )}

      {/* TAB 4: HISTORY & CAREGIVER SETTINGS */}
      {activeTab === 'history' && (
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Medicine History Log */}
          <div className="rounded-3xl border border-[#E6DFD3] bg-white p-6 shadow-xs lg:col-span-7">
            <div className="mb-4 flex items-center gap-2">
              <ClipboardList className="h-5 w-5 text-[#0D7377]" />
              <h3 className="text-lg font-extrabold text-[#1C252C]">
                Medication &amp; Alert History
              </h3>
            </div>

            <div className="space-y-3">
              {history.map((item) => (
                <div
                  key={item.id}
                  className="flex items-start justify-between gap-3 rounded-2xl border border-[#EFEBE2] bg-[#FAF8F4] p-4"
                >
                  <div>
                    <p className="text-sm font-extrabold text-[#1C252C]">
                      {item.medicineName} — {item.action}
                    </p>
                    <p className="mt-0.5 text-xs font-semibold text-[#5B6B76]">
                      {item.timestamp} • {item.actor}
                    </p>
                  </div>
                  {item.stockChange && (
                    <span className="shrink-0 rounded-xl bg-[#E6F4F3] px-2.5 py-1 text-xs font-extrabold text-[#084C52]">
                      {item.stockChange}
                    </span>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Configurable Grace Period & Care Settings */}
          <div className="rounded-3xl border border-[#E6DFD3] bg-white p-6 shadow-xs lg:col-span-5">
            <div className="mb-4 flex items-center gap-2">
              <Settings className="h-5 w-5 text-[#0D7377]" />
              <h3 className="text-lg font-extrabold text-[#1C252C]">
                Safety &amp; Notification Settings
              </h3>
            </div>

            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1.5 block text-xs font-extrabold text-[#475569]">
                    Elderly Person&rsquo;s Name
                  </label>
                  <input
                    type="text"
                    value={settings.elderlyName}
                    onChange={(e) =>
                      onUpdateSettings({ elderlyName: e.target.value })
                    }
                    className="w-full rounded-xl border border-[#D8D2C6] bg-[#FAF8F4] px-3.5 py-2.5 text-sm font-bold text-[#1C252C]"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-extrabold text-[#475569]">
                    Elderly Phone Number
                  </label>
                  <input
                    type="tel"
                    value={settings.elderlyPhone}
                    onChange={(e) =>
                      onUpdateSettings({ elderlyPhone: e.target.value })
                    }
                    placeholder="+91 98480 54321"
                    className="w-full rounded-xl border border-[#D8D2C6] bg-[#FAF8F4] px-3.5 py-2.5 text-sm font-bold text-[#1C252C]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1.5 block text-xs font-extrabold text-[#475569]">
                    Primary Family Name
                  </label>
                  <input
                    type="text"
                    value={settings.caregiverName}
                    onChange={(e) =>
                      onUpdateSettings({ caregiverName: e.target.value })
                    }
                    className="w-full rounded-xl border border-[#D8D2C6] bg-[#FAF8F4] px-3.5 py-2.5 text-sm font-bold text-[#1C252C]"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-extrabold text-[#475569]">
                    Relation
                  </label>
                  <input
                    type="text"
                    value={settings.caregiverRelation}
                    onChange={(e) =>
                      onUpdateSettings({ caregiverRelation: e.target.value })
                    }
                    className="w-full rounded-xl border border-[#D8D2C6] bg-[#FAF8F4] px-3.5 py-2.5 text-sm font-bold text-[#1C252C]"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-extrabold text-[#475569]">
                  Primary Family Phone Number
                </label>
                <input
                  type="tel"
                  value={settings.caregiverPhone}
                  onChange={(e) =>
                    onUpdateSettings({ caregiverPhone: e.target.value })
                  }
                  placeholder="+91 98480 12345"
                  className="w-full rounded-xl border border-[#D8D2C6] bg-[#FAF8F4] px-3.5 py-2.5 text-sm font-bold text-[#1C252C]"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-extrabold text-[#475569]">
                  Family Alert Grace Period (Minutes)
                </label>
                <select
                  value={settings.gracePeriodMinutes}
                  onChange={(e) =>
                    onUpdateSettings({
                      gracePeriodMinutes: Number(e.target.value),
                    })
                  }
                  className="w-full rounded-xl border border-[#D8D2C6] bg-[#FAF8F4] px-3.5 py-2.5 text-sm font-bold text-[#1C252C]"
                >
                  <option value={5}>5 Minutes (Recommended Default)</option>
                  <option value={10}>10 Minutes</option>
                  <option value={15}>15 Minutes</option>
                  <option value={30}>30 Minutes</option>
                </select>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-extrabold text-[#475569]">
                  Preferred Voice Language
                </label>
                <select
                  value={settings.language}
                  onChange={(e) =>
                    onUpdateSettings({ language: e.target.value as Language })
                  }
                  className="w-full rounded-xl border border-[#D8D2C6] bg-[#FAF8F4] px-3.5 py-2.5 text-sm font-bold text-[#1C252C]"
                >
                  <option value="en">English (India)</option>
                  <option value="te">Telugu (తెలుగు)</option>
                  <option value="hi">Hindi (हिन्दी)</option>
                </select>
              </div>

              {/* Voice Clarity, Pitch & Speed Controls */}
              <div className="space-y-3 rounded-2xl border border-[#D4E6E5] bg-[#F2FAF9] p-4">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-extrabold tracking-wide text-[#084C52] uppercase">
                    Voice Pitch &amp; Clarity Tuner
                  </p>
                  <button
                    type="button"
                    onClick={() => onTestVoice(settings.language)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#0D7377] px-3 py-1.5 text-xs font-extrabold text-white transition hover:bg-[#084C52] cursor-pointer"
                  >
                    <Volume2 className="h-3.5 w-3.5" />
                    <span>Test Voice</span>
                  </button>
                </div>

                {availableVoices.length > 0 && (
                  <div>
                    <label className="mb-1 block text-xs font-bold text-[#475569]">
                      Voice Model (Best Natural Voice Auto-Selected)
                    </label>
                    <select
                      value={
                        settings.preferredVoiceURI?.[settings.language] ?? ''
                      }
                      onChange={(e) =>
                        onUpdateSettings({
                          preferredVoiceURI: {
                            ...settings.preferredVoiceURI,
                            [settings.language]: e.target.value || undefined,
                          },
                        })
                      }
                      className="w-full rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-xs font-bold text-[#1C252C]"
                    >
                      <option value="">
                        Auto (Best Natural {settings.language.toUpperCase()} Voice)
                      </option>
                      {availableVoices.map((v) => (
                        <option key={v.voiceURI} value={v.voiceURI}>
                          {v.name} ({v.lang})
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <div className="flex justify-between text-xs font-bold text-[#475569]">
                      <span>Pitch</span>
                      <span className="text-[#084C52]">
                        {settings.voicePitch.toFixed(2)}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0.85}
                      max={1.2}
                      step={0.05}
                      value={settings.voicePitch}
                      onChange={(e) =>
                        onUpdateSettings({ voicePitch: Number(e.target.value) })
                      }
                      className="mt-1 w-full accent-[#0D7377]"
                    />
                  </div>
                  <div>
                    <div className="flex justify-between text-xs font-bold text-[#475569]">
                      <span>Speed</span>
                      <span className="text-[#084C52]">
                        {settings.voiceRate.toFixed(2)}x
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0.85}
                      max={1.15}
                      step={0.02}
                      value={settings.voiceRate}
                      onChange={(e) =>
                        onUpdateSettings({ voiceRate: Number(e.target.value) })
                      }
                      className="mt-1 w-full accent-[#0D7377]"
                    />
                  </div>
                </div>
              </div>

              <label className="flex items-center justify-between rounded-2xl border border-[#E6DFD3] bg-[#FAF8F4] p-3.5 cursor-pointer">
                <div>
                  <p className="text-sm font-extrabold text-[#1C252C]">
                    Fast Demo Grace Timer (15s)
                  </p>
                  <p className="text-xs font-medium text-[#5B6B76]">
                    Shortens the 5-min wait to 15s for live Ideathon demos
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={settings.demoFastGraceMode}
                  onChange={(e) =>
                    onUpdateSettings({ demoFastGraceMode: e.target.checked })
                  }
                  className="h-5 w-5 accent-[#0D7377]"
                />
              </label>

              <label className="flex items-center justify-between rounded-2xl border border-[#E6DFD3] bg-[#FAF8F4] p-3.5 cursor-pointer">
                <div>
                  <p className="text-sm font-extrabold text-[#1C252C]">
                    Auto-Announce Alarms by Voice
                  </p>
                  <p className="text-xs font-medium text-[#5B6B76]">
                    Reads the medicine guidance aloud when the alarm rings
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={settings.voiceAutoSpeak}
                  onChange={(e) =>
                    onUpdateSettings({ voiceAutoSpeak: e.target.checked })
                  }
                  className="h-5 w-5 accent-[#0D7377]"
                />
              </label>
            </div>
          </div>

          {/* Real-Time Support Call System right inside Overview */}
          <div className="lg:col-span-12">
            <SupportCallPanel
              mode="caregiver"
              settings={settings}
              callLogs={callLogs}
              onUpdateElderlyContact={onUpdateElderlyContact}
              onAddFamilyContact={onAddFamilyContact}
              onUpdateFamilyContact={onUpdateFamilyContact}
              onDeleteFamilyContact={onDeleteFamilyContact}
              onSetPrimaryFamilyContact={onSetPrimaryFamilyContact}
              onInitiateRealCall={onInitiateRealCall}
            />
          </div>
        </div>
      )}

      {/* TAB: DEDICATED REAL-TIME SUPPORT CALLS & CONTACTS */}
      {activeTab === 'support' && (
        <SupportCallPanel
          mode="caregiver"
          settings={settings}
          callLogs={callLogs}
          onUpdateElderlyContact={onUpdateElderlyContact}
          onAddFamilyContact={onAddFamilyContact}
          onUpdateFamilyContact={onUpdateFamilyContact}
          onDeleteFamilyContact={onDeleteFamilyContact}
          onSetPrimaryFamilyContact={onSetPrimaryFamilyContact}
          onInitiateRealCall={onInitiateRealCall}
        />
      )}
    </main>
  );
};
