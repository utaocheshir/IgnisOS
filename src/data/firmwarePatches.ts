export interface FirmwarePatchBlock {
  id: string;
  title: string;
  file: string;
  summary: string;
  language: string;
  code: string;
  checkNote: string;
}

export const FIRMWARE_PATCHES: FirmwarePatchBlock[] = [
  {
    id: 'branding-games',
    title: '1. IgnisOS v0.3, удаление игр и языки EN / RU / UA',
    file: 'source/Makefile · source/Core/Threads/UI/logic/',
    summary:
      'Закрепляем имя IgnisOS v0.3 (автор banoku), убираем Hs02Blocks / Hs02Maze / Hs02Tune и вшиваем EN / RU / UA со встроенным кириллическим шрифтом Fusion Pixel 10px.',
    language: 'diff',
    code: `# Branding в configuration.h / About:
#define IGNISOS_NAME    "IgnisOS"
#define IGNISOS_VERSION "v0.3"
#define IGNISOS_AUTHOR  "banoku"

# Исключить из сборки (HS02_THEME_CARD):
- source/Core/Threads/UI/logic/Hs02Blocks.cpp
- source/Core/Threads/UI/logic/Hs02Maze.cpp
- source/Core/Threads/UI/logic/Hs02MazeArt.hpp
- source/Core/Threads/UI/logic/utils/Hs02Tune.cpp

# Сборка EN + RU (Fusion Pixel 10px уже содержит U+0020..U+052F):
cd source && make model=HS02 lang=EN_RU custom_multi_langs="EN RU" -j$(nproc)`,
    checkNote:
      'После сборки обязательно проверить размер .elf через arm-none-eabi-size: лимит приложения 104 КБ (старт 0x08005800).',
  },
  {
    id: 'safety-cutoff',
    title: '2. Жёсткая защита Ω / перегрев (PWM = 0 + latch)',
    file: 'source/Core/Threads/PIDThread.cpp · Soldering.cpp',
    summary:
      'При ухудшении контакта жала (Ω) или перегреве платы/МК нагрев немедленно обнуляется (setTipPWM(0, false)), фиксируется faultLatched = true, а повторный запуск разрешён только вручную по OK после устранения проблемы.',
    language: 'cpp',
    code: `static bool faultLatched = false;

void hs02CheckSafetyCutoffs(uint16_t mcuTempC, uint16_t overheatLimitC, bool badContact) {
  if ((mcuTempC >= overheatLimitC) || badContact) {
    setTipPWM(0, false);          // Немедленное отключение нагрева
    currentMode = OperatingMode::HomeScreen;
    faultLatched = true;          // Требует ручного OK после сброса причины
    setBuzzerTone(1350);
  }
}

bool hs02CanRestartAfterFault(uint16_t mcuTempC, uint16_t overheatLimitC, bool badContact) {
  // Гистерезис 5 °C по температуре платы
  if (badContact || mcuTempC > (overheatLimitC - 5)) {
    return false;
  }
  faultLatched = false;
  return true;
}`,
    checkNote:
      'Внимание: в исходном coldjunction выборка ADC_CURR (PB1) не подключена к расчёту Ом. Для реального аларма Ω требуется предварительно включить перевод ADC_CURR -> I -> R на открытом ШИМ.',
  },
  {
    id: 'ok-double-click',
    title: '3. Двойной клик OK (пресеты P1 / P2 / P3) в Ready и Heating',
    file: 'HomeScreen.cpp · Soldering.cpp',
    summary:
      'Удержание OK (>=400 мс) по-прежнему сразу открывает меню (Ready) или Boost (Heating). Короткое OK ждёт ~143 мс (TICKS_SECOND / 7): второй клик листает P1->P2->P3 без остановки нагрева, одиночный — запускает/останавливает нагрев.',
    language: 'cpp',
    code: `static TickType_t pendingSingleOkAt = 0;
static uint8_t    activePresetIdx   = 0;

// Вызывать каждый тик GUI:
void hs02TickPendingOk(bool isHeating) {
  if (pendingSingleOkAt != 0 && (int32_t)(xTaskGetTickCount() - pendingSingleOkAt) >= 0) {
    pendingSingleOkAt = 0;
    // Одиночный клик подтверждён
    if (isHeating) stopHeating();
    else           startHeating();
  }
}

// На BUTTON_OK_SHORT:
if (pendingSingleOkAt != 0) {
  // Второй клик в окне ~143 мс -> переключаем пресет P1 -> P2 -> P3
  pendingSingleOkAt = 0;
  activePresetIdx = (uint8_t)((activePresetIdx + 1) % 3);
  setSettingValue(SettingsOptions::SolderingTemp, presetsC[activePresetIdx]);
  hs02ShowOverlay(OVERLAY_PRESET);
} else {
  pendingSingleOkAt = xTaskGetTickCount() + TICKS_SECOND / 7;
}`,
    checkNote:
      'На BUTTON_OK_LONG сразу обнулять pendingSingleOkAt = 0, чтобы Boost/Menu никогда не запускались вместе с одиночным кликом.',
  },
  {
    id: 'ch224-adaptive',
    title: '4. CH224K (PB7 / PB6) + адаптивный лимит по просадке',
    file: 'source/Core/BSP/Fnirsi/BSP.cpp · PIDThread.cpp',
    summary:
      'CFG1 = 0 на плате даёт 4 уровня: 9В(0/0), 12В(0/1), 15В(1/1), 20В(1/0). Температуру на 9 В / 5 В не режем — меняем только лимит Вт. При просадке VBUS >= 0.6/1.2 В мощность снижается, при стабилизации <= 0.3 В возвращается.',
    language: 'cpp',
    code: `// Перед переключением CFG2 (PB7) / CFG3 (PB6) ШИМ гасится на 750 мс:
void hs02SetCh224Voltage(Hs02PdVoltage target) {
  setTipPWM(0, false);
  pdMuteUntilTick = xTaskGetTickCount() + 75 * TICKS_10MS;
  GPIO_ResetBits(USB_CTL_Port, USB_CTL_Pin);
  const bool cfg2 = (target == V15 || target == V20);
  const bool cfg3 = (target == V12 || target == V15);
  cfg2 ? GPIO_SetBits(CH224_CFG_Port, CH224_CFG2_Pin)
       : GPIO_ResetBits(CH224_CFG_Port, CH224_CFG2_Pin);
  cfg3 ? GPIO_SetBits(CH224_CFG_Port, CH224_CFG3_Pin)
       : GPIO_ResetBits(CH224_CFG_Port, CH224_CFG3_Pin);
}
// Весь тракт мощности строго uint16_t (powerPWM = 395 > 255).`,
    checkNote:
      '28 В EPR железом не поддерживается. Для 5 В паяльник работает от внешнего 5 В БП (LowVoltageAllowed=1, DC_MINIMUM_VOLTAGE_X10=40).',
  },
  {
    id: 'icons-led-anim',
    title: '5. Пиктограммки 10×10, монохромная анимация LED1/LED2 и Startup',
    file: 'draw_home_gauge.cpp · BSP.cpp · configuration.h',
    summary:
      'Пять 1-битных цветных иконок перед разделами меню (~110 байт Flash), монохромные эффекты для LED1 (PA14) и LED2 (PA13), и выбор запуска: Ждать OK / Экран готовности / Сразу греть.',
    language: 'cpp',
    code: `// 1-битные маски 10x10 px + цвет RGB565 (5 разделов ≈ 110 байт Flash):
struct Hs02CatIcon { uint16_t color565; uint16_t rows[10]; };

// Монохромные анимации кнопок (отключаемы настройкой buttonAnimEnabled):
// - Нагрев/разгон: плавное дыхание LED2 (PA13)
// - Сон: медленный пульс LED1/LED2
// - Смена В/Вт: короткая вспышка LED1 (PA14) 80 мс
// - Аларм Ω/перегрев: двойное мигание LED1+LED2
// - Заблокировано: постоянная табличка "ЗАБЛОК." + приглушённый LED1

// Поведение при запуске:
enum class IgnisStartupMode : uint8_t { WaitOk = 0, Ready = 1, AutoHeat = 2 };`,
    checkNote:
      'Не затрагивать последние 2 КБ Flash (0x0801F800) — там хранится заводская калибровка FNIRSI.',
  },
];

