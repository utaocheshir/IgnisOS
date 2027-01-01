import { useRef } from 'react';
import {
  AlertTriangle,
  Flame,
  Moon,
  Power,
  RotateCcw,
  Thermometer,
  Unplug,
  Zap,
} from 'lucide-react';
import {
  FW_AUTHOR,
  FW_NAME,
  FW_VERSION,
  FirmwareEvent,
  FirmwareSettings,
  OperatingScreen,
  POWER_SOURCES,
  PowerSourceId,
  TIP_PROFILES,
  TipProfileId,
} from '../types/firmware';
import { DisplayState, IronCanvasScreen } from './IronCanvasScreen';

interface SimulatorViewProps {
  displayState: DisplayState;
  settings: FirmwareSettings;
  sourceId: PowerSourceId;
  onSelectSource: (id: PowerSourceId) => void;
  onSelectTip: (id: TipProfileId) => void;
  onButtonDown: (btn: 'left' | 'right' | 'ok') => void;
  onButtonUp: (btn: 'left' | 'right' | 'ok') => void;
  onChordBoth: () => void;
  pressedButtons: { left: boolean; right: boolean; ok: boolean };
  heavyLoad: boolean;
  onToggleHeavyLoad: () => void;
  badContactSim: boolean;
  onToggleBadContact: () => void;
  overheatSim: boolean;
  onToggleOverheat: () => void;
  tipRemovedSim: boolean;
  onToggleTipRemoved: () => void;
  onWakeMotion: () => void;
  onTriggerSleep: () => void;
  onTriggerShutdown: () => void;
  onTriggerReboot: () => void;
  currentA: number;
  ch224Bits: { cfg2: number | string; cfg3: number | string; label: string };
  events: FirmwareEvent[];
  screen: OperatingScreen;
  faultLatched?: boolean;
  ledFlashPulse?: boolean;
  buttonAnimEnabled?: boolean;
}

