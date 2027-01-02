import { useState } from 'react';
import { FW_VERSION } from '../types/firmware';

type DemoLang = 'en' | 'ru' | 'uk';

const COPY: Record<
  DemoLang,
  { title: string; desc: string; openFull: string; reload: string; note: string }
> = {
  en: {
    title: `Live C++ Firmware (${FW_VERSION})`,
    desc: 'Exact compiled IgnisOS C++ UI in WebAssembly — PSU/voltage, sag, overheat & contact fault tests, C245 tip selector, instant button queue, and realistic LED1/LED2 backlighting.',
    openFull: 'Open standalone',
    reload: 'Reload demo',
    note: 'Updated automatically on every GitHub Actions build (docs/demo/index.html).',
  },
  ru: {
    title: `Реальная C++ прошивка (${FW_VERSION})`,
    desc: 'Точная копия IgnisOS в WebAssembly — выбор БП/напряжения, просадка, перегрев МК, контакт Ω и КЗ, выбор жала C245, мгновенный захват OK и реалистичная подсветка LED1/LED2.',
    openFull: 'Открыть отдельно',
    reload: 'Перезагрузить',
    note: 'Пересобирается автоматически при каждом пуше в GitHub Actions (docs/demo/index.html).',
  },
  uk: {
    title: `Реальна C++ прошивка (${FW_VERSION})`,
    desc: 'Точна копія IgnisOS у WebAssembly — вибір БЖ/напруги, просадка, перегрів МК, контакт Ω та КЗ, вибір жала C245, миттєве захоплення OK та реалістична підсвітка LED1/LED2.',
    openFull: 'Відкрити окремо',
    reload: 'Перезавантажити',
    note: 'Перезбирається автоматично при кожному пуші в GitHub Actions (docs/demo/index.html).',
  },
};

export function FirmwareDemoView() {
  const [lang, setLang] = useState<DemoLang>(() => {
    try {
      const saved = localStorage.getItem('ignis_demo_lang');
      return saved === 'en' || saved === 'uk' ? saved : 'ru';
    } catch {
      return 'ru';
    }
  });
  const [reloadKey, setReloadKey] = useState(0);
  const c = COPY[lang];

  const handleSelectLang = (next: DemoLang) => {
    setLang(next);
    try {
      localStorage.setItem('ignis_demo_lang', next);
    } catch {
      // ignore storage errors
    }
    setReloadKey((k) => k + 1);
  };

  return (
    <section className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#2D3748] bg-[#131822] px-4 py-3">
        <div className="min-w-0">
          <h2 className="text-sm font-semibold text-slate-100">{c.title}</h2>
          <p className="text-xs text-slate-400 mt-0.5 max-w-3xl">{c.desc}</p>
        </div>

        <div className="flex items-center gap-2 shrink-0 flex-wrap">
          <div className="flex items-center rounded-lg border border-[#2D3748] bg-[#0B0E14] p-0.5">
            {(['en', 'ru', 'uk'] as const).map((code) => (
              <button
                key={code}
                type="button"
                onClick={() => handleSelectLang(code)}
                className={`px-2.5 py-1 rounded-md text-xs font-medium uppercase transition-colors cursor-pointer ${
                  lang === code
                    ? 'bg-amber-500 text-[#0B0E14]'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {code === 'uk' ? 'ua' : code}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setReloadKey((k) => k + 1)}
            className="px-3 py-1.5 rounded-lg border border-[#2D3748] bg-[#0B0E14] text-xs font-medium text-slate-300 hover:border-amber-500/50 hover:text-amber-200 transition-colors cursor-pointer"
          >
            {c.reload}
          </button>

          <a
            href={`./demo/index.html?v=${FW_VERSION}`}
            target="_blank"
            rel="noreferrer"
            className="px-3 py-1.5 rounded-lg bg-amber-500 text-[#0B0E14] text-xs font-semibold hover:bg-amber-400 transition-colors whitespace-nowrap"
          >
            {c.openFull}
          </a>
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-[#2D3748] bg-[#0a0d12]">
        <iframe
          key={reloadKey}
          src={`./demo/index.html?v=${FW_VERSION}&r=${reloadKey}`}
          title={`IgnisOS ${FW_VERSION} WebAssembly Firmware Demo`}
          className="w-full h-[760px] border-0 bg-[#0a0d12] block"
          allow="autoplay"
        />
      </div>

      <p className="text-xs text-slate-500 text-center">{c.note}</p>
    </section>
  );
}
