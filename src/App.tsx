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
  MisaExportBundle,
  NoteItem,
  TaskItem,
  TimerItem,
  VoiceGender,
} from './types/jarvis';

const EQ_BAR_COUNT = 20;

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
  const [eqBands, setEqBands] = useState<number[]>(() =>
    Array.from({ length: EQ_BAR_COUNT }, () => 0.08),
  );

  const audioEnergyRef = useRef<number>(0);
  const recognitionRef = useRef<SpeechRecognitionHandle | null>(null);
  const micMeterRef = useRef<MicMeterHandle | null>(null);
  const lastEqUpdateRef = useRef<number>(0);

  const language = settings.language;
  const t = COPY[language];
  const isRtl = language === 'fa';

  useEffect(() => {
    document.documentElement.lang = language;
    document.documentElement.dir = isRtl ? 'rtl' : 'ltr';
  }, [language, isRtl]);

  useEffect(() => storage.saveSettings(settings), [settings]);
  useEffect(() => storage.saveTasks(tasks), [tasks]);
  useEffect(() => storage.saveNotes(notes), [notes]);
  useEffect(() => storage.saveMacros(macros), [macros]);
  useEffect(() => storage.saveHistory(messages), [messages]);

  const handleAudioTelemetry = useCallback((level: number, bands: number[]) => {
    audioEnergyRef.current = level;
    const now = performance.now();
    if (now - lastEqUpdateRef.current < 48) return;
    lastEqUpdateRef.current = now;

    if (bands.length === 0) {
      setEqBands(Array.from({ length: EQ_BAR_COUNT }, () => 0.08));
      return;
    }

    const sampled: number[] = [];
    for (let i = 0; i < EQ_BAR_COUNT; i++) {
      const idx = Math.floor((i / EQ_BAR_COUNT) * bands.length);
      const val = bands[idx] ?? 0;
      sampled.push(Math.max(0.08, Math.min(1, val * 1.35)));
    }
    setEqBands(sampled);
  }, []);

  // Speak helper wired to real-time neural TTS + audio reactive orb
  const triggerSpeak = useCallback(
    (
      text: string,
      overrideLang?: AppSettings['language'],
      overrideGender?: VoiceGender,
    ) => {
      const targetLang = overrideLang ?? settings.language;
      const targetGender = overrideGender ?? settings.voiceGender;
      if (!settings.voiceOutput) {
        setCoreState('idle');
        return;
      }
      void speakText({
        text,
        lang: targetLang,
        gender: targetGender,
        rate: settings.speechRate,
        enabled: true,
        onStart: () => setCoreState('speaking'),
        onEnd: () => {
          handleAudioTelemetry(0, []);
          setCoreState('idle');
        },
        onAudioLevel: handleAudioTelemetry,
      });
    },
    [
      settings.language,
      settings.voiceGender,
      settings.voiceOutput,
      settings.speechRate,
      handleAudioTelemetry,
    ],
  );

  // Live countdown timer loop
  useEffect(() => {
    const hasRunning = timers.some(
      (tm) => tm.running && tm.remainingSeconds > 0,
    );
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
            triggerSpeak(alertText);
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
  }, [timers, settings.soundEffects, settings.language, triggerSpeak]);

  // Keyboard shortcuts (Esc to close drawer, H for Cinema/Zen toggle)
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
          handleAudioTelemetry(0, []);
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
  }, [activeDrawer, handleAudioTelemetry]);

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

  const handleSelectVoiceGender = useCallback(
    (gender: VoiceGender, preview: boolean) => {
      updateSettings({ voiceGender: gender });
      if (preview && settings.voiceOutput) {
        const sample =
          gender === 'female' ? t.voiceSampleFemale : t.voiceSampleMale;
        triggerSpeak(sample, language, gender);
      }
    },
    [
      updateSettings,
      settings.voiceOutput,
      t.voiceSampleFemale,
      t.voiceSampleMale,
      triggerSpeak,
      language,
    ],
  );

  const stopListeningHandles = useCallback(() => {
    recognitionRef.current?.stop();
    recognitionRef.current = null;
    micMeterRef.current?.stop();
    micMeterRef.current = null;
    handleAudioTelemetry(0, []);
    setInterimTranscript('');
  }, [handleAudioTelemetry]);

  const handleCommand = useCallback(
    async (rawText: string) => {
      const cleaned = rawText.trim();
      if (!cleaned) return;

      stopSpeaking();
      handleAudioTelemetry(0, []);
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

      let chosenGender: VoiceGender = settings.voiceGender;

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
          setVoiceGender: (g) => {
            chosenGender = g;
            updateSettings({ voiceGender: g });
          },
        },
      });

      setMessages((prev) => [...prev, reply]);
      setLatestResponse(reply);

      if (settings.voiceOutput) {
        triggerSpeak(reply.text, settings.language, chosenGender);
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
      updateSettings,
      handleAudioTelemetry,
      triggerSpeak,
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

    const meter = await startMicEnergyMeter(handleAudioTelemetry);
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
    handleAudioTelemetry,
  ]);

  const handleExportBundle = useCallback((): MisaExportBundle => {
    return {
      version: 1,
      exportedAt: new Date().toISOString(),
      tasks,
      notes,
      macros,
      settings,
    };
  }, [tasks, notes, macros, settings]);

  const handleImportBundle = useCallback((bundle: MisaExportBundle) => {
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

  const isAudioLive = coreState === 'listening' || coreState === 'speaking';

  return (
    <div className="relative w-full h-screen overflow-hidden bg-[#040508] text-[#F5F6FA] select-none">
      {/* Full-Viewport Liquid Obsidian 3D Singularity */}
      <div className="fixed inset-0 z-0">
        <JarvisCoreCanvas
          coreState={coreState}
          audioEnergyRef={audioEnergyRef}
        />
      </div>

      {/* Subtle Cinema Vignette Framing (Pointer-events-none, Zero Occlusion) */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-10 bg-[radial-gradient(circle_at_center,transparent_45%,rgba(4,5,8,0.72)_100%)]"
      />

      {/* Top Bar: Strict 3-Zone Ultra-Minimal Contract with Hairline Light Edge */}
      <header className="fixed top-0 inset-x-0 z-30 h-16 px-6 md:px-10 flex items-center justify-between gap-8 bg-[#040508]/72">
        {/* Zone 1: Brand Wordmark Only */}
        <button
          type="button"
          onClick={() => setActiveDrawer('none')}
          className="font-display text-lg font-medium tracking-[0.26em] text-[#F5F6FA] hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          dir="ltr"
        >
          {t.brand}
        </button>

        {/* Zone 2: 4 Concise Single-Line Navigation Links */}
        <nav
          aria-label="Workspace modules"
          className="flex items-center gap-6 md:gap-9 overflow-x-auto no-scrollbar"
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
                className={`relative py-1 text-xs md:text-[13px] font-normal transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isActive
                    ? 'text-[#F5F6FA]'
                    : 'text-[#848B9C] hover:text-[#F5F6FA]'
                }`}
              >
                {item.label}
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 -bottom-1 h-px bg-gradient-to-r from-[#4F7CFF] to-[#8B5CF6]"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: 1 Primary Action (Language Toggle) */}
        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={() =>
              updateSettings({ language: language === 'fa' ? 'en' : 'fa' })
            }
            className="px-3.5 py-1.5 rounded-lg border border-white/[0.12] bg-[#0B0D13]/90 hover:border-[#4F7CFF]/60 text-xs font-medium text-[#F5F6FA] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {t.langSwitch}
          </button>
        </div>

        {/* Whisper-thin bottom luminous hairline */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute bottom-0 inset-x-0 misa-hairline"
        />
      </header>

      {/* Slide-Over Spatial Sheet (Hairline Editorial Interior) */}
      {activeDrawer !== 'none' && (
        <aside
          aria-label={drawerTitle}
          className={`fixed top-20 bottom-5 z-30 w-[calc(100vw-2rem)] max-w-[440px] rounded-2xl bg-[#0A0C12]/94 border border-white/[0.09] flex flex-col overflow-hidden select-text shadow-[0_24px_80px_rgba(0,0,0,0.72)] ${
            isRtl ? 'left-4 md:left-7' : 'right-4 md:right-7'
          }`}
        >
          <div aria-hidden="true" className="misa-hairline-rare shrink-0" />

          <div className="px-6 py-4 flex items-center justify-between gap-4 border-b border-white/[0.06]">
            <h2 className="text-sm font-medium text-[#F5F6FA] truncate">
              {drawerTitle}
            </h2>
            <div className="flex items-center gap-3 shrink-0">
              {activeDrawer === 'history' && messages.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setMessages([]);
                    setLatestResponse(null);
                  }}
                  className="text-xs text-[#848B9C] hover:text-rose-400 transition-colors inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{t.clearHistory}</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setActiveDrawer('none')}
                aria-label={t.close}
                className="p-1.5 rounded-lg text-[#848B9C] hover:text-[#F5F6FA] hover:bg-white/[0.05] transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className="flex-1 min-h-0 px-6 py-5 overflow-hidden">
            {activeDrawer === 'history' && (
              <div className="h-full overflow-y-auto divide-y divide-white/[0.07] pe-1">
                {messages.length === 0 ? (
                  <p className="text-sm text-[#848B9C] py-12 text-center leading-relaxed">
                    {t.emptyHistory}
                  </p>
                ) : (
                  messages.map((msg) => (
                    <div key={msg.id} className="py-4 first:pt-0 space-y-2">
                      <div className="flex items-center justify-between text-[11px] text-[#848B9C]">
                        <span
                          className={
                            msg.role === 'assistant'
                              ? 'text-[#4F7CFF] font-medium tracking-wider'
                              : 'text-[#848B9C]'
                          }
                        >
                          {msg.role === 'assistant'
                            ? 'MISA'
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
                        <p className="text-sm text-[#F5F6FA] leading-relaxed">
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
                onSelectVoiceGender={handleSelectVoiceGender}
                onExportBundle={handleExportBundle}
                onImportBundle={handleImportBundle}
              />
            )}
          </div>
        </aside>
      )}

      {/* Unified Collapsible Floating Cinematic Command Dock */}
      <div
        className={`fixed bottom-5 left-1/2 -translate-x-1/2 z-20 w-[min(790px,94vw)] flex flex-col items-center gap-3 transition-transform duration-300 ease-out ${
          dockCollapsed ? 'translate-y-[calc(100%-34px)]' : 'translate-y-0'
        }`}
      >
        {/* Cinema / Zen Collapse Handle */}
        <button
          type="button"
          onClick={() => setDockCollapsed((prev) => !prev)}
          className="px-3.5 py-1 rounded-full bg-[#0A0C12]/88 border border-white/[0.08] text-[11px] text-[#848B9C] hover:text-[#F5F6FA] inline-flex items-center gap-1.5 transition-colors cursor-pointer"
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

        {/* Floating Dismissible Response Sheet */}
        {!dockCollapsed && latestResponse && activeDrawer === 'none' && (
          <div className="w-full rounded-2xl bg-[#0A0C12]/92 border border-white/[0.09] overflow-hidden select-text shadow-[0_24px_70px_rgba(0,0,0,0.68)]">
            <div aria-hidden="true" className="misa-hairline-rare" />
            <div className="px-6 py-4 max-h-[36vh] overflow-y-auto">
              <div className="flex items-center justify-between gap-4 mb-2.5 text-xs text-[#848B9C]">
                <span className="font-display tracking-[0.2em] text-[#4F7CFF] text-[11px]" dir="ltr">
                  MISA
                </span>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setActiveDrawer('history')}
                    className="hover:text-[#F5F6FA] transition-colors whitespace-nowrap cursor-pointer"
                  >
                    {t.openHistory}
                  </button>
                  <span aria-hidden="true">·</span>
                  <button
                    type="button"
                    onClick={() => {
                      stopSpeaking();
                      handleAudioTelemetry(0, []);
                      setCoreState('idle');
                      setLatestResponse(null);
                    }}
                    className="hover:text-[#F5F6FA] transition-colors whitespace-nowrap cursor-pointer"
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
          </div>
        )}

        {/* Luminous Floating Glass-Inspired Command Console */}
        <div className="w-full rounded-2xl bg-[#0A0C12]/90 border border-white/[0.09] overflow-hidden shadow-[0_28px_80px_rgba(0,0,0,0.75)]">
          {/* Razor-thin Rare Sapphire-to-Amethyst Top Specular Edge */}
          <div aria-hidden="true" className="misa-hairline-rare" />

          <div className="p-3.5 md:p-4 space-y-3">
            {/* Quiet Status + Live Hairline Audio Spectrum + 1-Click Female/Male Voice Switcher */}
            <div className="flex flex-wrap items-center justify-between gap-3 px-1 text-xs">
              <div className="flex items-center gap-3 min-w-0">
                <span
                  className={
                    coreState === 'listening'
                      ? 'text-[#4F7CFF] font-medium'
                      : coreState === 'searching' || coreState === 'thinking'
                        ? 'text-[#8B5CF6] font-medium'
                        : coreState === 'speaking'
                          ? 'text-[#F5F6FA] font-medium'
                          : 'text-[#848B9C]'
                  }
                >
                  {t.stateLabels[coreState]}
                </span>

                {/* Live 20-bar Hairline Audio Spectrum */}
                <div
                  aria-hidden="true"
                  className="hidden sm:flex items-center gap-[2px] h-3.5"
                >
                  {eqBands.map((amp, i) => {
                    const heightPct = isAudioLive
                      ? Math.max(18, Math.round(amp * 100))
                      : 16;
                    const barColor =
                      coreState === 'searching' || coreState === 'thinking'
                        ? 'bg-[#8B5CF6]/70'
                        : isAudioLive
                          ? i % 3 === 0
                            ? 'bg-[#8B5CF6]'
                            : 'bg-[#4F7CFF]'
                          : 'bg-white/15';
                    return (
                      <span
                        key={i}
                        className={`w-[1.5px] rounded-full transition-[height] duration-75 ${barColor}`}
                        style={{ height: `${heightPct}%` }}
                      />
                    );
                  })}
                </div>

                {interimTranscript && (
                  <span className="text-[#F5F6FA] truncate max-w-[200px]">
                    {interimTranscript}
                  </span>
                )}
                {voiceNotice && (
                  <span className="text-rose-400 truncate">{voiceNotice}</span>
                )}
              </div>

              {/* Right controls: Active timer + Instant Female/Male Voice Toggle + Mute */}
              <div className="flex items-center gap-3 shrink-0">
                {activeTimer && (
                  <button
                    type="button"
                    onClick={() => setActiveDrawer('tasks')}
                    className="font-mono tabular-nums text-[#8B5CF6] hover:text-[#A78BFA] transition-colors whitespace-nowrap cursor-pointer"
                    dir="ltr"
                  >
                    {formatCountdown(activeTimer.remainingSeconds)}
                  </button>
                )}

                {/* Instant 2-Voice Persona Switcher (Female / Male) */}
                <div
                  role="group"
                  aria-label={t.voiceLabel}
                  className="flex items-center gap-2 text-[11px]"
                >
                  <button
                    type="button"
                    onClick={() => handleSelectVoiceGender('female', true)}
                    className={`transition-colors whitespace-nowrap cursor-pointer ${
                      settings.voiceGender === 'female'
                        ? 'text-[#4F7CFF] font-medium'
                        : 'text-[#848B9C] hover:text-[#F5F6FA]'
                    }`}
                  >
                    {t.voiceFemaleShort}
                  </button>
                  <span aria-hidden="true" className="text-white/15">
                    /
                  </span>
                  <button
                    type="button"
                    onClick={() => handleSelectVoiceGender('male', true)}
                    className={`transition-colors whitespace-nowrap cursor-pointer ${
                      settings.voiceGender === 'male'
                        ? 'text-[#8B5CF6] font-medium'
                        : 'text-[#848B9C] hover:text-[#F5F6FA]'
                    }`}
                  >
                    {t.voiceMaleShort}
                  </button>
                </div>

                <span aria-hidden="true" className="text-white/12">
                  |
                </span>

                <button
                  type="button"
                  onClick={() => {
                    const next = !settings.voiceOutput;
                    if (!next) {
                      stopSpeaking();
                      handleAudioTelemetry(0, []);
                      setCoreState('idle');
                    }
                    updateSettings({ voiceOutput: next });
                  }}
                  aria-label={t.settingsVoice}
                  className="text-[#848B9C] hover:text-[#F5F6FA] transition-colors cursor-pointer"
                >
                  {settings.voiceOutput ? (
                    <Volume2 className="w-4 h-4" aria-hidden="true" />
                  ) : (
                    <VolumeX className="w-4 h-4" aria-hidden="true" />
                  )}
                </button>
              </div>
            </div>

            {/* Command Input Row */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void handleCommand(inputText);
              }}
              className="flex items-center gap-2.5"
            >
              <button
                type="button"
                onClick={() => void toggleVoiceListening()}
                aria-label={
                  coreState === 'listening' ? t.stopVoice : t.startVoice
                }
                className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
                  coreState === 'listening'
                    ? 'bg-[#4F7CFF] text-white shadow-[0_0_24px_rgba(79,124,255,0.45)]'
                    : 'bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.09] text-[#F5F6FA]'
                }`}
              >
                {coreState === 'listening' ? (
                  <MicOff className="w-4 h-4" aria-hidden="true" />
                ) : (
                  <Mic className="w-4 h-4" aria-hidden="true" />
                )}
              </button>

              <input
                type="text"
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                placeholder={t.inputPlaceholder}
                className="flex-1 min-w-0 h-11 bg-white/[0.03] border border-white/[0.08] rounded-xl px-4 text-sm text-[#F5F6FA] placeholder:text-[#848B9C]/75 focus:outline-none focus:border-[#4F7CFF]/70 transition-colors"
              />

              <button
                type="submit"
                disabled={!inputText.trim()}
                aria-label={t.send}
                className="h-11 px-4 rounded-xl bg-[#4F7CFF] hover:bg-[#3F6DF0] disabled:bg-white/[0.04] disabled:text-[#848B9C]/45 text-white text-xs font-medium transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer disabled:cursor-not-allowed"
              >
                <span className="hidden sm:inline">{t.send}</span>
                <CornerDownLeft className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </form>

            {/* Whisper-Quiet Suggestions when Idle */}
            {!latestResponse && (
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 px-1 pt-0.5 text-[11px] text-[#848B9C]">
                {t.quickSuggestions.map((suggestion, idx) => (
                  <span
                    key={suggestion}
                    className="inline-flex items-center gap-4"
                  >
                    <button
                      type="button"
                      onClick={() => void handleCommand(suggestion)}
                      className="hover:text-[#F5F6FA] transition-colors cursor-pointer"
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
    </div>
  );
}
