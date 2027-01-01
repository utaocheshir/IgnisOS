import { useState } from 'react';
import { Check, CheckCircle2, Copy, Wrench } from 'lucide-react';
import { FIRMWARE_PATCHES, VERIFICATION_CHECKLIST } from '../data/firmwarePatches';

export function PatchesView() {
  const [selectedId, setSelectedId] = useState<string>(FIRMWARE_PATCHES[0].id);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const active =
    FIRMWARE_PATCHES.find((p) => p.id === selectedId) ?? FIRMWARE_PATCHES[0];

  const handleCopy = async (id: string, code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1500);
    } catch {
      // Clipboard may be unavailable in restricted contexts
    }
  };

  return (
    <div className="space-y-6 animate-panel-fade">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-100">
          Код и патчи для форка coldjunction/IronOS-HS02A
        </h1>
        <p className="text-sm text-slate-400 mt-1 max-w-3xl leading-relaxed">
          Все имена пинов, перечислений и функций сверены с веткой{' '}
          <span className="font-mono text-slate-200">hs02a-custom</span> (Build 52).
          Ниже готовые фрагменты изменений и контрольный список проверки перед сборкой.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[310px_1fr] gap-6 items-start">
        {/* Patch index */}
        <nav className="bg-[#111620] border border-[#1E2634] rounded-xl p-2 space-y-1">
          {FIRMWARE_PATCHES.map((patch) => {
            const isSelected = patch.id === active.id;
            return (
              <button
                key={patch.id}
                type="button"
                onClick={() => setSelectedId(patch.id)}
                className={`w-full text-left px-3.5 py-2.5 rounded-lg transition-colors cursor-pointer ${
                  isSelected
                    ? 'bg-[#182233] text-slate-100'
                    : 'text-slate-400 hover:bg-[#171E2B] hover:text-slate-200'
                }`}
              >
                <div className="text-sm font-medium leading-snug">{patch.title}</div>
                <div className="text-[11px] font-mono text-slate-500 mt-1 truncate">
                  {patch.file}
                </div>
              </button>
            );
          })}
        </nav>

        {/* Active patch code panel */}
        <section className="bg-[#111620] border border-[#1E2634] rounded-xl overflow-hidden">
          <div className="p-5 border-b border-[#1E2634] flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0">
              <h2 className="text-lg font-semibold text-slate-100">{active.title}</h2>
              <p className="text-xs font-mono text-cyan-400 mt-1">{active.file}</p>
              <p className="text-sm text-slate-300 mt-2.5 leading-relaxed max-w-2xl">
                {active.summary}
              </p>
            </div>
            <button
              type="button"
              onClick={() => handleCopy(active.id, active.code)}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium bg-[#182233] border border-[#2C374C] text-slate-200 hover:border-amber-500/60 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              {copiedId === active.id ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Скопировано</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>Копировать код</span>
                </>
              )}
            </button>
          </div>

          <div className="bg-[#090D14] p-5 overflow-x-auto">
            <pre className="text-xs font-mono leading-relaxed text-slate-200">
              <code>{active.code}</code>
            </pre>
          </div>

          <div className="px-5 py-3.5 border-t border-[#1E2634] bg-[#0F141E]">
            <p className="text-xs leading-relaxed text-amber-300/90">
              Проверка логики: {active.checkNote}
            </p>
          </div>
        </section>
      </div>

      {/* Verification checklist */}
      <section className="bg-[#111620] border border-[#1E2634] rounded-xl p-5">
        <h2 className="text-xs font-semibold tracking-wider uppercase text-slate-400 mb-4">
          Контрольный список проверки кода и железа
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {VERIFICATION_CHECKLIST.map((entry) => (
            <div
              key={entry.item}
              className="flex items-start gap-3 py-2 border-b border-[#1A2130]"
            >
              {entry.status === 'verified' ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              ) : (
                <Wrench className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
              )}
              <div className="min-w-0">
                <div className="text-sm font-medium text-slate-200">{entry.item}</div>
                <div className="text-xs text-slate-400 mt-0.5">{entry.detail}</div>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
