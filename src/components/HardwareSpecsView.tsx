import { useState } from 'react';
import { HARDWARE_PINOUT, TriggerVoltage, calcRecommendedPowerW } from '../types/firmware';

const CALC_VOLTAGES: { v: TriggerVoltage | 15; pdA: number; cfg: string; hw: string }[] = [
  { v: 5, pdA: 2.0, cfg: 'CFG1 = 1 (внешний 5В)', hw: 'От 5В БП напрямую' },
  { v: 9, pdA: 3.0, cfg: 'CFG2=0, CFG3=0', hw: 'Поддерживается CH224K' },
  { v: 12, pdA: 3.0, cfg: 'CFG2=0, CFG3=1', hw: 'Поддерживается CH224K' },
  { v: 15, pdA: 3.0, cfg: 'CFG2=1, CFG3=1', hw: 'Поддерживается CH224K' },
  { v: 20, pdA: 5.0, cfg: 'CFG2=1, CFG3=0', hw: 'По умолчанию в Setup.cpp' },
];

const BITMAP_FONTS = [
  {
    name: 'Fusion Pixel 10px proportional',
    size: '10 px',
    charset: 'Latin + Кириллица (вкл. Й/Ё) + Greek',
    note: 'Уже встроен в репозиторий (wash_font.py, OFL 1.1). Оптимальный баланс читаемости и ширины на 160×80.',
  },
  {
    name: 'Tiny5 / Tiny5 Mono (Google Fonts)',
    size: '5–8 px',
    charset: 'Полная кириллица + латиница',
    note: 'Сверхкомпактный пиксельный шрифт в стиле калькуляторов. Влезает больше текста в строку, но мелковат на вытянутой руке.',
  },
  {
    name: 'Pixuf (Erytau)',
    size: '8 px',
    charset: 'RU / UA / BE / BG + Latin',
    note: 'Пропорциональный 8px пиксельный шрифт — чётко сидит на сетке без размытия, хорош для подсказок снизу.',
  },
  {
    name: 'PixCyrillic (fork Pixellari)',
    size: '10–12 px',
    charset: 'Кириллица + Latin',
    note: 'Классический терминальный вид с тонким штрихом 1 px, подходит для заголовков и значений меню.',
  },
];

