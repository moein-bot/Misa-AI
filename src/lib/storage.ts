import type {
  AppSettings,
  ChatMessage,
  CustomMacro,
  NoteItem,
  TaskItem,
} from '../types/jarvis';

const KEYS = {
  tasks: 'misa_local_tasks_v1',
  notes: 'misa_local_notes_v1',
  macros: 'misa_local_macros_v1',
  history: 'misa_local_history_v1',
  settings: 'misa_local_settings_v1',
} as const;

export const DEFAULT_SETTINGS: AppSettings = {
  language: 'fa',
  voiceGender: 'female',
  voiceOutput: true,
  speechRate: 1.0,
  soundEffects: true,
  ollamaEnabled: false,
  ollamaEndpoint: 'http://localhost:11434',
  ollamaModel: 'llama3.2',
};

export const DEFAULT_MACROS: CustomMacro[] = [
  {
    id: 'macro_focus',
    name: 'حالت تمرکز عمیق / Deep Focus',
    triggers: ['حالت تمرکز', 'پومودورو', 'focus mode', 'deep focus'],
    actionType: 'timer',
    replyText: 'حالت تمرکز بیست‌وپنج دقیقه‌ای فعال شد. موفق باشید.',
    payload: '25',
    enabled: true,
  },
  {
    id: 'macro_morning',
    name: 'شروع روز / Morning Briefing',
    triggers: ['شروع روز', 'صبح بخیر میسا', 'morning briefing'],
    actionType: 'search',
    replyText: 'در حال دریافت تازه‌ترین اطلاعات روز برای شما هستم.',
    payload: 'technology news today',
    enabled: true,
  },
  {
    id: 'macro_github',
    name: 'پروژه‌های متن‌باز / Open Source',
    triggers: ['پروژه متن باز', 'open source trending'],
    actionType: 'search',
    replyText: 'در حال جستجوی پروژه‌های متن‌باز.',
    payload: 'open source projects github',
    enabled: true,
  },
];

export const DEFAULT_TASKS: TaskItem[] = [
  {
    id: 'task_welcome_1',
    title: 'تست صدای خانم و آقا و جستجوی زنده اینترنت با میسا',
    done: false,
    priority: 'high',
    createdAt: new Date().toISOString(),
  },
  {
    id: 'task_welcome_2',
    title: 'ساخت نخستین ماکروی سفارشی در بخش ماکروها',
    done: false,
    priority: 'normal',
    createdAt: new Date().toISOString(),
  },
];

function safeRead<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function safeWrite<T>(key: string, value: T): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore quota errors
  }
}

export const storage = {
  loadTasks: (): TaskItem[] => safeRead<TaskItem[]>(KEYS.tasks, DEFAULT_TASKS),
  saveTasks: (tasks: TaskItem[]) => safeWrite(KEYS.tasks, tasks),

  loadNotes: (): NoteItem[] => safeRead<NoteItem[]>(KEYS.notes, []),
  saveNotes: (notes: NoteItem[]) => safeWrite(KEYS.notes, notes),

  loadMacros: (): CustomMacro[] => safeRead<CustomMacro[]>(KEYS.macros, DEFAULT_MACROS),
  saveMacros: (macros: CustomMacro[]) => safeWrite(KEYS.macros, macros),

  loadHistory: (): ChatMessage[] => safeRead<ChatMessage[]>(KEYS.history, []),
  saveHistory: (msgs: ChatMessage[]) => safeWrite(KEYS.history, msgs.slice(-60)),

  loadSettings: (): AppSettings => ({
    ...DEFAULT_SETTINGS,
    ...safeRead<Partial<AppSettings>>(KEYS.settings, {}),
  }),
  saveSettings: (settings: AppSettings) => safeWrite(KEYS.settings, settings),
};
