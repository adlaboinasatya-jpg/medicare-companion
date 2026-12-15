import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BellRing, CheckCircle2, ShieldAlert, X } from 'lucide-react';
import {
  AppSettings,
  CallLogEntry,
  DoseRecord,
  FamilyContact,
  FamilyNotification,
  HistoryEntry,
  Language,
  Medicine,
} from './types';
import {
  INITIAL_CALL_LOGS,
  INITIAL_DOSES,
  INITIAL_FAMILY_CONTACTS,
  INITIAL_HISTORY,
  INITIAL_MEDICINES,
  INITIAL_NOTIFICATIONS,
  INITIAL_SETTINGS,
} from './data/initialData';
import { TRANSLATIONS } from './data/translations';
import {
  isSpeechRecognitionSupported,
  parseVoiceCommand,
  playAlertPing,
  playSuccessChime,
  speakText,
  startRepeatingChime,
  startVoiceRecognition,
  stopRepeatingChime,
  stopSpeaking,
} from './utils/audio';
import { formatTime12h, getCurrentFormattedTime } from './utils/time';
import { triggerRealPhoneCall } from './utils/phone';
import { Navbar } from './components/Navbar';
import { ElderlyView } from './components/ElderlyView';
import { CaregiverDashboard } from './components/CaregiverDashboard';
import { SmartAlarmModal } from './components/SmartAlarmModal';
import { CallFamilyModal } from './components/CallFamilyModal';

const STORAGE_KEY = 'medicare-companion-state-v2';

interface PersistedState {
  medicines: Medicine[];
  doses: DoseRecord[];
  notifications: FamilyNotification[];
  history: HistoryEntry[];
  callLogs: CallLogEntry[];
  settings: AppSettings;
}

function normalizeSettings(raw?: Partial<AppSettings>): AppSettings {
  const merged: AppSettings = { ...INITIAL_SETTINGS, ...(raw ?? {}) };
  let contacts: FamilyContact[] =
    Array.isArray(merged.familyContacts) && merged.familyContacts.length > 0
      ? merged.familyContacts
      : INITIAL_FAMILY_CONTACTS.map((c) =>
          c.isPrimary
            ? {
                ...c,
                name: merged.caregiverName || c.name,
                relation: merged.caregiverRelation || c.relation,
                phone: merged.caregiverPhone || c.phone,
              }
            : c
        );

  if (!contacts.some((c) => c.isPrimary)) {
    contacts = contacts.map((c, idx) => ({ ...c, isPrimary: idx === 0 }));
  }
  const primary = contacts.find((c) => c.isPrimary) ?? contacts[0];
  return {
    ...merged,
    elderlyPhone: merged.elderlyPhone || INITIAL_SETTINGS.elderlyPhone,
    elderlyNotes: merged.elderlyNotes || INITIAL_SETTINGS.elderlyNotes,
    caregiverName: primary.name,
    caregiverRelation: primary.relation,
    caregiverPhone: primary.phone,
    familyContacts: contacts,
  };
}

function loadState(): PersistedState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return {
        medicines: INITIAL_MEDICINES,
        doses: INITIAL_DOSES,
        notifications: INITIAL_NOTIFICATIONS,
        history: INITIAL_HISTORY,
        callLogs: INITIAL_CALL_LOGS,
        settings: normalizeSettings(INITIAL_SETTINGS),
      };
    }
    const parsed = JSON.parse(raw) as Partial<PersistedState>;
    return {
      medicines: parsed.medicines ?? INITIAL_MEDICINES,
      doses: parsed.doses ?? INITIAL_DOSES,
      notifications: parsed.notifications ?? INITIAL_NOTIFICATIONS,
      history: parsed.history ?? INITIAL_HISTORY,
      callLogs: parsed.callLogs ?? INITIAL_CALL_LOGS,
      settings: normalizeSettings(parsed.settings),
    };
  } catch {
    return {
      medicines: INITIAL_MEDICINES,
      doses: INITIAL_DOSES,
      notifications: INITIAL_NOTIFICATIONS,
      history: INITIAL_HISTORY,
      callLogs: INITIAL_CALL_LOGS,
      settings: normalizeSettings(INITIAL_SETTINGS),
    };
  }
}

interface ToastState {
  id: string;
  title: string;
  body: string;
  tone: 'success' | 'alert' | 'info';
  actionLabel?: string;
  onAction?: () => void;
}

