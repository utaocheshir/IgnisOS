export const FW_NAME = 'IgnisOS';
export const FW_VERSION = 'v0.3';
export const FW_AUTHOR = 'banoku';
export const FW_DESCRIPTION = 'Custom IronOS-based firmware for FNIRSI HS-02A';

export type TriggerVoltage = 5 | 9 | 12 | 20;

export type UiLanguage = 'ru' | 'en';
export type ColorThemeId = 'classic' | 'amber' | 'cyan' | 'contrast';
export type OrientationMode = 'auto' | 'right' | 'left';
export type LockingMode = 'off' | 'boost' | 'full';
export type StartupMode = 'waitOk' | 'ready' | 'autoHeat';

export type OperatingScreen =
  | 'boot'
  | 'waitOk'
  | 'ready'
  | 'heating'
  | 'sleep'
  | 'shutdown'
  | 'menu'
  | 'noTip'
  | 'cal100'
  | 'calCjc'
  | 'about'
  | 'factoryReset';

export type PowerSourceId =
  | 'pd100'
  | 'pd65'
  | 'pd12'
  | 'pd9'
  | 'usb5'
  | 'weakSag';

export type TipProfileId = 'B' | 'C2' | 'I' | 'JS' | 'KU' | 'K';

export type MenuCategoryId = 'power' | 'safety' | 'display' | 'calibration' | 'system';

export interface PowerSourceProfile {
  id: PowerSourceId;
  name: string;
  shortName: string;
  maxVoltage: TriggerVoltage;
  supportedVoltages: TriggerVoltage[];
  maxCurrentA: number;
  maxWatts: number;
  internalResistanceOhm: number;
  kneeCurrentA: number;
  description: string;
}

export interface TipProfile {
  id: TipProfileId;
  name: string;
  resistanceOhm: number;
  thermalMassFactor: number;
  defaultOffsetC: number;
  note: string;
}

export interface FirmwareSettings {
  language: UiLanguage;
  colorTheme: ColorThemeId;
  orientation: OrientationMode;
  swapButtons: boolean;
  lockingMode: LockingMode;
  startupMode: StartupMode;
  solderingTempC: number;
  tempStepShortC: number; // 1..50 °C
  presetsC: [number, number, number]; // P1, P2, P3
  targetVoltage: TriggerVoltage;
  manualPowerLimitW: number;
  adaptiveSagLimit: boolean;
  sleepTempC: number;
  sleepTimeoutSec: number;
  shutdownTimeoutMin: number; // 0 = Off, 1..60 min
  boostTempC: number; // 0 = Off, 300..450 °C
  activeTip: TipProfileId;
  tipOffsetsC: Record<TipProfileId, number>;
  cal100Uv: number | null;
  cjcOffsetUv: number;
  voltageDiv: number;
  contactAlarmEnabled: boolean;
  mcuOverheatAlarmC: number;
  lowVoltageAllowed: boolean;
  powerPulseW: number;
  powerPulseDelaySec: number;
  powerPulseDurationMs: number;
  accelSensitivity: number;
  displayBrightness: number;
  buttonLightLevel: number;
  buttonAnimEnabled: boolean;
  buzzerEnabled: boolean;
  animationsEnabled: boolean;
}

export interface FirmwareEvent {
  id: number;
  time: string;
  text: string;
  tone: 'info' | 'warn' | 'alarm' | 'ok';
}

export type ActiveOverlay = 'none' | 'voltage' | 'power' | 'locked' | 'preset';

export interface MenuItemDef {
  id: string;
  category: MenuCategoryId;
  label: { ru: string; en: string };
  getValue: (s: FirmwareSettings) => string;
  adjust?: (s: FirmwareSettings, dir: 1 | -1) => FirmwareSettings;
  isCycle?: boolean;
  action?: 'cal100' | 'calCjc' | 'about' | 'factoryReset';
}

export interface MenuCategoryDef {
  id: MenuCategoryId;
  label: { ru: string; en: string };
  iconColor: string;
  shortValue: (s: FirmwareSettings) => string;
}

export interface CardPalette {
  id: ColorThemeId;
  name: { ru: string; en: string };
  readyBg: string;
  readyBorder: string;
  readyText: string;
  heatBg: string;
  heatBorder: string;
  heatText: string;
  holdBg: string;
  holdBorder: string;
  holdText: string;
  boostBg: string;
  boostBorder: string;
  boostText: string;
  menuBg: string;
  menuBorder: string;
  menuActiveBg: string;
  menuAccent: string;
  menuEditBg: string;
  menuEditAccent: string;
  barStart: string;
  barMid: string;
  barEnd: string;
}

