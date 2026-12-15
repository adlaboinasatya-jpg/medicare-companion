import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Bell,
  CalendarClock,
  CheckCircle2,
  Download,
  PhoneCall,
  PlusCircle,
  ShieldAlert,
  X,
} from 'lucide-react';
import {
  ActiveAlarm,
  AutoAlertConfig,
  DoseLog,
  FamilyContact,
  Language,
  Medicine,
  MissedMedicineAlert,
  PatientProfile,
  VoiceSettings,
} from './types';
import {
  buildAlarmVoiceMessage,
  buildTakenVoiceMessage,
  formatDoseLabel,
  LANGUAGE_META,
  MEAL_TIMING_LABELS,
  UI_STRINGS,
} from './data/translations';
import {
  playAlertPing,
  playSuccessChime,
  speakText,
  startRepeatingChime,
  stopRepeatingChime,
  stopSpeaking,
} from './utils/audio';
import { buildMissedMedicineMessage } from './utils/phone';
import {
  consumeNativeLockscreenEvents,
  dispatchAutomaticSms,
  isRunningInAndroidApp,
  syncNativeAndroidAlarms,
} from './utils/multiServerClient';
import {
  DEFAULT_AUTO_ALERT_CONFIG,
  DEFAULT_VOICE_SETTINGS,
  sanitizeText,
  validatePersistedState,
} from './utils/security';
import {
  formatCurrentTimeShort,
  formatTime12h,
  getCurrentHHMM,
  getTodayDateKey,
  makeDoseLogKey,
} from './utils/time';
import { AppLogo } from './components/AppLogo';
import { SetupScreen } from './components/SetupScreen';
import { ScheduleView } from './components/ScheduleView';
import { MedicineRegistry } from './components/MedicineRegistry';
import { ContactsPanel } from './components/ContactsPanel';
import { AlertsAndVoicePanel } from './components/AlertsAndVoicePanel';
import { MedicineAlarmModal } from './components/MedicineAlarmModal';

const STORAGE_KEY = 'carepluse-app-v1';
const PREV_STORAGE_KEY = 'dosevani-app-v1';
const LEGACY_STORAGE_KEY = 'medicare-companion-app-v3';
const FIVE_MINUTES_SECONDS = 5 * 60; // Exact 5 minutes (300 seconds)

type AppTab = 'schedule' | 'register' | 'contacts' | 'alerts';

interface PersistedAppState {
  profile: PatientProfile | null;
  medicines: Medicine[];
  doseLogs: Record<string, DoseLog>;
  missedAlerts: MissedMedicineAlert[];
  voiceSettings: VoiceSettings;
  autoAlertConfig: AutoAlertConfig;
}

function loadAppState(): PersistedAppState {
  try {
    const raw =
      localStorage.getItem(STORAGE_KEY) ||
      localStorage.getItem(PREV_STORAGE_KEY) ||
      localStorage.getItem(LEGACY_STORAGE_KEY);
    if (!raw) {
      return {
        profile: null,
        medicines: [],
        doseLogs: {},
        missedAlerts: [],
        voiceSettings: DEFAULT_VOICE_SETTINGS,
        autoAlertConfig: DEFAULT_AUTO_ALERT_CONFIG,
      };
    }
    return validatePersistedState(JSON.parse(raw));
  } catch {
    return {
      profile: null,
      medicines: [],
      doseLogs: {},
      missedAlerts: [],
      voiceSettings: DEFAULT_VOICE_SETTINGS,
      autoAlertConfig: DEFAULT_AUTO_ALERT_CONFIG,
    };
  }
}

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

interface ToastMessage {
  id: string;
  title: string;
  body: string;
  tone: 'success' | 'warning' | 'alert';
}

