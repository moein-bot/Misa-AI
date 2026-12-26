import { useState } from 'react';
import { Play, Plus, Trash2 } from 'lucide-react';
import type { CustomMacro, Language, MacroActionType } from '../types/jarvis';
import { COPY } from '../lib/i18n';

interface MacrosDrawerProps {
  language: Language;
  macros: CustomMacro[];
  onAddMacro: (macro: Omit<CustomMacro, 'id'>) => void;
  onToggleMacro: (id: string) => void;
  onDeleteMacro: (id: string) => void;
  onRunMacro: (trigger: string) => void;
}

export function MacrosDrawer({
  language,
  macros,
  onAddMacro,
  onToggleMacro,
  onDeleteMacro,
  onRunMacro,
}: MacrosDrawerProps) {
  const t = COPY[language];
  const [name, setName] = useState('');
  const [triggersText, setTriggersText] = useState('');
  const [actionType, setActionType] = useState<MacroActionType>('reply');
  const [replyText, setReplyText] = useState('');
  const [payload, setPayload] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const triggers = triggersText
      .split(/[,،]/)
      .map((s) => s.trim())
      .filter(Boolean);
    if (!name.trim() || triggers.length === 0) return;

    onAddMacro({
      name: name.trim(),
      triggers,
      actionType,
      replyText: replyText.trim(),
      payload: payload.trim(),
      enabled: true,
    });

    setName('');
    setTriggersText('');
    setReplyText('');
    setPayload('');
    setActionType('reply');
  };

  return (
    <div className="flex flex-col h-full gap-5">
      <p className="text-xs leading-relaxed text-[#8E94A3]">{t.macrosDesc}</p>

      {/* New Macro Form */}
      <form
        onSubmit={handleSubmit}
        className="space-y-3 pb-4 border-b border-white/[0.08]"
      >
        <input
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder={t.macroName}
          required
          className="w-full bg-[#171A21] border border-white/[0.08] rounded-lg px-3.5 py-2 text-sm text-[#F4F5F7] placeholder:text-[#8E94A3] focus:outline-none focus:border-[#4F7CFF]"
        />
        <input
          type="text"
          value={triggersText}
          onChange={(e) => setTriggersText(e.target.value)}
          placeholder={t.macroTriggers}
          required
          className="w-full bg-[#171A21] border border-white/[0.08] rounded-lg px-3.5 py-2 text-sm text-[#F4F5F7] placeholder:text-[#8E94A3] focus:outline-none focus:border-[#4F7CFF]"
        />
        <select
          value={actionType}
          onChange={(e) => setActionType(e.target.value as MacroActionType)}
          aria-label={t.macroAction}
          className="w-full bg-[#171A21] border border-white/[0.08] rounded-lg px-3.5 py-2 text-sm text-[#F4F5F7] focus:outline-none focus:border-[#4F7CFF]"
        >
          <option value="reply">{t.actionReply}</option>
          <option value="search">{t.actionSearch}</option>
          <option value="timer">{t.actionTimer}</option>
          <option value="task">{t.actionTask}</option>
          <option value="open_drawer">{t.actionOpenDrawer}</option>
        </select>

        {actionType !== 'reply' && (
          <input
            type="text"
            value={payload}
            onChange={(e) => setPayload(e.target.value)}
            placeholder={t.macroPayload}
            className="w-full bg-[#171A21] border border-white/[0.08] rounded-lg px-3.5 py-2 text-sm text-[#F4F5F7] placeholder:text-[#8E94A3] focus:outline-none focus:border-[#4F7CFF]"
          />
        )}

        <input
          type="text"
          value={replyText}
          onChange={(e) => setReplyText(e.target.value)}
          placeholder={t.macroReply}
          className="w-full bg-[#171A21] border border-white/[0.08] rounded-lg px-3.5 py-2 text-sm text-[#F4F5F7] placeholder:text-[#8E94A3] focus:outline-none focus:border-[#4F7CFF]"
        />

        <button
          type="submit"
          className="w-full py-2.5 rounded-lg bg-[#8B5CF6] hover:bg-[#7C4CE8] text-white text-xs font-medium transition-colors inline-flex items-center justify-center gap-1.5"
        >
          <Plus className="w-4 h-4" aria-hidden="true" />
          <span>{t.addMacro}</span>
        </button>
      </form>

      {/* Saved Macros List */}
      <div className="flex-1 overflow-y-auto space-y-2.5 pe-1">
        {macros.map((macro) => (
          <div
            key={macro.id}
            className={`px-3.5 py-3 rounded-lg border transition-colors ${
              macro.enabled
                ? 'bg-[#171A21]/90 border-white/[0.07]'
                : 'bg-[#111318] border-white/[0.04] opacity-60'
            }`}
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="text-sm font-medium text-[#F4F5F7] truncate">
                  {macro.name}
                </div>
                <div className="text-xs text-[#8E94A3] mt-0.5 truncate">
                  {macro.triggers.join(' · ')}
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => onRunMacro(macro.triggers[0] || macro.name)}
                  title={t.testMacro}
                  className="px-2.5 py-1 rounded-md bg-[#111318] hover:bg-[#4F7CFF]/20 border border-white/[0.08] text-xs text-[#4F7CFF] inline-flex items-center gap-1 transition-colors whitespace-nowrap"
                >
                  <Play className="w-3 h-3" aria-hidden="true" />
                  <span>{t.testMacro}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onDeleteMacro(macro.id)}
                  aria-label={t.delete}
                  className="p-1.5 text-[#8E94A3] hover:text-rose-400 transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>

            <div className="mt-2.5 pt-2 border-t border-white/[0.06] flex items-center justify-between text-[11px] text-[#8E94A3]">
              <span className="truncate">
                {macro.actionType}
                {macro.payload ? ` · ${macro.payload}` : ''}
              </span>
              <button
                type="button"
                onClick={() => onToggleMacro(macro.id)}
                className="text-[#F4F5F7] hover:text-[#8B5CF6] transition-colors shrink-0"
              >
                {macro.enabled
                  ? language === 'fa'
                    ? 'فعال'
                    : 'Enabled'
                  : language === 'fa'
                    ? 'غیرفعال'
                    : 'Paused'}
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
