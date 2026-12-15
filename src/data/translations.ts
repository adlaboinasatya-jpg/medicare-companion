import { Language, TimeSlot } from '../types';

export interface TranslationPack {
  appName: string;
  greetingMorning: string;
  greetingAfternoon: string;
  greetingNight: string;
  todayMedicines: string;
  hearSchedule: string;
  takeNow: string;
  iTookIt: string;
  remindLater: string;
  takenBadge: string;
  dueNowBadge: string;
  snoozedBadge: string;
  upcomingBadge: string;
  unconfirmedBadge: string;
  missedBadge: string;
  tabletsLabel: (count: number, unit: string) => string;
  remainingLabel: (count: number) => string;
  slotLabels: Record<TimeSlot, string>;
  alarmTitle: string;
  alarmSpoken: (slotLabel: string, qty: number, unit: string, instruction: string) => string;
  voicePromptTitle: string;
  voiceListening: string;
  voiceTapToSpeak: string;
  voiceCommands: {
    taken: string;
    snooze: string;
    call: string;
    show: string;
  };
  voiceResponses: {
    taken: string;
    noActiveDose: string;
    snooze: string;
    call: (name: string) => string;
    show: (pending: number, total: number) => string;
    unknown: string;
  };
  graceCountdownNote: (caregiver: string, timeStr: string) => string;
  callFamilyButton: (name: string) => string;
  replayVoice: string;
  allDoneTitle: string;
  allDoneSub: string;
  supportCallTitle: string;
  supportCallSubtitle: string;
  elderlyContactCol: string;
  familyContactCol: string;
  callNow: string;
  editContact: string;
  addFamilyContact: string;
}