export function HardwareSpecsView() {
  const [tipR, setTipR] = useState<number>(2.5);

  return (
    <div className="space-y-6 animate-panel-fade">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-100">
          Расчёт мощности C245, шрифты, Power Pulse и распиновка
        </h1>
        <p className="text-sm text-slate-400 mt-1 max-w-3xl leading-relaxed">
          Реальные параметры FNIRSI HS-02A (N32L403 · 104 КБ Flash · 24 КБ RAM) и
          справочные материалы для доработки прошивки.
        </p>
      </div>

      {/* Interactive Ohm's law & PD Matrix */}
      <section className="bg-[#111620] border border-[#1E2634] rounded-xl p-5 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-100">
              Калькулятор авто-лимита мощности под жало C245
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              28 В (PD 3.1 EPR) аппаратно не поддерживается: потолок схемы и CH224K — 20 В.
            </p>
          </div>
          <label className="flex items-center gap-3 text-xs text-slate-300">
            <span>Сопротивление жала:</span>
            <input
              type="range"
              min={2.0}
              max={3.2}
              step={0.1}
              value={tipR}
              onChange={(e) => setTipR(parseFloat(e.target.value))}
              className="w-32 accent-amber-500 cursor-pointer"
            />
            <span className="font-mono tabular-nums font-semibold text-amber-400 w-12 text-right">
              {tipR.toFixed(1)} Ω
            </span>
          </label>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-[#1E2634] text-xs uppercase tracking-wider text-slate-500">
                <th className="py-2.5 pr-4 font-medium">Напряжение</th>
                <th className="py-2.5 px-4 font-medium">Пик I = U/R</th>
                <th className="py-2.5 px-4 font-medium">Пик P = U²/R</th>
                <th className="py-2.5 px-4 font-medium">Лимит PD</th>
                <th className="py-2.5 px-4 font-medium">Реком. лимит</th>
                <th className="py-2.5 pl-4 font-medium">Пины CH224K</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1A2130] font-mono tabular-nums">
              {CALC_VOLTAGES.map((row) => {
                const iPeak = row.v / tipR;
                const pPeak = (row.v * row.v) / tipR;
                const pPd = row.v * row.pdA;
                const rec =
                  row.v === 15
                    ? Math.min(100, Math.floor(Math.min(pPeak, pPd)))
                    : calcRecommendedPowerW(row.v, tipR);
                return (
                  <tr key={row.v} className="text-slate-200">
                    <td className="py-3 pr-4 font-semibold text-cyan-400">{row.v} В</td>
                    <td className="py-3 px-4">{iPeak.toFixed(2)} А</td>
                    <td className="py-3 px-4">{pPeak.toFixed(1)} Вт</td>
                    <td className="py-3 px-4 text-slate-400">
                      {row.pdA.toFixed(0)} А · {pPd.toFixed(0)} Вт
                    </td>
                    <td className="py-3 px-4 font-semibold text-amber-400">{rec} Вт</td>
                    <td className="py-3 pl-4 font-sans text-xs text-slate-400">
                      <span className="font-mono text-slate-300">{row.cfg}</span> · {row.hw}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Power Pulse + Tip calibration info */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="bg-[#111620] border border-[#1E2634] rounded-xl p-5 space-y-2.5">
          <h2 className="text-base font-semibold text-slate-100">
            Что такое функция Power Pulse?
          </h2>
          <p className="text-sm text-slate-300 leading-relaxed">
            Многие повербанки автоматически отключают выход, если потребление тока падает
            ниже порога (например, когда паяльник стоит в режиме ожидания или сна).
          </p>
          <p className="text-sm text-slate-400 leading-relaxed">
            <strong className="text-slate-200">Power Pulse</strong> периодически подаёт на
            жало короткий незаметный импульс нагрева (по умолчанию{' '}
            <span className="font-mono text-slate-200">0.5 Вт</span> длительностью{' '}
            <span className="font-mono text-slate-200">250 мс</span> каждые{' '}
            <span className="font-mono text-slate-200">10 с</span>), чтобы повербанк видел
            нагрузку и не засыпал. При работе от сетевого блока питания её лучше держать
            выключенной.
          </p>
        </section>

        <section className="bg-[#111620] border border-[#1E2634] rounded-xl p-5 space-y-2.5">
          <h2 className="text-base font-semibold text-slate-100">
            Профили жал C245 и калибровка 100°C
          </h2>
          <ol className="text-sm text-slate-400 space-y-1.5 list-decimal list-inside leading-relaxed">
            <li>
              Сначала на холодном паяльнике запустите{' '}
              <span className="font-mono text-slate-200">Calibrate CJC</span> — это обнуляет
              смещение усилителя.
            </li>
            <li>
              Затем опустите жало в кипящую воду и выполните{' '}
              <span className="font-mono text-slate-200">Calibrate at 100C</span> (встроено в
              форк coldjunction).
            </li>
            <li>
              Индивидуальные поправки для других жал (<span className="font-mono">B / C2 / I / JS / KU / K</span>)
              замерьте термометром FG-100 или припоем Sn45/Pb55 (183/227 °C) и запишите в слоты.
            </li>
          </ol>
        </section>
      </div>

      {/* Bitmap fonts comparison for 160x80 */}
      <section className="bg-[#111620] border border-[#1E2634] rounded-xl p-5">
        <h2 className="text-base font-semibold text-slate-100 mb-3">
          Читаемые пиксельные шрифты для 160×80 (кириллица + латиница)
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-[#1E2634] text-xs uppercase tracking-wider text-slate-500">
                <th className="py-2 pr-4 font-medium">Шрифт</th>
                <th className="py-2 px-4 font-medium">Высота</th>
                <th className="py-2 px-4 font-medium">Покрытие</th>
                <th className="py-2 pl-4 font-medium">Комментарий для HS-02A</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1A2130]">
              {BITMAP_FONTS.map((f) => (
                <tr key={f.name}>
                  <td className="py-2.5 pr-4 font-medium text-slate-200 whitespace-nowrap">
                    {f.name}
                  </td>
                  <td className="py-2.5 px-4 font-mono text-xs text-cyan-400 whitespace-nowrap">
                    {f.size}
                  </td>
                  <td className="py-2.5 px-4 text-xs text-slate-300">{f.charset}</td>
                  <td className="py-2.5 pl-4 text-xs text-slate-400">{f.note}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Real N32L403 Pinout table */}
      <section className="bg-[#111620] border border-[#1E2634] rounded-xl p-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2 mb-4">
          <h2 className="text-base font-semibold text-slate-100">
            Реальная распиновка HS-02A (Pins.h)
          </h2>
          <span className="text-xs font-mono text-slate-500">
            Flash: 0x08005800 (104 КБ) · RAM: 24 КБ · Резерв стока: 0x0801F800
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-[#1E2634] text-xs uppercase tracking-wider text-slate-500">
                <th className="py-2 pr-4 font-medium">Сигнал</th>
                <th className="py-2 px-4 font-medium">Пин N32L403</th>
                <th className="py-2 pl-4 font-medium">Назначение</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1A2130]">
              {HARDWARE_PINOUT.map((p) => (
                <tr key={p.signal}>
                  <td className="py-2.5 pr-4 font-mono text-xs text-amber-300">{p.signal}</td>
                  <td className="py-2.5 px-4 font-mono text-xs text-slate-200">{p.pin}</td>
                  <td className="py-2.5 pl-4 text-xs text-slate-400">{p.role}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
