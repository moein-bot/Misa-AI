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
    <div className="flex flex-col h-full gap-5">
      {/* Segmented Tab Control */}
      <div className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-[#0B0D12] border border-white/[0.07]">
        {(
          [
            ['tasks', `${t.tabTasks} (${tasks.filter((x) => !x.done).length})`],
            ['notes', `${t.tabNotes} (${notes.length})`],
            ['timers', `${t.tabTimers} (${timers.length})`],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={`px-2.5 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap truncate ${
              tab === key
                ? 'bg-[#171A21] text-[#F4F5F7] border border-white/[0.08]'
                : 'text-[#8E94A3] hover:text-[#F4F5F7]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* TASKS TAB */}
      {tab === 'tasks' && (
        <div className="flex flex-col flex-1 min-h-0 gap-4">
          <form onSubmit={handleTaskSubmit} className="space-y-2.5">
            <div className="flex gap-2">
              <input
                type="text"
                value={taskTitle}
                onChange={(e) => setTaskTitle(e.target.value)}
                placeholder={t.addTaskPlaceholder}
                className="flex-1 bg-[#171A21] border border-white/[0.08] rounded-lg px-3.5 py-2.5 text-sm text-[#F4F5F7] placeholder:text-[#8E94A3] focus:outline-none focus:border-[#4F7CFF]"
              />
              <button
                type="submit"
                className="px-4 py-2.5 rounded-lg bg-[#4F7CFF] hover:bg-[#3F6DF0] text-white text-xs font-medium transition-colors whitespace-nowrap shrink-0 inline-flex items-center gap-1.5"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                <span>{t.addTask}</span>
              </button>
            </div>
            <div className="flex items-center gap-3 text-xs text-[#8E94A3]">
              <button
                type="button"
                onClick={() => setTaskPriority('normal')}
                className={`transition-colors ${
                  taskPriority === 'normal'
                    ? 'text-[#F4F5F7] font-medium'
                    : 'hover:text-[#F4F5F7]'
                }`}
              >
                {t.normalPriority}
              </button>
              <span aria-hidden="true">·</span>
              <button
                type="button"
                onClick={() => setTaskPriority('high')}
                className={`transition-colors ${
                  taskPriority === 'high'
                    ? 'text-[#8B5CF6] font-medium'
                    : 'hover:text-[#F4F5F7]'
                }`}
              >
                {t.highPriority}
              </button>
            </div>
          </form>

          <div className="flex-1 overflow-y-auto space-y-2 pe-1">
            {tasks.length === 0 ? (
              <p className="text-sm text-[#8E94A3] py-8 text-center">
                {t.noTasks}
              </p>
            ) : (
              tasks.map((task) => (
                <div
                  key={task.id}
                  className="flex items-start justify-between gap-3 px-3.5 py-3 rounded-lg bg-[#171A21]/85 border border-white/[0.06]"
                >
                  <button
                    type="button"
                    onClick={() => onToggleTask(task.id)}
                    className="flex items-start gap-3 text-start flex-1 min-w-0"
                  >
                    <span
                      className={`mt-0.5 w-4 h-4 rounded border flex items-center justify-center shrink-0 transition-colors ${
                        task.done
                          ? 'bg-[#4F7CFF] border-[#4F7CFF] text-white'
                          : 'border-white/25 hover:border-[#4F7CFF]'
                      }`}
                    >
                      {task.done && <Check className="w-3 h-3" aria-hidden="true" />}
                    </span>
                    <div className="min-w-0">
                      <p
                        className={`text-sm leading-snug break-words ${
                          task.done
                            ? 'line-through text-[#8E94A3]'
                            : 'text-[#F4F5F7]'
                        }`}
                      >
                        {task.title}
                      </p>
                      <span className="text-[11px] text-[#8E94A3]">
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
                    className="p-1.5 text-[#8E94A3] hover:text-rose-400 transition-colors shrink-0"
                  >
                    <Trash2 className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* NOTES TAB */}
      {tab === 'notes' && (
        <div className="flex flex-col flex-1 min-h-0 gap-4">
          <form onSubmit={handleNoteSubmit} className="space-y-2.5">
            <textarea
              rows={3}
              value={noteText}
              onChange={(e) => setNoteText(e.target.value)}
              placeholder={t.addNotePlaceholder}
              className="w-full bg-[#171A21] border border-white/[0.08] rounded-lg px-3.5 py-2.5 text-sm text-[#F4F5F7] placeholder:text-[#8E94A3] focus:outline-none focus:border-[#4F7CFF] resize-none"
            />
            <button
              type="submit"
              className="w-full py-2.5 rounded-lg bg-[#4F7CFF] hover:bg-[#3F6DF0] text-white text-xs font-medium transition-colors"
            >
              {t.addNote}
            </button>
          </form>

          <div className="flex-1 overflow-y-auto space-y-2.5 pe-1">
            {notes.length === 0 ? (
              <p className="text-sm text-[#8E94A3] py-8 text-center">
                {t.noNotes}
              </p>
            ) : (
              notes.map((note) => (
                <div
                  key={note.id}
                  className="px-3.5 py-3 rounded-lg bg-[#171A21]/85 border border-white/[0.06] space-y-2"
                >
                  <p className="text-sm text-[#F4F5F7] whitespace-pre-wrap leading-relaxed">
                    {note.content}
                  </p>
                  <div className="flex items-center justify-between text-[11px] text-[#8E94A3]">
                    <span className="tabular-nums">
                      {new Date(note.createdAt).toLocaleString(
                        language === 'fa' ? 'fa-IR' : 'en-US',
                        { hour: '2-digit', minute: '2-digit', month: 'short', day: 'numeric' },
                      )}
                    </span>
                    <button
                      type="button"
                      onClick={() => onDeleteNote(note.id)}
                      className="text-[#8E94A3] hover:text-rose-400 transition-colors"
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

      {/* TIMERS TAB */}
      {tab === 'timers' && (
        <div className="flex flex-col flex-1 min-h-0 gap-4">
          <form onSubmit={handleTimerSubmit} className="space-y-2.5">
            <input
              type="text"
              value={timerLabel}
              onChange={(e) => setTimerLabel(e.target.value)}
              placeholder={t.timerLabelPlaceholder}
              className="w-full bg-[#171A21] border border-white/[0.08] rounded-lg px-3.5 py-2.5 text-sm text-[#F4F5F7] placeholder:text-[#8E94A3] focus:outline-none focus:border-[#4F7CFF]"
            />
            <div className="flex items-center gap-2">
              <div className="flex items-center gap-2 flex-1 bg-[#171A21] border border-white/[0.08] rounded-lg px-3 py-2">
                <input
                  type="number"
                  min="0.1"
                  max="600"
                  step="any"
                  value={timerMinutes}
                  onChange={(e) => setTimerMinutes(e.target.value)}
                  className="w-full bg-transparent text-sm font-mono tabular-nums text-[#F4F5F7] focus:outline-none"
                  dir="ltr"
                />
                <span className="text-xs text-[#8E94A3] shrink-0">
                  {t.timerMinutes}
                </span>
              </div>
              <button
                type="submit"
                className="px-4 py-2.5 rounded-lg bg-[#8B5CF6] hover:bg-[#7C4CE8] text-white text-xs font-medium transition-colors whitespace-nowrap shrink-0"
              >
                {t.startTimer}
              </button>
            </div>
            <div className="flex items-center gap-2 text-xs text-[#8E94A3]">
              {[1, 5, 15, 25].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setTimerMinutes(String(preset))}
                  className="px-2.5 py-1 rounded bg-[#171A21] hover:bg-[#202430] border border-white/[0.06] font-mono tabular-nums text-[#F4F5F7] transition-colors"
                >
                  {preset}m
                </button>
              ))}
            </div>
          </form>

          <div className="flex-1 overflow-y-auto space-y-2.5 pe-1">
            {timers.length === 0 ? (
              <p className="text-sm text-[#8E94A3] py-8 text-center">
                {t.noTimers}
              </p>
            ) : (
              timers.map((tm) => {
                const pct =
                  tm.totalSeconds > 0
                    ? Math.max(0, Math.min(100, (tm.remainingSeconds / tm.totalSeconds) * 100))
                    : 0;
                return (
                  <div
                    key={tm.id}
                    className="px-3.5 py-3 rounded-lg bg-[#171A21]/90 border border-white/[0.07] space-y-2.5"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-[#F4F5F7] truncate">
                          {tm.label}
                        </div>
                        {tm.completed && (
                          <div className="text-xs text-[#8B5CF6]">{t.timerDone}</div>
                        )}
                      </div>
                      <span
                        className="text-xl font-mono font-medium tabular-nums text-[#F4F5F7]"
                        dir="ltr"
                      >
                        {formatCountdown(tm.remainingSeconds)}
                      </span>
                    </div>

                    <div className="h-1 w-full bg-white/[0.07] rounded-full overflow-hidden">
                      <div
                        className="h-full bg-[#8B5CF6] transition-all duration-300"
                        style={{ width: `${pct}%` }}
                      />
                    </div>

                    <div className="flex items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => onToggleTimer(tm.id)}
                        className="px-2.5 py-1.5 rounded-md bg-[#111318] hover:bg-[#202430] border border-white/[0.07] text-xs text-[#F4F5F7] inline-flex items-center gap-1 transition-colors"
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
                        className="p-1.5 rounded-md bg-[#111318] hover:bg-[#202430] border border-white/[0.07] text-[#8E94A3] hover:text-[#F4F5F7] transition-colors"
                      >
                        <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteTimer(tm.id)}
                        aria-label={t.delete}
                        className="p-1.5 rounded-md bg-[#111318] hover:bg-[#202430] border border-white/[0.07] text-[#8E94A3] hover:text-rose-400 transition-colors"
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
