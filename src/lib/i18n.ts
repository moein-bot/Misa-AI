import type { Language } from '../types/jarvis';

export interface Translations {
  brand: string;
  navHistory: string;
  navTasks: string;
  navMacros: string;
  navTools: string;
  langSwitch: string;
  voiceFemaleShort: string;
  voiceMaleShort: string;
  voiceFemaleFull: string;
  voiceMaleFull: string;
  voiceLabel: string;
  voiceSampleFemale: string;
  voiceSampleMale: string;
  heroCaption: string;
  stateLabels: {
    idle: string;
    listening: string;
    thinking: string;
    searching: string;
    speaking: string;
  };
  inputPlaceholder: string;
  send: string;
  startVoice: string;
  stopVoice: string;
  voiceUnsupported: string;
  hideDock: string;
  showDock: string;
  clearResponse: string;
  openHistory: string;
  quickSuggestions: string[];
  historyTitle: string;
  clearHistory: string;
  emptyHistory: string;
  tasksTitle: string;
  tabTasks: string;
  tabNotes: string;
  tabTimers: string;
  addTaskPlaceholder: string;
  addTask: string;
  highPriority: string;
  normalPriority: string;
  noTasks: string;
  addNotePlaceholder: string;
  addNote: string;
  noNotes: string;
  timerLabelPlaceholder: string;
  timerMinutes: string;
  startTimer: string;
  pause: string;
  resume: string;
  reset: string;
  delete: string;
  noTimers: string;
  timerDone: string;
  macrosTitle: string;
  macrosDesc: string;
  macroName: string;
  macroTriggers: string;
  macroAction: string;
  macroReply: string;
  macroPayload: string;
  addMacro: string;
  testMacro: string;
  actionReply: string;
  actionSearch: string;
  actionTimer: string;
  actionTask: string;
  actionOpenDrawer: string;
  toolsTitle: string;
  tabCalculator: string;
  tabConverter: string;
  tabSettings: string;
  calcPlaceholder: string;
  evaluate: string;
  calcError: string;
  angleMode: string;
  degrees: string;
  radians: string;
  convCategory: string;
  convValue: string;
  convFrom: string;
  convTo: string;
  convResult: string;
  settingsVoice: string;
  settingsVoiceDesc: string;
  settingsVoicePersona: string;
  settingsVoicePersonaDesc: string;
  settingsSound: string;
  settingsSoundDesc: string;
  settingsSpeechRate: string;
  settingsOllama: string;
  settingsOllamaDesc: string;
  settingsOllamaUrl: string;
  settingsOllamaModel: string;
  settingsBackup: string;
  exportJson: string;
  importJson: string;
  importSuccess: string;
  importError: string;
  sources: string;
  weatherFeelsLike: string;
  weatherHumidity: string;
  weatherWind: string;
  close: string;
}

