import type { Language } from '../types/jarvis';

export interface Translations {
  brand: string;
  navHistory: string;
  navTasks: string;
  navMacros: string;
  navTools: string;
  langSwitch: string;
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
    brand: 'JARVIS',
    navHistory: 'پژوهش',
    navTasks: 'کارها و تایمر',
    navMacros: 'ماکروها',
    navTools: 'ابزارها',
    langSwitch: 'EN',
    stateLabels: {
      idle: 'آماده دستور',
      listening: 'در حال شنیدن',
      thinking: 'در حال پردازش',
      searching: 'در حال جستجوی وب',
      speaking: 'در حال پاسخگویی',
    },
    inputPlaceholder: 'دستور یا پرسش خود را بنویسید… مثلاً: هوای تهران، جستجو کن درباره کوانتوم، تایمر ۵ دقیقه',
    send: 'ارسال',
    startVoice: 'شروع فرمان صوتی',
    stopVoice: 'توقف ضبط',
    voiceUnsupported: 'مرورگر شما از تشخیص گفتار پشتیبانی نمی‌کند.',
    hideDock: 'پنهان کردن پنل',
    showDock: 'نمایش کنترل‌ها',
    clearResponse: 'بستن',
    openHistory: 'تاریخچه کامل',
    quickSuggestions: [
      'هوای تهران چطوره؟',
      'جستجو کن درباره سیاه‌چاله',
      'تایمر ۵ دقیقه بذار',
      'اخبار امروز',
    ],
    historyTitle: 'پژوهش و تاریخچه گفتگو',
    clearHistory: 'پاک کردن تاریخچه',
    emptyHistory: 'هنوز گفتگویی ثبت نشده است. با میکروفون یا ورودی پایین نخستین دستور را ارسال کنید.',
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
    addNote: 'ثبت یادداشت',
    noNotes: 'هنوز یادداشتی ندارید.',
    timerLabelPlaceholder: 'عنوان تایمر (مثلاً تمرکز)',
    timerMinutes: 'دقیقه',
    startTimer: 'شروع تایمر',
    pause: 'توقف',
    resume: 'ادامه',
    reset: 'ریست',
    delete: 'حذف',
    noTimers: 'تایمر فعالی وجود ندارد.',
    timerDone: 'زمان به پایان رسید',
    macrosTitle: 'آموزش دستور و ماکروهای سفارشی',
    macrosDesc: 'به جارویس دستورات اختصاصی خودتان را یاد بدهید تا با یک کلمه یا جمله اجرا شوند.',
    macroName: 'نام ماکرو',
    macroTriggers: 'عبارات فعال‌ساز (با ویرگول جدا کنید)',
    macroAction: 'نوع عملکرد',
    macroReply: 'متن پاسخ جارویس',
    macroPayload: 'مقدار (عبارت جستجو، دقیقه تایمر یا عنوان کار)',
    addMacro: 'ذخیره ماکرو',
    testMacro: 'اجرا',
    actionReply: 'پاسخ متنی و صوتی',
    actionSearch: 'جستجوی زنده در اینترنت',
    actionTimer: 'شروع تایمر (بر حسب دقیقه)',
    actionTask: 'افزودن به فهرست کارها',
    actionOpenDrawer: 'باز کردن ماژول (tasks / tools / history)',
    toolsTitle: 'ابزارهای علمی و تنظیمات محلی',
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
    settingsVoice: 'پاسخ صوتی جارویس',
    settingsVoiceDesc: 'خواندن پاسخ‌ها با موتور گفتار داخلی مرورگر بدون نیاز به اینترنت یا API.',
    settingsSound: 'افکت‌های صوتی محیط',
    settingsSoundDesc: 'پخش زنگ‌های کوتاه هنگام شروع ضبط و پایان تایمرها.',
    settingsSpeechRate: 'سرعت گفتار',
    settingsOllama: 'اتصال اختیاری به Ollama لوکال',
    settingsOllamaDesc: 'به‌صورت پیش‌فرض خاموش است. تنها در صورتی فعال کنید که Ollama را روی سیستم خود اجرا کرده‌اید.',
    settingsOllamaUrl: 'آدرس محلی Ollama',
    settingsOllamaModel: 'نام مدل محلی',
    settingsBackup: 'پشتیبان‌گیری محلی داده‌ها (JSON)',
    exportJson: 'خروجی JSON',
    importJson: 'بازیابی فایل',
    importSuccess: 'داده‌ها با موفقیت بازیابی شدند.',
    importError: 'فرمت فایل JSON معتبر نیست.',
    sources: 'منابع وب',
    weatherFeelsLike: 'دمای حس‌شده',
    weatherHumidity: 'رطوبت',
    weatherWind: 'باد',
    close: 'بستن',
  },
  en: {
    brand: 'JARVIS',
    navHistory: 'Research',
    navTasks: 'Tasks & Timers',
    navMacros: 'Macros',
    navTools: 'Tools',
    langSwitch: 'فارسی',
    stateLabels: {
      idle: 'Standing by',
      listening: 'Listening',
      thinking: 'Processing',
      searching: 'Searching web',
      speaking: 'Responding',
    },
    inputPlaceholder: 'Type a command or question… e.g. weather in Tokyo, search black holes, set 5 min timer',
    send: 'Send',
    startVoice: 'Start voice command',
    stopVoice: 'Stop listening',
    voiceUnsupported: 'Voice recognition is not supported in this browser.',
    hideDock: 'Hide controls',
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
    clearHistory: 'Clear log',
    emptyHistory: 'No conversations yet. Speak or type a command below to get started.',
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
    macrosTitle: 'Teach Commands & Custom Macros',
    macrosDesc: 'Teach JARVIS custom phrases that trigger replies, web searches, timers, or tasks locally.',
    macroName: 'Macro name',
    macroTriggers: 'Trigger phrases (comma-separated)',
    macroAction: 'Action type',
    macroReply: 'JARVIS spoken response',
    macroPayload: 'Payload (search query, timer minutes, or task title)',
    addMacro: 'Save macro',
    testMacro: 'Run',
    actionReply: 'Spoken & text reply',
    actionSearch: 'Live web search',
    actionTimer: 'Start timer (minutes)',
    actionTask: 'Create task',
    actionOpenDrawer: 'Open module (tasks / tools / history)',
    toolsTitle: 'Scientific Utilities & Local Settings',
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
    settingsVoice: 'Voice synthesis',
    settingsVoiceDesc: 'Speak responses using your browser’s built-in offline speech engine.',
    settingsSound: 'Interface sound cues',
    settingsSoundDesc: 'Play minimal procedural chimes for listening and timer completion.',
    settingsSpeechRate: 'Speech rate',
    settingsOllama: 'Optional Local Ollama Bridge',
    settingsOllamaDesc: 'Disabled by default. Enable only if you run Ollama locally on your machine.',
    settingsOllamaUrl: 'Local Ollama endpoint',
    settingsOllamaModel: 'Local model name',
    settingsBackup: 'Local Data Backup (JSON)',
    exportJson: 'Export JSON',
    importJson: 'Import JSON',
    importSuccess: 'Local data restored successfully.',
    importError: 'Invalid backup file format.',
    sources: 'Web sources',
    weatherFeelsLike: 'Feels like',
    weatherHumidity: 'Humidity',
    weatherWind: 'Wind',
    close: 'Close',
  },
};

export function formatCurrentTime(lang: Language): { time: string; date: string; persianDate: string } {
  const now = new Date();
  const time = new Intl.DateTimeFormat(lang === 'fa' ? 'fa-IR' : 'en-US', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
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
