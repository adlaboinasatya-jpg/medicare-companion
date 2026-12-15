import { Language, MealTiming, MedicineKind } from '../types';

export const LANGUAGE_META: Record<
  Language,
  { label: string; nativeLabel: string; speechLang: string }
> = {
  en: { label: 'English', nativeLabel: 'English', speechLang: 'en-IN' },
  te: { label: 'Telugu', nativeLabel: 'తెలుగు', speechLang: 'te-IN' },
  hi: { label: 'Hindi', nativeLabel: 'हिन्दी', speechLang: 'hi-IN' },
};

export const PRESET_MEDICINE_IMAGES: {
  id: string;
  kind: MedicineKind;
  label: string;
  url: string;
}[] = [
  {
    id: 'bp-tablets',
    kind: 'tablet',
    label: 'Blue & White Tablets',
    url: `${import.meta.env.BASE_URL}medicines/bp-tablets.jpg`,
  },
  {
    id: 'white-tablets',
    kind: 'tablet',
    label: 'White Oval Tablets',
    url: `${import.meta.env.BASE_URL}medicines/diabetes-tablets.jpg`,
  },
  {
    id: 'orange-capsules',
    kind: 'tablet',
    label: 'Orange Capsules',
    url: `${import.meta.env.BASE_URL}medicines/heart-capsules.jpg`,
  },
  {
    id: 'yellow-softgels',
    kind: 'tablet',
    label: 'Yellow Softgels',
    url: `${import.meta.env.BASE_URL}medicines/vitamin-softgels.jpg`,
  },
  {
    id: 'syrup-bottle',
    kind: 'syrup',
    label: 'Medicine Syrup Bottle',
    url: `${import.meta.env.BASE_URL}medicines/syrup-bottle.jpg`,
  },
];

export const MEAL_TIMING_LABELS: Record<Language, Record<MealTiming, string>> = {
  en: {
    after_breakfast: 'After Breakfast',
    before_meal: 'Before Food / Meal',
    after_meal: 'After Food / Meal',
    before_sleep: 'Before Sleep',
    anytime: 'With Water',
  },
  te: {
    after_breakfast: 'అల్పాహారం తర్వాత',
    before_meal: 'భోజనానికి ముందు',
    after_meal: 'భోజనం తర్వాత',
    before_sleep: 'పడుకునే ముందు',
    anytime: 'నీటితో వేసుకోండి',
  },
  hi: {
    after_breakfast: 'नाश्ते के बाद',
    before_meal: 'खाने से पहले',
    after_meal: 'खाने के बाद',
    before_sleep: 'सोने से पहले',
    anytime: 'पानी के साथ लें',
  },
};

export function formatDoseLabel(
  kind: MedicineKind,
  amount: number,
  lang: Language
): string {
  if (kind === 'syrup') {
    const spoons = amount % 5 === 0 ? amount / 5 : null;
    if (lang === 'te') {
      return spoons
        ? `${amount} మి.లీ సిరప్ (${spoons} చెంచా${spoons > 1 ? 'లు' : ''})`
        : `${amount} మి.లీ సిరప్`;
    }
    if (lang === 'hi') {
      return spoons
        ? `${amount} मि.ली. सिरप (${spoons} चम्मच)`
        : `${amount} मि.ली. सिरप`;
    }
    return spoons
      ? `${amount} ml Syrup (${spoons} tsp)`
      : `${amount} ml Syrup`;
  }

  if (lang === 'te') {
    return `${amount} మాత్ర${amount > 1 ? 'లు' : ''}`;
  }
  if (lang === 'hi') {
    return `${amount} गोली${amount > 1 ? 'याँ' : ''}`;
  }
  return `${amount} Tablet${amount > 1 ? 's' : ''}`;
}

function teluguQtySpoken(kind: MedicineKind, amount: number): string {
  const words: Record<number, string> = {
    1: 'ఒక',
    2: 'రెండు',
    3: 'మూడు',
    4: 'నాలుగు',
    5: 'అయిదు',
    10: 'పది',
    15: 'పదిహేను',
    20: 'ఇరవై',
  };
  const numWord = words[amount] ?? String(amount);
  if (kind === 'syrup') {
    return `${numWord} మిల్లీలీటర్ల సిరప్`;
  }
  return amount === 1 ? 'ఒక మాత్ర' : `${numWord} మాత్రలు`;
}

function hindiQtySpoken(kind: MedicineKind, amount: number): string {
  const words: Record<number, string> = {
    1: 'एक',
    2: 'दो',
    3: 'तीन',
    4: 'चार',
    5: 'पाँच',
    10: 'दस',
    15: 'पंद्रह',
    20: 'बीस',
  };
  const numWord = words[amount] ?? String(amount);
  if (kind === 'syrup') {
    return `${numWord} मिलीलीटर सिरप`;
  }
  return amount === 1 ? 'एक गोली' : `${numWord} गोलियाँ`;
}