export const COPY: Record<Language, Translations> = {
  fa: {
    brand: 'MISA',
    navHistory: 'پژوهش',
    navTasks: 'کارها و تایمر',
    navMacros: 'ماکروها',
    navTools: 'ابزارها',
    langSwitch: 'EN',
    voiceFemaleShort: 'خانم · دلارا',
    voiceMaleShort: 'آقا · فرید',
    voiceFemaleFull: 'صدای خانم (دلارا — فارسی طبیعی)',
    voiceMaleFull: 'صدای آقا (فرید — فارسی طبیعی)',
    voiceLabel: 'گوینده',
    voiceSampleFemale: 'سلام، من میسا هستم با صدای دلارا. در خدمتم.',
    voiceSampleMale: 'سلام، من میسا هستم با صدای فرید. آماده اجرای دستورات شما هستم.',
    heroCaption: 'میسا در حالت آماده‌باش',
    stateLabels: {
      idle: 'آماده شنیدن',
      listening: 'در حال شنیدن صدای شما',
      thinking: 'در حال پردازش',
      searching: 'در حال جستجوی زنده وب',
      speaking: 'میسا در حال صحبت است',
    },
    inputPlaceholder: 'با میسا صحبت کنید یا بنویسید… مثلاً: هوای تهران، جستجو کن درباره فضا، تایمر ۵ دقیقه',
    send: 'ارسال',
    startVoice: 'فرمان صوتی',
    stopVoice: 'توقف ضبط',
    voiceUnsupported: 'مرورگر شما از تشخیص گفتار پشتیبانی نمی‌کند.',
    hideDock: 'نمای تمام‌صفحه',
    showDock: 'باز کردن کنترل‌ها',
    clearResponse: 'بستن',
    openHistory: 'تاریخچه کامل',
    quickSuggestions: [
      'هوای تهران چطوره؟',
      'جستجو کن درباره سیاه‌چاله',
      'تایمر ۵ دقیقه بذار',
      'اخبار امروز',
    ],
    historyTitle: 'پژوهش و تاریخچه گفتگو',
    clearHistory: 'پاکسازی',
    emptyHistory: 'هنوز گفتگویی ثبت نشده است. با میکروفون یا ورودی پایین نخستین دستور را به میسا بدهید.',
    tasksTitle: 'کارها، یادداشت‌ها و تایمر',
    tabTasks: 'کارها',
    tabNotes: 'یادداشت‌ها',
    tabTimers: 'تایمرها',
    addTaskPlaceholder: 'عنوان کار جدید…',
    addTask: 'افزودن',
    highPriority: 'مهم',
    normalPriority: 'عادی',
    noTasks: 'هیچ کاری ثبت نشده است.',
    addNotePlaceholder: 'یادداشت جدید بنویسید…',
    addNote: 'ذخیره یادداشت',
    noNotes: 'هنوز یادداشتی ثبت نشده است.',
    timerLabelPlaceholder: 'عنوان تایمر (مثلاً تمرکز)',
    timerMinutes: 'دقیقه',
    startTimer: 'شروع تایمر',
    pause: 'توقف',
    resume: 'ادامه',
    reset: 'ریست',
    delete: 'حذف',
    noTimers: 'تایمر فعالی وجود ندارد.',
    timerDone: 'زمان به پایان رسید',
    macrosTitle: 'آموزش دستور و ماکروها',
    macrosDesc: 'به میسا دستورات اختصاصی خودتان را یاد بدهید تا با یک کلمه یا جمله فوراً اجرا شوند.',
    macroName: 'نام ماکرو',
    macroTriggers: 'عبارات فعال‌ساز (با ویرگول جدا کنید)',
    macroAction: 'نوع عملکرد',
    macroReply: 'پاسخ صوتی میسا',
    macroPayload: 'مقدار (عبارت جستجو، دقیقه تایمر یا عنوان کار)',
    addMacro: 'ذخیره ماکرو',
    testMacro: 'اجرا',
    actionReply: 'پاسخ صوتی و متنی',
    actionSearch: 'جستجوی زنده در اینترنت',
    actionTimer: 'شروع تایمر (بر حسب دقیقه)',
    actionTask: 'افزودن به فهرست کارها',
    actionOpenDrawer: 'باز کردن ماژول (tasks / tools / history)',
    toolsTitle: 'ابزارهای علمی و تنظیمات میسا',
    tabCalculator: 'ماشین‌حساب',
    tabConverter: 'تبدیل واحد',
    tabSettings: 'تنظیمات',
    calcPlaceholder: 'مثال: sin(30) + sqrt(144) * 2',
    evaluate: 'محاسبه',
    calcError: 'عبارت ریاضی معتبر نیست.',
    angleMode: 'زاویه',
    degrees: 'درجه',
    radians: 'رادیان',
    convCategory: 'دسته',
    convValue: 'مقدار',
    convFrom: 'از',
    convTo: 'به',
    convResult: 'نتیجه',
    settingsVoice: 'پاسخ صوتی میسا',
    settingsVoiceDesc: 'پخش پاسخ‌ها با موتور صدای عصبی رایگان (دلارا / فرید) و پشتیبان آفلاین.',
    settingsVoicePersona: 'انتخاب صدای گوینده (خانم / آقا)',
    settingsVoicePersonaDesc: 'می‌توانید هر زمان بین صدای طبیعی خانم و آقا جابه‌جا شوید.',
    settingsSound: 'افکت‌های صوتی محیط',
    settingsSoundDesc: 'پخش زنگ‌های ملایم هنگام شروع ضبط و پایان تایمرها.',
    settingsSpeechRate: 'سرعت گفتار',
    settingsOllama: 'اتصال اختیاری به Ollama لوکال',
    settingsOllamaDesc: 'به‌طور پیش‌فرض خاموش است. تنها در صورتی فعال کنید که Ollama روی سیستم شما در حال اجراست.',
    settingsOllamaUrl: 'آدرس محلی Ollama',
    settingsOllamaModel: 'نام مدل محلی',
    settingsBackup: 'پشتیبان‌گیری محلی داده‌ها (JSON)',
    exportJson: 'خروجی JSON',
    importJson: 'بازیابی فایل',
    importSuccess: 'داده‌های میسا با موفقیت بازیابی شدند.',
    importError: 'فرمت فایل JSON معتبر نیست.',
    sources: 'منابع وب',
    weatherFeelsLike: 'دمای حس‌شده',
    weatherHumidity: 'رطوبت',
    weatherWind: 'باد',
    close: 'بستن',
  },
  en: {
    brand: 'MISA',
    navHistory: 'Research',
    navTasks: 'Tasks & Timers',
    navMacros: 'Macros',
    navTools: 'Tools',
    langSwitch: 'فارسی',
    voiceFemaleShort: 'Female · Ava',
    voiceMaleShort: 'Male · Guy',
    voiceFemaleFull: 'Female voice (Ava Neural)',
    voiceMaleFull: 'Male voice (Guy Neural)',
    voiceLabel: 'Voice',
    voiceSampleFemale: 'Hello, I am MISA speaking with the female voice. Ready when you are.',
    voiceSampleMale: 'Hello, I am MISA speaking with the male voice. Standing by for your command.',
    heroCaption: 'MISA is standing by',
    stateLabels: {
      idle: 'Standing by',
      listening: 'Listening to you',
      thinking: 'Processing',
      searching: 'Searching live web',
      speaking: 'MISA is speaking',
    },
    inputPlaceholder: 'Speak or type to MISA… e.g. weather in Tokyo, search black holes, set 5 min timer',
    send: 'Send',
    startVoice: 'Voice command',
    stopVoice: 'Stop listening',
    voiceUnsupported: 'Voice recognition is not supported in this browser.',
    hideDock: 'Cinema view',
    showDock: 'Show controls',
    clearResponse: 'Dismiss',
    openHistory: 'Full history',
    quickSuggestions: [
      'Weather in London',
      'Search quantum computing',
      'Set a 5 minute timer',
      'Latest tech news',
    ],
    historyTitle: 'Research & Conversation Log',
    clearHistory: 'Clear',
    emptyHistory: 'No conversations yet. Speak or type below to start talking with MISA.',
    tasksTitle: 'Tasks, Notes & Timers',
    tabTasks: 'Tasks',
    tabNotes: 'Notes',
    tabTimers: 'Timers',
    addTaskPlaceholder: 'New task title…',
    addTask: 'Add',
    highPriority: 'Priority',
    normalPriority: 'Normal',
    noTasks: 'No tasks recorded yet.',
    addNotePlaceholder: 'Write a quick note…',
    addNote: 'Save note',
    noNotes: 'No notes saved yet.',
    timerLabelPlaceholder: 'Timer label (e.g. Deep focus)',
    timerMinutes: 'Minutes',
    startTimer: 'Start timer',
    pause: 'Pause',
    resume: 'Resume',
    reset: 'Reset',
    delete: 'Delete',
    noTimers: 'No active timers.',
    timerDone: 'Completed',
    macrosTitle: 'Teach Commands & Macros',
    macrosDesc: 'Teach MISA custom phrases that trigger replies, live searches, timers, or tasks locally.',
    macroName: 'Macro name',
    macroTriggers: 'Trigger phrases (comma-separated)',
    macroAction: 'Action type',
    macroReply: 'MISA spoken response',
    macroPayload: 'Payload (search query, timer minutes, or task title)',
    addMacro: 'Save macro',
    testMacro: 'Run',
    actionReply: 'Spoken & text reply',
    actionSearch: 'Live web search',
    actionTimer: 'Start timer (minutes)',
    actionTask: 'Create task',
    actionOpenDrawer: 'Open module (tasks / tools / history)',
    toolsTitle: 'Scientific Utilities & MISA Settings',
    tabCalculator: 'Calculator',
    tabConverter: 'Converter',
    tabSettings: 'Settings',
    calcPlaceholder: 'e.g. sin(30) + sqrt(144) * 2',
    evaluate: 'Calculate',
    calcError: 'Invalid mathematical expression.',
    angleMode: 'Angle',
    degrees: 'Degrees',
    radians: 'Radians',
    convCategory: 'Category',
    convValue: 'Value',
    convFrom: 'From',
    convTo: 'To',
    convResult: 'Result',
    settingsVoice: 'MISA Voice Output',
    settingsVoiceDesc: 'Free neural voice engine (Ava / Guy) with seamless offline browser fallback.',
    settingsVoicePersona: 'Voice Persona (Female / Male)',
    settingsVoicePersonaDesc: 'Switch effortlessly between natural female and male voices anytime.',
    settingsSound: 'Ambient interface cues',
    settingsSoundDesc: 'Subtle procedural chimes for listening start and timer completion.',
    settingsSpeechRate: 'Speech rate',
    settingsOllama: 'Optional Local Ollama Bridge',
    settingsOllamaDesc: 'Disabled by default. Enable only if Ollama is running locally on your device.',
    settingsOllamaUrl: 'Local Ollama endpoint',
    settingsOllamaModel: 'Local model name',
    settingsBackup: 'Local Data Backup (JSON)',
    exportJson: 'Export JSON',
    importJson: 'Import JSON',
    importSuccess: 'MISA local data restored successfully.',
    importError: 'Invalid backup file format.',
    sources: 'Web sources',
    weatherFeelsLike: 'Feels like',
    weatherHumidity: 'Humidity',
    weatherWind: 'Wind',
    close: 'Close',
  },
};

export function formatCurrentTime(lang: Language): {
  time: string;
  date: string;
  persianDate: string;
} {
  const now = new Date();
  const time = new Intl.DateTimeFormat(lang === 'fa' ? 'fa-IR' : 'en-US', {
    hour: '2-digit',
    minute: '2-digit',
  }).format(now);

  const persianDate = new Intl.DateTimeFormat('fa-IR-u-ca-persian', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  }).format(now);

  const date = new Intl.DateTimeFormat('en-US', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  }).format(now);

  return { time, date, persianDate };
}

export function formatCountdown(totalSeconds: number): string {
  const clamped = Math.max(0, Math.floor(totalSeconds));
  const hrs = Math.floor(clamped / 3600);
  const mins = Math.floor((clamped % 3600) / 60);
  const secs = clamped % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  if (hrs > 0) {
    return `${pad(hrs)}:${pad(mins)}:${pad(secs)}`;
  }
  return `${pad(mins)}:${pad(secs)}`;
}
