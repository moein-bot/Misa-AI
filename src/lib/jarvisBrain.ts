import type {
  ActiveDrawer,
  AppSettings,
  ChatMessage,
  CustomMacro,
  Language,
  NewsItem,
  NoteItem,
  TaskItem,
  VoiceGender,
  WeatherPayload,
  WebSearchPayload,
} from '../types/jarvis';
import { formatCurrentTime } from './i18n';
import {
  evaluateMathExpression,
  normalizeNumerals,
  tryNaturalUnitConversion,
} from './mathEngine';

export interface BrainActions {
  addTask: (title: string, priority?: 'normal' | 'high') => void;
  addNote: (content: string) => void;
  startTimer: (minutes: number, label: string) => void;
  addMacro: (macro: Omit<CustomMacro, 'id'>) => void;
  openDrawer: (drawer: ActiveDrawer) => void;
  setCoreState: (state: 'thinking' | 'searching') => void;
  setVoiceGender: (gender: VoiceGender) => void;
}

export interface BrainContext {
  language: Language;
  tasks: TaskItem[];
  notes: NoteItem[];
  macros: CustomMacro[];
  settings: AppSettings;
  actions: BrainActions;
}

function makeMessage(
  partial: Omit<ChatMessage, 'id' | 'role' | 'timestamp'>,
): ChatMessage {
  return {
    id: `msg_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    role: 'assistant',
    timestamp: new Date().toISOString(),
    ...partial,
  };
}

async function runLiveWebSearch(
  query: string,
  lang: Language,
): Promise<ChatMessage> {
  try {
    const res = await fetch(
      `/api/search?q=${encodeURIComponent(query)}&lang=${lang}`,
    );
    if (!res.ok) throw new Error('Search request failed');
    const data = (await res.json()) as WebSearchPayload;

    if (data.summary) {
      return makeMessage({
        intent: 'search',
        text: data.summary,
        searchData: data,
      });
    }

    if (data.results && data.results.length > 0) {
      const top = data.results[0];
      const text =
        lang === 'fa'
          ? `نتایج زنده اینترنت برای ${query} پیدا شد. نتیجه اول: ${top.title}${top.snippet ? `، ${top.snippet}` : ''}`
          : `Found live web results for "${query}". Top result: ${top.title}${top.snippet ? ` — ${top.snippet}` : ''}`;
      return makeMessage({
        intent: 'search',
        text,
        searchData: data,
      });
    }

    return makeMessage({
      intent: 'search',
      text:
        lang === 'fa'
          ? `نتیجه مشخصی برای ${query} پیدا نشد. می‌توانید عبارت دیگری را امتحان کنید.`
          : `No direct results were found for "${query}". Try rephrasing your query.`,
      searchData: data,
    });
  } catch {
    return makeMessage({
      intent: 'search',
      text:
        lang === 'fa'
          ? 'در حال حاضر دسترسی به جستجوی آنلاین برقرار نشد. تمام ابزارهای محلی میسا همچنان فعال هستند.'
          : 'Unable to reach live public search right now. All offline MISA tools remain available.',
    });
  }
}

async function runLiveWeather(city: string, lang: Language): Promise<ChatMessage> {
  try {
    const res = await fetch(
      `/api/weather?city=${encodeURIComponent(city)}&lang=${lang}`,
    );
    if (res.status === 404) {
      return makeMessage({
        intent: 'weather',
        text:
          lang === 'fa'
            ? `شهری با نام ${city} پیدا نشد. لطفاً نام شهر را دقیق‌تر بگویید.`
            : `Could not locate a city named "${city}". Please check the spelling.`,
      });
    }
    if (!res.ok) throw new Error('Weather error');
    const data = (await res.json()) as WeatherPayload;
    const cond = lang === 'fa' ? data.condition.fa : data.condition.en;
    const text =
      lang === 'fa'
        ? `هوای ${data.city} هم‌اکنون ${data.temperatureC} درجه سانتی‌گراد و ${cond} است. رطوبت هوا ${data.humidity} درصد و سرعت باد ${data.windKmh} کیلومتر بر ساعت گزارش شده است.`
        : `It is currently ${data.temperatureC}°C and ${cond.toLowerCase()} in ${data.city}. Humidity is ${data.humidity}% with winds at ${data.windKmh} km/h.`;

    return makeMessage({
      intent: 'weather',
      text,
      weatherData: data,
    });
  } catch {
    return makeMessage({
      intent: 'weather',
      text:
        lang === 'fa'
          ? 'دریافت اطلاعات آب‌وهوای زنده با خطا روبه‌رو شد.'
          : 'Unable to fetch live weather right now.',
    });
  }
}

async function runLiveNews(lang: Language): Promise<ChatMessage> {
  try {
    const res = await fetch(`/api/news?lang=${lang}`);
    if (!res.ok) throw new Error('News failed');
    const data = (await res.json()) as { items: NewsItem[] };
    const items = data.items || [];
    if (items.length === 0) {
      return makeMessage({
        intent: 'news',
        text:
          lang === 'fa'
            ? 'در حال حاضر سرفصل خبری تازه‌ای دریافت نشد.'
            : 'No fresh news headlines could be retrieved right now.',
      });
    }

    const text =
      lang === 'fa'
        ? `تازه‌ترین خبرها دریافت شدند. مهم‌ترین سرفصل امروز: ${items[0].title}`
        : `Fetched the latest public headlines. Top story: ${items[0].title}`;

    return makeMessage({
      intent: 'news',
      text,
      newsData: items,
    });
  } catch {
    return makeMessage({
      intent: 'news',
      text:
        lang === 'fa'
          ? 'اتصال به فیدهای خبری باز برقرار نشد.'
          : 'Could not reach public news feeds right now.',
    });
  }
}

async function tryLocalOllama(
  prompt: string,
  settings: AppSettings,
): Promise<string | null> {
  if (!settings.ollamaEnabled) return null;
  try {
    const endpoint = settings.ollamaEndpoint.replace(/\/+$/, '');
    const parsed = new URL(endpoint);
    if (parsed.hostname !== 'localhost' && parsed.hostname !== '127.0.0.1') {
      return null;
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12000);
    const res = await fetch(`${endpoint}/api/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        model: settings.ollamaModel || 'llama3.2',
        prompt,
        stream: false,
      }),
    });
    clearTimeout(timer);
    if (!res.ok) return null;
    const data = (await res.json()) as { response?: string };
    return data.response?.trim() || null;
  } catch {
    return null;
  }
}