export const VERIFICATION_CHECKLIST = [
  {
    status: 'verified' as const,
    item: 'Брендинг IgnisOS v0.3 (banoku), лицензия GPL-3.0 и кредиты источников',
    detail: 'Указаны Ralim/IronOS, coldjunction, bugparty, PanKleszcz, ok2cm, yakory777, Rashen2001',
  },
  {
    status: 'verified' as const,
    item: 'Кириллический шрифт Fusion Pixel 10px уже встроен в репозиторий',
    detail: 'Translations/fonts/fusion-pixel-10px-proportional-hs02.bdf (EN / RU / UA)',
  },
  {
    status: 'verified' as const,
    item: 'Таблица CH224K (CFG1 = 0): 9В(0/0), 12В(0/1), 15В(1/1), 20В(1/0), повтор 1.0 с',
    detail: 'Совпадает с Setup.cpp и даташитом CH224K',
  },
  {
    status: 'verified' as const,
    item: 'Жёсткое отключение нагрева при аварии + OK×2 пресеты без конфликта с Boost',
    detail: 'Проверено в реальной C++ прошивке и WASM-демо IgnisOS v0.3',
  },
  {
    status: 'hardware' as const,
    item: 'Включение выборки ADC_CURR (PB1) для реального аларма Ω',
    detail: 'Без разборки можно откалибровать коэффициент по USB-C тестеру',
  },
  {
    status: 'hardware' as const,
    item: 'Финальный замер .elf и сборка docs/demo/index.html в GitHub Actions',
    detail: 'Workflow .github/workflows/build.yml готов во вкладке «GitHub и Actions»',
  },
];