export const CARD_THEMES: Record<ColorThemeId, CardPalette> = {
  classic: {
    id: 'classic',
    name: { ru: 'Классика', en: 'Classic' },
    readyBg: '#0C1C14',
    readyBorder: '#10B981',
    readyText: '#6EE7B7',
    heatBg: '#26140A',
    heatBorder: '#F59E0B',
    heatText: '#FCD34D',
    holdBg: '#121E18',
    holdBorder: '#10B981',
    holdText: '#6EE7B7',
    boostBg: '#28110B',
    boostBorder: '#F97316',
    boostText: '#FDBA74',
    menuBg: '#0D131D',
    menuBorder: '#334155',
    menuActiveBg: '#1E293B',
    menuAccent: '#38BDF8',
    menuEditBg: '#422006',
    menuEditAccent: '#F59E0B',
    barStart: '#10B981',
    barMid: '#F59E0B',
    barEnd: '#EF4444',
  },
  amber: {
    id: 'amber',
    name: { ru: 'Янтарь', en: 'Amber' },
    readyBg: '#1B150A',
    readyBorder: '#D97706',
    readyText: '#FDE68A',
    heatBg: '#2A1608',
    heatBorder: '#F59E0B',
    heatText: '#FCD34D',
    holdBg: '#21190C',
    holdBorder: '#FBBF24',
    holdText: '#FEF08A',
    boostBg: '#321109',
    boostBorder: '#FB7185',
    boostText: '#FECDD3',
    menuBg: '#14100A',
    menuBorder: '#44331A',
    menuActiveBg: '#292011',
    menuAccent: '#F59E0B',
    menuEditBg: '#451A03',
    menuEditAccent: '#FDE047',
    barStart: '#D97706',
    barMid: '#F59E0B',
    barEnd: '#F43F5E',
  },
  cyan: {
    id: 'cyan',
    name: { ru: 'Циан', en: 'Cyan' },
    readyBg: '#081822',
    readyBorder: '#06B6D4',
    readyText: '#67E8F9',
    heatBg: '#0C1E2E',
    heatBorder: '#38BDF8',
    heatText: '#BAE6FD',
    holdBg: '#082026',
    holdBorder: '#2DD4BF',
    holdText: '#99F6E4',
    boostBg: '#261224',
    boostBorder: '#F43F5E',
    boostText: '#FDA4AF',
    menuBg: '#07111A',
    menuBorder: '#1E3A52',
    menuActiveBg: '#0E2436',
    menuAccent: '#22D3EE',
    menuEditBg: '#164E63',
    menuEditAccent: '#67E8F9',
    barStart: '#06B6D4',
    barMid: '#38BDF8',
    barEnd: '#F43F5E',
  },
  contrast: {
    id: 'contrast',
    name: { ru: 'Контраст', en: 'Contrast' },
    readyBg: '#000000',
    readyBorder: '#FFFFFF',
    readyText: '#FFFFFF',
    heatBg: '#000000',
    heatBorder: '#FACC15',
    heatText: '#FDE047',
    holdBg: '#000000',
    holdBorder: '#4ADE80',
    holdText: '#86EFAC',
    boostBg: '#1A0000',
    boostBorder: '#FF4444',
    boostText: '#FCA5A5',
    menuBg: '#000000',
    menuBorder: '#FFFFFF',
    menuActiveBg: '#262626',
    menuAccent: '#FFFFFF',
    menuEditBg: '#3F3F00',
    menuEditAccent: '#FACC15',
    barStart: '#4ADE80',
    barMid: '#FACC15',
    barEnd: '#EF4444',
  },
};

export const MENU_CATEGORIES: MenuCategoryDef[] = [
  {
    id: 'power',
    label: { ru: 'Нагрев и питание', en: 'Heating & Power' },
    iconColor: '#F59E0B',
    shortValue: (s) => `${s.targetVoltage}V·${s.manualPowerLimitW}W`,
  },
  {
    id: 'safety',
    label: { ru: 'Сон и защита', en: 'Sleep & Safety' },
    iconColor: '#38BDF8',
    shortValue: (s) => `${s.sleepTimeoutSec}s`,
  },
  {
    id: 'display',
    label: { ru: 'Экран и кнопки', en: 'UI & Controls' },
    iconColor: '#22D3EE',
    shortValue: (s) => s.language.toUpperCase(),
  },
  {
    id: 'calibration',
    label: { ru: 'Калибровка и жала', en: 'Calibration & Tips' },
    iconColor: '#10B981',
    shortValue: (s) => (s.cal100Uv !== null ? 'OK' : 'NO CAL'),
  },
  {
    id: 'system',
    label: { ru: 'Система', en: 'System' },
    iconColor: '#CBD5E1',
    shortValue: () => FW_VERSION,
  },
];