export function buildAlarmVoiceMessage(params: {
  language: Language;
  patientName: string;
  medicineName: string;
  kind: MedicineKind;
  doseAmount: number;
  mealTiming: MealTiming;
}): string {
  const { language, patientName, medicineName, kind, doseAmount, mealTiming } = params;
  const mealText = MEAL_TIMING_LABELS[language][mealTiming];

  if (language === 'te') {
    const qty = teluguQtySpoken(kind, doseAmount);
    return `నమస్కారం ${patientName} గారు. మీ మందు వేసుకునే సమయం అయింది. దయచేసి ${medicineName}, ${qty} ${mealText} తీసుకోండి. మందు వేసుకున్న తర్వాత ఆకుపచ్చ టేకెన్ బటన్ నొక్కండి.`;
  }

  if (language === 'hi') {
    const qty = hindiQtySpoken(kind, doseAmount);
    return `नमस्ते ${patientName} जी। आपकी दवाई लेने का समय हो गया है। कृपया ${medicineName}, ${qty} ${mealText} लें। दवाई लेने के बाद हरा टेकन बटन दबाएं।`;
  }

  const qtyEn =
    kind === 'syrup'
      ? `${doseAmount} ml of syrup`
      : `${doseAmount} tablet${doseAmount > 1 ? 's' : ''}`;
  return `Hello ${patientName}. It is time for your medicine. Please take ${medicineName}, ${qtyEn}, ${mealText}. Press the green Taken button after taking your medicine.`;
}

export function buildTakenVoiceMessage(
  language: Language,
  medicineName: string,
  lowStockWarning: boolean
): string {
  if (language === 'te') {
    return lowStockWarning
      ? `చాలా మంచిది. ${medicineName} వేసుకున్నట్లు నమోదు అయింది. గమనిక: ఈ మందు ఇంకా అయిదు కంటే తక్కువ ఉన్నాయి, దయచేసి కొత్తవి తెప్పించుకోండి.`
      : `చాలా మంచిది. ${medicineName} వేసుకున్నట్లు నమోదు అయింది.`;
  }
  if (language === 'hi') {
    return lowStockWarning
      ? `बहुत बढ़िया। ${medicineName} दर्ज हो गई है। ध्यान दें, इस दवाई की पाँच से कम मात्रा बची है, कृपया नई दवाई मंगवा लें।`
      : `बहुत बढ़िया। ${medicineName} दर्ज हो गई है।`;
  }
  return lowStockWarning
    ? `Great job! ${medicineName} is marked as taken. Reminder: 5 or fewer doses remain, please arrange a refill soon.`
    : `Great job! ${medicineName} has been marked as taken.`;
}

export interface UIStrings {
  appTagline: string;
  navSchedule: string;
  navRegister: string;
  navContacts: string;
  navAlerts: string;
  takenButton: string;
  takenDone: string;
  alarmHeading: string;
  hearAgain: string;
  notTakenIn5Min: string;
  patientColTitle: string;
  familyColTitle: string;
  changeContact: string;
  addFamily: string;
  callNow: string;
  sendSms: string;
  sendWhatsApp: string;
}

export const UI_STRINGS: Record<Language, UIStrings> = {
  en: {
    appTagline: 'Medicine Alarm & Family Care App',
    navSchedule: 'Schedule',
    navRegister: 'Add Medicine',
    navContacts: 'Contacts',
    navAlerts: 'Alerts & Voice',
    takenButton: 'TAKEN',
    takenDone: 'Taken',
    alarmHeading: 'Time for Your Medicine',
    hearAgain: 'Hear Voice Again',
    notTakenIn5Min: '5 Minutes Passed — Medicine Not Taken!',
    patientColTitle: 'Patient Contact',
    familyColTitle: 'Family Member Contact',
    changeContact: 'Change Contact',
    addFamily: 'Add Family',
    callNow: 'Call Now',
    sendSms: 'Send SMS',
    sendWhatsApp: 'WhatsApp',
  },
  te: {
    appTagline: 'మందుల అలారం & కుటుంబ సంరక్షణ యాప్',
    navSchedule: 'షెడ్యూల్',
    navRegister: 'మందు చేర్చండి',
    navContacts: 'కాంటాక్ట్‌లు',
    navAlerts: 'అలర్ట్‌లు & వాయిస్',
    takenButton: 'వేసుకున్నాను (TAKEN)',
    takenDone: 'వేసుకున్నారు',
    alarmHeading: 'మీ మందు వేసుకునే సమయం అయింది',
    hearAgain: 'మళ్ళీ వినండి',
    notTakenIn5Min: '5 నిమిషాలు దాటింది — మందు వేసుకోలేదు!',
    patientColTitle: 'రోగి వివరాలు & కాంటాక్ట్',
    familyColTitle: 'కుటుంబ సభ్యుల కాంటాక్ట్',
    changeContact: 'కాంటాక్ట్ మార్చండి',
    addFamily: 'కుటుంబ సభ్యుడిని చేర్చండి',
    callNow: 'ఇప్పుడు కాల్ చేయండి',
    sendSms: 'SMS పంపండి',
    sendWhatsApp: 'WhatsApp',
  },
  hi: {
    appTagline: 'दवाई अलार्म और परिवार देखभाल ऐप',
    navSchedule: 'शेड्यूल',
    navRegister: 'दवाई जोड़ें',
    navContacts: 'संपर्क',
    navAlerts: 'अलर्ट और वॉइस',
    takenButton: 'दवाई ले ली (TAKEN)',
    takenDone: 'ले ली गई',
    alarmHeading: 'आपकी दवाई लेने का समय हो गया है',
    hearAgain: 'दोबारा सुनें',
    notTakenIn5Min: '5 मिनट बीत गए — दवाई नहीं ली गई!',
    patientColTitle: 'मरीज़ का संपर्क',
    familyColTitle: 'परिवार का संपर्क',
    changeContact: 'संपर्क बदलें',
    addFamily: 'परिवार सदस्य जोड़ें',
    callNow: 'अभी कॉल करें',
    sendSms: 'SMS भेजें',
    sendWhatsApp: 'WhatsApp',
  },
};