export function SimulatorView({
  displayState,
  settings,
  sourceId,
  onSelectSource,
  onSelectTip,
  onButtonDown,
  onButtonUp,
  onChordBoth,
  pressedButtons,
  heavyLoad,
  onToggleHeavyLoad,
  badContactSim,
  onToggleBadContact,
  overheatSim,
  onToggleOverheat,
  tipRemovedSim,
  onToggleTipRemoved,
  onWakeMotion,
  onTriggerSleep,
  onTriggerShutdown,
  onTriggerReboot,
  currentA,
  ch224Bits,
  events,
  screen,
  faultLatched = false,
  ledFlashPulse = false,
  buttonAnimEnabled = settings.buttonAnimEnabled,
}: SimulatorViewProps) {
  const activeSource = POWER_SOURCES.find((p) => p.id === sourceId) ?? POWER_SOURCES[0];
  const pointerHeldRef = useRef<Record<string, boolean>>({});

  const bindBtn = (btn: 'left' | 'right' | 'ok') => ({
    onPointerDown: (e: React.PointerEvent<HTMLButtonElement>) => {
      e.preventDefault();
      e.currentTarget.setPointerCapture?.(e.pointerId);
      pointerHeldRef.current[btn] = true;
      onButtonDown(btn);
    },
    onPointerUp: () => {
      if (pointerHeldRef.current[btn]) {
        pointerHeldRef.current[btn] = false;
        onButtonUp(btn);
      }
    },
    onPointerCancel: () => {
      if (pointerHeldRef.current[btn]) {
        pointerHeldRef.current[btn] = false;
        onButtonUp(btn);
      }
    },
    onKeyDown: (e: React.KeyboardEvent<HTMLButtonElement>) => {
      if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) {
        e.preventDefault();
        onButtonDown(btn);
      }
    },
    onKeyUp: (e: React.KeyboardEvent<HTMLButtonElement>) => {
      if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        onButtonUp(btn);
      }
    },
  });

  const btnLightOpacity = settings.buttonLightLevel / 10;
  const isHeating = screen === 'heating';
  const isSleep = screen === 'sleep';
  const isOff = screen === 'shutdown';
  const isAlarm =
    displayState.alarmOverheat || displayState.alarmBadContact || faultLatched;
  const allowLedAnim =
    buttonAnimEnabled && !displayState.reducedMotion && !isOff;

  // Hardware LEDs on HS-02A are monochrome:
  // LED1 (PA14): white backlight under < and >
  // LED2 (PA13): monochrome indicator inside OK
  const led1AnimClass = !allowLedAnim || btnLightOpacity <= 0.05
    ? ''
    : isAlarm
    ? 'animate-led-alarm'
    : isHeating
    ? 'animate-led-breathe'
    : isSleep
    ? 'animate-led-sleep'
    : '';

  const led1FlashClass = allowLedAnim && ledFlashPulse ? 'animate-led-flash' : '';
  const led1EffectiveAlpha =
    isOff || btnLightOpacity <= 0.05
      ? 0
      : displayState.isLocked
      ? Math.max(0.12, btnLightOpacity * 0.25)
      : 0.25 + btnLightOpacity * 0.75;

  const led1TextColor =
    isOff || btnLightOpacity <= 0.05
      ? '#475569'
      : `rgba(248, 250, 252, ${led1EffectiveAlpha.toFixed(2)})`;

  const led1GlowShadow =
    isOff || btnLightOpacity <= 0.05
      ? 'none'
      : `0 0 ${Math.round(8 * led1EffectiveAlpha)}px rgba(241, 245, 249, ${(led1EffectiveAlpha * 0.28).toFixed(2)})`;

  const okLedColor = isOff
    ? 'rgba(71, 85, 105, 0.25)'
    : isAlarm
    ? '#F8FAFC'
    : isHeating
    ? '#F8FAFC'
    : isSleep
    ? 'rgba(226, 232, 240, 0.7)'
    : displayState.tipTempC > 55
    ? 'rgba(248, 250, 252, 0.85)'
    : 'rgba(203, 213, 225, 0.55)';

  const okLedAnimClass = !allowLedAnim
    ? ''
    : isAlarm
    ? 'animate-led-alarm'
    : isHeating
    ? 'animate-led-breathe'
    : isSleep
    ? 'animate-led-sleep'
    : '';

  const contextHint =
    faultLatched && screen === 'ready'
      ? 'Защита сработала (нагрев отключён): устраните причину (контакт Ω / перегрев МК ≤ порог−5°C) и нажмите OK для перезапуска'
      : screen === 'waitOk'
      ? 'Режим ожидания запуска (Wait OK): нажмите OK для перехода на экран готовности'
      : screen === 'about'
      ? `О прошивке ${FW_NAME} ${FW_VERSION} (${FW_AUTHOR}): нажмите OK или долгое OK, чтобы вернуться в меню`
      : screen === 'factoryReset'
      ? 'Сброс к заводским: OK сбрасывает все настройки и перезапускает устройство · < / > отменяет'
      : screen === 'ready'
      ? `Короткое < / >: ±${settings.tempStepShortC}° · Долгое < / >: триггер В · OK: нагрев · OK×2: пресет P1–P3 · Долгое OK: меню · <+>: блок.`
      : screen === 'heating'
      ? `Короткое < / >: ±${settings.tempStepShortC}° · Долгое < / >: мощность ±5 Вт · OK: стоп · OK×2: пресет P1–P3 · Долгое OK: Boost · <+>: блок.`
      : screen === 'menu'
      ? displayState.menuEditing
        ? '< / >: изменить · OK: сохранить · Долгое OK: отмена'
        : displayState.menuCategory !== null
        ? '< / >: листать пункты · OK: выбрать/изм. · Долгое OK: к разделам'
        : '< / >: выбрать раздел · OK: открыть · Долгое OK: выход'
      : screen === 'cal100'
      ? 'Калибровка 100°C: нажмите OK, чтобы записать точку кипения, или долгое OK для отмены'
      : screen === 'calCjc'
      ? 'Калибровка CJC: OK сохраняет ноль холодного спая, < / > отменяет'
      : screen === 'sleep'
      ? 'Режим сна: нажмите любую кнопку или «Встряхнуть», чтобы проснуться'
      : screen === 'shutdown'
      ? 'Устройство выключено: нажмите OK или «Запуск (Boot)» для включения'
      : screen === 'noTip'
      ? 'Жало не обнаружено: вставьте картридж C245 (меню доступно по долгому OK)'
      : `Загрузка ${FW_NAME} ${FW_VERSION}: опрос источника CH224K и датчика жала C245...`;

  return (
    <div className="space-y-6 animate-panel-fade">
      {/* Main asymmetric split lab console */}
      <div className="grid grid-cols-1 xl:grid-cols-[320px_1fr] gap-6 items-stretch">
        {/* Left Bench Controls Column */}
        <aside className="bg-[#111620] border border-[#1E2634] rounded-xl p-5 flex flex-col gap-5">
          {/* Power Source Selector */}
          <div>
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-xs font-semibold tracking-wider uppercase text-slate-400">
                Источник питания
              </h2>
              <span className="text-xs font-mono tabular-nums text-cyan-400">
                {activeSource.maxVoltage}В · {activeSource.maxWatts}Вт
              </span>
            </div>
            <div className="space-y-1.5">
              {POWER_SOURCES.map((src) => {
                const active = src.id === sourceId;
                return (
                  <button
                    key={src.id}
                    type="button"
                    onClick={() => onSelectSource(src.id)}
                    className={`w-full text-left px-3 py-2 rounded-lg text-sm transition-colors cursor-pointer border ${
                      active
                        ? 'bg-[#182233] border-cyan-500/60 text-slate-100'
                        : 'bg-transparent border-transparent text-slate-400 hover:bg-[#171E2B] hover:text-slate-200'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium truncate">{src.name}</span>
                    </div>
                  </button>
                );
              })}
            </div>
            <p className="mt-2.5 text-xs leading-relaxed text-slate-500">
              {activeSource.description}
            </p>
          </div>

          <div className="border-t border-[#1E2634]" />

          {/* Tip Profile Selector */}
          <div>
            <h2 className="text-xs font-semibold tracking-wider uppercase text-slate-400 mb-3">
              Жало C245 (сопротивление)
            </h2>
            <div className="grid grid-cols-3 gap-1.5 p-1 bg-[#0B0E14] rounded-lg border border-[#1E2634]">
              {TIP_PROFILES.map((tip) => {
                const active = settings.activeTip === tip.id;
                return (
                  <button
                    key={tip.id}
                    type="button"
                    onClick={() => onSelectTip(tip.id)}
                    className={`py-1.5 px-2 rounded-md text-xs font-mono tabular-nums transition-colors cursor-pointer whitespace-nowrap ${
                      active
                        ? 'bg-[#1E293B] text-amber-400 font-semibold'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {tip.id} · {tip.resistanceOhm.toFixed(1)}Ω
                  </button>
                );
              })}
            </div>
          </div>

          <div className="border-t border-[#1E2634]" />

          {/* Fault & Test Events */}
          <div className="space-y-2">
            <h2 className="text-xs font-semibold tracking-wider uppercase text-slate-400 mb-2">
              Симуляция событий и алармов
            </h2>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={onToggleHeavyLoad}
                className={`flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-lg text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap ${
                  heavyLoad
                    ? 'bg-amber-500/15 border-amber-500/60 text-amber-300'
                    : 'bg-[#0B0E14] border-[#1E2634] text-slate-300 hover:border-slate-600'
                }`}
              >
                <Flame className="w-3.5 h-3.5 shrink-0" />
                <span>Нагрузка XT60</span>
              </button>
              <button
                type="button"
                onClick={onToggleBadContact}
                className={`flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-lg text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap ${
                  badContactSim
                    ? 'bg-rose-500/15 border-rose-500/60 text-rose-300'
                    : 'bg-[#0B0E14] border-[#1E2634] text-slate-300 hover:border-slate-600'
                }`}
              >
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                <span>Контакт Ω</span>
              </button>
              <button
                type="button"
                onClick={onToggleOverheat}
                className={`flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-lg text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap ${
                  overheatSim
                    ? 'bg-rose-500/15 border-rose-500/60 text-rose-300'
                    : 'bg-[#0B0E14] border-[#1E2634] text-slate-300 hover:border-slate-600'
                }`}
              >
                <Thermometer className="w-3.5 h-3.5 shrink-0" />
                <span>Перегрев МК</span>
              </button>
              <button
                type="button"
                onClick={onToggleTipRemoved}
                className={`flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-lg text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap ${
                  tipRemovedSim
                    ? 'bg-rose-500/15 border-rose-500/60 text-rose-300'
                    : 'bg-[#0B0E14] border-[#1E2634] text-slate-300 hover:border-slate-600'
                }`}
              >
                <Unplug className="w-3.5 h-3.5 shrink-0" />
                <span>Снять жало</span>
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2 pt-1">
              <button
                type="button"
                onClick={onWakeMotion}
                className="flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-lg text-xs font-medium bg-[#0B0E14] border border-[#1E2634] text-slate-300 hover:border-cyan-500/50 hover:text-cyan-300 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Zap className="w-3.5 h-3.5 shrink-0" />
                <span>Встряхнуть</span>
              </button>
              <button
                type="button"
                onClick={onTriggerSleep}
                className="flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-lg text-xs font-medium bg-[#0B0E14] border border-[#1E2634] text-slate-300 hover:border-sky-500/50 hover:text-sky-300 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Moon className="w-3.5 h-3.5 shrink-0" />
                <span>В сон</span>
              </button>
              <button
                type="button"
                onClick={onTriggerReboot}
                className="flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-lg text-xs font-medium bg-[#0B0E14] border border-[#1E2634] text-slate-300 hover:border-amber-500/50 hover:text-amber-300 transition-colors cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5 shrink-0" />
                <span>Запуск (Boot)</span>
              </button>
              <button
                type="button"
                onClick={onTriggerShutdown}
                className="flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-lg text-xs font-medium bg-[#0B0E14] border border-[#1E2634] text-slate-300 hover:border-rose-500/50 hover:text-rose-300 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Power className="w-3.5 h-3.5 shrink-0" />
                <span>Выключение</span>
              </button>
            </div>
          </div>
        </aside>

        {/* Center Hardware Stage */}
        <section className="bg-[#111620] border border-[#1E2634] rounded-xl p-6 lg:p-8 flex flex-col justify-between gap-6">
          {/* Quiet stage header */}
          <div className="flex flex-wrap items-baseline justify-between gap-3">
            <div>
              <h1 className="text-xl font-semibold tracking-tight text-slate-100">
                {FW_NAME} {FW_VERSION} · предпросмотр HS-02A
              </h1>
              <p className="text-xs text-slate-400 mt-1">
                ST7735S 160×80 · {settings.language.toUpperCase()} · Тема: {settings.colorTheme} ·{' '}
                {settings.orientation === 'left' ? 'Левша (180°)' : settings.orientation === 'auto' ? 'Авто' : 'Правша'}
                {settings.swapButtons ? ' · Кнопки < > инверт.' : ''}
                {displayState.isLocked ? ' · Заблокировано' : ''}
              </p>
            </div>
            <div className="text-xs font-mono tabular-nums text-slate-400">
              {settings.buttonAnimEnabled ? 'LED-аним.: вкл' : 'LED-аним.: выкл'}
              <span aria-hidden="true" className="mx-2 text-slate-600">·</span>
              {settings.adaptiveSagLimit ? 'Адапт. лимит: вкл' : 'Адапт. лимит: выкл'}
              <span aria-hidden="true" className="mx-2 text-slate-600">·</span>
              {settings.buzzerEnabled ? 'Звук: вкл' : 'Звук: выкл'}
            </div>
          </div>

          {/* Machined Soldering Iron Body Mockup */}
          <div className="flex flex-col items-center justify-center my-2">
            <div className="w-full max-w-[740px] rounded-2xl bg-gradient-to-b from-[#232A36] via-[#181D27] to-[#12161E] border border-[#323C4D] p-5 sm:p-6">
              {/* Screen Bezel */}
              <div className="rounded-xl bg-[#05070B] border border-[#293241] p-2.5 sm:p-3 flex items-center justify-center">
                <IronCanvasScreen state={displayState} />
              </div>

              {/* Three Hardware Buttons matching real HS-02A layout: Down (<), Up (>), OK */}
              <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  {/* DOWN (<) — monochrome white LED1 (PA14) */}
                  <button
                    type="button"
                    {...bindBtn('left')}
                    className={`relative h-14 w-20 sm:w-24 rounded-xl border font-mono text-xl font-bold select-none touch-none transition-transform cursor-pointer focus-visible:outline-2 focus-visible:outline-amber-400 ${led1FlashClass} ${
                      pressedButtons.left
                        ? 'scale-95 bg-[#2A3342] border-amber-400/70'
                        : 'bg-[#1D2430] border-[#384357] hover:border-slate-400'
                    }`}
                    style={{
                      color: led1TextColor,
                      boxShadow: led1GlowShadow,
                    }}
                    title="Удержание: напряжение в Ready / мощность в Heating"
                  >
                    <span className={led1AnimClass}>&lt;</span>
                  </button>

                  {/* UP (>) — monochrome white LED1 (PA14) */}
                  <button
                    type="button"
                    {...bindBtn('right')}
                    className={`relative h-14 w-20 sm:w-24 rounded-xl border font-mono text-xl font-bold select-none touch-none transition-transform cursor-pointer focus-visible:outline-2 focus-visible:outline-amber-400 ${led1FlashClass} ${
                      pressedButtons.right
                        ? 'scale-95 bg-[#2A3342] border-amber-400/70'
                        : 'bg-[#1D2430] border-[#384357] hover:border-slate-400'
                    }`}
                    style={{
                      color: led1TextColor,
                      boxShadow: led1GlowShadow,
                    }}
                    title="Удержание: напряжение в Ready / мощность в Heating"
                  >
                    <span className={led1AnimClass}>&gt;</span>
                  </button>

                  {/* Simultaneous chord helper button for mouse users */}
                  <button
                    type="button"
                    onClick={onChordBoth}
                    className="h-14 px-3.5 rounded-xl border border-[#2D3748] bg-[#131822] text-xs font-medium text-slate-300 hover:border-amber-500/50 hover:text-amber-200 transition-colors cursor-pointer whitespace-nowrap"
                    title="Имитировать одновременное удержание < и > (блокировка кнопок)"
                  >
                    Зажать &lt;+&gt;
                  </button>
                </div>

                {/* OK Button with monochrome LED2 (PA13) */}
                <button
                  type="button"
                  {...bindBtn('ok')}
                  className={`relative h-14 w-28 sm:w-32 rounded-xl border font-mono text-base font-bold tracking-wider select-none touch-none transition-transform cursor-pointer flex items-center justify-center gap-2.5 focus-visible:outline-2 focus-visible:outline-amber-400 ${
                    pressedButtons.ok
                      ? 'scale-95 bg-[#2B241A] border-amber-400'
                      : 'bg-[#1D2430] border-[#384357] hover:border-amber-500/60'
                  } text-slate-100`}
                  title="Короткое: старт/стоп/выбор · OK×2: пресет P1–P3 · Долгое: меню в Ready / Boost при нагреве"
                >
                  <span
                    className={`w-2.5 h-2.5 rounded-full transition-colors ${okLedAnimClass}`}
                    style={{
                      backgroundColor: okLedColor,
                      boxShadow: isOff ? 'none' : `0 0 6px ${okLedColor}`,
                    }}
                    aria-hidden="true"
                  />
                  <span>OK</span>
                </button>
              </div>
            </div>

            {/* Dynamic action hint below hardware */}
            <p className="mt-4 text-xs text-center text-slate-400 max-w-2xl leading-relaxed">
              {contextHint}
            </p>
            <p className="mt-1.5 text-[11px] font-mono text-slate-500">
              Клавиатура: ← / → (или A / D) · Enter / Пробел = OK · B = &lt;+&gt;
            </p>
          </div>

          {/* Live Numeric Telemetry Strip (NO graph per user request) */}
          <div className="border-t border-[#1E2634] pt-5 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
            <TelemetryCell
              label="VBUS вход"
              value={`${displayState.vBusV.toFixed(1)}`}
              unit="В"
              tone={displayState.sagLimiting ? 'warn' : 'default'}
            />
            <TelemetryCell
              label="Ток жала"
              value={`${currentA.toFixed(2)}`}
              unit="А"
            />
            <TelemetryCell
              label="Мощность / лим."
              value={`${Math.round(displayState.powerW)}/${Math.round(displayState.effectiveLimitW)}`}
              unit="Вт"
              tone={displayState.sagLimiting ? 'warn' : 'default'}
            />
            <TelemetryCell
              label="Сопротивление"
              value={`${displayState.tipResistanceOhm.toFixed(2)}`}
              unit="Ω"
              tone={displayState.alarmBadContact ? 'alarm' : 'default'}
            />
            <TelemetryCell
              label="Темп. платы / МК"
              value={`${Math.round(displayState.mcuTempC)}`}
              unit="°C"
              tone={displayState.alarmOverheat ? 'alarm' : 'default'}
            />
            <TelemetryCell
              label="CH224 CFG2/3"
              value={`${ch224Bits.cfg2}/${ch224Bits.cfg3}`}
              unit={ch224Bits.label}
            />
          </div>
        </section>
      </div>

      {/* Compact Event Log (last 5 actions & automatic decisions) */}
      <section className="bg-[#111620] border border-[#1E2634] rounded-xl px-5 py-4">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-xs font-semibold tracking-wider uppercase text-slate-400">
            Журнал срабатываний прошивки
          </h2>
          <span className="text-xs text-slate-500">Последние события</span>
        </div>
        {events.length === 0 ? (
          <p className="text-xs text-slate-500">
            Нажмите OK для нагрева или смените источник питания, чтобы увидеть реакцию адаптивного лимита.
          </p>
        ) : (
          <ul className="divide-y divide-[#1A2130]">
            {events.slice(0, 5).map((ev) => (
              <li key={ev.id} className="py-2 flex items-baseline gap-3 text-xs">
                <span className="font-mono tabular-nums text-slate-500 shrink-0">
                  {ev.time}
                </span>
                <span
                  className={
                    ev.tone === 'alarm'
                      ? 'text-rose-400'
                      : ev.tone === 'warn'
                      ? 'text-amber-300'
                      : ev.tone === 'ok'
                      ? 'text-emerald-400'
                      : 'text-slate-300'
                  }
                >
                  {ev.text}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function TelemetryCell({
  label,
  value,
  unit,
  tone = 'default',
}: {
  label: string;
  value: string;
  unit: string;
  tone?: 'default' | 'warn' | 'alarm';
}) {
  const valueColor =
    tone === 'alarm'
      ? 'text-rose-400'
      : tone === 'warn'
      ? 'text-amber-400'
      : 'text-slate-100';

  return (
    <div className="min-w-0">
      <div className="text-[11px] uppercase tracking-wider text-slate-500 truncate">
        {label}
      </div>
      <div className="mt-1 flex items-baseline gap-1 font-mono tabular-nums">
        <span className={`text-lg font-semibold ${valueColor}`}>{value}</span>
        <span className="text-xs text-slate-500">{unit}</span>
      </div>
    </div>
  );
}
