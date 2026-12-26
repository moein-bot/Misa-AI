import { useState } from 'react';
import {
  Check,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import type { Language, NoteItem, TaskItem, TimerItem } from '../types/jarvis';
import { COPY, formatCountdown } from '../lib/i18n';

interface TasksTimersDrawerProps {
  language: Language;
  tasks: TaskItem[];
  notes: NoteItem[];
  timers: TimerItem[];
  onAddTask: (title: string, priority: 'normal' | 'high') => void;
  onToggleTask: (id: string) => void;
  onDeleteTask: (id: string) => void;
  onAddNote: (content: string) => void;
  onDeleteNote: (id: string) => void;
  onStartTimer: (minutes: number, label: string) => void;
  onToggleTimer: (id: string) => void;
  onResetTimer: (id: string) => void;
  onDeleteTimer: (id: string) => void;
}

export function TasksTimersDrawer({
  language,
  tasks,
  notes,
  timers,
  onAddTask,
  onToggleTask,
  onDeleteTask,
  onAddNote,
  onDeleteNote,
  onStartTimer,
  onToggleTimer,
  onResetTimer,
  onDeleteTimer,
}: TasksTimersDrawerProps) {
  const t = COPY[language];
  const [tab, setTab] = useState<'tasks' | 'notes' | 'timers'>('tasks');

  const [taskTitle, setTaskTitle] = useState('');
  const [taskPriority, setTaskPriority] = useState<'normal' | 'high'>('normal');
  const [noteText, setNoteText] = useState('');
  const [timerLabel, setTimerLabel] = useState('');
  const [timerMinutes, setTimerMinutes] = useState('5');

  const handleTaskSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!taskTitle.trim()) return;
    onAddTask(taskTitle.trim(), taskPriority);
    setTaskTitle('');
    setTaskPriority('normal');
  };

  const handleNoteSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteText.trim()) return;
    onAddNote(noteText.trim());
    setNoteText('');
  };

  const handleTimerSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const mins = Number(timerMinutes);
    if (!Number.isFinite(mins) || mins <= 0) return;
    const label =
      timerLabel.trim() ||
      (language === 'fa' ? `تایمر ${mins} دقیقه‌ای` : `${mins} min timer`);
    onStartTimer(mins, label);
    setTimerLabel('');
  };

  return (
    <div className="flex flex-col h-full gap-6">
      {/* Hairline Minimal Tab Bar */}
      <div className="flex items-center gap-6 border-b border-white/[0.08]">
        {(
          [
            ['tasks', `${t.tabTasks} · ${tasks.filter((x) => !x.done).length}`],
            ['notes', `${t.tabNotes} · ${notes.length}`],
            ['timers', `${t.tabTimers} · ${timers.length}`],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={`relative pb-3 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
              tab === key
                ? 'text-[#F5F6FA]'
                : 'text-[#848B9C] hover:text-[#F5F6FA]'
            }`}
          >
            {label}
            {tab === key && (
              <span
                aria-hidden="true"
                className="absolute inset-x-0 -bottom-px h-px bg-[#4F7CFF]"
              />
            )}
          </button>
        ))}
      </div>

      {/* TASKS */}
      {tab === 'tasks' && (
        <div className="flex flex-col flex-1 min-h-0 gap-5">
          <form onSubmit={handleTaskSubmit} className="space-y-3">
            <div className="flex items-center gap-2 border-b border-white/[0.12] focus-within:border-[#4F7CFF] pb-2 transition-colors">
              <input
                type="text"
                value={taskTitle}
                onChange={(e) => setTaskTitle(e.target.value)}
                placeholder={t.addTaskPlaceholder}
                className="flex-1 bg-transparent text-sm text-[#F5F6FA] placeholder:text-[#848B9C]/75 focus:outline-none"
              />
              <button
                type="submit"
                className="px-3 py-1.5 rounded-lg bg-[#4F7CFF]/15 hover:bg-[#4F7CFF]/25 text-[#4F7CFF] text-xs font-medium transition-colors whitespace-nowrap shrink-0 inline-flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{t.addTask}</span>
              </button>
            </div>
            <div className="flex items-center gap-3 text-xs text-[#848B9C]">
              <button
                type="button"
                onClick={() => setTaskPriority('normal')}
                className={`transition-colors cursor-pointer ${
                  taskPriority === 'normal'
                    ? 'text-[#F5F6FA]'
                    : 'hover:text-[#F5F6FA]'
                }`}
              >
                {t.normalPriority}
              </button>
              <span aria-hidden="true">·</span>
              <button
                type="button"
                onClick={() => setTaskPriority('high')}
                className={`transition-colors cursor-pointer ${
                  taskPriority === 'high'
                    ? 'text-[#8B5CF6]'
                    : 'hover:text-[#F5F6FA]'
                }`}
              >
                {t.highPriority}
              </button>
            </div>
          </form>

          <div className="flex-1 overflow-y-auto divide-y divide-white/[0.06] pe-1">
            {tasks.length === 0 ? (
              <p className="text-sm text-[#848B9C] py-10 text-center">
                {t.noTasks}
              </p>
            ) : (
              tasks.map((task) => (
                <div
                  key={task.id}
                  className="flex items-start justify-between gap-3 py-3.5"
                >
                  <button
                    type="button"
                    onClick={() => onToggleTask(task.id)}
                    className="flex items-start gap-3 text-start flex-1 min-w-0 cursor-pointer"
                  >
                    <span
                      className={`mt-0.5 w-4 h-4 rounded-sm border flex items-center justify-center shrink-0 transition-colors ${
                        task.done
                          ? 'bg-[#4F7CFF] border-[#4F7CFF] text-white'
                          : 'border-white/25 hover:border-[#4F7CFF]'
                      }`}
                    >
                      {task.done && (
                        <Check className="w-3 h-3" aria-hidden="true" />
                      )}
                    </span>
                    <div className="min-w-0">
                      <p
                        className={`text-sm leading-snug break-words ${
                          task.done
                            ? 'line-through text-[#848B9C]'
                            : 'text-[#F5F6FA]'
                        }`}
                      >
                        {task.title}
                      </p>
                      <span className="text-[11px] text-[#848B9C]">
                        {task.priority === 'high' ? (
                          <span className="text-[#8B5CF6]">{t.highPriority}</span>
                        ) : (
                          t.normalPriority
                        )}
                      </span>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteTask(task.id)}
                    aria-label={t.delete}
                    className="p-1.5 text-[#848B9C] hover:text-rose-400 transition-colors shrink-0 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* NOTES */}
      {tab === 'notes' && (
        <div className="flex flex-col flex-1 min-h-0 gap-5">
          <form onSubmit={handleNoteSubmit} className="space-y-3">
            <textarea
              rows={3}
              value={noteText}
              onChange={(e) => setNoteText(e.target.value)}
              placeholder={t.addNotePlaceholder}
              className="w-full bg-white/[0.03] border border-white/[0.08] rounded-xl px-3.5 py-2.5 text-sm text-[#F5F6FA] placeholder:text-[#848B9C]/75 focus:outline-none focus:border-[#4F7CFF] resize-none"
            />
            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-[#4F7CFF]/15 hover:bg-[#4F7CFF]/25 border border-[#4F7CFF]/35 text-[#F5F6FA] text-xs font-medium transition-colors cursor-pointer"
            >
              {t.addNote}
            </button>
          </form>

          <div className="flex-1 overflow-y-auto divide-y divide-white/[0.06] pe-1">
            {notes.length === 0 ? (
              <p className="text-sm text-[#848B9C] py-10 text-center">
                {t.noNotes}
              </p>
            ) : (
              notes.map((note) => (
                <div key={note.id} className="py-3.5 space-y-2">
                  <p className="text-sm text-[#F5F6FA]/95 whitespace-pre-wrap leading-relaxed">
                    {note.content}
                  </p>
                  <div className="flex items-center justify-between text-[11px] text-[#848B9C]">
                    <span className="tabular-nums">
                      {new Date(note.createdAt).toLocaleString(
                        language === 'fa' ? 'fa-IR' : 'en-US',
                        {
                          hour: '2-digit',
                          minute: '2-digit',
                          month: 'short',
                          day: 'numeric',
                        },
                      )}
                    </span>
                    <button
                      type="button"
                      onClick={() => onDeleteNote(note.id)}
                      className="text-[#848B9C] hover:text-rose-400 transition-colors cursor-pointer"
                    >
                      {t.delete}
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* TIMERS */}
      {tab === 'timers' && (
        <div className="flex flex-col flex-1 min-h-0 gap-5">
          <form onSubmit={handleTimerSubmit} className="space-y-3">
            <input
              type="text"
              value={timerLabel}
              onChange={(e) => setTimerLabel(e.target.value)}
              placeholder={t.timerLabelPlaceholder}
              className="w-full bg-transparent border-b border-white/[0.12] pb-2 text-sm text-[#F5F6FA] placeholder:text-[#848B9C]/75 focus:outline-none focus:border-[#8B5CF6]"
            />
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-2 flex-1 border-b border-white/[0.12] pb-2 focus-within:border-[#8B5CF6]">
                <input
                  type="number"
                  min="0.1"
                  max="600"
                  step="any"
                  value={timerMinutes}
                  onChange={(e) => setTimerMinutes(e.target.value)}
                  className="w-full bg-transparent text-sm font-mono tabular-nums text-[#F5F6FA] focus:outline-none"
                  dir="ltr"
                />
                <span className="text-xs text-[#848B9C] shrink-0">
                  {t.timerMinutes}
                </span>
              </div>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-[#8B5CF6]/20 hover:bg-[#8B5CF6]/30 border border-[#8B5CF6]/40 text-[#F5F6FA] text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {t.startTimer}
              </button>
            </div>
            <div className="flex items-center gap-3 text-xs text-[#848B9C]">
              {[1, 5, 15, 25].map((preset, idx) => (
                <span key={preset} className="inline-flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setTimerMinutes(String(preset))}
                    className="font-mono tabular-nums hover:text-[#F5F6FA] transition-colors cursor-pointer"
                  >
                    {preset}m
                  </button>
                  {idx < 3 && (
                    <span aria-hidden="true" className="text-white/15">
                      ·
                    </span>
                  )}
                </span>
              ))}
            </div>
          </form>

          <div className="flex-1 overflow-y-auto divide-y divide-white/[0.06] pe-1">
            {timers.length === 0 ? (
              <p className="text-sm text-[#848B9C] py-10 text-center">
                {t.noTimers}
              </p>
            ) : (
              timers.map((tm) => {
                const pct =
                  tm.totalSeconds > 0
                    ? Math.max(
                        0,
                        Math.min(100, (tm.remainingSeconds / tm.totalSeconds) * 100),
                      )
                    : 0;
                return (
                  <div key={tm.id} className="py-4 space-y-3">
                    <div className="flex items-baseline justify-between gap-3">
                      <div className="min-w-0">
                        <div className="text-sm text-[#F5F6FA] truncate">
                          {tm.label}
                        </div>
                        {tm.completed && (
                          <div className="text-xs text-[#8B5CF6] mt-0.5">
                            {t.timerDone}
                          </div>
                        )}
                      </div>
                      <span
                        className="text-2xl font-mono font-light tabular-nums text-[#F5F6FA]"
                        dir="ltr"
                      >
                        {formatCountdown(tm.remainingSeconds)}
                      </span>
                    </div>

                    <div className="h-px w-full bg-white/[0.08] overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-[#4F7CFF] to-[#8B5CF6] transition-all duration-300"
                        style={{ width: `${pct}%` }}
                      />
                    </div>

                    <div className="flex items-center justify-end gap-3 text-xs text-[#848B9C]">
                      <button
                        type="button"
                        onClick={() => onToggleTimer(tm.id)}
                        className="hover:text-[#F5F6FA] inline-flex items-center gap-1 transition-colors cursor-pointer"
                      >
                        {tm.running ? (
                          <>
                            <Pause className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>{t.pause}</span>
                          </>
                        ) : (
                          <>
                            <Play className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>{t.resume}</span>
                          </>
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => onResetTimer(tm.id)}
                        aria-label={t.reset}
                        className="hover:text-[#F5F6FA] transition-colors cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteTimer(tm.id)}
                        aria-label={t.delete}
                        className="hover:text-rose-400 transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