export const POWER_SOURCES: PowerSourceProfile[] = [
  {
    id: 'pd100',
    name: 'PD 20V / 5A (GaN 100 Вт)',
    shortName: 'GaN 100 Вт',
    maxVoltage: 20,
    supportedVoltages: [5, 9, 12, 20],
    maxCurrentA: 5.0,
    maxWatts: 100,
    internalResistanceOhm: 0.14,
    kneeCurrentA: 5.2,
    description: 'Идеальный блок питания: держит 20 В с минимальной просадкой.',
  },
  {
    id: 'pd65',
    name: 'PD 20V / 3.25A (65 Вт)',
    shortName: 'PD 65 Вт',
    maxVoltage: 20,
    supportedVoltages: [5, 9, 12, 20],
    maxCurrentA: 3.25,
    maxWatts: 65,
    internalResistanceOhm: 0.25,
    kneeCurrentA: 3.15,
    description: 'Ноутбучная зарядка: при разгоне выше ~63 Вт срабатывает адаптивный сброс.',
  },
  {
    id: 'pd12',
    name: 'PD 12V / 3A (36 Вт)',
    shortName: 'PD 36 Вт',
    maxVoltage: 12,
    supportedVoltages: [5, 9, 12],
    maxCurrentA: 3.0,
    maxWatts: 36,
    internalResistanceOhm: 0.22,
    kneeCurrentA: 3.05,
    description: 'Компактный авто-адаптер: потолок 12 В / 36 Вт.',
  },
  {
    id: 'pd9',
    name: 'PD 9V / 3A (27 Вт)',
    shortName: 'PD 27 Вт',
    maxVoltage: 9,
    supportedVoltages: [5, 9],
    maxCurrentA: 3.0,
    maxWatts: 27,
    internalResistanceOhm: 0.24,
    kneeCurrentA: 2.95,
    description: 'Базовая зарядка для смартфона: потолок 9 В / 27 Вт.',
  },
  {
    id: 'usb5',
    name: 'USB 5V / 2A (10 Вт)',
    shortName: 'USB 10 Вт',
    maxVoltage: 5,
    supportedVoltages: [5],
    maxCurrentA: 2.0,
    maxWatts: 10,
    internalResistanceOhm: 0.35,
    kneeCurrentA: 1.9,
    description: 'Старый повербанк или порт USB: мягкий прогрев до ~10 Вт.',
  },
  {
    id: 'weakSag',
    name: 'Слабый / проседающий БП (тест)',
    shortName: 'Тест просадки',
    maxVoltage: 20,
    supportedVoltages: [5, 9, 12, 20],
    maxCurrentA: 2.4,
    maxWatts: 48,
    internalResistanceOhm: 0.85,
    kneeCurrentA: 2.1,
    description: 'Симулирует дешёвый кабель/БП: отлично видно работу адаптивного лимита.',
  },
];

export const TIP_PROFILES: TipProfile[] = [
  {
    id: 'B',
    name: 'C245-B (конус)',
    resistanceOhm: 2.4,
    thermalMassFactor: 0.95,
    defaultOffsetC: 0,
    note: 'Универсальный конус (~2.4 Ом). Индивидуальная поправка на теплоотдачу задаётся в меню.',
  },
  {
    id: 'C2',
    name: 'C245-C2 (скос)',
    resistanceOhm: 2.4,
    thermalMassFactor: 1.0,
    defaultOffsetC: 0,
    note: 'Классический скос для повседневной пайки (~2.4 Ом).',
  },
  {
    id: 'I',
    name: 'C245-I (игла)',
    resistanceOhm: 2.4,
    thermalMassFactor: 0.72,
    defaultOffsetC: 0,
    note: 'Тонкое жало (~2.4 Ом): малая теплоёмкость, может требовать +offset.',
  },
  {
    id: 'JS',
    name: 'C245-JS (изогнутое)',
    resistanceOhm: 2.4,
    thermalMassFactor: 0.78,
    defaultOffsetC: 0,
    note: 'Изогнутый кончик для SMD (~2.4 Ом): удобен под микроскопом.',
  },
  {
    id: 'KU',
    name: 'C245-KU (малый нож)',
    resistanceOhm: 2.4,
    thermalMassFactor: 1.2,
    defaultOffsetC: 0,
    note: 'Компактный нож (~2.4 Ом): хороший баланс манёвренности и прогрева.',
  },
  {
    id: 'K',
    name: 'C245-K (топорик)',
    resistanceOhm: 2.4,
    thermalMassFactor: 1.35,
    defaultOffsetC: 0,
    note: 'Массивный топорик (~2.4 Ом): для полигонов и разъёмов XT60.',
  },
];

