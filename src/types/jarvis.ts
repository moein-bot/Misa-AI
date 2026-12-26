export type Language = 'fa' | 'en';

export type VoiceGender = 'female' | 'male';

export type CoreState = 'idle' | 'listening' | 'thinking' | 'searching' | 'speaking';

export type ActiveDrawer = 'none' | 'history' | 'tasks' | 'macros' | 'tools';

export interface SearchResultItem {
  title: string;
  snippet: string;
  url: string;
  domain: string;
}

export interface WebSearchPayload {
  query: string;
  summary: string | null;
  summaryTitle: string | null;
  summarySource: string | null;
  summaryUrl: string | null;
  results: SearchResultItem[];
}

export interface WeatherPayload {
  city: string;
  region: string;
  temperatureC: number;
  feelsLikeC: number;
  humidity: number;
  windKmh: number;
  isDay: boolean;
  condition: { fa: string; en: string };
  daily: Array<{
    date: string;
    maxC: number;
    minC: number;
    condition: { fa: string; en: string };
  }>;
}

export interface NewsItem {
  title: string;
  url: string;
  source: string;
  publishedAt: string;
}

export interface CalcPayload {
  expression: string;
  result: string;
}

export type MessageIntent =
  | 'greeting'
  | 'search'
  | 'weather'
  | 'news'
  | 'timer'
  | 'task'
  | 'note'
  | 'calc'
  | 'convert'
  | 'macro'
  | 'time'
  | 'ollama'
  | 'system';

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  timestamp: string;
  intent?: MessageIntent;
  searchData?: WebSearchPayload;
  weatherData?: WeatherPayload;
  newsData?: NewsItem[];
  calcData?: CalcPayload;
}

export interface TaskItem {
  id: string;
  title: string;
  done: boolean;
  priority: 'normal' | 'high';
  createdAt: string;
}

export interface NoteItem {
  id: string;
  content: string;
  createdAt: string;
}

export interface TimerItem {
  id: string;
  label: string;
  totalSeconds: number;
  remainingSeconds: number;
  running: boolean;
  completed: boolean;
}

export type MacroActionType =
  | 'reply'
  | 'search'
  | 'timer'
  | 'task'
  | 'open_drawer';

export interface CustomMacro {
  id: string;
  name: string;
  triggers: string[];
  actionType: MacroActionType;
  replyText: string;
  payload: string;
  enabled: boolean;
}

export interface AppSettings {
  language: Language;
  voiceGender: VoiceGender;
  voiceOutput: boolean;
  speechRate: number;
  soundEffects: boolean;
  ollamaEnabled: boolean;
  ollamaEndpoint: string;
  ollamaModel: string;
}

export interface MisaExportBundle {
  version: number;
  exportedAt: string;
  tasks: TaskItem[];
  notes: NoteItem[];
  macros: CustomMacro[];
  settings: AppSettings;
}