export async function processJarvisCommand(
  rawInput: string,
  ctx: BrainContext,
): Promise<ChatMessage> {
  const input = rawInput.trim();
  const normalized = normalizeNumerals(input).toLowerCase();
  const lang = ctx.language;

  // 0. Voice Persona Switching via Natural Command
  if (
    /(?:صدای آقا|صدای مرد|ویس آقا|ویس مرد|صدات رو مرد|صداتو مرد|فرید|male voice|switch to male|man voice)/i.test(
      normalized,
    )
  ) {
    ctx.actions.setVoiceGender('male');
    return makeMessage({
      intent: 'system',
      text:
        lang === 'fa'
          ? 'صدای میسا به صدای آقا، فرید تغییر یافت. در خدمتم.'
          : 'Switched MISA to the male voice, Guy. Standing by.',
    });
  }
  if (
    /(?:صدای خانم|صدای زن|ویس خانم|ویس زن|صدات رو زن|صداتو خانم|دلارا|female voice|switch to female|woman voice)/i.test(
      normalized,
    )
  ) {
    ctx.actions.setVoiceGender('female');
    return makeMessage({
      intent: 'system',
      text:
        lang === 'fa'
          ? 'صدای میسا به صدای خانم، دلارا تغییر یافت. آماده شنیدن دستورات شما هستم.'
          : 'Switched MISA to the female voice, Ava. Ready when you are.',
    });
  }

  // 1. Custom User Macros (highest priority)
  for (const macro of ctx.macros) {
    if (!macro.enabled) continue;
    const matchedTrigger = macro.triggers.find((tr) => {
      const cleanTr = normalizeNumerals(tr).toLowerCase().trim();
      return cleanTr.length > 0 && (normalized === cleanTr || normalized.includes(cleanTr));
    });
    if (matchedTrigger) {
      if (macro.actionType === 'timer') {
        const mins = Math.max(1, Number(normalizeNumerals(macro.payload)) || 5);
        ctx.actions.startTimer(mins, macro.name);
        return makeMessage({
          intent: 'macro',
          text:
            macro.replyText ||
            (lang === 'fa'
              ? `ماکروی ${macro.name} اجرا شد و تایمر ${mins} دقیقه‌ای فعال گردید.`
              : `Executed macro "${macro.name}" and started a ${mins}-minute timer.`),
        });
      }
      if (macro.actionType === 'task') {
        const title = macro.payload.trim() || macro.name;
        ctx.actions.addTask(title, 'normal');
        return makeMessage({
          intent: 'macro',
          text:
            macro.replyText ||
            (lang === 'fa'
              ? `ماکروی ${macro.name} اجرا شد و کار ${title} اضافه گردید.`
              : `Executed macro "${macro.name}" and added task "${title}".`),
        });
      }
      if (macro.actionType === 'open_drawer') {
        const target = macro.payload.trim().toLowerCase();
        const valid: ActiveDrawer[] = ['history', 'tasks', 'macros', 'tools'];
        const chosen = valid.includes(target as ActiveDrawer)
          ? (target as ActiveDrawer)
          : 'tasks';
        ctx.actions.openDrawer(chosen);
        return makeMessage({
          intent: 'macro',
          text:
            macro.replyText ||
            (lang === 'fa'
              ? `ماکروی ${macro.name} اجرا شد.`
              : `Executed macro "${macro.name}".`),
        });
      }
      if (macro.actionType === 'search') {
        ctx.actions.setCoreState('searching');
        const q = macro.payload.trim() || input;
        return runLiveWebSearch(q, lang);
      }
      return makeMessage({
        intent: 'macro',
        text: macro.replyText || macro.name,
      });
    }
  }

  // 2. Natural Teaching of New Command
  const teachFa = input.match(
    /(?:یاد بگیر|آموزش)\s+(?:هر\s*وقت\s*گفتم|وقتی\s*گفتم)?\s*(.+?)\s+(?:جواب بده|بگو)\s+(.+)/i,
  );
  const teachEn = input.match(
    /(?:learn|teach)\s+(?:when\s+i\s+say\s+)?(.+?)\s+(?:reply|respond|say)\s+(.+)/i,
  );
  if (teachFa || teachEn) {
    const trigger = (teachFa?.[1] || teachEn?.[1] || '').trim().replace(/^["«]|["»]$/g, '');
    const reply = (teachFa?.[2] || teachEn?.[2] || '').trim().replace(/^["«]|["»]$/g, '');
    if (trigger && reply) {
      ctx.actions.addMacro({
        name: trigger.slice(0, 36),
        triggers: [trigger],
        actionType: 'reply',
        replyText: reply,
        payload: '',
        enabled: true,
      });
      return makeMessage({
        intent: 'macro',
        text:
          lang === 'fa'
            ? `یاد گرفتم. از این پس هر زمان بگویید ${trigger}، پاسخ می‌دهم: ${reply}.`
            : `Learned. Whenever you say "${trigger}", I will respond: "${reply}".`,
      });
    }
  }

  // 3. Timers & Countdowns
  const timerFa = normalized.match(
    /(?:تایمر|زمان‌سنج|زمانسنج|زنگ|هشدار).*?(\d+(?:\.\d+)?)\s*(دقیقه|ثانیه|ساعت)|(\d+(?:\.\d+)?)\s*(دقیقه|ثانیه|ساعت).*?(?:تایمر|زمان‌سنج|زنگ)/,
  );
  const timerEn = normalized.match(
    /(?:timer|countdown|alarm|remind me in).*?(\d+(?:\.\d+)?)\s*(min|minute|minutes|sec|second|seconds|hr|hour|hours)|(\d+(?:\.\d+)?)\s*(min|minute|minutes|sec|second|seconds|hr|hour|hours)\s*timer/,
  );
  if (timerFa || timerEn) {
    const num = Number(timerFa?.[1] || timerFa?.[3] || timerEn?.[1] || timerEn?.[3] || 5);
    const unit = timerFa?.[2] || timerFa?.[4] || timerEn?.[2] || timerEn?.[4] || 'min';
    let minutes = num;
    if (unit.startsWith('ث') || unit.startsWith('sec')) minutes = num / 60;
    if (unit.startsWith('س') || unit.startsWith('h')) minutes = num * 60;
    const safeMinutes = Math.max(0.1, Math.min(600, minutes));
    const label = lang === 'fa' ? `تایمر ${num} ${unit}` : `${num} ${unit} timer`;
    ctx.actions.startTimer(safeMinutes, label);
    return makeMessage({
      intent: 'timer',
      text:
        lang === 'fa'
          ? `تایمر ${num} ${unit} تنظیم و آغاز شد. وقتی زمانش تمام شود، به شما اطلاع می‌دهم.`
          : `Started a ${num} ${unit} timer. I will alert you when time is up.`,
    });
  }

  // 4. Tasks Management
  const addTaskFa = input.match(
    /^(?:کار جدید|افزودن کار|اضافه کن به کارها|تسک جدید|یادآوری کن)\s*[:：]?\s*(.+)/i,
  );
  const addTaskEn = input.match(
    /^(?:add task|new task|create task|todo|remind me to)\s*[:：]?\s*(.+)/i,
  );
  if (addTaskFa || addTaskEn) {
    const title = (addTaskFa?.[1] || addTaskEn?.[1] || '').trim();
    if (title) {
      ctx.actions.addTask(title, 'normal');
      return makeMessage({
        intent: 'task',
        text:
          lang === 'fa'
            ? `کار ${title} به فهرست کارهای شما اضافه شد.`
            : `Added "${title}" to your local task list.`,
      });
    }
  }

  if (
    /^(?:کارهام|کارهای من|لیست کارها|فهرست کارها|my tasks|list tasks|show tasks)/i.test(
      normalized,
    )
  ) {
    const open = ctx.tasks.filter((t) => !t.done);
    ctx.actions.openDrawer('tasks');
    if (open.length === 0) {
      return makeMessage({
        intent: 'task',
        text:
          lang === 'fa'
            ? 'هیچ کار ناتمامی در فهرست ندارید.'
            : 'You have no pending tasks right now.',
      });
    }
    const preview = open
      .slice(0, 4)
      .map((t) => t.title)
      .join(lang === 'fa' ? '، ' : ', ');
    return makeMessage({
      intent: 'task',
      text:
        lang === 'fa'
          ? `${open.length} کار در انتظار انجام دارید: ${preview}.`
          : `You have ${open.length} pending tasks: ${preview}.`,
    });
  }

  // 5. Notes Management
  const addNoteFa = input.match(
    /^(?:یادداشت کن|یادداشت جدید|نوت بذار|ذخیره کن)\s*[:：]?\s*(.+)/i,
  );
  const addNoteEn = input.match(
    /^(?:take a note|add note|note that|save note|note)\s*[:：]?\s*(.+)/i,
  );
  if (addNoteFa || addNoteEn) {
    const content = (addNoteFa?.[1] || addNoteEn?.[1] || '').trim();
    if (content) {
      ctx.actions.addNote(content);
      return makeMessage({
        intent: 'note',
        text:
          lang === 'fa'
            ? 'یادداشت شما با موفقیت ذخیره شد.'
            : 'Saved your note locally.',
      });
    }
  }

  // 6. Time & Date (Jalali + Gregorian)
  if (
    /(?:ساعت چنده|الان ساعت|تاریخ امروز|امروز چندمه|چه روزیه|what time|current time|today'?s date|what day is it)/i.test(
      normalized,
    )
  ) {
    const { time, date, persianDate } = formatCurrentTime(lang);
    return makeMessage({
      intent: 'time',
      text:
        lang === 'fa'
          ? `ساعت هم‌اکنون ${time} است و امروز ${persianDate} است.`
          : `The current time is ${time}. Today is ${date}.`,
    });
  }

  // 7. Live Free Weather
  const weatherFa = input.match(
    /(?:آب\s*و\s*هوا|اب\s*و\s*هوا|هوا|دما)(?:ی|‌ی)?\s+([\u0600-\u06FFa-zA-Z\s]{2,40})/,
  );
  const weatherEn = input.match(
    /(?:weather|temperature|forecast)\s+(?:in|for|at)?\s*([a-zA-Z\u0600-\u06FF\s]{2,40})/i,
  );
  if (weatherFa || weatherEn) {
    const rawCity = (weatherFa?.[1] || weatherEn?.[1] || '')
      .replace(/(?:چطوره|چجوریه|چنده|امروز|الان|today|now|\?|؟)/gi, '')
      .trim();
    const city = rawCity || (lang === 'fa' ? 'تهران' : 'London');
    ctx.actions.setCoreState('searching');
    return runLiveWeather(city, lang);
  }

  // 8. Live Free News
  if (
    /(?:اخبار|خبرهای|تازه‌ترین خبر|latest news|tech news|today'?s news|headlines)/i.test(
      normalized,
    )
  ) {
    ctx.actions.setCoreState('searching');
    return runLiveNews(lang);
  }

  // 9. Unit Conversion
  const conversion = tryNaturalUnitConversion(input);
  if (conversion) {
    const formatted = Number(conversion.result.toPrecision(6));
    const fromLabel = lang === 'fa' ? conversion.from.labelFa : conversion.from.labelEn;
    const toLabel = lang === 'fa' ? conversion.to.labelFa : conversion.to.labelEn;
    return makeMessage({
      intent: 'convert',
      text:
        lang === 'fa'
          ? `${conversion.value} ${fromLabel} برابر است با ${formatted} ${toLabel}.`
          : `${conversion.value} ${fromLabel} equals ${formatted} ${toLabel}.`,
      calcData: {
        expression: `${conversion.value} ${fromLabel} → ${toLabel}`,
        result: `${formatted} ${toLabel}`,
      },
    });
  }

  // 10. Scientific Calculator
  const calcPrefix = input.match(
    /^(?:محاسبه کن|حساب کن|حاصل|calculate|calc|compute|evaluate)\s*[:：]?\s*(.+)/i,
  );
  const directMathCandidate = calcPrefix ? calcPrefix[1].trim() : normalized;
  const looksLikeMath =
    Boolean(calcPrefix) ||
    (/^[0-9+\-*/^%!().,\s]+$/.test(directMathCandidate) &&
      /[+\-*/^%!]/.test(directMathCandidate)) ||
    /^(?:sin|cos|tan|sqrt|cbrt|log|ln|abs|pow|exp)\s*\(/i.test(directMathCandidate);

  if (looksLikeMath) {
    const evaluated = evaluateMathExpression(directMathCandidate, true);
    if (evaluated.ok) {
      return makeMessage({
        intent: 'calc',
        text:
          lang === 'fa'
            ? `حاصل برابر است با ${evaluated.formatted}.`
            : `The result is ${evaluated.formatted}.`,
        calcData: {
          expression: directMathCandidate,
          result: evaluated.formatted,
        },
      });
    }
  }

  // 11. Greetings & Identity (MISA)
  if (
    /^(?:سلام|درود|خوبی|چطوری|میسا|سلام میسا|جارویس|hi|hello|hey|hey misa|hello misa|good morning|good evening)[!?.؟\s]*$/i.test(
      normalized,
    )
  ) {
    return makeMessage({
      intent: 'greeting',
      text:
        lang === 'fa'
          ? 'سلام! من میسا هستم و آماده پاسخگویی به شما. می‌توانم در اینترنت جستجو کنم، آب‌وهوا و اخبار روز را بخوانم، تایمر و کار تنظیم کنم یا دستورات اختصاصی شما را اجرا کنم.'
          : 'Hello. I am MISA, standing by. I can search the live web, check weather and headlines, manage timers and tasks, run scientific math, or trigger your custom macros.',
    });
  }

  if (
    /(?:تو کی هستی|اسمت چیه|چیکار میتونی|چه کارهایی|کمک|راهنما|who are you|what is your name|what can you do|help)/i.test(
      normalized,
    )
  ) {
    return makeMessage({
      intent: 'system',
      text:
        lang === 'fa'
          ? 'من میسا هستم؛ دستیار صوتی محلی، رایگان و متن‌باز شما. می‌توانید بگویید هوای شیراز، جستجو کن درباره فضا، تایمر پنج دقیقه بذار، صدای آقا یا صدای خانم، یا هر پرسشی را مستقیماً از من بپرسید.'
          : 'I am MISA, your free open-source local assistant. Try saying "weather in Paris", "search quantum mechanics", "set a 5 minute timer", "switch to male voice", or ask any question directly.',
    });
  }

  // 12. Explicit Web Search trigger
  const searchFa = input.match(
    /^(?:جستجو کن|سرچ کن|پیدا کن|بگرد دنبال|درباره)\s+(?:درباره\s+)?(.+)/i,
  );
  const searchEn = input.match(
    /^(?:search|search for|look up|find|google|wiki|wikipedia)\s+(.+)/i,
  );
  if (searchFa || searchEn) {
    const query = (searchFa?.[1] || searchEn?.[1] || '')
      .replace(/\s+(?:توضیح بده|بگو|چیست|چیه)$/i, '')
      .trim();
    ctx.actions.setCoreState('searching');
    return runLiveWebSearch(query || input, lang);
  }

  // 13. Optional Local Ollama Bridge
  if (ctx.settings.ollamaEnabled) {
    ctx.actions.setCoreState('thinking');
    const ollamaAnswer = await tryLocalOllama(input, ctx.settings);
    if (ollamaAnswer) {
      return makeMessage({
        intent: 'ollama',
        text: ollamaAnswer,
      });
    }
  }

  // 14. Intelligent Default: Free Live Web & Wikipedia Research
  ctx.actions.setCoreState('searching');
  const cleanedQuery = input
    .replace(/^(?:بگو|میشه بگی|لطفا|لطفاً)\s+/i, '')
    .replace(/\s+(?:کیست|کیه|چیست|چیه|کجاست)\s*[؟?]*$/i, '')
    .replace(/^(?:who is|what is|what are|tell me about|explain)\s+/i, '')
    .replace(/[؟?]+$/, '')
    .trim();

  return runLiveWebSearch(cleanedQuery || input, lang);
}