export function App() {
  const initial = useMemo(() => loadState(), []);

  const [mode, setMode] = useState<'elderly' | 'caregiver'>('elderly');
  const [supportFocusSignal, setSupportFocusSignal] = useState<number>(0);
  const [medicines, setMedicines] = useState<Medicine[]>(initial.medicines);
  const [doses, setDoses] = useState<DoseRecord[]>(initial.doses);
  const [notifications, setNotifications] = useState<FamilyNotification[]>(
    initial.notifications
  );
  const [history, setHistory] = useState<HistoryEntry[]>(initial.history);
  const [callLogs, setCallLogs] = useState<CallLogEntry[]>(initial.callLogs);
  const [settings, setSettings] = useState<AppSettings>(initial.settings);

  // Active Smart Alarm state
  const [activeAlarmDoseId, setActiveAlarmDoseId] = useState<string | null>(
    null
  );
  const [secondsRemaining, setSecondsRemaining] = useState<number>(0);
  const [totalGraceSeconds, setTotalGraceSeconds] = useState<number>(15);
  const [graceExpired, setGraceExpired] = useState<boolean>(false);
  const alertFiredRef = useRef<boolean>(false);

  // Voice Interaction state
  const [isListening, setIsListening] = useState(false);
  const [lastVoiceTranscript, setLastVoiceTranscript] = useState('');
  const [lastVoiceReply, setLastVoiceReply] = useState('');
  const stopRecRef = useRef<(() => void) | null>(null);

  // Active Real-Time Support Call Modal state
  const [callTarget, setCallTarget] = useState<{
    logId: string;
    name: string;
    relation: string;
    phone: string;
    role: 'elderly' | 'family';
  } | null>(null);

  // Floating Toast state
  const [toast, setToast] = useState<ToastState | null>(null);

  // Persist to localStorage
  useEffect(() => {
    try {
      const payload: PersistedState = {
        medicines,
        doses,
        notifications,
        history,
        callLogs,
        settings,
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // ignore storage quota errors
    }
  }, [medicines, doses, notifications, history, callLogs, settings]);

  const showToast = useCallback((next: Omit<ToastState, 'id'>) => {
    const id = `toast-${Date.now()}`;
    setToast({ ...next, id });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 6500);
    return () => window.clearTimeout(t);
  }, [toast]);

  const activeAlarmDose = useMemo(
    () => doses.find((d) => d.id === activeAlarmDoseId) ?? null,
    [doses, activeAlarmDoseId]
  );

  const activeAlarmMed = useMemo(
    () =>
      activeAlarmDose
        ? medicines.find((m) => m.id === activeAlarmDose.medicineId) ?? null
        : null,
    [medicines, activeAlarmDose]
  );

  const speakWithSettings = useCallback(
    (text: string, langOverride?: Language) => {
      const lang = langOverride ?? settings.language;
      speakText(text, lang, {
        rate: settings.voiceRate,
        pitch: settings.voicePitch,
        voiceURI: settings.preferredVoiceURI?.[lang],
      });
    },
    [settings.language, settings.voiceRate, settings.voicePitch, settings.preferredVoiceURI]
  );

  // Trigger alarm for a specific dose
  const triggerAlarmForDose = useCallback(
    (doseId: string) => {
      const targetDose = doses.find((d) => d.id === doseId);
      if (!targetDose) return;
      const med = medicines.find((m) => m.id === targetDose.medicineId);
      if (!med) return;

      const graceSecs = settings.demoFastGraceMode
        ? 15
        : settings.gracePeriodMinutes * 60;

      alertFiredRef.current = false;
      setGraceExpired(false);
      setTotalGraceSeconds(graceSecs);
      setSecondsRemaining(graceSecs);
      setActiveAlarmDoseId(doseId);

      setDoses((prev) =>
        prev.map((d) => (d.id === doseId ? { ...d, status: 'ringing' } : d))
      );

      startRepeatingChime();

      if (settings.voiceAutoSpeak) {
        const t = TRANSLATIONS[settings.language];
        const spoken = t.alarmSpoken(
          t.slotLabels[targetDose.slot],
          med.doseQuantity,
          med.doseUnit,
          med.instruction[settings.language]
        );
        window.setTimeout(() => speakWithSettings(spoken), 450);
      }
    },
    [doses, medicines, settings, speakWithSettings]
  );

  // Trigger next available pending dose for instant Ideathon Demo button
  const handleTriggerDemoAlarm = useCallback(() => {
    const candidate =
      doses.find(
        (d) =>
          d.status === 'upcoming' ||
          d.status === 'snoozed' ||
          d.status === 'unconfirmed'
      ) || doses[0];

    if (!candidate) return;
    // If all doses were already taken, temporarily re-open the first dose for demo
    if (candidate.status === 'taken') {
      setDoses((prev) =>
        prev.map((d) =>
          d.id === candidate.id ? { ...d, status: 'upcoming' } : d
        )
      );
    }
    triggerAlarmForDose(candidate.id);
  }, [doses, triggerAlarmForDose]);

  // Grace period countdown effect while alarm is active
  useEffect(() => {
    if (!activeAlarmDoseId) {
      stopRepeatingChime();
      return;
    }

    const timer = window.setInterval(() => {
      setSecondsRemaining((prev) => {
        if (prev <= 1) {
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => window.clearInterval(timer);
  }, [activeAlarmDoseId]);

  // Fire Family Notification when grace timer reaches 0
  useEffect(() => {
    if (
      !activeAlarmDoseId ||
      secondsRemaining > 0 ||
      alertFiredRef.current ||
      !activeAlarmDose ||
      !activeAlarmMed
    ) {
      return;
    }

    alertFiredRef.current = true;
    setGraceExpired(true);
    playAlertPing();

    const nowTime = getCurrentFormattedTime();
    const graceLabel = settings.demoFastGraceMode
      ? `${settings.gracePeriodMinutes}-minute (demo 15s)`
      : `${settings.gracePeriodMinutes}-minute`;

    setDoses((prev) =>
      prev.map((d) =>
        d.id === activeAlarmDoseId
          ? { ...d, status: 'unconfirmed', alertSentAt: nowTime }
          : d
      )
    );

    const newNotif: FamilyNotification = {
      id: `notif-${Date.now()}`,
      type: 'unconfirmed_dose',
      title: `Unconfirmed Dose Alert: ${activeAlarmMed.name}`,
      message: `${settings.elderlyName} has not confirmed the ${activeAlarmDose.slot} dose (${formatTime12h(
        activeAlarmDose.scheduledTime
      )}) within the ${graceLabel} grace period. Please check in by phone — the phone may be offline or the dose may have been taken without logging.`,
      timestamp: nowTime,
      read: false,
      doseId: activeAlarmDose.id,
      medicineId: activeAlarmMed.id,
      severity: 'critical',
      channel: 'Push & SMS',
    };

    setNotifications((prev) => [newNotif, ...prev]);

    setHistory((prev) => [
      {
        id: `hist-${Date.now()}`,
        timestamp: `Today, ${nowTime}`,
        medicineName: activeAlarmMed.name,
        action: `Grace Period Expired → Family Alert Sent to ${settings.caregiverName}`,
        actor: 'MediCare Auto-Escalation',
        type: 'alert',
      },
      ...prev,
    ]);

    showToast({
      title: `SMS & Push Sent to ${settings.caregiverName} (${settings.caregiverRelation})`,
      body: `Unconfirmed ${activeAlarmMed.name} (${formatTime12h(
        activeAlarmDose.scheduledTime
      )}) alert delivered to Caregiver Dashboard.`,
      tone: 'alert',
      actionLabel: 'Open Caregiver View',
      onAction: () => {
        stopRepeatingChime();
        stopSpeaking();
        setActiveAlarmDoseId(null);
        setMode('caregiver');
      },
    });
  }, [
    activeAlarmDoseId,
    secondsRemaining,
    activeAlarmDose,
    activeAlarmMed,
    settings,
    showToast,
  ]);

  // Confirm Dose (Reduces stock ONLY after confirmation!)
  const confirmDose = useCallback(
    (doseId: string, by: 'elderly' | 'caregiver' | 'voice' = 'elderly') => {
      const targetDose = doses.find((d) => d.id === doseId);
      if (!targetDose || targetDose.status === 'taken') return;

      const med = medicines.find((m) => m.id === targetDose.medicineId);
      if (!med) return;

      stopRepeatingChime();
      stopSpeaking();
      if (activeAlarmDoseId === doseId) {
        setActiveAlarmDoseId(null);
      }

      const nowTime = getCurrentFormattedTime();
      const oldStock = med.remainingStock;
      const newStock = Math.max(0, oldStock - med.doseQuantity);

      setDoses((prev) =>
        prev.map((d) =>
          d.id === doseId
            ? {
                ...d,
                status: 'taken',
                confirmedAt: nowTime,
                confirmedBy: by,
              }
            : d
        )
      );

      setMedicines((prev) =>
        prev.map((m) =>
          m.id === med.id
            ? {
                ...m,
                remainingStock: newStock,
                confirmedDosesCount: m.confirmedDosesCount + 1,
              }
            : m
        )
      );

      const actorLabel =
        by === 'voice'
          ? `${settings.elderlyName} (Voice Command)`
          : by === 'caregiver'
          ? `${settings.caregiverName} (Caregiver Verified)`
          : `${settings.elderlyName} (One-Tap)`;

      setHistory((prev) => [
        {
          id: `hist-${Date.now()}`,
          timestamp: `Today, ${nowTime}`,
          medicineName: med.name,
          action: `Confirmed ${targetDose.slot} dose (${med.doseQuantity} ${med.doseUnit}${
            med.doseQuantity > 1 ? 's' : ''
          })`,
          actor: actorLabel,
          stockChange: `${oldStock} → ${newStock} ${med.doseUnit}s`,
          type: 'taken',
        },
        ...prev,
      ]);

      const newNotifs: FamilyNotification[] = [
        {
          id: `notif-conf-${Date.now()}`,
          type: 'dose_confirmed',
          title: `Dose Confirmed: ${med.name}`,
          message: `${actorLabel} confirmed ${med.doseQuantity} ${med.doseUnit}${
            med.doseQuantity > 1 ? 's' : ''
          } at ${nowTime}. Remaining stock: ${newStock}.`,
          timestamp: nowTime,
          read: by === 'caregiver',
          doseId: targetDose.id,
          medicineId: med.id,
          severity: 'success',
          channel: 'App Alert',
        },
      ];

      if (newStock <= med.lowStockThreshold) {
        newNotifs.unshift({
          id: `notif-low-${Date.now() + 1}`,
          type: 'low_stock',
          title: `Low Stock Refill Needed: ${med.name}`,
          message: `Only ${newStock} ${med.doseUnit}${
            newStock === 1 ? '' : 's'
          } remaining for ${settings.elderlyName}. Please arrange a refill.`,
          timestamp: nowTime,
          read: false,
          medicineId: med.id,
          severity: 'warning',
          channel: 'Push & SMS',
        });
      }

      setNotifications((prev) => [...newNotifs, ...prev]);

      playSuccessChime();
      if (by !== 'caregiver') {
        const t = TRANSLATIONS[settings.language];
        speakWithSettings(t.voiceResponses.taken);
      }

      showToast({
        title: `${med.name} Confirmed!`,
        body: `Stock reduced from ${oldStock} to ${newStock} ${med.doseUnit}s.`,
        tone: 'success',
      });
    },
    [doses, medicines, activeAlarmDoseId, settings, showToast]
  );

  const snoozeDose = useCallback(
    (doseId: string) => {
      stopRepeatingChime();
      stopSpeaking();
      if (activeAlarmDoseId === doseId) {
        setActiveAlarmDoseId(null);
      }
      setDoses((prev) =>
        prev.map((d) =>
          d.id === doseId
            ? { ...d, status: 'snoozed', snoozeCount: d.snoozeCount + 1 }
            : d
        )
      );
      const t = TRANSLATIONS[settings.language];
      speakWithSettings(t.voiceResponses.snooze);
      showToast({
        title: 'Reminder Snoozed',
        body: 'MediCare Companion will remind again shortly.',
        tone: 'info',
      });
    },
    [activeAlarmDoseId, settings.language, showToast]
  );

  const markDoseMissed = useCallback(
    (doseId: string) => {
      const target = doses.find((d) => d.id === doseId);
      if (!target) return;
      const med = medicines.find((m) => m.id === target.medicineId);
      setDoses((prev) =>
        prev.map((d) => (d.id === doseId ? { ...d, status: 'missed' } : d))
      );
      if (med) {
        setHistory((prev) => [
          {
            id: `hist-miss-${Date.now()}`,
            timestamp: `Today, ${getCurrentFormattedTime()}`,
            medicineName: med.name,
            action: `Marked ${target.slot} dose as missed (stock unchanged)`,
            actor: `${settings.caregiverName} (Caregiver)`,
            type: 'missed',
          },
          ...prev,
        ]);
      }
    },
    [doses, medicines, settings.caregiverName]
  );

  const initiateRealSupportCall = useCallback(
    (target: {
      name: string;
      relation: string;
      phone: string;
      role: 'elderly' | 'family';
      channel: 'Phone Call' | 'SMS' | 'WhatsApp';
      initiatedFrom?: 'elderly' | 'caregiver' | 'voice' | 'alarm';
      skipDialTrigger?: boolean;
    }) => {
      stopRepeatingChime();
      const nowTime = getCurrentFormattedTime();
      const logId = `call-${Date.now()}`;
      const initiatedFrom =
        target.initiatedFrom ?? (mode === 'elderly' ? 'elderly' : 'caregiver');

      const newLog: CallLogEntry = {
        id: logId,
        timestamp: `Today, ${nowTime}`,
        targetName: target.name,
        targetRelation: target.relation,
        targetPhone: target.phone,
        targetRole: target.role,
        channel: target.channel,
        initiatedFrom,
      };
      setCallLogs((prev) => [newLog, ...prev]);

      setHistory((prev) => [
        {
          id: `hist-call-${Date.now()}`,
          timestamp: `Today, ${nowTime}`,
          medicineName: 'Support Call System',
          action: `${target.channel} placed to ${target.name} (${target.relation}) — ${target.phone}`,
          actor:
            initiatedFrom === 'voice'
              ? `${settings.elderlyName} (Voice Command)`
              : initiatedFrom === 'alarm'
              ? `${settings.elderlyName} (Smart Alarm)`
              : initiatedFrom === 'caregiver'
              ? `${settings.caregiverName} (Caregiver)`
              : `${settings.elderlyName} (Elderly Mode)`,
          type: 'call',
        },
        ...prev,
      ]);

      if (target.role === 'family') {
        setNotifications((prev) => [
          {
            id: `notif-call-${Date.now()}`,
            type: 'call_requested',
            title: `${settings.elderlyName} Initiated Real ${target.channel}`,
            message: `Direct ${target.channel.toLowerCase()} connected to ${target.name} (${target.relation}) at ${target.phone}.`,
            timestamp: nowTime,
            read: false,
            severity: 'info',
            channel: 'Emergency Call',
          },
          ...prev,
        ]);
      }

      if (target.channel === 'Phone Call') {
        if (!target.skipDialTrigger) {
          triggerRealPhoneCall(target.phone);
        }
        setCallTarget({
          logId,
          name: target.name,
          relation: target.relation,
          phone: target.phone,
          role: target.role,
        });
      } else {
        showToast({
          title: `Opening ${target.channel} for ${target.name}`,
          body: `Connecting directly to ${target.phone}.`,
          tone: 'info',
        });
      }
    },
    [mode, settings.caregiverName, settings.elderlyName, showToast]
  );

  const handleEndCall = useCallback(
    (durationSeconds: number) => {
      if (callTarget) {
        setCallLogs((prev) =>
          prev.map((entry) =>
            entry.id === callTarget.logId
              ? { ...entry, durationSeconds }
              : entry
          )
        );
      }
      setCallTarget(null);
    },
    [callTarget]
  );

  const handleCallFamily = useCallback(
    (
      initiatedFrom: 'elderly' | 'caregiver' | 'voice' | 'alarm' = 'elderly',
      skipDialTrigger = false
    ) => {
      const primary =
        settings.familyContacts.find((c) => c.isPrimary) ??
        settings.familyContacts[0];
      initiateRealSupportCall({
        name: primary?.name ?? settings.caregiverName,
        relation: primary?.relation ?? settings.caregiverRelation,
        phone: primary?.phone ?? settings.caregiverPhone,
        role: 'family',
        channel: 'Phone Call',
        initiatedFrom,
        skipDialTrigger,
      });
    },
    [initiateRealSupportCall, settings]
  );

  const handleCallElderly = useCallback(
    (skipDialTrigger = false) => {
      initiateRealSupportCall({
        name: settings.elderlyName,
        relation: 'Elderly Person',
        phone: settings.elderlyPhone,
        role: 'elderly',
        channel: 'Phone Call',
        initiatedFrom: 'caregiver',
        skipDialTrigger,
      });
    },
    [initiateRealSupportCall, settings.elderlyName, settings.elderlyPhone]
  );

  // Contact Management Handlers (Elderly Person + Family Contacts)
  const handleUpdateElderlyContact = useCallback(
    (data: { elderlyName: string; elderlyPhone: string; elderlyNotes: string }) => {
      setSettings((prev) => ({
        ...prev,
        elderlyName: data.elderlyName,
        elderlyPhone: data.elderlyPhone,
        elderlyNotes: data.elderlyNotes,
      }));
      showToast({
        title: 'Elderly Contact Updated',
        body: `Saved ${data.elderlyName} (${data.elderlyPhone}) for real-time phone calls.`,
        tone: 'success',
      });
    },
    [showToast]
  );

  const handleAddFamilyContact = useCallback(
    (contact: Omit<FamilyContact, 'id'>) => {
      const newContact: FamilyContact = {
        ...contact,
        id: `fam-${Date.now()}`,
      };
      setSettings((prev) => {
        const baseList = contact.isPrimary
          ? prev.familyContacts.map((c) => ({ ...c, isPrimary: false }))
          : prev.familyContacts;
        const nextList = [...baseList, newContact];
        const primary = nextList.find((c) => c.isPrimary) ?? nextList[0];
        return {
          ...prev,
          familyContacts: nextList,
          caregiverName: primary.name,
          caregiverRelation: primary.relation,
          caregiverPhone: primary.phone,
        };
      });
      showToast({
        title: 'Family Contact Added',
        body: `${contact.name} (${contact.phone}) is ready for one-tap phone calls.`,
        tone: 'success',
      });
    },
    [showToast]
  );

  const handleUpdateFamilyContact = useCallback(
    (id: string, updates: Partial<FamilyContact>) => {
      setSettings((prev) => {
        const nextList = prev.familyContacts.map((c) =>
          c.id === id ? { ...c, ...updates } : c
        );
        const primary = nextList.find((c) => c.isPrimary) ?? nextList[0];
        return {
          ...prev,
          familyContacts: nextList,
          caregiverName: primary?.name ?? prev.caregiverName,
          caregiverRelation: primary?.relation ?? prev.caregiverRelation,
          caregiverPhone: primary?.phone ?? prev.caregiverPhone,
        };
      });
      showToast({
        title: 'Family Contact Updated',
        body: 'Phone number and contact details saved.',
        tone: 'success',
      });
    },
    [showToast]
  );

  const handleDeleteFamilyContact = useCallback(
    (id: string) => {
      setSettings((prev) => {
        if (prev.familyContacts.length <= 1) return prev;
        let nextList = prev.familyContacts.filter((c) => c.id !== id);
        if (!nextList.some((c) => c.isPrimary) && nextList.length > 0) {
          nextList = nextList.map((c, idx) => ({ ...c, isPrimary: idx === 0 }));
        }
        const primary = nextList.find((c) => c.isPrimary) ?? nextList[0];
        return {
          ...prev,
          familyContacts: nextList,
          caregiverName: primary.name,
          caregiverRelation: primary.relation,
          caregiverPhone: primary.phone,
        };
      });
      showToast({
        title: 'Family Contact Removed',
        body: 'Contact list updated.',
        tone: 'info',
      });
    },
    [showToast]
  );

  const handleSetPrimaryFamilyContact = useCallback(
    (id: string) => {
      setSettings((prev) => {
        const nextList = prev.familyContacts.map((c) => ({
          ...c,
          isPrimary: c.id === id,
        }));
        const primary = nextList.find((c) => c.isPrimary) ?? nextList[0];
        return {
          ...prev,
          familyContacts: nextList,
          caregiverName: primary.name,
          caregiverRelation: primary.relation,
          caregiverPhone: primary.phone,
        };
      });
      showToast({
        title: 'Primary Family Contact Updated',
        body: 'Escalation alerts and quick-call buttons now connect to this contact.',
        tone: 'success',
      });
    },
    [showToast]
  );

  const handleUpdateSettings = useCallback((partial: Partial<AppSettings>) => {
    setSettings((prev) => {
      const next: AppSettings = { ...prev, ...partial };
      if (
        partial.caregiverName !== undefined ||
        partial.caregiverRelation !== undefined ||
        partial.caregiverPhone !== undefined
      ) {
        const hasPrimary = next.familyContacts.some((c) => c.isPrimary);
        next.familyContacts = next.familyContacts.map((c, idx) =>
          c.isPrimary || (!hasPrimary && idx === 0)
            ? {
                ...c,
                name: next.caregiverName,
                relation: next.caregiverRelation,
                phone: next.caregiverPhone,
                isPrimary: true,
              }
            : c
        );
      }
      return next;
    });
  }, []);

  const handleOpenSupportCalls = useCallback(() => {
    setSupportFocusSignal((n) => n + 1);
    window.setTimeout(() => {
      document
        .getElementById('support-call-system')
        ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 80);
  }, []);

  // Voice Command Execution (works for real mic transcript AND 1-tap voice demo chips)
  const executeVoiceTranscript = useCallback(
    (transcript: string) => {
      setLastVoiceTranscript(transcript);
      const intent = parseVoiceCommand(transcript);
      const t = TRANSLATIONS[settings.language];

      if (intent === 'taken') {
        const targetId =
          activeAlarmDoseId ||
          doses.find(
            (d) =>
              d.status === 'ringing' ||
              d.status === 'unconfirmed' ||
              d.status === 'snoozed' ||
              d.status === 'upcoming'
          )?.id;

        if (targetId) {
          setLastVoiceReply(t.voiceResponses.taken);
          confirmDose(targetId, 'voice');
        } else {
          setLastVoiceReply(t.voiceResponses.noActiveDose);
          speakWithSettings(t.voiceResponses.noActiveDose);
        }
        return;
      }

      if (intent === 'snooze') {
        const targetId =
          activeAlarmDoseId ||
          doses.find((d) => d.status === 'ringing' || d.status === 'upcoming')
            ?.id;
        setLastVoiceReply(t.voiceResponses.snooze);
        if (targetId) {
          snoozeDose(targetId);
        } else {
          speakWithSettings(t.voiceResponses.snooze);
        }
        return;
      }

      if (intent === 'call') {
        const reply = t.voiceResponses.call(settings.caregiverName);
        setLastVoiceReply(reply);
        speakWithSettings(reply);
        handleCallFamily('voice');
        return;
      }

      if (intent === 'show') {
        const pending = doses.filter(
          (d) => d.status !== 'taken' && d.status !== 'missed'
        ).length;
        const reply = t.voiceResponses.show(pending, doses.length);
        setLastVoiceReply(reply);
        speakWithSettings(reply);
        setMode('elderly');
        return;
      }

      setLastVoiceReply(t.voiceResponses.unknown);
      speakWithSettings(t.voiceResponses.unknown);
    },
    [
      activeAlarmDoseId,
      confirmDose,
      doses,
      handleCallFamily,
      settings.caregiverName,
      settings.language,
      snoozeDose,
    ]
  );

  const handleStartVoice = useCallback(() => {
    if (isListening) {
      stopRecRef.current?.();
      setIsListening(false);
      return;
    }

    if (!isSpeechRecognitionSupported()) {
      showToast({
        title: 'Microphone Speech API Not Available in This Browser',
        body: 'Tap any of the 4 voice command buttons below to test multilingual voice control!',
        tone: 'info',
      });
      return;
    }

    stopSpeaking();
    setIsListening(true);
    stopRecRef.current = startVoiceRecognition(
      settings.language,
      (transcript) => {
        setIsListening(false);
        executeVoiceTranscript(transcript);
      },
      () => {
        setIsListening(false);
      }
    );
  }, [isListening, settings.language, executeVoiceTranscript, showToast]);

  // Add New Medicine (Feature 1)
  const handleAddMedicine = useCallback(
    (medData: Omit<Medicine, 'id' | 'confirmedDosesCount'>) => {
      const newMedId = `med-${Date.now()}`;
      const newMed: Medicine = {
        ...medData,
        id: newMedId,
        confirmedDosesCount: 0,
      };

      const newDoses: DoseRecord[] = newMed.schedules.map((sch, idx) => ({
        id: `dose-${Date.now()}-${idx}`,
        medicineId: newMedId,
        slot: sch.slot,
        scheduledTime: sch.time,
        status: 'upcoming',
        snoozeCount: 0,
      }));

      setMedicines((prev) => [newMed, ...prev]);
      setDoses((prev) => [...prev, ...newDoses]);
      setHistory((prev) => [
        {
          id: `hist-reg-${Date.now()}`,
          timestamp: `Today, ${getCurrentFormattedTime()}`,
          medicineName: newMed.name,
          action: `Registered (${newMed.totalInitialStock} ${newMed.doseUnit}s, ${newMed.schedules.length}x daily)`,
          actor: `${settings.caregiverName} (Prescription Verified)`,
          type: 'registered',
        },
        ...prev,
      ]);

      showToast({
        title: `Registered ${newMed.name}`,
        body: `Added to Elderly View with ${newDoses.length} daily reminder${
          newDoses.length > 1 ? 's' : ''
        }.`,
        tone: 'success',
      });
    },
    [settings.caregiverName, showToast]
  );

  // Refill Stock (Feature 3)
  const handleRefillMedicine = useCallback(
    (medicineId: string, amount: number) => {
      const med = medicines.find((m) => m.id === medicineId);
      if (!med) return;
      const oldStock = med.remainingStock;
      const newStock = oldStock + amount;

      setMedicines((prev) =>
        prev.map((m) =>
          m.id === medicineId
            ? {
                ...m,
                remainingStock: newStock,
                totalInitialStock: Math.max(m.totalInitialStock, newStock),
              }
            : m
        )
      );

      const nowTime = getCurrentFormattedTime();
      setHistory((prev) => [
        {
          id: `hist-refill-${Date.now()}`,
          timestamp: `Today, ${nowTime}`,
          medicineName: med.name,
          action: `Refilled +${amount} ${med.doseUnit}s`,
          actor: `${settings.caregiverName} (Caregiver)`,
          stockChange: `${oldStock} → ${newStock} ${med.doseUnit}s`,
          type: 'refill',
        },
        ...prev,
      ]);

      setNotifications((prev) => [
        {
          id: `notif-refill-${Date.now()}`,
          type: 'refill_done',
          title: `Stock Refilled: ${med.name}`,
          message: `${settings.caregiverName} added +${amount} ${med.doseUnit}s. New stock total: ${newStock}.`,
          timestamp: nowTime,
          read: true,
          medicineId,
          severity: 'success',
          channel: 'App Alert',
        },
        ...prev,
      ]);

      showToast({
        title: `Refilled ${med.name}`,
        body: `Inventory updated to ${newStock} ${med.doseUnit}s.`,
        tone: 'success',
      });
    },
    [medicines, settings.caregiverName, showToast]
  );

  const handleDeleteMedicine = useCallback((medicineId: string) => {
    setMedicines((prev) => prev.filter((m) => m.id !== medicineId));
    setDoses((prev) => prev.filter((d) => d.medicineId !== medicineId));
  }, []);

  const handleResetDemo = useCallback(() => {
    stopRepeatingChime();
    stopSpeaking();
    setActiveAlarmDoseId(null);
    setMedicines(INITIAL_MEDICINES);
    setDoses(INITIAL_DOSES);
    setNotifications(INITIAL_NOTIFICATIONS);
    setHistory(INITIAL_HISTORY);
    setCallLogs(INITIAL_CALL_LOGS);
    setSettings(normalizeSettings(INITIAL_SETTINGS));
    setLastVoiceTranscript('');
    setLastVoiceReply('');
    localStorage.removeItem(STORAGE_KEY);
    showToast({
      title: 'Demo Data Reset',
      body: 'Restored initial medicines, 30 → 22 stock example, and schedule.',
      tone: 'info',
    });
  }, [showToast]);

  const unreadNotifications = notifications.filter((n) => !n.read).length;

  return (
    <div className="min-h-screen bg-[#FBF9F5] text-[#1C252C]">
      <Navbar
        mode={mode}
        onModeChange={setMode}
        settings={settings}
        onLanguageChange={(lang: Language) =>
          setSettings((prev) => ({ ...prev, language: lang }))
        }
        unreadNotifications={unreadNotifications}
        onTriggerDemoAlarm={handleTriggerDemoAlarm}
        onToggleFastGrace={() =>
          setSettings((prev) => ({
            ...prev,
            demoFastGraceMode: !prev.demoFastGraceMode,
          }))
        }
        onResetDemo={handleResetDemo}
        onOpenSupportCalls={handleOpenSupportCalls}
        hasActiveAlarm={Boolean(activeAlarmDoseId)}
      />

      {mode === 'elderly' ? (
        <ElderlyView
          medicines={medicines}
          doses={doses}
          settings={settings}
          callLogs={callLogs}
          isListening={isListening}
          lastVoiceTranscript={lastVoiceTranscript}
          lastVoiceReply={lastVoiceReply}
          onStartVoice={handleStartVoice}
          onSimulateVoiceCommand={executeVoiceTranscript}
          onConfirmDose={(id, via) => confirmDose(id, via ?? 'elderly')}
          onSnoozeDose={snoozeDose}
          onTriggerAlarmForDose={triggerAlarmForDose}
          onSpeakText={(txt) => speakWithSettings(txt)}
          onCallFamily={(skipDial) => handleCallFamily('elderly', skipDial)}
          onUpdateElderlyContact={handleUpdateElderlyContact}
          onAddFamilyContact={handleAddFamilyContact}
          onUpdateFamilyContact={handleUpdateFamilyContact}
          onDeleteFamilyContact={handleDeleteFamilyContact}
          onSetPrimaryFamilyContact={handleSetPrimaryFamilyContact}
          onInitiateRealCall={(target) =>
            initiateRealSupportCall({ ...target, initiatedFrom: 'elderly' })
          }
        />
      ) : (
        <CaregiverDashboard
          medicines={medicines}
          doses={doses}
          notifications={notifications}
          history={history}
          callLogs={callLogs}
          settings={settings}
          supportFocusSignal={supportFocusSignal}
          onConfirmDoseByCaregiver={(id) => confirmDose(id, 'caregiver')}
          onMarkDoseMissed={markDoseMissed}
          onTriggerAlarmForDose={triggerAlarmForDose}
          onRefillMedicine={handleRefillMedicine}
          onDeleteMedicine={handleDeleteMedicine}
          onAddMedicine={handleAddMedicine}
          onMarkAllRead={() =>
            setNotifications((prev) => prev.map((n) => ({ ...n, read: true })))
          }
          onUpdateSettings={handleUpdateSettings}
          onTestVoice={(lang) => {
            const t = TRANSLATIONS[lang];
            speakWithSettings(
              t.alarmSpoken(
                t.slotLabels.morning,
                1,
                'tablet',
                medicines[0]?.instruction[lang] ?? ''
              ),
              lang
            );
          }}
          onCallElderly={handleCallElderly}
          onUpdateElderlyContact={handleUpdateElderlyContact}
          onAddFamilyContact={handleAddFamilyContact}
          onUpdateFamilyContact={handleUpdateFamilyContact}
          onDeleteFamilyContact={handleDeleteFamilyContact}
          onSetPrimaryFamilyContact={handleSetPrimaryFamilyContact}
          onInitiateRealCall={(target) =>
            initiateRealSupportCall({ ...target, initiatedFrom: 'caregiver' })
          }
        />
      )}

      {/* Feature 2 & 4: Full-Screen Smart Medicine Alarm Modal */}
      {activeAlarmDose && activeAlarmMed && (
        <SmartAlarmModal
          dose={activeAlarmDose}
          medicine={activeAlarmMed}
          settings={settings}
          secondsRemaining={secondsRemaining}
          totalGraceSeconds={totalGraceSeconds}
          graceExpired={graceExpired}
          isListening={isListening}
          onConfirm={() => confirmDose(activeAlarmDose.id, 'elderly')}
          onSnooze={() => snoozeDose(activeAlarmDose.id)}
          onCallFamily={(skipDial) => handleCallFamily('alarm', skipDial)}
          onReplayVoice={() => {
            const t = TRANSLATIONS[settings.language];
            speakWithSettings(
              t.alarmSpoken(
                t.slotLabels[activeAlarmDose.slot],
                activeAlarmMed.doseQuantity,
                activeAlarmMed.doseUnit,
                activeAlarmMed.instruction[settings.language]
              )
            );
          }}
          onStartVoice={handleStartVoice}
          onFastForwardGrace={() => setSecondsRemaining(3)}
          onDismissWithoutConfirm={() => {
            stopRepeatingChime();
            stopSpeaking();
            setActiveAlarmDoseId(null);
          }}
        />
      )}

      {/* Real-Time Support Phone Call Overlay */}
      {callTarget && (
        <CallFamilyModal
          targetName={callTarget.name}
          targetRelation={callTarget.relation}
          phoneNumber={callTarget.phone}
          targetRole={callTarget.role}
          onEndCall={handleEndCall}
        />
      )}

      {/* Live Toast Notification (especially visible when Family Alert fires!) */}
      {toast && (
        <div className="fixed right-4 bottom-4 z-50 w-full max-w-md animate-in fade-in slide-in-from-bottom-4">
          <div
            className={`flex items-start gap-3 rounded-2xl border-2 p-4 shadow-xl ${
              toast.tone === 'alert'
                ? 'border-[#DC2626] bg-[#FEF2F2] text-[#7F1D1D]'
                : toast.tone === 'success'
                ? 'border-[#16A34A] bg-[#F0FDF4] text-[#14532D]'
                : 'border-[#0D7377] bg-white text-[#1C252C]'
            }`}
          >
            {toast.tone === 'alert' ? (
              <ShieldAlert className="mt-0.5 h-6 w-6 shrink-0 text-[#DC2626]" />
            ) : toast.tone === 'success' ? (
              <CheckCircle2 className="mt-0.5 h-6 w-6 shrink-0 text-[#16A34A]" />
            ) : (
              <BellRing className="mt-0.5 h-6 w-6 shrink-0 text-[#0D7377]" />
            )}
            <div className="flex-1">
              <p className="text-sm font-extrabold">{toast.title}</p>
              <p className="mt-0.5 text-xs font-medium opacity-90">
                {toast.body}
              </p>
              {toast.actionLabel && toast.onAction && (
                <button
                  type="button"
                  onClick={toast.onAction}
                  className="mt-2 rounded-xl bg-[#DC2626] px-3 py-1.5 text-xs font-extrabold text-white transition hover:bg-[#B91C1C] cursor-pointer"
                >
                  {toast.actionLabel}
                </button>
              )}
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

      {/* Safety Footer */}
      <footer className="border-t border-[#E8E3D9] bg-[#F5F1E9] py-5 text-center text-xs font-medium text-[#5B6B76]">
        <div className="mx-auto max-w-5xl px-4">
          <p className="font-bold text-[#084C52]">
            MediCare Companion — Smart Medication Assistant for Elderly People
          </p>
          <p className="mt-1">
            Safety Note: Medicine photographs assist visual recognition for
            elderly users. All dosages and schedules must be verified against a
            doctor&rsquo;s prescription by an authorized caregiver.
          </p>
        </div>
      </footer>
    </div>
  );
}

export default App;