export const VOLTAGE_STEPS: TriggerVoltage[] = [5, 9, 12, 20];

export function calcRecommendedPowerW(
  voltage: TriggerVoltage,
  resistanceOhm: number
): number {
  const safeR = Math.max(1.5, resistanceOhm);
  const pdCurrentCapA = voltage === 5 ? 2.0 : voltage === 20 ? 5.0 : 3.0;
  const resistiveMaxW = (voltage * voltage) / safeR;
  const pdMaxW = voltage * pdCurrentCapA;
  const raw = Math.min(100, resistiveMaxW, pdMaxW);
  if (voltage === 5) return Math.min(10, Math.max(5, Math.round(raw)));
  return Math.max(5, Math.min(100, Math.floor(raw)));
}

export const DEFAULT_SETTINGS: FirmwareSettings = {
  language: 'ru',
  colorTheme: 'classic',
  orientation: 'right',
  swapButtons: false,
  lockingMode: 'full',
  startupMode: 'ready',
  solderingTempC: 320,
  tempStepShortC: 5,
  presetsC: [280, 330, 380],
  targetVoltage: 20,
  manualPowerLimitW: 100,
  adaptiveSagLimit: true,
  sleepTempC: 150,
  sleepTimeoutSec: 50,
  shutdownTimeoutMin: 10,
  boostTempC: 420,
  activeTip: 'C2',
  tipOffsetsC: { B: 0, C2: 0, I: 0, JS: 0, KU: 0, K: 0 },
  cal100Uv: null,
  cjcOffsetUv: 0,
  voltageDiv: 540,
  contactAlarmEnabled: true,
  mcuOverheatAlarmC: 70,
  lowVoltageAllowed: false,
  powerPulseW: 0,
  powerPulseDelaySec: 10,
  powerPulseDurationMs: 250,
  accelSensitivity: 5,
  displayBrightness: 9,
  buttonLightLevel: 6,
  buttonAnimEnabled: true,
  buzzerEnabled: true,
  animationsEnabled: true,
};

const THEME_ORDER: ColorThemeId[] = ['classic', 'amber', 'cyan', 'contrast'];
const ORIENT_ORDER: OrientationMode[] = ['right', 'left', 'auto'];
const LOCK_ORDER: LockingMode[] = ['off', 'boost', 'full'];
const STARTUP_ORDER: StartupMode[] = ['waitOk', 'ready', 'autoHeat'];

