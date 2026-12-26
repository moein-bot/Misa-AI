import { useRef, useState } from 'react';
import { ArrowLeftRight, Download, Upload } from 'lucide-react';
import type {
  AppSettings,
  JarvisExportBundle,
  Language,
} from '../types/jarvis';
import { COPY } from '../lib/i18n';
import {
  UNIT_CATEGORIES,
  convertUnitValue,
  evaluateMathExpression,
  type UnitCategoryId,
} from '../lib/mathEngine';

interface ToolsSettingsDrawerProps {
  language: Language;
  settings: AppSettings;
  onUpdateSettings: (next: Partial<AppSettings>) => void;
  onExportBundle: () => JarvisExportBundle;
  onImportBundle: (bundle: JarvisExportBundle) => void;
}

const CALC_KEYS = [
  'sin(', 'cos(', 'tan(', 'sqrt(',
  '7', '8', '9', '/',
  '4', '5', '6', '*',
  '1', '2', '3', '-',
  '0', '.', '^', '+',
  '(', ')', 'pi', 'C',
];

export function ToolsSettingsDrawer({
  language,
  settings,
  onUpdateSettings,
  onExportBundle,
  onImportBundle,
}: ToolsSettingsDrawerProps) {
  const t = COPY[language];
  const [tab, setTab] = useState<'calc' | 'conv' | 'settings'>('calc');

  // Calculator state
  const [expr, setExpr] = useState('');
  const [useDegrees, setUseDegrees] = useState(true);
  const [calcOutput, setCalcOutput] = useState<string | null>(null);
  const [calcError, setCalcError] = useState<string | null>(null);
  const [calcLog, setCalcLog] = useState<Array<{ expr: string; res: string }>>([]);

  // Converter state
  const [categoryId, setCategoryId] = useState<UnitCategoryId>('length');
  const [convValue, setConvValue] = useState('100');
  const currentCategory =
    UNIT_CATEGORIES.find((c) => c.id === categoryId) || UNIT_CATEGORIES[0];
  const [fromUnit, setFromUnit] = useState(currentCategory.units[1].id);
  const [toUnit, setToUnit] = useState(currentCategory.units[4].id);

  // Import status
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [importStatus, setImportStatus] = useState<{
    ok: boolean;
    text: string;
  } | null>(null);

  const runCalc = () => {
    const res = evaluateMathExpression(expr, useDegrees);
    if (res.ok) {
      setCalcOutput(res.formatted);
      setCalcError(null);
      setCalcLog((prev) => [{ expr, res: res.formatted }, ...prev].slice(0, 6));
    } else {
      setCalcOutput(null);
      setCalcError(t.calcError);
    }
  };

  const handleCategoryChange = (nextId: UnitCategoryId) => {
    setCategoryId(nextId);
    const cat = UNIT_CATEGORIES.find((c) => c.id === nextId);
    if (cat && cat.units.length >= 2) {
      setFromUnit(cat.units[0].id);
      setToUnit(cat.units[1].id);
    }
  };

  const parsedNum = Number(convValue);
  const convertedVal = Number.isFinite(parsedNum)
    ? convertUnitValue(categoryId, parsedNum, fromUnit, toUnit)
    : null;

  const handleExport = () => {
    const bundle = onExportBundle();
    const blob = new Blob([JSON.stringify(bundle, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `jarvis-local-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as JarvisExportBundle;
      if (
        !parsed ||
        !Array.isArray(parsed.tasks) ||
        !Array.isArray(parsed.macros)
      ) {
        throw new Error('Invalid');
      }
      onImportBundle(parsed);
      setImportStatus({ ok: true, text: t.importSuccess });
    } catch {
      setImportStatus({ ok: false, text: t.importError });
    } finally {
      e.target.value = '';
    }
  };

  return (
    <div className="flex flex-col h-full gap-5">
      {/* Tabs */}
      <div className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-[#0B0D12] border border-white/[0.07]">
        {(
          [
            ['calc', t.tabCalculator],
            ['conv', t.tabConverter],
            ['settings', t.tabSettings],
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

      {/* SCIENTIFIC CALCULATOR */}
      {tab === 'calc' && (
        <div className="flex flex-col flex-1 min-h-0 gap-4">
          <div className="bg-[#0B0D12] border border-white/[0.08] rounded-lg p-3.5 space-y-2">
            <div className="flex items-center justify-between text-xs text-[#8E94A3]">
              <span>{t.angleMode}</span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setUseDegrees(true)}
                  className={useDegrees ? 'text-[#4F7CFF] font-medium' : ''}
                >
                  {t.degrees}
                </button>
                <span aria-hidden="true">/</span>
                <button
                  type="button"
                  onClick={() => setUseDegrees(false)}
                  className={!useDegrees ? 'text-[#4F7CFF] font-medium' : ''}
                >
                  {t.radians}
                </button>
              </div>
            </div>
            <input
              type="text"
              value={expr}
              onChange={(e) => setExpr(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') runCalc();
              }}
              placeholder={t.calcPlaceholder}
              dir="ltr"
              className="w-full bg-transparent text-base font-mono text-[#F4F5F7] placeholder:text-[#8E94A3]/60 focus:outline-none"
            />
            <div className="min-h-[28px] flex items-center justify-end font-mono text-xl font-semibold tabular-nums" dir="ltr">
              {calcError ? (
                <span className="text-xs text-rose-400">{calcError}</span>
              ) : (
                <span className="text-[#4F7CFF]">{calcOutput ?? '0'}</span>
              )}
            </div>
          </div>

          <div className="grid grid-cols-4 gap-1.5" dir="ltr">
            {CALC_KEYS.map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => {
                  if (key === 'C') {
                    setExpr('');
                    setCalcOutput(null);
                    setCalcError(null);
                  } else {
                    setExpr((prev) => prev + key);
                  }
                }}
                className="py-2.5 rounded-lg bg-[#171A21] hover:bg-[#222734] border border-white/[0.06] font-mono text-xs text-[#F4F5F7] transition-colors"
              >
                {key}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={runCalc}
            className="w-full py-2.5 rounded-lg bg-[#4F7CFF] hover:bg-[#3F6DF0] text-white text-xs font-medium transition-colors"
          >
            {t.evaluate}
          </button>

          {calcLog.length > 0 && (
            <div className="flex-1 overflow-y-auto space-y-1.5 pt-2 border-t border-white/[0.07]">
              {calcLog.map((item, idx) => (
                <button
                  key={`${item.expr}-${idx}`}
                  type="button"
                  onClick={() => setExpr(item.expr)}
                  className="w-full flex items-center justify-between text-xs font-mono px-2.5 py-1.5 rounded bg-[#171A21]/60 hover:bg-[#171A21] transition-colors"
                  dir="ltr"
                >
                  <span className="text-[#8E94A3] truncate">{item.expr}</span>
                  <span className="text-[#F4F5F7] tabular-nums shrink-0">
                    = {item.res}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* UNIT CONVERTER */}
      {tab === 'conv' && (
        <div className="space-y-4">
          <div className="space-y-1.5">
            <label className="text-xs text-[#8E94A3] block">
              {t.convCategory}
            </label>
            <div className="grid grid-cols-2 gap-1.5">
              {UNIT_CATEGORIES.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => handleCategoryChange(cat.id)}
                  className={`px-3 py-2 rounded-lg text-xs text-start border transition-colors ${
                    categoryId === cat.id
                      ? 'bg-[#171A21] border-[#4F7CFF]/60 text-[#F4F5F7]'
                      : 'bg-[#111318] border-white/[0.06] text-[#8E94A3] hover:text-[#F4F5F7]'
                  }`}
                >
                  {language === 'fa' ? cat.labelFa : cat.labelEn}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs text-[#8E94A3] block">{t.convValue}</label>
            <input
              type="number"
              step="any"
              value={convValue}
              onChange={(e) => setConvValue(e.target.value)}
              dir="ltr"
              className="w-full bg-[#171A21] border border-white/[0.08] rounded-lg px-3.5 py-2.5 text-base font-mono tabular-nums text-[#F4F5F7] focus:outline-none focus:border-[#4F7CFF]"
            />
          </div>

          <div className="grid grid-cols-[1fr_auto_1fr] items-end gap-2">
            <div className="space-y-1">
              <label className="text-xs text-[#8E94A3] block">{t.convFrom}</label>
              <select
                value={fromUnit}
                onChange={(e) => setFromUnit(e.target.value)}
                className="w-full bg-[#171A21] border border-white/[0.08] rounded-lg px-2.5 py-2 text-xs text-[#F4F5F7] focus:outline-none focus:border-[#4F7CFF]"
              >
                {currentCategory.units.map((u) => (
                  <option key={u.id} value={u.id}>
                    {language === 'fa' ? u.labelFa : u.labelEn}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={() => {
                setFromUnit(toUnit);
                setToUnit(fromUnit);
              }}
              aria-label="Swap units"
              className="p-2 rounded-lg bg-[#171A21] hover:bg-[#222734] border border-white/[0.08] text-[#8E94A3] hover:text-[#F4F5F7] transition-colors"
            >
              <ArrowLeftRight className="w-4 h-4" aria-hidden="true" />
            </button>

            <div className="space-y-1">
              <label className="text-xs text-[#8E94A3] block">{t.convTo}</label>
              <select
                value={toUnit}
                onChange={(e) => setToUnit(e.target.value)}
                className="w-full bg-[#171A21] border border-white/[0.08] rounded-lg px-2.5 py-2 text-xs text-[#F4F5F7] focus:outline-none focus:border-[#4F7CFF]"
              >
                {currentCategory.units.map((u) => (
                  <option key={u.id} value={u.id}>
                    {language === 'fa' ? u.labelFa : u.labelEn}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="rounded-lg bg-[#0B0D12] border border-white/[0.08] p-4 space-y-1">
            <div className="text-xs text-[#8E94A3]">{t.convResult}</div>
            <div
              className="text-2xl font-mono font-semibold text-[#8B5CF6] tabular-nums"
              dir="ltr"
            >
              {convertedVal !== null
                ? Number(convertedVal.toPrecision(8)).toLocaleString('en-US')
                : '—'}
            </div>
          </div>
        </div>
      )}

      {/* LOCAL SETTINGS & BACKUP */}
      {tab === 'settings' && (
        <div className="flex-1 overflow-y-auto space-y-5 pe-1">
          <div className="space-y-4">
            <label className="flex items-start justify-between gap-4 cursor-pointer">
              <div>
                <div className="text-sm font-medium text-[#F4F5F7]">
                  {t.settingsVoice}
                </div>
                <div className="text-xs text-[#8E94A3] mt-0.5">
                  {t.settingsVoiceDesc}
                </div>
              </div>
              <input
                type="checkbox"
                checked={settings.voiceOutput}
                onChange={(e) =>
                  onUpdateSettings({ voiceOutput: e.target.checked })
                }
                className="mt-1 accent-[#4F7CFF] w-4 h-4 shrink-0"
              />
            </label>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="text-[#8E94A3]">{t.settingsSpeechRate}</span>
                <span className="font-mono tabular-nums text-[#F4F5F7]" dir="ltr">
                  {settings.speechRate.toFixed(2)}x
                </span>
              </div>
              <input
                type="range"
                min="0.75"
                max="1.45"
                step="0.05"
                value={settings.speechRate}
                onChange={(e) =>
                  onUpdateSettings({ speechRate: Number(e.target.value) })
                }
                className="w-full accent-[#4F7CFF]"
              />
            </div>

            <label className="flex items-start justify-between gap-4 cursor-pointer pt-2 border-t border-white/[0.06]">
              <div>
                <div className="text-sm font-medium text-[#F4F5F7]">
                  {t.settingsSound}
                </div>
                <div className="text-xs text-[#8E94A3] mt-0.5">
                  {t.settingsSoundDesc}
                </div>
              </div>
              <input
                type="checkbox"
                checked={settings.soundEffects}
                onChange={(e) =>
                  onUpdateSettings({ soundEffects: e.target.checked })
                }
                className="mt-1 accent-[#4F7CFF] w-4 h-4 shrink-0"
              />
            </label>
          </div>

          {/* Optional Local Ollama Bridge */}
          <div className="pt-4 border-t border-white/[0.08] space-y-3">
            <label className="flex items-start justify-between gap-4 cursor-pointer">
              <div>
                <div className="text-sm font-medium text-[#F4F5F7]">
                  {t.settingsOllama}
                </div>
                <div className="text-xs text-[#8E94A3] mt-0.5">
                  {t.settingsOllamaDesc}
                </div>
              </div>
              <input
                type="checkbox"
                checked={settings.ollamaEnabled}
                onChange={(e) =>
                  onUpdateSettings({ ollamaEnabled: e.target.checked })
                }
                className="mt-1 accent-[#8B5CF6] w-4 h-4 shrink-0"
              />
            </label>

            {settings.ollamaEnabled && (
              <div className="space-y-2.5 pt-1">
                <input
                  type="text"
                  value={settings.ollamaEndpoint}
                  onChange={(e) =>
                    onUpdateSettings({ ollamaEndpoint: e.target.value })
                  }
                  placeholder={t.settingsOllamaUrl}
                  dir="ltr"
                  className="w-full bg-[#171A21] border border-white/[0.08] rounded-lg px-3 py-2 text-xs font-mono text-[#F4F5F7] focus:outline-none focus:border-[#8B5CF6]"
                />
                <input
                  type="text"
                  value={settings.ollamaModel}
                  onChange={(e) =>
                    onUpdateSettings({ ollamaModel: e.target.value })
                  }
                  placeholder={t.settingsOllamaModel}
                  dir="ltr"
                  className="w-full bg-[#171A21] border border-white/[0.08] rounded-lg px-3 py-2 text-xs font-mono text-[#F4F5F7] focus:outline-none focus:border-[#8B5CF6]"
                />
              </div>
            )}
          </div>

          {/* JSON Local Export / Import */}
          <div className="pt-4 border-t border-white/[0.08] space-y-3">
            <div className="text-sm font-medium text-[#F4F5F7]">
              {t.settingsBackup}
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={handleExport}
                className="py-2.5 px-3 rounded-lg bg-[#171A21] hover:bg-[#222734] border border-white/[0.08] text-xs font-medium text-[#F4F5F7] inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{t.exportJson}</span>
              </button>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="py-2.5 px-3 rounded-lg bg-[#171A21] hover:bg-[#222734] border border-white/[0.08] text-xs font-medium text-[#F4F5F7] inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
              >
                <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{t.importJson}</span>
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="application/json"
                onChange={handleImportFile}
                className="hidden"
              />
            </div>
            {importStatus && (
              <p
                className={`text-xs ${
                  importStatus.ok ? 'text-[#4F7CFF]' : 'text-rose-400'
                }`}
              >
                {importStatus.text}
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