export const TRANSLATIONS: Record<Language, TranslationPack> = {
  en: {
    appName: 'MediCare Companion',
    greetingMorning: 'Good Morning',
    greetingAfternoon: 'Good Afternoon',
    greetingNight: 'Good Evening',
    todayMedicines: "Today's Medicines",
    hearSchedule: "Listen to Today's Plan",
    takeNow: 'Take Now',
    iTookIt: 'I Took This Medicine',
    remindLater: 'Remind Me Later',
    takenBadge: 'Taken',
    dueNowBadge: 'Time to Take',
    snoozedBadge: 'Snoozed',
    upcomingBadge: 'Later Today',
    unconfirmedBadge: 'Family Notified',
    missedBadge: 'Missed',
    tabletsLabel: (count, unit) =>
      `${count} ${unit}${count > 1 ? 's' : ''}`,
    remainingLabel: (count) => `${count} left in pack`,
    slotLabels: {
      morning: 'Morning',
      afternoon: 'Afternoon',
      night: 'Night',
    },
    alarmTitle: 'Time for Your Medicine',
    alarmSpoken: (slotLabel, qty, unit, instruction) =>
      `Hello! It is time for your ${slotLabel} medicine. Please take ${qty} ${unit}${qty > 1 ? 's' : ''} now. ${instruction}`,
    voicePromptTitle: 'Voice Assistant',
    voiceListening: 'Listening... Speak clearly now',
    voiceTapToSpeak: 'Tap to Speak',
    voiceCommands: {
      taken: 'Medicine taken',
      snooze: 'Remind me later',
      call: 'Call my son',
      show: "Show today's medicines",
    },
    voiceResponses: {
      taken: 'Great job! Your medicine has been marked as taken and your stock is updated.',
      noActiveDose: 'All due medicines are already confirmed. You are doing great!',
      snooze: 'Okay, I will remind you again in a few minutes.',
      call: (name) => `Calling ${name} right now. Please hold on.`,
      show: (pending, total) =>
        `You have ${total} scheduled medicines today. ${pending === 0 ? 'All of them are already taken.' : `${pending} remaining to take.`}`,
      unknown: 'Sorry, I did not catch that. You can say Medicine taken, Remind me later, or Call my son.',
    },
    graceCountdownNote: (caregiver, timeStr) =>
      `If not confirmed, ${caregiver} will be alerted in ${timeStr}`,
    callFamilyButton: (name) => `Call ${name}`,
    replayVoice: 'Hear Voice Again',
    allDoneTitle: 'All Medicines Taken for Now!',
    allDoneSub: 'Wonderful! Your family can see you are safe and on track.',
    supportCallTitle: 'Real-Time Support Call System',
    supportCallSubtitle: 'One-tap real phone calls connecting elderly care & family contacts directly',
    elderlyContactCol: 'Elderly Person Contact',
    familyContactCol: 'Family Contacts',
    callNow: 'Call Now',
    editContact: 'Change Contact',
    addFamilyContact: 'Add Family Contact',
  },
  te: {
    appName: 'మెడికేర్ కంపానియన్',
    greetingMorning: 'శుభోదయం',
    greetingAfternoon: 'శుభ మధ్యాహ్నం',
    greetingNight: 'శుభ సాయంత్రం',
    todayMedicines: 'ఈరోజు మందులు',
    hearSchedule: 'ఈరోజు మందుల వివరాలు వినండి',
    takeNow: 'ఇప్పుడు వేసుకోండి',
    iTookIt: 'నేను మందు వేసుకున్నాను',
    remindLater: 'తర్వాత గుర్తు చేయండి',
    takenBadge: 'వేసుకున్నారు',
    dueNowBadge: 'సమయం అయింది',
    snoozedBadge: 'వాయిదా వేశారు',
    upcomingBadge: 'తర్వాత సమయం',
    unconfirmedBadge: 'కుటుంబానికి సమాచారం వెళ్ళింది',
    missedBadge: 'తప్పిపోయింది',
    tabletsLabel: (count) => `${count} మాత్ర${count > 1 ? 'లు' : ''}`,
    remainingLabel: (count) => `ఇంకా ${count} మిగిలాయి`,
    slotLabels: {
      morning: 'ఉదయం',
      afternoon: 'మధ్యాహ్నం',
      night: 'రాత్రి',
    },
    alarmTitle: 'మీ మందు వేసుకునే సమయం అయింది',
    alarmSpoken: (slotLabel, qty, _unit, instruction) => {
      const qtyWord =
        qty === 1 ? 'ఒక మాత్ర' : qty === 2 ? 'రెండు మాత్రలు' : `${qty} మాత్రలు`;
      return `నమస్కారం! మీ ${slotLabel} మందు వేసుకునే సమయం అయింది. దయచేసి ${qtyWord} వేసుకోండి. ${instruction}`;
    },
    voicePromptTitle: 'వాయిస్ సహాయకుడు',
    voiceListening: 'వింటున్నాను... ఇప్పుడు మాట్లాడండి',
    voiceTapToSpeak: 'మాట్లాడటానికి నొక్కండి',
    voiceCommands: {
      taken: 'మందు వేసుకున్నాను',
      snooze: 'తర్వాత గుర్తు చేయి',
      call: 'మా అబ్బాయికి కాల్ చేయి',
      show: 'ఈరోజు మందులు చూపించు',
    },
    voiceResponses: {
      taken: 'చాలా మంచిది! మీ మందు వేసుకున్నట్లు నమోదు చేశాను. మీ మందుల లెక్క అప్‌డేట్ అయింది.',
      noActiveDose: 'ఇప్పుడు వేసుకోవాల్సిన మందులు ఏవీ లేవు. మీరు సమయానికి మందులు వేసుకున్నారు.',
      snooze: 'సరేనండి. కొద్ది నిమిషాల తర్వాత మళ్ళీ గుర్తు చేస్తాను.',
      call: (name) => `${name} గారికి ఇప్పుడు ఫోన్ చేస్తున్నాను. దయచేసి వేచి ఉండండి.`,
      show: (pending, total) =>
        `ఈరోజు మొత్తం ${total} మందులు ఉన్నాయి. ${pending === 0 ? 'అన్నీ సమయానికి వేసుకున్నారు.' : `ఇంకా ${pending} మందులు వేసుకోవాల్సి ఉంది.`}`,
      unknown: 'క్షమించండి, స్పష్టంగా వినిపించలేదు. మందు వేసుకున్నాను, లేదా ఫోన్ చేయి అని చెప్పండి.',
    },
    graceCountdownNote: (caregiver, timeStr) =>
      `నిర్ధారించకపోతే, ${timeStr} లో ${caregiver} కు సందేశం వెళుతుంది`,
    callFamilyButton: (name) => `${name} కు కాల్ చేయండి`,
    replayVoice: 'మళ్ళీ వినండి',
    allDoneTitle: 'అన్ని మందులు సమయానికి వేసుకున్నారు!',
    allDoneSub: 'చాలా బాగుంది! మీరు ఆరోగ్యంగా ఉన్నారని మీ కుటుంబానికి తెలిసింది.',
    supportCallTitle: 'రియల్-టైమ్ సపోర్ట్ కాల్ సిస్టమ్',
    supportCallSubtitle: 'పెద్దవారు మరియు కుటుంబ సభ్యులకు నేరుగా ఫోన్ కాల్ చేయండి',
    elderlyContactCol: 'పెద్దవారి కాంటాక్ట్',
    familyContactCol: 'కుటుంబ కాంటాక్ట్‌లు',
    callNow: 'ఇప్పుడు కాల్ చేయండి',
    editContact: 'కాంటాక్ట్ మార్చండి',
    addFamilyContact: 'కొత్త కుటుంబ కాంటాక్ట్',
  },
  hi: {
    appName: 'मेडीकेयर कम्पेनियन',
    greetingMorning: 'सुप्रभात',
    greetingAfternoon: 'शुभ दोपहर',
    greetingNight: 'शुभ संध्या',
    todayMedicines: 'आज की दवाइयाँ',
    hearSchedule: 'आज की दवाइयों के बारे में सुनें',
    takeNow: 'अभी लें',
    iTookIt: 'मैंने दवाई ले ली है',
    remindLater: 'बाद में याद दिलाएं',
    takenBadge: 'ले ली गई',
    dueNowBadge: 'दवाई का समय',
    snoozedBadge: 'बाद में',
    upcomingBadge: 'आने वाली',
    unconfirmedBadge: 'परिवार को सूचना भेजी गई',
    missedBadge: 'छूट गई',
    tabletsLabel: (count) => `${count} गोली`,
    remainingLabel: (count) => `${count} गोलियाँ बची हैं`,
    slotLabels: {
      morning: 'सुबह',
      afternoon: 'दोपहर',
      night: 'रात',
    },
    alarmTitle: 'आपकी दवाई लेने का समय हो गया है',
    alarmSpoken: (slotLabel, qty, _unit, instruction) =>
      `नमस्ते! आपकी ${slotLabel} की दवाई लेने का समय हो गया है। कृपया ${qty} गोली लें। ${instruction}`,
    voicePromptTitle: 'वॉइस सहायक',
    voiceListening: 'सुन रहा हूँ... कृपया बोलें',
    voiceTapToSpeak: 'बोलने के लिए दबाएं',
    voiceCommands: {
      taken: 'दवाई ले ली',
      snooze: 'बाद में याद दिलाना',
      call: 'मेरे बेटे को कॉल करो',
      show: 'आज की दवाइयाँ दिखाओ',
    },
    voiceResponses: {
      taken: 'बहुत बढ़िया! आपकी दवाई दर्ज कर ली गई है और स्टॉक अपडेट हो गया है।',
      noActiveDose: 'अभी कोई दवाई बाकी नहीं है। आप बिल्कुल समय पर हैं!',
      snooze: 'ठीक है, मैं कुछ मिनटों बाद फिर से याद दिलाऊँगा।',
      call: (name) => `${name} को कॉल किया जा रहा है। कृपया प्रतीक्षा करें।`,
      show: (pending, total) =>
        `आज आपकी कुल ${total} दवाइयाँ हैं। ${pending === 0 ? 'सभी दवाइयाँ ले ली गई हैं।' : `अभी ${pending} दवाई बाकी हैं।`}`,
      unknown: 'माफ़ कीजिए, समझ नहीं आया। कृपया बोलें: दवाई ले ली, या बाद में याद दिलाना।',
    },
    graceCountdownNote: (caregiver, timeStr) =>
      `पुष्टि न होने पर ${timeStr} में ${caregiver} को सूचना भेजी जाएगी`,
    callFamilyButton: (name) => `${name} को कॉल करें`,
    replayVoice: 'दोबारा सुनें',
    allDoneTitle: 'अभी की सभी दवाइयाँ हो गईं!',
    allDoneSub: 'बहुत बढ़िया! आपका परिवार देख सकता है कि आप सुरक्षित हैं।',
    supportCallTitle: 'रियल-टाइम सपोर्ट कॉल सिस्टम',
    supportCallSubtitle: 'बुजुर्ग और परिवार के सदस्यों को सीधे असली फ़ोन कॉल से जोड़ें',
    elderlyContactCol: 'बुजुर्ग का संपर्क (Elderly Contact)',
    familyContactCol: 'परिवार के संपर्क (Family Contacts)',
    callNow: 'अभी कॉल करें',
    editContact: 'संपर्क बदलें',
    addFamilyContact: 'परिवार संपर्क जोड़ें',
  },
};

export const LANGUAGE_META: Record<
  Language,
  { label: string; nativeLabel: string; speechLang: string }
> = {
  en: { label: 'English', nativeLabel: 'English', speechLang: 'en-IN' },
  te: { label: 'Telugu', nativeLabel: 'తెలుగు', speechLang: 'te-IN' },
  hi: { label: 'Hindi', nativeLabel: 'हिन्दी', speechLang: 'hi-IN' },
};