export const MENU_ITEMS: MenuItemDef[] = [
  // ---- 1. HEATING & POWER ----
  {
    id: 'startupMode',
    category: 'power',
    label: { ru: 'Поведение при запуске', en: 'Start-up behavior' },
    getValue: (s) => {
      if (s.startupMode === 'waitOk') return s.language === 'ru' ? 'Ждать OK' : 'Wait OK';
      if (s.startupMode === 'autoHeat') return s.language === 'ru' ? 'Греть' : 'Heat';
      return s.language === 'ru' ? 'Готов' : 'Ready';
    },
    isCycle: true,
    adjust: (s, dir) => {
      const idx = STARTUP_ORDER.indexOf(s.startupMode);
      return { ...s, startupMode: STARTUP_ORDER[(idx + dir + STARTUP_ORDER.length) % STARTUP_ORDER.length] };
    },
  },
  {
    id: 'tempStepShort',
    category: 'power',
    label: { ru: 'Шаг темп. короткий', en: 'Temp change short' },
    getValue: (s) => `${s.tempStepShortC}°`,
    adjust: (s, dir) => ({
      ...s,
      tempStepShortC: Math.max(
        1,
        Math.min(50, s.tempStepShortC + dir * (s.tempStepShortC >= 10 || (s.tempStepShortC === 5 && dir === 1) ? 5 : 1))
      ),
    }),
  },
  {
    id: 'preset1',
    category: 'power',
    label: { ru: 'Пресет P1 (OK×2)', en: 'Preset P1 (OK×2)' },
    getValue: (s) => `${s.presetsC[0]}°`,
    adjust: (s, dir) => ({
      ...s,
      presetsC: [Math.max(100, Math.min(450, s.presetsC[0] + dir * 10)), s.presetsC[1], s.presetsC[2]],
    }),
  },
  {
    id: 'preset2',
    category: 'power',
    label: { ru: 'Пресет P2 (OK×2)', en: 'Preset P2 (OK×2)' },
    getValue: (s) => `${s.presetsC[1]}°`,
    adjust: (s, dir) => ({
      ...s,
      presetsC: [s.presetsC[0], Math.max(100, Math.min(450, s.presetsC[1] + dir * 10)), s.presetsC[2]],
    }),
  },
  {
    id: 'preset3',
    category: 'power',
    label: { ru: 'Пресет P3 (OK×2)', en: 'Preset P3 (OK×2)' },
    getValue: (s) => `${s.presetsC[2]}°`,
    adjust: (s, dir) => ({
      ...s,
      presetsC: [s.presetsC[0], s.presetsC[1], Math.max(100, Math.min(450, s.presetsC[2] + dir * 10))],
    }),
  },
  {
    id: 'targetVoltage',
    category: 'power',
    label: { ru: 'Триггер напряжения CH224', en: 'CH224 PD voltage' },
    getValue: (s) => `${s.targetVoltage}V`,
    adjust: (s, dir) => {
      const idx = VOLTAGE_STEPS.indexOf(s.targetVoltage);
      const next = VOLTAGE_STEPS[(idx + dir + VOLTAGE_STEPS.length) % VOLTAGE_STEPS.length];
      const tip = TIP_PROFILES.find((t) => t.id === s.activeTip) ?? TIP_PROFILES[1];
      return {
        ...s,
        targetVoltage: next,
        manualPowerLimitW: calcRecommendedPowerW(next, tip.resistanceOhm),
      };
    },
  },
  {
    id: 'powerLimit',
    category: 'power',
    label: { ru: 'Макс. мощность', en: 'Power limit' },
    getValue: (s) => `${s.manualPowerLimitW}W`,
    adjust: (s, dir) => ({
      ...s,
      manualPowerLimitW: Math.max(5, Math.min(100, s.manualPowerLimitW + dir * 5)),
    }),
  },
  {
    id: 'adaptiveSag',
    category: 'power',
    label: { ru: 'Адапт. лимит (просадка)', en: 'Adaptive sag limit' },
    getValue: (s) => (s.adaptiveSagLimit ? (s.language === 'ru' ? 'Вкл' : 'On') : s.language === 'ru' ? 'Выкл' : 'Off'),
    isCycle: true,
    adjust: (s) => ({ ...s, adaptiveSagLimit: !s.adaptiveSagLimit }),
  },
  {
    id: 'boostTemp',
    category: 'power',
    label: { ru: 'Температура Boost', en: 'Boost temperature' },
    getValue: (s) => (s.boostTempC === 0 ? (s.language === 'ru' ? 'Выкл' : 'Off') : `${s.boostTempC}°`),
    adjust: (s, dir) => {
      if (s.boostTempC === 0 && dir === 1) return { ...s, boostTempC: 300 };
      if (s.boostTempC <= 300 && dir === -1) return { ...s, boostTempC: 0 };
      return { ...s, boostTempC: Math.max(300, Math.min(450, s.boostTempC + dir * 10)) };
    },
  },
  {
    id: 'powerPulse',
    category: 'power',
    label: { ru: 'Power Pulse (повербанк)', en: 'Power pulse' },
    getValue: (s) => (s.powerPulseW === 0 ? (s.language === 'ru' ? 'Выкл' : 'Off') : `${s.powerPulseW.toFixed(1)}W`),
    adjust: (s, dir) => ({
      ...s,
      powerPulseW: Math.max(0, Math.min(10, Number((s.powerPulseW + dir * 0.5).toFixed(1)))),
    }),
  },
  {
    id: 'pulseDelay',
    category: 'power',
    label: { ru: 'Интервал Power Pulse', en: 'Pulse delay' },
    getValue: (s) => `${s.powerPulseDelaySec.toFixed(1)}s`,
    adjust: (s, dir) => ({
      ...s,
      powerPulseDelaySec: Math.max(2.5, Math.min(22.5, Number((s.powerPulseDelaySec + dir * 2.5).toFixed(1)))),
    }),
  },
  {
    id: 'pulseDur',
    category: 'power',
    label: { ru: 'Длительность Pulse', en: 'Pulse duration' },
    getValue: (s) => `${s.powerPulseDurationMs}ms`,
    adjust: (s, dir) => ({
      ...s,
      powerPulseDurationMs: Math.max(250, Math.min(2250, s.powerPulseDurationMs + dir * 250)),
    }),
  },

  // ---- 2. SLEEP & SAFETY ----
  {
    id: 'sleepTemp',
    category: 'safety',
    label: { ru: 'Температура сна', en: 'Sleep temperature' },
    getValue: (s) => `${s.sleepTempC}°`,
    adjust: (s, dir) => ({
      ...s,
      sleepTempC: Math.max(100, Math.min(250, s.sleepTempC + dir * 10)),
    }),
  },
  {
    id: 'sleepTime',
    category: 'safety',
    label: { ru: 'Таймер ухода в сон', en: 'Sleep timeout' },
    getValue: (s) => `${s.sleepTimeoutSec}s`,
    adjust: (s, dir) => ({
      ...s,
      sleepTimeoutSec: Math.max(10, Math.min(300, s.sleepTimeoutSec + dir * 10)),
    }),
  },
  {
    id: 'shutdownTime',
    category: 'safety',
    label: { ru: 'Автовыключение', en: 'Shutdown timeout' },
    getValue: (s) =>
      s.shutdownTimeoutMin === 0
        ? s.language === 'ru'
          ? 'Выкл'
          : 'Off'
        : `${s.shutdownTimeoutMin}${s.language === 'ru' ? 'м' : 'm'}`,
    adjust: (s, dir) => ({
      ...s,
      shutdownTimeoutMin: Math.max(0, Math.min(60, s.shutdownTimeoutMin + dir * 5)),
    }),
  },
  {
    id: 'accelSens',
    category: 'safety',
    label: { ru: 'Чувств. акселерометра', en: 'Motion sensitivity' },
    getValue: (s) => (s.accelSensitivity === 0 ? (s.language === 'ru' ? 'Выкл' : 'Off') : `${s.accelSensitivity}/9`),
    adjust: (s, dir) => ({
      ...s,
      accelSensitivity: Math.max(0, Math.min(9, s.accelSensitivity + dir)),
    }),
  },
  {
    id: 'lockingMode',
    category: 'safety',
    label: { ru: 'Блокировка кнопок <+>', en: 'Allow locking buttons' },
    getValue: (s) => {
      if (s.lockingMode === 'off') return s.language === 'ru' ? 'Выкл' : 'Off';
      if (s.lockingMode === 'boost') return 'Boost';
      return s.language === 'ru' ? 'Полная' : 'Full';
    },
    isCycle: true,
    adjust: (s, dir) => {
      const idx = LOCK_ORDER.indexOf(s.lockingMode);
      return { ...s, lockingMode: LOCK_ORDER[(idx + dir + LOCK_ORDER.length) % LOCK_ORDER.length] };
    },
  },
  {
    id: 'contactAlarm',
    category: 'safety',
    label: { ru: 'Защита контакта жала (Ω)', en: 'Contact fault cutoff (Ω)' },
    getValue: (s) => (s.contactAlarmEnabled ? (s.language === 'ru' ? 'Вкл' : 'On') : s.language === 'ru' ? 'Выкл' : 'Off'),
    isCycle: true,
    adjust: (s) => ({ ...s, contactAlarmEnabled: !s.contactAlarmEnabled }),
  },
  {
    id: 'overheat',
    category: 'safety',
    label: { ru: 'Защита перегрева платы', en: 'Board overheat cutoff' },
    getValue: (s) => `${s.mcuOverheatAlarmC}°`,
    adjust: (s, dir) => ({
      ...s,
      mcuOverheatAlarmC: Math.max(55, Math.min(85, s.mcuOverheatAlarmC + dir * 5)),
    }),
  },
  {
    id: 'lowVoltageAllowed',
    category: 'safety',
    label: { ru: 'Ниже 9В (Undervoltage)', en: 'Undervoltage (<9V)' },
    getValue: (s) => (s.lowVoltageAllowed ? (s.language === 'ru' ? 'Вкл' : 'On') : s.language === 'ru' ? 'Выкл' : 'Off'),
    isCycle: true,
    adjust: (s) => ({ ...s, lowVoltageAllowed: !s.lowVoltageAllowed }),
  },

  // ---- 3. DISPLAY & CONTROLS ----
  {
    id: 'language',
    category: 'display',
    label: { ru: 'Язык / Language', en: 'Language / Язык' },
    getValue: (s) => (s.language === 'ru' ? 'RU' : 'EN'),
    isCycle: true,
    adjust: (s) => ({ ...s, language: s.language === 'ru' ? 'en' : 'ru' }),
  },
  {
    id: 'colorTheme',
    category: 'display',
    label: { ru: 'Цветовая тема карточек', en: 'Card color theme' },
    getValue: (s) => CARD_THEMES[s.colorTheme].name[s.language],
    isCycle: true,
    adjust: (s, dir) => {
      const idx = THEME_ORDER.indexOf(s.colorTheme);
      return { ...s, colorTheme: THEME_ORDER[(idx + dir + THEME_ORDER.length) % THEME_ORDER.length] };
    },
  },
  {
    id: 'orientation',
    category: 'display',
    label: { ru: 'Ориентация экрана', en: 'Display orientation' },
    getValue: (s) => {
      if (s.orientation === 'right') return s.language === 'ru' ? 'Правша' : 'Right';
      if (s.orientation === 'left') return s.language === 'ru' ? 'Левша' : 'Left';
      return s.language === 'ru' ? 'Авто' : 'Auto';
    },
    isCycle: true,
    adjust: (s, dir) => {
      const idx = ORIENT_ORDER.indexOf(s.orientation);
      return { ...s, orientation: ORIENT_ORDER[(idx + dir + ORIENT_ORDER.length) % ORIENT_ORDER.length] };
    },
  },
  {
    id: 'swapButtons',
    category: 'display',
    label: { ru: 'Поменять кнопки < >', en: 'Swap < > keys' },
    getValue: (s) => (s.swapButtons ? (s.language === 'ru' ? 'Вкл' : 'On') : s.language === 'ru' ? 'Выкл' : 'Off'),
    isCycle: true,
    adjust: (s) => ({ ...s, swapButtons: !s.swapButtons }),
  },
  {
    id: 'displayBrightness',
    category: 'display',
    label: { ru: 'Яркость IPS-экрана', en: 'Screen brightness' },
    getValue: (s) => `${s.displayBrightness}/10`,
    adjust: (s, dir) => ({
      ...s,
      displayBrightness: Math.max(1, Math.min(10, s.displayBrightness + dir)),
    }),
  },
  {
    id: 'buttonLight',
    category: 'display',
    label: { ru: 'Подсветка кнопок < >', en: 'Button backlight' },
    getValue: (s) => (s.buttonLightLevel === 0 ? (s.language === 'ru' ? 'Выкл' : 'Off') : `${s.buttonLightLevel}/10`),
    adjust: (s, dir) => ({
      ...s,
      buttonLightLevel: Math.max(0, Math.min(10, s.buttonLightLevel + dir)),
    }),
  },
  {
    id: 'buttonAnim',
    category: 'display',
    label: { ru: 'Анимация кнопок LED', en: 'Button LED animation' },
    getValue: (s) => (s.buttonAnimEnabled ? (s.language === 'ru' ? 'Вкл' : 'On') : s.language === 'ru' ? 'Выкл' : 'Off'),
    isCycle: true,
    adjust: (s) => ({ ...s, buttonAnimEnabled: !s.buttonAnimEnabled }),
  },
  {
    id: 'buzzer',
    category: 'display',
    label: { ru: 'Звук буззера', en: 'Buzzer sound' },
    getValue: (s) => (s.buzzerEnabled ? (s.language === 'ru' ? 'Вкл' : 'On') : s.language === 'ru' ? 'Выкл' : 'Off'),
    isCycle: true,
    adjust: (s) => ({ ...s, buzzerEnabled: !s.buzzerEnabled }),
  },
  {
    id: 'animations',
    category: 'display',
    label: { ru: 'Анимации экрана', en: 'Screen animations' },
    getValue: (s) => (s.animationsEnabled ? (s.language === 'ru' ? 'Вкл' : 'On') : s.language === 'ru' ? 'Выкл' : 'Off'),
    isCycle: true,
    adjust: (s) => ({ ...s, animationsEnabled: !s.animationsEnabled }),
  },

  // ---- 4. CALIBRATION & TIPS ----
  {
    id: 'activeTip',
    category: 'calibration',
    label: { ru: 'Профиль жала C245', en: 'C245 tip profile' },
    getValue: (s) => `${s.activeTip}`,
    adjust: (s, dir) => {
      const order: TipProfileId[] = ['B', 'C2', 'I', 'JS', 'KU', 'K'];
      const idx = order.indexOf(s.activeTip);
      return { ...s, activeTip: order[(idx + dir + order.length) % order.length] };
    },
  },
  {
    id: 'tipOffset',
    category: 'calibration',
    label: { ru: 'Поправка текущего жала', en: 'Tip temp offset' },
    getValue: (s) => `${s.tipOffsetsC[s.activeTip] >= 0 ? '+' : ''}${s.tipOffsetsC[s.activeTip]}°`,
    adjust: (s, dir) => ({
      ...s,
      tipOffsetsC: {
        ...s.tipOffsetsC,
        [s.activeTip]: Math.max(-30, Math.min(30, s.tipOffsetsC[s.activeTip] + dir * 2)),
      },
    }),
  },
  {
    id: 'cal100',
    category: 'calibration',
    label: { ru: 'Калибровка 100°C (кипяток)', en: 'Calibrate at 100C' },
    getValue: (s) => (s.cal100Uv !== null ? `${s.cal100Uv}µV` : s.language === 'ru' ? 'Старт' : 'Run'),
    action: 'cal100',
  },
  {
    id: 'calCjc',
    category: 'calibration',
    label: { ru: 'Калибровка холодного спая', en: 'Calibrate CJC zero' },
    getValue: (s) => `${s.cjcOffsetUv}µV`,
    action: 'calCjc',
  },
  {
    id: 'voltageDiv',
    category: 'calibration',
    label: { ru: 'Калибровка VBUS (делитель)', en: 'Voltage divider cal' },
    getValue: (s) => `${s.voltageDiv}`,
    adjust: (s, dir) => ({
      ...s,
      voltageDiv: Math.max(480, Math.min(620, s.voltageDiv + dir * 2)),
    }),
  },

  // ---- 5. SYSTEM ----
  {
    id: 'about',
    category: 'system',
    label: { ru: 'О прошивке и железе', en: 'About IgnisOS' },
    getValue: () => FW_VERSION,
    action: 'about',
  },
  {
    id: 'factoryReset',
    category: 'system',
    label: { ru: 'Сброс к заводским', en: 'Factory reset' },
    getValue: (s) => (s.language === 'ru' ? 'Сброс' : 'Reset'),
    action: 'factoryReset',
  },
];

