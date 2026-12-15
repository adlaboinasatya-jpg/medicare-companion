import {
  AppSettings,
  CallLogEntry,
  DoseRecord,
  FamilyContact,
  FamilyNotification,
  HistoryEntry,
  Medicine,
} from '../types';

const BASE = import.meta.env.BASE_URL;

export const PRESET_MEDICINE_PHOTOS = [
  {
    id: 'bp',
    label: 'Blue & White Round Tablets (Blister)',
    url: `${BASE}medicines/bp-tablets.jpg`,
    visualCue: 'Small round blue-white tablet in silver strip',
  },
  {
    id: 'diabetes',
    label: 'Large White Oval Tablets (Green-Cap Bottle)',
    url: `${BASE}medicines/diabetes-tablets.jpg`,
    visualCue: 'Large white oval tablet from green-cap bottle',
  },
  {
    id: 'heart',
    label: 'Orange & White Capsules (Amber Bottle)',
    url: `${BASE}medicines/heart-capsules.jpg`,
    visualCue: 'Orange and white two-tone capsule',
  },
  {
    id: 'vitamin',
    label: 'Golden Yellow Softgels (Supplement Jar)',
    url: `${BASE}medicines/vitamin-softgels.jpg`,
    visualCue: 'Golden translucent oval softgel',
  },
];

export const INITIAL_FAMILY_CONTACTS: FamilyContact[] = [
  {
    id: 'fam-primary',
    name: 'Ravi Kumar',
    relation: 'Son',
    phone: '+91 98480 12345',
    isPrimary: true,
    notes: 'Primary Caregiver • Available 24/7',
  },
  {
    id: 'fam-secondary',
    name: 'Priya Sharma',
    relation: 'Daughter',
    phone: '+91 98480 67890',
    isPrimary: false,
    notes: 'Backup Family Support',
  },
];

export const INITIAL_SETTINGS: AppSettings = {
  language: 'en',
  elderlyName: 'Lakshmi Devi',
  elderlyPhone: '+91 98480 54321',
  elderlyNotes: 'Home Mobile • Primary Care Recipient',
  caregiverName: 'Ravi Kumar',
  caregiverRelation: 'Son',
  caregiverPhone: '+91 98480 12345',
  familyContacts: INITIAL_FAMILY_CONTACTS,
  gracePeriodMinutes: 5,
  demoFastGraceMode: true, // 15-second demo timer for instant Ideathon showcase (toggleable to real 5 min)
  voiceAutoSpeak: true,
  voiceRate: 0.96,
  voicePitch: 1.0,
  preferredVoiceURI: {},
  consentGranted: true,
};

export const INITIAL_CALL_LOGS: CallLogEntry[] = [
  {
    id: 'call-init-1',
    timestamp: 'Today, 08:05 AM',
    targetName: 'Lakshmi Devi',
    targetRelation: 'Elderly Person',
    targetPhone: '+91 98480 54321',
    targetRole: 'elderly',
    channel: 'Phone Call',
    initiatedFrom: 'caregiver',
    durationSeconds: 74,
  },
];

export const INITIAL_MEDICINES: Medicine[] = [
  {
    id: 'med-amlodipine',
    name: 'Amlodipine 5mg',
    purpose: 'Blood Pressure Control',
    imageUrl: `${BASE}medicines/bp-tablets.jpg`,
    totalInitialStock: 30,
    remainingStock: 22, // Mirrors the exact 30 -> 8 confirmed -> 22 remaining example
    confirmedDosesCount: 8,
    lowStockThreshold: 5,
    doseQuantity: 1,
    doseUnit: 'tablet',
    schedules: [{ slot: 'morning', time: '08:00' }],
    instruction: {
      en: 'Take 1 blue-white round tablet with warm water after breakfast.',
      te: 'ఉదయం అల్పాహారం తర్వాత, గోరువెచ్చని నీటితో ఒక నీలం తెలుపు మాత్ర వేసుకోండి.',
      hi: 'नाश्ते के बाद गुनगुने पानी के साथ एक नीली सफ़ेद गोल गोली लें।',
    },
    startDate: '2026-12-03',
    endDate: '2027-01-02',
    prescriptionVerified: true,
    visualCue: 'Small round blue-white tablet in silver strip',
  },
  {
    id: 'med-metformin',
    name: 'Metformin 500mg',
    purpose: 'Diabetes / Sugar Care',
    imageUrl: `${BASE}medicines/diabetes-tablets.jpg`,
    totalInitialStock: 30,
    remainingStock: 4, // Triggers Low-Stock Refill Alert!
    confirmedDosesCount: 26,
    lowStockThreshold: 5,
    doseQuantity: 1,
    doseUnit: 'tablet',
    schedules: [
      { slot: 'morning', time: '08:30' },
      { slot: 'night', time: '20:30' },
    ],
    instruction: {
      en: 'Take 1 large white oval tablet right after your meal.',
      te: 'భోజనం చేసిన వెంటనే, ఒక పెద్ద తెలుపు మాత్ర నీటితో వేసుకోండి.',
      hi: 'भोजन के तुरंत बाद एक बड़ी सफ़ेद अंडाकार गोली लें।',
    },
    startDate: '2026-11-28',
    endDate: '2026-12-28',
    prescriptionVerified: true,
    visualCue: 'Large white oval tablet from green-cap bottle',
  },
  {
    id: 'med-vitd3',
    name: 'Vitamin D3 1000 IU',
    purpose: 'Bone & Joint Strength',
    imageUrl: `${BASE}medicines/vitamin-softgels.jpg`,
    totalInitialStock: 30,
    remainingStock: 16,
    confirmedDosesCount: 7,
    lowStockThreshold: 6,
    doseQuantity: 2,
    doseUnit: 'softgel',
    schedules: [{ slot: 'afternoon', time: '13:30' }],
    instruction: {
      en: 'Take 2 golden yellow softgels after lunch with water.',
      te: 'మధ్యాహ్న భోజనం తర్వాత, రెండు పసుపు రంగు మాత్రలు నీటితో వేసుకోండి.',
      hi: 'दोपहर के भोजन के बाद पानी के साथ दो सुनहरे पीले कैप्सूल लें।',
    },
    startDate: '2026-12-01',
    endDate: '2026-12-31',
    prescriptionVerified: true,
    visualCue: 'Golden translucent oval softgel',
  },
  {
    id: 'med-atorvastatin',
    name: 'Atorvastatin 10mg',
    purpose: 'Heart & Cholesterol Protection',
    imageUrl: `${BASE}medicines/heart-capsules.jpg`,
    totalInitialStock: 30,
    remainingStock: 18,
    confirmedDosesCount: 12,
    lowStockThreshold: 5,
    doseQuantity: 1,
    doseUnit: 'capsule',
    schedules: [{ slot: 'night', time: '21:00' }],
    instruction: {
      en: 'Take 1 orange-and-white capsule before bedtime.',
      te: 'రాత్రి పడుకునే ముందు, ఒక నారింజ తెలుపు మాత్ర నీటితో వేసుకోండి.',
      hi: 'रात को सोने से पहले एक नारंगी सफ़ेद कैप्सूल लें।',
    },
    startDate: '2026-11-30',
    endDate: '2026-12-30',
    prescriptionVerified: true,
    visualCue: 'Orange and white two-tone capsule',
  },
];

