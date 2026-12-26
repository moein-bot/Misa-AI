import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  CornerDownLeft,
  Mic,
  MicOff,
  Trash2,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { JarvisCoreCanvas } from './components/JarvisCoreCanvas';
import { MacrosDrawer } from './components/MacrosDrawer';
import { RichMessageContent } from './components/RichMessageContent';
import { TasksTimersDrawer } from './components/TasksTimersDrawer';
import { ToolsSettingsDrawer } from './components/ToolsSettingsDrawer';
import {
  isSpeechRecognitionSupported,
  playToneCue,
  speakText,
  startMicEnergyMeter,
  startVoiceRecognition,
  stopSpeaking,
  type MicMeterHandle,
  type SpeechRecognitionHandle,
} from './lib/audioEngine';
import { COPY, formatCountdown } from './lib/i18n';
import { processJarvisCommand } from './lib/jarvisBrain';
import { storage } from './lib/storage';
import type {
  ActiveDrawer,
  AppSettings,
  ChatMessage,
  CoreState,
  CustomMacro,
  JarvisExportBundle,
  NoteItem,
  TaskItem,
  TimerItem,
} from './types/jarvis';

export default function App() {
  const [settings, setSettings] = useState<AppSettings>(() =>
    storage.loadSettings(),
  );
  const [tasks, setTasks] = useState<TaskItem[]>(() => storage.loadTasks());
  const [notes, setNotes] = useState<NoteItem[]>(() => storage.loadNotes());
  const [macros, setMacros] = useState<CustomMacro[]>(() =>
    storage.loadMacros(),
  );
  const [messages, setMessages] = useState<ChatMessage[]>(() =>
    storage.loadHistory(),
  );
  const [timers, setTimers] = useState<TimerItem[]>([]);

  const [coreState, setCoreState] = useState<CoreState>('idle');
  const [activeDrawer, setActiveDrawer] = useState<ActiveDrawer>('none');
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [inputText, setInputText] = useState('');
  const [interimTranscript, setInterimTranscript] = useState('');
  const [voiceNotice, setVoiceNotice] = useState<string | null>(null);
  const [latestResponse, setLatestResponse] = useState<ChatMessage | null>(
    null,
  );

  const audioEnergyRef = useRef<number>(0);
  const recognitionRef = useRef<SpeechRecognitionHandle | null>(null);
  const micMeterRef = useRef<MicMeterHandle | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const language = settings.language;
  const t = COPY[language];
  const isRtl = language === 'fa';

  // Sync HTML lang/dir attributes
  useEffect(() => {
    document.documentElement.lang = language;
    document.documentElement.dir = isRtl ? 'rtl' : 'ltr';
  }, [language, isRtl]);

  // Persist state locally
  useEffect(() => storage.saveSettings(settings), [settings]);
  useEffect(() => storage.saveTasks(tasks), [tasks]);
  useEffect(() => storage.saveNotes(notes), [notes]);
  useEffect(() => storage.saveMacros(macros), [macros]);
  useEffect(() => storage.saveHistory(messages), [messages]);

  // Live countdown timer loop
  useEffect(() => {
    const hasRunning = timers.some((tm) => tm.running && tm.remainingSeconds > 0);
    if (!hasRunning) return;

    const id = window.setInterval(() => {
      setTimers((prev) =>
        prev.map((tm) => {
          if (!tm.running || tm.remainingSeconds <= 0) return tm;
          const nextRemaining = tm.remainingSeconds - 1;
          if (nextRemaining <= 0) {
            playToneCue('alarm', settings.soundEffects);
            const alertText =
              settings.language === 'fa'
                ? `زمان ${tm.label} به پایان رسید.`
                : `Timer ${tm.label} has finished.`;
            speakText(
              alertText,
              settings.language,
              settings.speechRate,
              settings.voiceOutput,
            );
            return {
              ...tm,
              remainingSeconds: 0,
              running: false,
              completed: true,
            };
          }
          return { ...tm, remainingSeconds: nextRemaining };
        }),
      );
    }, 1000);

    return () => window.clearInterval(id);
  }, [
    timers,
    settings.soundEffects,
    settings.language,
    settings.speechRate,
    settings.voiceOutput,
  ]);

  // Keyboard shortcuts (Esc to close drawer, H for Cinema/Zen dock toggle)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isEditing =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT');

      if (e.key === 'Escape') {
        if (activeDrawer !== 'none') {
          setActiveDrawer('none');
        } else {
          stopSpeaking();
          setCoreState('idle');
        }
        return;
      }

      if (!isEditing && (e.key === 'h' || e.key === 'H')) {
        setDockCollapsed((prev) => !prev);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeDrawer]);

  // Cleanup active mic / voice handles on unmount
  useEffect(() => {
    return () => {
      recognitionRef.current?.stop();
      micMeterRef.current?.stop();
      stopSpeaking();
    };
  }, []);

  const addTask = useCallback(
    (title: string, priority: 'normal' | 'high' = 'normal') => {
      setTasks((prev) => [
        {
          id: `task_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          title,
          done: false,
          priority,
          createdAt: new Date().toISOString(),
        },
        ...prev,
      ]);
    },
    [],
  );

  const toggleTask = useCallback((id: string) => {
    setTasks((prev) =>
      prev.map((item) =>
        item.id === id ? { ...item, done: !item.done } : item,
      ),
    );
  }, []);

  const deleteTask = useCallback((id: string) => {
    setTasks((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const addNote = useCallback((content: string) => {
    setNotes((prev) => [
      {
        id: `note_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        content,
        createdAt: new Date().toISOString(),
      },
      ...prev,
    ]);
  }, []);

  const deleteNote = useCallback((id: string) => {
    setNotes((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const startTimer = useCallback((minutes: number, label: string) => {
    const totalSeconds = Math.max(5, Math.round(minutes * 60));
    setTimers((prev) => [
      {
        id: `tm_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        label,
        totalSeconds,
        remainingSeconds: totalSeconds,
        running: true,
        completed: false,
      },
      ...prev,
    ]);
  }, []);

  const toggleTimer = useCallback((id: string) => {
    setTimers((prev) =>
      prev.map((tm) => {
        if (tm.id !== id) return tm;
        if (tm.remainingSeconds <= 0) {
          return {
            ...tm,
            remainingSeconds: tm.totalSeconds,
            running: true,
            completed: false,
          };
        }
        return { ...tm, running: !tm.running };
      }),
    );
  }, []);

  const resetTimer = useCallback((id: string) => {
    setTimers((prev) =>
      prev.map((tm) =>
        tm.id === id
          ? {
              ...tm,
              remainingSeconds: tm.totalSeconds,
              running: false,
              completed: false,
            }
          : tm,
      ),
    );
  }, []);

  const deleteTimer = useCallback((id: string) => {
    setTimers((prev) => prev.filter((tm) => tm.id !== id));
  }, []);

  const addMacro = useCallback((macro: Omit<CustomMacro, 'id'>) => {
    setMacros((prev) => [
      {
        ...macro,
        id: `macro_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      },
      ...prev,
    ]);
  }, []);

  const toggleMacro = useCallback((id: string) => {
    setMacros((prev) =>
      prev.map((m) => (m.id === id ? { ...m, enabled: !m.enabled } : m)),
    );
  }, []);

  const deleteMacro = useCallback((id: string) => {
    setMacros((prev) => prev.filter((m) => m.id !== id));
  }, []);

  const updateSettings = useCallback((next: Partial<AppSettings>) => {
    setSettings((prev) => ({ ...prev, ...next }));
  }, []);

  const stopListeningHandles = useCallback(() => {
    recognitionRef.current?.stop();
    recognitionRef.current = null;
    micMeterRef.current?.stop();
    micMeterRef.current = null;
    audioEnergyRef.current = 0;
    setInterimTranscript('');
  }, []);

  const handleCommand = useCallback(
    async (rawText: string) => {
      const cleaned = rawText.trim();
      if (!cleaned) return;

      stopSpeaking();
      setVoiceNotice(null);
      setInputText('');
      setDockCollapsed(false);

      const userMsg: ChatMessage = {
        id: `user_${Date.now()}`,
        role: 'user',
        text: cleaned,
        timestamp: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, userMsg]);
      setCoreState('thinking');
      playToneCue('confirm', settings.soundEffects);

      const reply = await processJarvisCommand(cleaned, {
        language: settings.language,
        tasks,
        notes,
        macros,
        settings,
        actions: {
          addTask,
          addNote,
          startTimer,
          addMacro,
          openDrawer: setActiveDrawer,
          setCoreState: (s) => setCoreState(s),
        },
      });

      setMessages((prev) => [...prev, reply]);
      setLatestResponse(reply);

      if (settings.voiceOutput) {
        speakText(
          reply.text,
          settings.language,
          settings.speechRate,
          true,
          () => setCoreState('speaking'),
          () => setCoreState('idle'),
        );
      } else {
        setCoreState('idle');
      }
    },
    [
      settings,
      tasks,
      notes,
      macros,
      addTask,
      addNote,
      startTimer,
      addMacro,
    ],
  );

  const toggleVoiceListening = useCallback(async () => {
    if (coreState === 'listening') {
      stopListeningHandles();
      setCoreState('idle');
      return;
    }

    if (!isSpeechRecognitionSupported()) {
      setVoiceNotice(t.voiceUnsupported);
      return;
    }

    stopSpeaking();
    setVoiceNotice(null);
    setCoreState('listening');
    playToneCue('listen', settings.soundEffects);

    // Start live mic audio energy sampler for the 3D core
    const meter = await startMicEnergyMeter((level) => {
      audioEnergyRef.current = level;
    });
    micMeterRef.current = meter;

    const handle = startVoiceRecognition(language, {
      onInterim: (transcript) => {
        setInterimTranscript(transcript);
      },
      onFinal: (finalText) => {
        stopListeningHandles();
        void handleCommand(finalText);
      },
      onError: () => {
        stopListeningHandles();
        setCoreState('idle');
      },
      onEnd: () => {
        if (recognitionRef.current) {
          stopListeningHandles();
          setCoreState((prev) => (prev === 'listening' ? 'idle' : prev));
        }
      },
    });

    if (!handle) {
      stopListeningHandles();
      setCoreState('idle');
      setVoiceNotice(t.voiceUnsupported);
      return;
    }

    recognitionRef.current = handle;
  }, [
    coreState,
    language,
    settings.soundEffects,
    t.voiceUnsupported,
    stopListeningHandles,
    handleCommand,
  ]);

  const handleExportBundle = useCallback((): JarvisExportBundle => {
    return {
      version: 1,
      exportedAt: new Date().toISOString(),
      tasks,
      notes,
      macros,
      settings,
    };
  }, [tasks, notes, macros, settings]);

  const handleImportBundle = useCallback((bundle: JarvisExportBundle) => {
    setTasks(bundle.tasks || []);
    setNotes(bundle.notes || []);
    setMacros(bundle.macros || []);
    if (bundle.settings) {
      setSettings((prev) => ({ ...prev, ...bundle.settings }));
    }
  }, []);

  const activeTimer = timers.find((tm) => tm.running);

  const navItems: Array<{ id: ActiveDrawer; label: string }> = [
    { id: 'history', label: t.navHistory },
    { id: 'tasks', label: t.navTasks },
    { id: 'macros', label: t.navMacros },
    { id: 'tools', label: t.navTools },
  ];

  const drawerTitle =
    activeDrawer === 'history'
      ? t.historyTitle
      : activeDrawer === 'tasks'
        ? t.tasksTitle
        : activeDrawer === 'macros'
          ? t.macrosTitle
          : activeDrawer === 'tools'
            ? t.toolsTitle
            : '';

  return (
    <div className="relative w-full h-screen overflow-hidden bg-[#08090C] text-[#F4F5F7] select-none">
      {/* Full-Viewport 3D Interactive Core Canvas */}
      <div className="fixed inset-0 z-0">
        <JarvisCoreCanvas
          coreState={coreState}
          audioEnergyRef={audioEnergyRef}
        />
      </div>

      {/* Top Bar: Strict 3-Zone Contract (Brand — 4 Single-Line Links — 1 Primary Action) */}
      <header className="fixed top-0 inset-x-0 z-30 h-16 px-5 md:px-8 flex items-center justify-between gap-8 border-b border-white/[0.06] bg-[#08090C]/88">
        {/* Zone 1: Brand Wordmark Only */}
        <button
          type="button"
          onClick={() => setActiveDrawer('none')}
          className="font-display text-lg font-semibold tracking-tight text-[#F4F5F7] hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          dir="ltr"
        >
          {t.brand}
        </button>

        {/* Zone 2: 4 Concise Single-Line Navigation Links */}
        <nav
          aria-label="Workspace modules"
          className="flex items-center gap-5 md:gap-7 overflow-x-auto no-scrollbar"
        >
          {navItems.map((item) => {
            const isActive = activeDrawer === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() =>
                  setActiveDrawer((prev) =>
                    prev === item.id ? 'none' : item.id,
                  )
                }
                className={`relative py-1 text-xs md:text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isActive
                    ? 'text-[#F4F5F7]'
                    : 'text-[#8E94A3] hover:text-[#F4F5F7]'
                }`}
              >
                {item.label}
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 -bottom-1 h-[2px] bg-[#4F7CFF]"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: 1 Primary Action (Language Switch) */}
        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={() =>
              updateSettings({ language: language === 'fa' ? 'en' : 'fa' })
            }
            className="px-3.5 py-1.5 rounded-lg border border-white/[0.12] bg-[#111318] hover:border-[#4F7CFF]/70 text-xs font-medium text-[#F4F5F7] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {t.langSwitch}
          </button>
        </div>
      </header>

      {/* Slide-Over Workspace Drawer (Opens only on explicit module selection) */}
      {activeDrawer !== 'none' && (
        <aside
          aria-label={drawerTitle}
          className={`fixed top-20 bottom-5 z-30 w-[calc(100vw-2rem)] max-w-[430px] rounded-xl bg-[#111318]/96 border border-white/[0.09] flex flex-col overflow-hidden select-text transition-transform duration-200 ${
            isRtl ? 'left-4 md:left-6' : 'right-4 md:right-6'
          }`}
        >
          <div className="px-5 py-4 border-b border-white/[0.07] flex items-center justify-between gap-4">
            <h2 className="text-sm font-semibold text-[#F4F5F7] truncate">
              {drawerTitle}
            </h2>
            <div className="flex items-center gap-2 shrink-0">
              {activeDrawer === 'history' && messages.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setMessages([]);
                    setLatestResponse(null);
                  }}
                  className="text-xs text-[#8E94A3] hover:text-rose-400 transition-colors inline-flex items-center gap-1 whitespace-nowrap"
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{t.clearHistory}</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setActiveDrawer('none')}
                aria-label={t.close}
                className="p-1.5 rounded-lg text-[#8E94A3] hover:text-[#F4F5F7] hover:bg-white/[0.05] transition-colors"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className="flex-1 min-h-0 p-5 overflow-hidden">
            {activeDrawer === 'history' && (
              <div className="h-full overflow-y-auto space-y-4 pe-1">
                {messages.length === 0 ? (
                  <p className="text-sm text-[#8E94A3] py-10 text-center leading-relaxed">
                    {t.emptyHistory}
                  </p>
                ) : (
                  messages.map((msg) => (
                    <div
                      key={msg.id}
                      className={`rounded-lg px-4 py-3 border ${
                        msg.role === 'user'
                          ? 'bg-[#171A21] border-white/[0.07]'
                          : 'bg-[#0C0E13] border-white/[0.06]'
                      }`}
                    >
                      <div className="flex items-center justify-between text-[11px] text-[#8E94A3] mb-1.5">
                        <span
                          className={
                            msg.role === 'assistant'
                              ? 'text-[#4F7CFF] font-medium'
                              : 'text-[#8E94A3]'
                          }
                        >
                          {msg.role === 'assistant'
                            ? 'JARVIS'
                            : language === 'fa'
                              ? 'شما'
                              : 'You'}
                        </span>
                        <span className="font-mono tabular-nums">
                          {new Date(msg.timestamp).toLocaleTimeString(
                            language === 'fa' ? 'fa-IR' : 'en-US',
                            { hour: '2-digit', minute: '2-digit' },
                          )}
                        </span>
                      </div>
                      {msg.role === 'user' ? (
                        <p className="text-sm text-[#F4F5F7] leading-relaxed">
                          {msg.text}
                        </p>
                      ) : (
                        <RichMessageContent message={msg} language={language} />
                      )}
                    </div>
                  ))
                )}
              </div>
            )}

            {activeDrawer === 'tasks' && (
              <TasksTimersDrawer
                language={language}
                tasks={tasks}
                notes={notes}
                timers={timers}
                onAddTask={addTask}
                onToggleTask={toggleTask}
                onDeleteTask={deleteTask}
                onAddNote={addNote}
                onDeleteNote={deleteNote}
                onStartTimer={startTimer}
                onToggleTimer={toggleTimer}
                onResetTimer={resetTimer}
                onDeleteTimer={deleteTimer}
              />
            )}

            {activeDrawer === 'macros' && (
              <MacrosDrawer
                language={language}
                macros={macros}
                onAddMacro={addMacro}
                onToggleMacro={toggleMacro}
                onDeleteMacro={deleteMacro}
                onRunMacro={(trigger) => {
                  setActiveDrawer('none');
                  void handleCommand(trigger);
                }}
              />
            )}

            {activeDrawer === 'tools' && (
              <ToolsSettingsDrawer
                language={language}
                settings={settings}
                onUpdateSettings={updateSettings}
                onExportBundle={handleExportBundle}
                onImportBundle={handleImportBundle}
              />
            )}
          </div>
        </aside>
      )}

      {/* Unified Collapsible Bottom Command Dock (Zero Viewport Occlusion) */}
      <div
        className={`fixed bottom-5 left-1/2 -translate-x-1/2 z-20 w-[min(780px,94vw)] flex flex-col items-center gap-2.5 transition-transform duration-200 ${
          dockCollapsed ? 'translate-y-[calc(100%-36px)]' : 'translate-y-0'
        }`}
      >
        {/* Collapse / Cinema Mode Toggle */}
        <button
          type="button"
          onClick={() => setDockCollapsed((prev) => !prev)}
          className="px-3 py-1 rounded-lg bg-[#111318]/92 border border-white/[0.08] text-[11px] text-[#8E94A3] hover:text-[#F4F5F7] inline-flex items-center gap-1.5 transition-colors cursor-pointer"
        >
          {dockCollapsed ? (
            <>
              <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t.showDock}</span>
            </>
          ) : (
            <>
              <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t.hideDock}</span>
            </>
          )}
        </button>

        {/* Latest Response Preview Sheet (Compact, Dismissible, Unobtrusive) */}
        {!dockCollapsed && latestResponse && activeDrawer === 'none' && (
          <div className="w-full rounded-xl bg-[#111318]/96 border border-white/[0.09] px-5 py-4 select-text max-h-[38vh] overflow-y-auto">
            <div className="flex items-center justify-between gap-4 mb-2.5 text-xs text-[#8E94A3]">
              <span className="font-medium text-[#4F7CFF]">JARVIS</span>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setActiveDrawer('history')}
                  className="hover:text-[#F4F5F7] transition-colors whitespace-nowrap"
                >
                  {t.openHistory}
                </button>
                <span aria-hidden="true">·</span>
                <button
                  type="button"
                  onClick={() => {
                    stopSpeaking();
                    setLatestResponse(null);
                  }}
                  className="hover:text-[#F4F5F7] transition-colors whitespace-nowrap"
                >
                  {t.clearResponse}
                </button>
              </div>
            </div>
            <RichMessageContent
              message={latestResponse}
              language={language}
              compact
            />
          </div>
        )}

        {/* Main Unified Command Dock Surface */}
        <div className="w-full rounded-xl bg-[#111318]/95 border border-white/[0.09] p-3 space-y-2.5">
          {/* Quiet Metadata Strip (Zero Pills, Zero Pulsating Dots) */}
          <div className="flex items-center justify-between gap-3 px-1.5 text-xs text-[#8E94A3]">
            <div className="flex items-center gap-2 min-w-0 truncate">
              <span
                className={
                  coreState === 'listening'
                    ? 'text-[#4F7CFF] font-medium'
                    : coreState === 'searching' || coreState === 'thinking'
                      ? 'text-[#8B5CF6] font-medium'
                      : coreState === 'speaking'
                        ? 'text-[#F4F5F7] font-medium'
                        : 'text-[#8E94A3]'
                }
              >
                {t.stateLabels[coreState]}
              </span>
              {interimTranscript && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-[#F4F5F7] truncate">
                    {interimTranscript}
                  </span>
                </>
              )}
              {voiceNotice && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-rose-400 truncate">{voiceNotice}</span>
                </>
              )}
            </div>

            <div className="flex items-center gap-3 shrink-0">
              {activeTimer && (
                <button
                  type="button"
                  onClick={() => setActiveDrawer('tasks')}
                  className="font-mono tabular-nums text-[#8B5CF6] hover:text-[#A78BFA] transition-colors whitespace-nowrap"
                  dir="ltr"
                >
                  {formatCountdown(activeTimer.remainingSeconds)}
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  const next = !settings.voiceOutput;
                  if (!next) stopSpeaking();
                  updateSettings({ voiceOutput: next });
                }}
                aria-label={t.settingsVoice}
                className="text-[#8E94A3] hover:text-[#F4F5F7] transition-colors cursor-pointer"
              >
                {settings.voiceOutput ? (
                  <Volume2 className="w-4 h-4" aria-hidden="true" />
                ) : (
                  <VolumeX className="w-4 h-4" aria-hidden="true" />
                )}
              </button>
            </div>
          </div>

          {/* Command Input + Primary Voice Trigger */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void handleCommand(inputText);
            }}
            className="flex items-center gap-2"
          >
            <button
              type="button"
              onClick={() => void toggleVoiceListening()}
              aria-label={coreState === 'listening' ? t.stopVoice : t.startVoice}
              className={`w-11 h-11 rounded-lg flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
                coreState === 'listening'
                  ? 'bg-[#4F7CFF] text-white'
                  : 'bg-[#171A21] hover:bg-[#1F2430] border border-white/[0.08] text-[#F4F5F7]'
              }`}
            >
              {coreState === 'listening' ? (
                <MicOff className="w-4 h-4" aria-hidden="true" />
              ) : (
                <Mic className="w-4 h-4" aria-hidden="true" />
              )}
            </button>

            <input
              ref={inputRef}
              type="text"
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              placeholder={t.inputPlaceholder}
              className="flex-1 min-w-0 h-11 bg-[#0B0D12] border border-white/[0.08] rounded-lg px-4 text-sm text-[#F4F5F7] placeholder:text-[#8E94A3]/80 focus:outline-none focus:border-[#4F7CFF]"
            />

            <button
              type="submit"
              disabled={!inputText.trim()}
              aria-label={t.send}
              className="h-11 px-4 rounded-lg bg-[#4F7CFF] hover:bg-[#3F6DF0] disabled:bg-[#171A21] disabled:text-[#8E94A3]/50 text-white text-xs font-medium transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer disabled:cursor-not-allowed"
            >
              <span className="hidden sm:inline">{t.send}</span>
              <CornerDownLeft className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </form>

          {/* Subtle Unboxed Quick Prompts (Shown cleanly when response card is dismissed) */}
          {!latestResponse && (
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 px-1.5 pt-0.5 text-xs text-[#8E94A3]">
              {t.quickSuggestions.map((suggestion, idx) => (
                <span key={suggestion} className="inline-flex items-center gap-4">
                  <button
                    type="button"
                    onClick={() => void handleCommand(suggestion)}
                    className="hover:text-[#F4F5F7] transition-colors cursor-pointer"
                  >
                    {suggestion}
                  </button>
                  {idx < t.quickSuggestions.length - 1 && (
                    <span aria-hidden="true" className="text-white/15">
                      ·
                    </span>
                  )}
                </span>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