export const HARDWARE_PINOUT = [
  { signal: 'CH224_CFG2', pin: 'PB7', role: 'Выбор PD-профиля (бит 0)' },
  { signal: 'CH224_CFG3', pin: 'PB6', role: 'Выбор PD-профиля (бит 1)' },
  { signal: 'USB_CTL', pin: 'PD15', role: 'Коммутация USB: 0 → CH224, 1 → ПК' },
  { signal: 'ADC_VBUS', pin: 'PB0 (CH9)', role: 'Измерение входного напряжения VBUS' },
  { signal: 'ADC_CURR', pin: 'PB1 (CH10)', role: 'Датчик тока нагревателя' },
  { signal: 'ADC_TEMP', pin: 'PA1 (CH2)', role: 'Усилитель термопары жала C245' },
  { signal: 'ADC_3V3', pin: 'PA2 (CH3)', role: 'Мониторинг шины 3.3 В' },
  { signal: 'PWR_OUT', pin: 'PA8 (TIM1)', role: 'ШИМ-управление нагревом (powerPWM = 395)' },
  { signal: 'BUTTON_OK / UP / DOWN', pin: 'PB3 / PB4 / PB5', role: 'Три физические кнопки управления' },
  { signal: 'LED1 / LED2', pin: 'PA14 / PA13', role: 'Подсветка < > / индикатор в кнопке OK' },
  { signal: 'BUZZ', pin: 'PA15', role: 'Пьезо-буззер' },
  { signal: 'I2C_SCL / SDA', pin: 'PA9 / PA10', role: 'Акселерометр (bit-bang I2C)' },
  { signal: 'LCD (ST7735S)', pin: 'PA3–PA7, PD14', role: 'IPS 160×80 (SPI1) + подсветка' },
];