export const INITIAL_DOSES: DoseRecord[] = [
  {
    id: 'dose-1',
    medicineId: 'med-amlodipine',
    slot: 'morning',
    scheduledTime: '08:00',
    status: 'taken',
    confirmedAt: '08:02 AM',
    confirmedBy: 'elderly',
    snoozeCount: 0,
  },
  {
    id: 'dose-2',
    medicineId: 'med-metformin',
    slot: 'morning',
    scheduledTime: '08:30',
    status: 'upcoming',
    snoozeCount: 0,
  },
  {
    id: 'dose-3',
    medicineId: 'med-vitd3',
    slot: 'afternoon',
    scheduledTime: '13:30',
    status: 'upcoming',
    snoozeCount: 0,
  },
  {
    id: 'dose-4',
    medicineId: 'med-metformin',
    slot: 'night',
    scheduledTime: '20:30',
    status: 'upcoming',
    snoozeCount: 0,
  },
  {
    id: 'dose-5',
    medicineId: 'med-atorvastatin',
    slot: 'night',
    scheduledTime: '21:00',
    status: 'upcoming',
    snoozeCount: 0,
  },
];

export const INITIAL_NOTIFICATIONS: FamilyNotification[] = [
  {
    id: 'notif-1',
    type: 'low_stock',
    title: 'Low Stock Refill Alert: Metformin 500mg',
    message:
      'Only 4 tablets left for Lakshmi Devi (approx. 2 days remaining). Please arrange a pharmacy refill soon.',
    timestamp: '08:10 AM',
    read: false,
    medicineId: 'med-metformin',
    severity: 'warning',
    channel: 'Push & SMS',
  },
  {
    id: 'notif-2',
    type: 'dose_confirmed',
    title: 'Morning Dose Confirmed',
    message:
      'Lakshmi Devi confirmed Amlodipine 5mg (1 tablet) at 08:02 AM. Stock updated to 22 tablets.',
    timestamp: '08:02 AM',
    read: true,
    doseId: 'dose-1',
    medicineId: 'med-amlodipine',
    severity: 'success',
    channel: 'App Alert',
  },
];

export const INITIAL_HISTORY: HistoryEntry[] = [
  {
    id: 'hist-1',
    timestamp: 'Today, 08:02 AM',
    medicineName: 'Amlodipine 5mg',
    action: 'Confirmed Morning Dose (1 tablet)',
    actor: 'Lakshmi Devi (One-Tap)',
    stockChange: '23 → 22 tablets',
    type: 'taken',
  },
  {
    id: 'hist-2',
    timestamp: 'Yesterday, 09:04 PM',
    medicineName: 'Atorvastatin 10mg',
    action: 'Confirmed Night Dose (1 capsule)',
    actor: 'Lakshmi Devi (Voice Command)',
    stockChange: '19 → 18 capsules',
    type: 'taken',
  },
  {
    id: 'hist-3',
    timestamp: 'Yesterday, 08:35 PM',
    medicineName: 'Metformin 500mg',
    action: '5-Min Grace Alert Sent → Verified by Caregiver Call',
    actor: 'Ravi Kumar (Son)',
    stockChange: '5 → 4 tablets',
    type: 'alert',
  },
  {
    id: 'hist-4',
    timestamp: 'Yesterday, 01:33 PM',
    medicineName: 'Vitamin D3 1000 IU',
    action: 'Confirmed Afternoon Dose (2 softgels)',
    actor: 'Lakshmi Devi (One-Tap)',
    stockChange: '18 → 16 softgels',
    type: 'taken',
  },
];