export function App() {
  const initial = useMemo(() => loadAppState(), []);

  const [profile, setProfile] = useState<PatientProfile | null>(initial.profile);
  const [medicines, setMedicines] = useState<Medicine[]>(initial.medicines);
  const [doseLogs, setDoseLogs] = useState<Record<string, DoseLog>>(initial.doseLogs);
  const [missedAlerts, setMissedAlerts] = useState<MissedMedicineAlert[]>(
    initial.missedAlerts
  );
  const [voiceSettings, setVoiceSettings] = useState<VoiceSettings>(
    initial.voiceSettings
  );
  const [autoAlertConfig, setAutoAlertConfig] = useState<AutoAlertConfig>(
    initial.autoAlertConfig
  );

  const [activeTab, setActiveTab] = useState<AppTab>('schedule');
  const [now, setNow] = useState<Date>(() => new Date());

  // Active full-screen medicine alarm state
  const [activeAlarm, setActiveAlarm] = useState<ActiveAlarm | null>(null);
  const [secondsRemaining, setSecondsRemaining] = useState<number>(FIVE_MINUTES_SECONDS);
  const [expiredAlertId, setExpiredAlertId] = useState<string | null>(null);
  const triggeredAutoKeysRef = useRef<Set<string>>(new Set());
  const escalationFiredRef = useRef<boolean>(false);
  const activeAlarmKeyRef = useRef<string | null>(null);

  // PWA Install App prompt
  const [installPrompt, setInstallPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);

  // Floating toast
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const showToast = useCallback(
    (title: string, body: string, tone: ToastMessage['tone'] = 'success') => {
      setToast({ id: String(Date.now()), title, body, tone });
    },
    []
  );

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 5500);
    return () => window.clearTimeout(t);
  }, [toast]);

  // Capture PWA beforeinstallprompt so user can install on mobile/tablet/laptop
  useEffect(() => {
    const handler = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  // Persist app state cleanly in localStorage
  useEffect(() => {
    try {
      const payload: PersistedAppState = {
        profile,
        medicines,
        doseLogs,
        missedAlerts,
        voiceSettings,
        autoAlertConfig,
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // ignore storage quota errors
    }
  }, [profile, medicines, doseLogs, missedAlerts, voiceSettings, autoAlertConfig]);

  const primaryFamily: FamilyContact = useMemo(() => {
    if (!profile || profile.familyContacts.length === 0) {
      return { id: 'default', name: 'Family', relation: 'Family', phone: '' };
    }
    return (
      profile.familyContacts.find((c) => c.isPrimary) ?? profile.familyContacts[0]
    );
  }, [profile]);

  const speakWithSettings = useCallback(
    (text: string, langOverride?: Language, onDone?: () => void) => {
      const lang = langOverride ?? voiceSettings.language;
      speakText(text, lang, {
        rate: voiceSettings.rate,
        pitch: voiceSettings.pitch,
        voiceURI: voiceSettings.preferredVoiceURI[lang],
        onDone,
      });
    },
    [voiceSettings]
  );

  // Sync all scheduled medicines to Android's native 24/7 AlarmManager (works when app closed / screen locked!)
  useEffect(() => {
    if (!profile || !isRunningInAndroidApp()) return;
    const alarms = medicines.flatMap((med) =>
      med.times.map((timeHHMM) => ({
        medicineId: med.id,
        medicineName: med.name,
        doseLabel: formatDoseLabel(med.kind, med.doseAmount, voiceSettings.language),
        mealLabel: MEAL_TIMING_LABELS[voiceSettings.language][med.mealTiming],
        spokenText: buildAlarmVoiceMessage({
          language: voiceSettings.language,
          patientName: profile.patientName,
          medicineName: med.name,
          kind: med.kind,
          doseAmount: med.doseAmount,
          mealTiming: med.mealTiming,
        }),
        timeHHMM,
        time12h: formatTime12h(timeHHMM),
      }))
    );

    syncNativeAndroidAlarms({
      patientName: profile.patientName,
      familyName: primaryFamily.name,
      familyPhone: primaryFamily.phone,
      language: voiceSettings.language,
      voiceName: voiceSettings.preferredVoiceURI.en || '',
      pitch: voiceSettings.pitch,
      rate: voiceSettings.rate,
      alarms,
    });
  }, [medicines, primaryFamily.name, primaryFamily.phone, profile, voiceSettings]);

  // Sync any doses marked TAKEN or MISSED natively on the Android Lock Screen while app was closed
  const syncPendingLockscreenEvents = useCallback(() => {
    const events = consumeNativeLockscreenEvents();
    if (events.length === 0) return;

    const todayKey = getTodayDateKey();
    events.forEach((ev) => {
      const key = makeDoseLogKey(todayKey, ev.medicineId, ev.scheduledTime);
      if (ev.status === 'taken') {
        setDoseLogs((prev) => {
          if (prev[key]?.status === 'taken') return prev;
          return {
            ...prev,
            [key]: {
              id: key,
              date: todayKey,
              medicineId: ev.medicineId,
              scheduledTime: ev.scheduledTime,
              status: 'taken',
              actionAt: ev.actionAt || formatCurrentTimeShort(),
            },
          };
        });
        setMedicines((prev) =>
          prev.map((m) =>
            m.id === ev.medicineId
              ? { ...m, remainingCount: Math.max(0, m.remainingCount - m.doseAmount) }
              : m
          )
        );
      } else if (ev.status === 'missed_alert_sent') {
        const med = medicines.find((m) => m.id === ev.medicineId);
        setDoseLogs((prev) => ({
          ...prev,
          [key]: {
            id: key,
            date: todayKey,
            medicineId: ev.medicineId,
            scheduledTime: ev.scheduledTime,
            status: 'missed_alert_sent',
            actionAt: ev.actionAt || formatCurrentTimeShort(),
          },
        }));
        if (med) {
          setMissedAlerts((prev) => [
            {
              id: `alert-lock-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
              doseLogKey: key,
              medicineId: med.id,
              medicineName: med.name,
              medicineKind: med.kind,
              doseLabel: formatDoseLabel(med.kind, med.doseAmount, 'en'),
              scheduledTime: ev.scheduledTime,
              triggeredAt: ev.actionAt || formatCurrentTimeShort(),
              message:
                ev.alertMessage ||
                buildMissedMedicineMessage({
                  patientName: profile?.patientName || 'Patient',
                  medicineName: med.name,
                  doseLabel: formatDoseLabel(med.kind, med.doseAmount, 'en'),
                  scheduledTime12h: formatTime12h(ev.scheduledTime),
                }),
              smsOpened: Boolean(ev.smsSent),
              whatsappOpened: false,
              autoStatus: ev.smsSent ? 'sent' : 'failed',
              autoSmsDelivered: Boolean(ev.smsSent),
              autoStatusNote: ev.smsSent
                ? 'Automatic SMS sent from lock screen via phone SIM'
                : 'Triggered on lock screen',
              resolved: false,
            },
            ...prev,
          ]);
        }
      }
    });
  }, [medicines, profile?.patientName]);

  useEffect(() => {
    syncPendingLockscreenEvents();
    window.__onNativeLockscreenSync = syncPendingLockscreenEvents;
    return () => {
      window.__onNativeLockscreenSync = undefined;
    };
  }, [syncPendingLockscreenEvents]);

  // Launch full-screen medicine alarm popup:
  // STEP 1: Speak the full medicine name & exact quantity clearly FIRST (no alarm chime over voice)
  // STEP 2: Only AFTER the voice finishes speaking, start the repeating alarm chime!
  const launchAlarm = useCallback(
    (medicineId: string, scheduledTime: string, isManualTest = false) => {
      const med = medicines.find((m) => m.id === medicineId);
      if (!med || !profile) return;

      stopRepeatingChime();
      stopSpeaking();

      const todayKey = getTodayDateKey();
      const doseLogKey = makeDoseLogKey(todayKey, med.id, scheduledTime);

      escalationFiredRef.current = false;
      activeAlarmKeyRef.current = doseLogKey;
      setExpiredAlertId(null);
      setSecondsRemaining(FIVE_MINUTES_SECONDS);
      setActiveAlarm({
        doseLogKey,
        medicineId: med.id,
        scheduledTime,
        startedAtMs: Date.now(),
        totalSeconds: FIVE_MINUTES_SECONDS,
      });

      if (!isManualTest) {
        triggeredAutoKeysRef.current.add(doseLogKey);
      }

      // Desktop/laptop browser OS notification when window is minimized/backgrounded
      if (
        !isRunningInAndroidApp() &&
        typeof window !== 'undefined' &&
        'Notification' in window &&
        Notification.permission === 'granted'
      ) {
        try {
          new Notification(`CAREPLUSE — Time for ${med.name}`, {
            body: `Take ${formatDoseLabel(med.kind, med.doseAmount, voiceSettings.language)} • ${formatTime12h(scheduledTime)}`,
            icon: `${import.meta.env.BASE_URL}icon-512.png`,
            requireInteraction: true,
          });
        } catch {
          // ignore
        }
      }

      if (voiceSettings.autoSpeak) {
        const spoken = buildAlarmVoiceMessage({
          language: voiceSettings.language,
          patientName: profile.patientName,
          medicineName: med.name,
          kind: med.kind,
          doseAmount: med.doseAmount,
          mealTiming: med.mealTiming,
        });
        speakWithSettings(spoken, voiceSettings.language, () => {
          // Start repeating alarm chime ONLY AFTER the voice announcement finishes
          if (activeAlarmKeyRef.current === doseLogKey) {
            startRepeatingChime();
          }
        });
      } else {
        startRepeatingChime();
      }
    },
    [medicines, profile, speakWithSettings, voiceSettings]
  );

  // REAL-TIME CLOCK TICK (every second) + AUTO-POPUP WHEN MEDICINE TIME ARRIVES
  useEffect(() => {
    const timer = window.setInterval(() => {
      const current = new Date();
      setNow(current);

      if (!profile || activeAlarm) return;
      const todayKey = getTodayDateKey(current);
      const currentHHMM = getCurrentHHMM(current);

      for (const med of medicines) {
        for (const time of med.times) {
          if (time === currentHHMM) {
            const key = makeDoseLogKey(todayKey, med.id, time);
            const alreadyLogged = Boolean(doseLogs[key]);
            const alreadyPopped = triggeredAutoKeysRef.current.has(key);
            if (!alreadyLogged && !alreadyPopped) {
              launchAlarm(med.id, time, false);
              return;
            }
          }
        }
      }
    }, 1000);

    return () => window.clearInterval(timer);
  }, [activeAlarm, doseLogs, launchAlarm, medicines, profile]);

  // 5-MINUTE COUNTDOWN WHILE ALARM IS OPEN
  useEffect(() => {
    if (!activeAlarm) {
      stopRepeatingChime();
      return;
    }

    const countdown = window.setInterval(() => {
      setSecondsRemaining((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);

    return () => window.clearInterval(countdown);
  }, [activeAlarm]);

  const activeAlarmMed = useMemo(
    () =>
      activeAlarm
        ? medicines.find((m) => m.id === activeAlarm.medicineId) ?? null
        : null,
    [activeAlarm, medicines]
  );

  // TRIGGER 5-MINUTE MISSED MEDICINE ALERT (SMS & WHATSAPP MESSAGE TO FAMILY)
  useEffect(() => {
    if (
      !activeAlarm ||
      !activeAlarmMed ||
      !profile ||
      secondsRemaining > 0 ||
      escalationFiredRef.current
    ) {
      return;
    }

    escalationFiredRef.current = true;
    playAlertPing();

    const nowShort = formatCurrentTimeShort();
    const doseLabel = formatDoseLabel(
      activeAlarmMed.kind,
      activeAlarmMed.doseAmount,
      'en'
    );
    const alertMsg = buildMissedMedicineMessage({
      patientName: profile.patientName,
      medicineName: activeAlarmMed.name,
      doseLabel,
      scheduledTime12h: formatTime12h(activeAlarm.scheduledTime),
    });

    const canAutoSendSms =
      isRunningInAndroidApp() ||
      (autoAlertConfig.enabled && Boolean(autoAlertConfig.webhookUrl.trim()));

    const alertId = `alert-${Date.now()}`;
    const newAlert: MissedMedicineAlert = {
      id: alertId,
      doseLogKey: activeAlarm.doseLogKey,
      medicineId: activeAlarmMed.id,
      medicineName: activeAlarmMed.name,
      medicineKind: activeAlarmMed.kind,
      doseLabel,
      scheduledTime: activeAlarm.scheduledTime,
      triggeredAt: nowShort,
      message: alertMsg,
      smsOpened: false,
      whatsappOpened: false,
      autoStatus: canAutoSendSms ? 'sending' : 'not_configured',
      resolved: false,
    };

    setMissedAlerts((prev) => [newAlert, ...prev]);
    setExpiredAlertId(alertId);
    setDoseLogs((prev) => ({
      ...prev,
      [activeAlarm.doseLogKey]: {
        id: activeAlarm.doseLogKey,
        date: getTodayDateKey(),
        medicineId: activeAlarmMed.id,
        scheduledTime: activeAlarm.scheduledTime,
        status: 'missed_alert_sent',
        actionAt: nowShort,
      },
    }));

    if (canAutoSendSms) {
      showToast(
        `Sending Automatic SMS to ${primaryFamily.name}...`,
        `5 minutes passed for ${activeAlarmMed.name}. Delivering SMS automatically.`,
        'alert'
      );

      dispatchAutomaticSms(autoAlertConfig, {
        patientName: profile.patientName,
        patientPhone: profile.patientPhone,
        familyName: primaryFamily.name,
        familyPhone: primaryFamily.phone,
        medicineName: activeAlarmMed.name,
        doseLabel,
        scheduledTime: formatTime12h(activeAlarm.scheduledTime),
        message: alertMsg,
      }).then((res) => {
        setMissedAlerts((prev) =>
          prev.map((a) =>
            a.id === alertId
              ? {
                  ...a,
                  autoStatus: res.smsDelivered ? 'sent' : 'failed',
                  autoSmsDelivered: res.smsDelivered,
                  autoStatusNote: res.smsDelivered
                    ? res.via === 'android_sim'
                      ? 'Automatic SMS sent directly via phone SIM card'
                      : 'Automatic SMS sent via connected webhook'
                    : res.error || 'Could not send automatic SMS.',
                }
              : a
          )
        );
        if (res.smsDelivered) {
          showToast(
            `Automatic SMS Sent to ${primaryFamily.name}!`,
            `Delivered missed-medicine SMS for ${activeAlarmMed.name} with zero taps.`,
            'success'
          );
        }
      });
    } else {
      showToast(
        `5-Min Missed Alert: ${activeAlarmMed.name}`,
        `Tap Send SMS to notify ${primaryFamily.name} (${primaryFamily.phone}).`,
        'alert'
      );
    }
  }, [
    activeAlarm,
    activeAlarmMed,
    autoAlertConfig,
    primaryFamily.name,
    primaryFamily.phone,
    profile,
    secondsRemaining,
    showToast,
  ]);

  // GREEN "TAKEN" BUTTON HANDLER (Deducts from sheet/bottle & triggers <=5 refill reminder)
  const handleMarkTaken = useCallback(
    (medicineId: string, scheduledTime: string) => {
      const med = medicines.find((m) => m.id === medicineId);
      if (!med) return;

      stopRepeatingChime();
      stopSpeaking();

      const todayKey = getTodayDateKey();
      const key = makeDoseLogKey(todayKey, med.id, scheduledTime);
      const nowShort = formatCurrentTimeShort();

      const newRemaining = Math.max(0, med.remainingCount - med.doseAmount);
      const isNowLow =
        med.kind === 'syrup'
          ? Math.floor(newRemaining / Math.max(1, med.doseAmount)) <=
            med.refillAlertAt
          : newRemaining <= med.refillAlertAt;

      setMedicines((prev) =>
        prev.map((m) =>
          m.id === med.id ? { ...m, remainingCount: newRemaining } : m
        )
      );

      setDoseLogs((prev) => ({
        ...prev,
        [key]: {
          id: key,
          date: todayKey,
          medicineId: med.id,
          scheduledTime,
          status: 'taken',
          actionAt: nowShort,
        },
      }));

      // Resolve any open missed alert for this dose if taken late
      setMissedAlerts((prev) =>
        prev.map((a) =>
          a.doseLogKey === key ? { ...a, resolved: true } : a
        )
      );

      if (activeAlarm?.doseLogKey === key) {
        activeAlarmKeyRef.current = null;
        setActiveAlarm(null);
        setExpiredAlertId(null);
      }

      playSuccessChime();
      speakWithSettings(
        buildTakenVoiceMessage(voiceSettings.language, med.name, isNowLow)
      );

      if (isNowLow) {
        showToast(
          `Refill Reminder: ${med.name}`,
          med.kind === 'syrup'
            ? `Taken! Only ${newRemaining} ml left (≤ 5 doses). Please refill bottle soon.`
            : `Taken! Only ${newRemaining} tablet${
                newRemaining === 1 ? '' : 's'
              } left in sheet (≤ 5 left). Please refill soon!`,
          'warning'
        );
      } else {
        showToast(
          `${med.name} Marked Taken`,
          `Remaining: ${newRemaining} ${med.kind === 'syrup' ? 'ml' : 'tablets'}.`,
          'success'
        );
      }
    },
    [activeAlarm, medicines, showToast, speakWithSettings, voiceSettings.language]
  );

  // Add Medicine Handler
  const handleAddMedicine = useCallback(
    (medData: Omit<Medicine, 'id' | 'createdAt'>) => {
      const newMed: Medicine = {
        ...medData,
        name: sanitizeText(medData.name, 80),
        notes: medData.notes ? sanitizeText(medData.notes, 120) : undefined,
        id: `med-${Date.now()}`,
        createdAt: new Date().toISOString(),
      };
      setMedicines((prev) => [newMed, ...prev]);
      showToast(
        `${newMed.name} Registered`,
        `${newMed.times.length} daily alarm(s) set. Refill alert active at 5 left.`,
        'success'
      );
      setActiveTab('schedule');
    },
    [showToast]
  );

  const handleRefillMedicine = useCallback(
    (medicineId: string) => {
      const med = medicines.find((m) => m.id === medicineId);
      if (!med) return;
      const nextCount = med.remainingCount + med.sheetTotalCount;
      setMedicines((prev) =>
        prev.map((m) =>
          m.id === medicineId ? { ...m, remainingCount: nextCount } : m
        )
      );
      showToast(
        `${med.name} Refilled`,
        `Updated stock to ${nextCount} ${med.kind === 'syrup' ? 'ml' : 'tablets'}.`,
        'success'
      );
    },
    [medicines, showToast]
  );

  const handleDeleteMedicine = useCallback(
    (medicineId: string) => {
      setMedicines((prev) => prev.filter((m) => m.id !== medicineId));
      showToast('Medicine Removed', 'Removed from your daily schedule.', 'warning');
    },
    [showToast]
  );

  const handleTestVoiceSample = useCallback(
    (lang: Language) => {
      const sampleMed = medicines[0];
      const text = buildAlarmVoiceMessage({
        language: lang,
        patientName: profile?.patientName || 'Lakshmi Devi',
        medicineName: sampleMed?.name || 'Amlodipine',
        kind: sampleMed?.kind || 'tablet',
        doseAmount: sampleMed?.doseAmount || 1,
        mealTiming: sampleMed?.mealTiming || 'after_breakfast',
      });
      speakWithSettings(text, lang);
    },
    [medicines, profile?.patientName, speakWithSettings]
  );

  const handleInstallApp = async () => {
    if (!installPrompt) return;
    await installPrompt.prompt();
    await installPrompt.userChoice;
    setInstallPrompt(null);
  };

  // STEP 1: FIRST SCREEN — PATIENT DETAILS & FAMILY MEMBER CONTACT SETUP
  if (!profile) {
    return (
      <SetupScreen
        language={voiceSettings.language}
        onLanguageChange={(lang) =>
          setVoiceSettings((prev) => ({ ...prev, language: lang }))
        }
        onTestVoice={handleTestVoiceSample}
        onCompleteSetup={(newProfile) => {
          setProfile(newProfile);
          setActiveTab('register');
          showToast(
            'Profile Saved!',
            'Now register your tablets or syrups with sheet count & alarm times.',
            'success'
          );
        }}
      />
    );
  }

  const ui = UI_STRINGS[voiceSettings.language];
  const unresolvedAlerts = missedAlerts.filter((a) => !a.resolved);
  const lowStockCount = medicines.filter((m) =>
    m.kind === 'syrup'
      ? Math.floor(m.remainingCount / Math.max(1, m.doseAmount)) <= m.refillAlertAt
      : m.remainingCount <= m.refillAlertAt
  ).length;
  const alertsBadge = unresolvedAlerts.length + lowStockCount;

  const expiredAlertObj = expiredAlertId
    ? missedAlerts.find((a) => a.id === expiredAlertId) ?? null
    : null;

  const navItems: {
    key: AppTab;
    label: string;
    icon: React.FC<{ className?: string }>;
    badge?: number;
  }[] = [
    { key: 'schedule', label: ui.navSchedule, icon: CalendarClock },
    { key: 'register', label: ui.navRegister, icon: PlusCircle },
    { key: 'contacts', label: ui.navContacts, icon: PhoneCall },
    {
      key: 'alerts',
      label: ui.navAlerts,
      icon: Bell,
      badge: alertsBadge > 0 ? alertsBadge : undefined,
    },
  ];

  return (
    <div className="min-h-screen pb-24 text-[#102427] md:pb-12">
      {/* FROSTED GLASS APP HEADER (MOBILE, TABLET, LAPTOP) */}
      <header className="sticky top-0 z-40 border-b border-white/70 bg-white/80 shadow-2xs backdrop-blur-xl">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          {/* App Brand & Logo */}
          <div className="flex min-w-0 items-center gap-3">
            <AppLogo size="sm" />
            <div className="min-w-0">
              <h1 className="truncate text-base font-extrabold tracking-tight text-[#063B3F] sm:text-lg">
                CAREPLUSE
              </h1>
              <p className="truncate text-[11px] font-semibold text-[#526D73]">
                {profile.patientName} • {ui.appTagline}
              </p>
            </div>
          </div>

          {/* Desktop / Tablet Navigation Tabs */}
          <nav className="hidden items-center gap-1 rounded-2xl border border-[#DCEAEA] bg-[#F2F8F8]/90 p-1 shadow-2xs md:flex">
            {navItems.map(({ key, label, icon: Icon, badge }) => (
              <button
                key={key}
                type="button"
                onClick={() => setActiveTab(key)}
                className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-extrabold transition cursor-pointer lg:text-sm ${
                  activeTab === key
                    ? 'bg-gradient-to-r from-[#0B5D60] to-[#0F766E] text-white shadow-sm'
                    : 'text-[#4B646B] hover:bg-white hover:text-[#102427]'
                }`}
              >
                <Icon className="h-4 w-4" />
                <span>{label}</span>
                {badge !== undefined && (
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[10px] font-extrabold ${
                      activeTab === key
                        ? 'bg-white text-[#0B5D60]'
                        : 'bg-[#DC2626] text-white'
                    }`}
                  >
                    {badge}
                  </span>
                )}
              </button>
            ))}
          </nav>

          {/* Language Switcher + Install App Button */}
          <div className="flex items-center gap-2">
            {installPrompt && (
              <button
                type="button"
                onClick={handleInstallApp}
                className="hidden items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#15803D] to-[#16A34A] px-3.5 py-2 text-xs font-extrabold text-white shadow-sm hover:brightness-105 cursor-pointer sm:inline-flex"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Install App</span>
              </button>
            )}

            <div className="flex items-center gap-0.5 rounded-xl border border-[#DCEAEA] bg-[#F2F8F8] p-0.5">
              {(['en', 'te', 'hi'] as Language[]).map((lang) => (
                <button
                  key={lang}
                  type="button"
                  onClick={() =>
                    setVoiceSettings((prev) => ({ ...prev, language: lang }))
                  }
                  className={`rounded-lg px-2 py-1 text-[11px] font-extrabold transition cursor-pointer sm:px-2.5 sm:text-xs ${
                    voiceSettings.language === lang
                      ? 'bg-[#0B5D60] text-white shadow-2xs'
                      : 'text-[#4B646B] hover:bg-white'
                  }`}
                >
                  {lang === 'en' ? 'EN' : LANGUAGE_META[lang].nativeLabel}
                </button>
              ))}
            </div>
          </div>
        </div>
      </header>

      {/* MAIN APP CONTENT */}
      <main className="mx-auto max-w-6xl px-4 py-5 sm:px-6 sm:py-6">
        {activeTab === 'schedule' && (
          <ScheduleView
            now={now}
            profile={profile}
            primaryFamily={primaryFamily}
            medicines={medicines}
            doseLogs={doseLogs}
            unresolvedAlerts={unresolvedAlerts}
            language={voiceSettings.language}
            onMarkTaken={handleMarkTaken}
            onTriggerAlarm={(medId, tm) => launchAlarm(medId, tm, true)}
            onSpeakText={(txt) => speakWithSettings(txt)}
            onRefillMedicine={handleRefillMedicine}
            onMarkAlertChannelOpened={(alertId, ch) =>
              setMissedAlerts((prev) =>
                prev.map((a) =>
                  a.id === alertId
                    ? ch === 'sms'
                      ? { ...a, smsOpened: true }
                      : { ...a, whatsappOpened: true }
                    : a
                )
              )
            }
            onGoToRegister={() => setActiveTab('register')}
          />
        )}

        {activeTab === 'register' && (
          <MedicineRegistry
            medicines={medicines}
            language={voiceSettings.language}
            onAddMedicine={handleAddMedicine}
            onRefillMedicine={handleRefillMedicine}
            onDeleteMedicine={handleDeleteMedicine}
            onTestAlarm={(medId, tm) => launchAlarm(medId, tm, true)}
          />
        )}

        {activeTab === 'contacts' && (
          <ContactsPanel
            profile={profile}
            language={voiceSettings.language}
            onUpdatePatient={(updates) => {
              setProfile((prev) => (prev ? { ...prev, ...updates } : prev));
              showToast('Patient Contact Updated', 'Saved successfully.', 'success');
            }}
            onAddFamily={(contact) => {
              const added: FamilyContact = {
                ...contact,
                id: `fam-${Date.now()}`,
              };
              setProfile((prev) => {
                if (!prev) return prev;
                const base = contact.isPrimary
                  ? prev.familyContacts.map((c) => ({ ...c, isPrimary: false }))
                  : prev.familyContacts;
                return { ...prev, familyContacts: [...base, added] };
              });
              showToast(
                'Family Contact Added',
                `${contact.name} (${contact.phone}) saved.`,
                'success'
              );
            }}
            onUpdateFamily={(id, updates) => {
              setProfile((prev) =>
                prev
                  ? {
                      ...prev,
                      familyContacts: prev.familyContacts.map((c) =>
                        c.id === id ? { ...c, ...updates } : c
                      ),
                    }
                  : prev
              );
              showToast('Family Contact Updated', 'Saved successfully.', 'success');
            }}
            onDeleteFamily={(id) => {
              setProfile((prev) => {
                if (!prev || prev.familyContacts.length <= 1) return prev;
                let list = prev.familyContacts.filter((c) => c.id !== id);
                if (!list.some((c) => c.isPrimary)) {
                  list = list.map((c, idx) => ({ ...c, isPrimary: idx === 0 }));
                }
                return { ...prev, familyContacts: list };
              });
              showToast('Contact Removed', 'Family contact list updated.', 'warning');
            }}
            onSetPrimaryFamily={(id) => {
              setProfile((prev) =>
                prev
                  ? {
                      ...prev,
                      familyContacts: prev.familyContacts.map((c) => ({
                        ...c,
                        isPrimary: c.id === id,
                      })),
                    }
                  : prev
              );
              showToast(
                'Primary Contact Updated',
                '5-minute missed alerts will now go to this contact.',
                'success'
              );
            }}
          />
        )}

        {activeTab === 'alerts' && (
          <AlertsAndVoicePanel
            profile={profile}
            primaryFamily={primaryFamily}
            medicines={medicines}
            missedAlerts={missedAlerts}
            voiceSettings={voiceSettings}
            autoAlertConfig={autoAlertConfig}
            onUpdateVoiceSettings={(partial) =>
              setVoiceSettings((prev) => ({ ...prev, ...partial }))
            }
            onUpdateAutoAlertConfig={(partial) =>
              setAutoAlertConfig((prev) => ({ ...prev, ...partial }))
            }
            onTestAutoSend={async () => {
              const testMsg = buildMissedMedicineMessage({
                patientName: profile.patientName,
                medicineName: medicines[0]?.name || 'Test Medicine',
                doseLabel: medicines[0]
                  ? formatDoseLabel(medicines[0].kind, medicines[0].doseAmount, 'en')
                  : '1 Tablet',
                scheduledTime12h: formatCurrentTimeShort(),
              });
              const res = await dispatchAutomaticSms(autoAlertConfig, {
                patientName: profile.patientName,
                patientPhone: profile.patientPhone,
                familyName: primaryFamily.name,
                familyPhone: primaryFamily.phone,
                medicineName: medicines[0]?.name || 'Test Medicine',
                doseLabel: medicines[0]
                  ? formatDoseLabel(medicines[0].kind, medicines[0].doseAmount, 'en')
                  : '1 Tablet',
                scheduledTime: formatCurrentTimeShort(),
                message: testMsg,
              });
              if (res.smsDelivered) {
                showToast(
                  'Automatic SMS Sent!',
                  `Delivered directly to ${primaryFamily.name} (${primaryFamily.phone}) without pressing Send.`,
                  'success'
                );
              } else {
                showToast(
                  'Auto SMS Not Sent',
                  res.error || 'Install the Android APK or enter an SMS webhook URL.',
                  'alert'
                );
              }
              return res;
            }}
            onTestVoice={handleTestVoiceSample}
            onRefillMedicine={handleRefillMedicine}
            onMarkAlertChannelOpened={(alertId, ch) =>
              setMissedAlerts((prev) =>
                prev.map((a) =>
                  a.id === alertId
                    ? ch === 'sms'
                      ? { ...a, smsOpened: true }
                      : { ...a, whatsappOpened: true }
                    : a
                )
              )
            }
            onResolveAlert={(alertId) =>
              setMissedAlerts((prev) =>
                prev.map((a) => (a.id === alertId ? { ...a, resolved: true } : a))
              )
            }
          />
        )}
      </main>

      {/* MOBILE FLOATING BOTTOM NATIVE APP NAVIGATION BAR */}
      <nav className="fixed right-3 bottom-2.5 left-3 z-40 rounded-3xl border border-white/80 bg-white/90 px-2 pt-1.5 shadow-xl shadow-[#0B5D60]/12 backdrop-blur-xl pb-safe md:hidden">
        <div className="mx-auto grid max-w-md grid-cols-4 gap-1">
          {navItems.map(({ key, label, icon: Icon, badge }) => (
            <button
              key={key}
              type="button"
              onClick={() => setActiveTab(key)}
              className={`relative flex flex-col items-center justify-center gap-0.5 rounded-2xl py-2 text-[11px] font-extrabold transition cursor-pointer ${
                activeTab === key
                  ? 'bg-gradient-to-b from-[#E6F6F5] to-[#D5F0EE] text-[#084C52]'
                  : 'text-[#64748B]'
              }`}
            >
              <Icon className="h-5 w-5" />
              <span className="truncate">{label}</span>
              {badge !== undefined && (
                <span className="absolute top-1 right-3 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-[#DC2626] px-1 text-[10px] font-extrabold text-white">
                  {badge}
                </span>
              )}
            </button>
          ))}
        </div>
      </nav>

      {/* FULL-SCREEN REAL-TIME MEDICINE ALARM POPUP */}
      {activeAlarm && activeAlarmMed && (
        <MedicineAlarmModal
          medicine={activeAlarmMed}
          scheduledTime={activeAlarm.scheduledTime}
          profile={profile}
          primaryFamily={primaryFamily}
          language={voiceSettings.language}
          secondsRemaining={secondsRemaining}
          totalSeconds={activeAlarm.totalSeconds}
          expiredAlert={expiredAlertObj}
          onLanguageChange={(lang) =>
            setVoiceSettings((prev) => ({ ...prev, language: lang }))
          }
          onReplayVoice={(langOverride) => {
            const lang = langOverride ?? voiceSettings.language;
            speakWithSettings(
              buildAlarmVoiceMessage({
                language: lang,
                patientName: profile.patientName,
                medicineName: activeAlarmMed.name,
                kind: activeAlarmMed.kind,
                doseAmount: activeAlarmMed.doseAmount,
                mealTiming: activeAlarmMed.mealTiming,
              }),
              lang
            );
          }}
          onPressTaken={() =>
            handleMarkTaken(activeAlarmMed.id, activeAlarm.scheduledTime)
          }
          onFastTestExpiry={() => setSecondsRemaining(5)}
          onOpenAutoSetup={() => {
            activeAlarmKeyRef.current = null;
            stopRepeatingChime();
            stopSpeaking();
            setActiveAlarm(null);
            setExpiredAlertId(null);
            setActiveTab('alerts');
          }}
          onMarkAlertChannelOpened={(alertId, ch) =>
            setMissedAlerts((prev) =>
              prev.map((a) =>
                a.id === alertId
                  ? ch === 'sms'
                    ? { ...a, smsOpened: true }
                    : { ...a, whatsappOpened: true }
                  : a
              )
            )
          }
          onDismiss={() => {
            activeAlarmKeyRef.current = null;
            stopRepeatingChime();
            stopSpeaking();
            setActiveAlarm(null);
            setExpiredAlertId(null);
          }}
        />
      )}

      {/* LIVE TOAST FEEDBACK */}
      {toast && (
        <div className="fixed right-4 bottom-20 z-50 w-[calc(100%-2rem)] max-w-sm md:bottom-5">
          <div
            className={`flex items-start gap-3 rounded-2xl border-2 p-3.5 shadow-xl ${
              toast.tone === 'alert'
                ? 'border-[#DC2626] bg-[#FEF2F2] text-[#7F1D1D]'
                : toast.tone === 'warning'
                ? 'border-[#F59E0B] bg-[#FFFBEB] text-[#78350F]'
                : 'border-[#16A34A] bg-[#F0FDF4] text-[#14532D]'
            }`}
          >
            {toast.tone === 'alert' || toast.tone === 'warning' ? (
              <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0" />
            ) : (
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[#16A34A]" />
            )}
            <div className="flex-1">
              <p className="text-sm font-extrabold">{toast.title}</p>
              <p className="mt-0.5 text-xs font-semibold opacity-90">
                {toast.body}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setToast(null)}
              className="rounded-lg p-1 opacity-60 hover:opacity-100 cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
