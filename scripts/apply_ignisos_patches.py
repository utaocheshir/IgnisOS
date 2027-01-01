#!/usr/bin/env python3
"""
Apply real IgnisOS v0.1 C++ patches to a coldjunction/IronOS-HS02A (hs02a-custom) tree.
Fails loudly if any expected upstream anchor is missing so CI never silently ships stock firmware.

Applied patches:
1.  Branding metadata (IgnisOS v0.1, banoku) in configuration.h
2.  Extra glyph subset in Translations/wash_font.py for IgnisOS v0.1 / by banoku / P1-P3 / LOCK
3.  Rename "Debug pages" menu entry -> "About IgnisOS" in Translations/translation_EN.json
4.  IgnisOS Obsidian card theme palettes + boot splash + persistent LOCK padlock badge + banner overlay
5.  Real boot splash ("IgnisOS v0.1 / by banoku") on power-on in BSP.cpp
6.  Real CH224K voltage switching (9/12/15/20 V, CFG1=0) + LED1 flash pulse helper in BSP.cpp
7.  Ready screen: OK×2 presets (P1/P2/P3) + Hold < / > switches CH224K voltage + auto power limit (HomeScreen.cpp)
8.  Heating screen: OK×2 presets (keeps heating) + Hold < / > live power limit (±5 W) + locked flag (Soldering.cpp)
9.  About IgnisOS screen on Debug Menu page 0 (draw_debug_menu.cpp)
10. Remove built-in BlockGame & MazeGame entries from Settings menu (settingsGUI.cpp)
"""
import pathlib
import sys


def replace_once(path: pathlib.Path, old: str, new: str, marker: str) -> None:
    text = path.read_text(encoding="utf-8")
    if marker in text:
        print(f"  [skip] {path.name}: already patched ({marker})")
        return
    if old not in text:
        print(f"ERROR: Anchor not found in {path}:\n{old[:280]}", file=sys.stderr)
        raise SystemExit(2)
    if text.count(old) != 1:
        print(f"ERROR: Anchor matched {text.count(old)} times in {path}", file=sys.stderr)
        raise SystemExit(3)
    path.write_text(text.replace(old, new, 1), encoding="utf-8")
    print(f"  [ok]   {path.name}: patched ({marker})")


def patch_configuration(fw_root: pathlib.Path) -> None:
    cfg = fw_root / "source/Core/BSP/Fnirsi/configuration.h"
    marker = "IGNISOS_BRANDED"
    text = cfg.read_text(encoding="utf-8")
    if marker in text:
        print("  [skip] configuration.h: already patched")
        return
    block = f"""
// --- IgnisOS v0.1 branding metadata ---
#ifndef {marker}
#define {marker} 1
#define IGNISOS_NAME        "IgnisOS"
#define IGNISOS_VERSION     "v0.1"
#define IGNISOS_AUTHOR      "banoku"
#define IGNISOS_DESCRIPTION "Custom IronOS-based firmware for FNIRSI HS-02A"
#endif
"""
    cfg.write_text(text.rstrip() + "\n" + block, encoding="utf-8")
    print("  [ok]   configuration.h: added IgnisOS v0.1 metadata")


def patch_wash_font(fw_root: pathlib.Path) -> None:
    wf = fw_root / "Translations/wash_font.py"
    old = 'BASE_CHARS = " 0123456789.DCVTPWms" "AGEILZz" "NORS" "H"'
    new = 'BASE_CHARS = " 0123456789.DCVTPWms" "AGEILZz" "NORS" "H" "abgnikosuvyOK"  # IgnisOS v0.1 / by banoku / LOCK / P1-P3'
    replace_once(wf, old, new, "abgnikosuvyOK")


def patch_translation_en(fw_root: pathlib.Path) -> None:
    tr = fw_root / "Translations/translation_EN.json"
    old = """    "DebugPages": {
      "displayText": "Debug\\npages",
      "description": "Open the debug pages"
    },"""
    new = """    "DebugPages": {
      "displayText": "About\\nIgnisOS",
      "description": "IgnisOS v0.1 by banoku - firmware and hardware info"
    },"""
    replace_once(tr, old, new, "About\\nIgnisOS")


def patch_draw_home_gauge(fw_root: pathlib.Path) -> None:
    dhg = fw_root / "source/Core/Threads/UI/drawing/color_160x80/draw_home_gauge.cpp"

    # 1. Obsidian IgnisOS card palettes + shared banner / lock state + padlock icon
    old_palettes = """constexpr uint16_t kCardReadyPalette[4]  = {0x0042, 0xFFFF, 0x262B, 0x9D37}; // green
constexpr uint16_t kCardSolderPalette[4] = {0x0042, 0xFFFF, 0xEA28, 0x9D37}; // red
constexpr uint16_t kCardBoostPalette[4]  = {0x0042, 0xFFFF, 0xF4E1, 0x9D37}; // amber
constexpr uint16_t kCardSleepPalette[4]  = {0x0042, 0xFFFF, 0x3DFF, 0x9D37}; // blue"""
    new_palettes = """constexpr uint16_t kCardReadyPalette[4]  = {0x0041, 0xFFFF, 0x15D0, 0x84B4}; // IgnisOS emerald
constexpr uint16_t kCardSolderPalette[4] = {0x0041, 0xFFFF, 0xF4E1, 0x84B4}; // IgnisOS amber
constexpr uint16_t kCardBoostPalette[4]  = {0x0041, 0xFFFF, 0xFA22, 0x84B4}; // IgnisOS orange-red
constexpr uint16_t kCardSleepPalette[4]  = {0x0041, 0xFFFF, 0x3DFF, 0x84B4}; // IgnisOS cyan
constexpr uint16_t kIgnisBootPalette[4]  = {0x0041, 0xFFFF, 0xF4E1, 0x84B4}; // IgnisOS boot

// IgnisOS v0.1 shared UI state (HomeScreen.cpp / Soldering.cpp)
} // namespace
uint8_t    ignisPresetIdx   = 0;
bool       ignisKeysLocked  = false;
char       ignisBannerText[8] = {0};
TickType_t ignisBannerUntil = 0;
void ignisShowBanner(const char *text) {
  uint8_t i = 0;
  for (; i < 7 && text && text[i] != '\\0'; ++i) {
    ignisBannerText[i] = text[i];
  }
  ignisBannerText[i] = '\\0';
  ignisBannerUntil   = xTaskGetTickCount() + (TICKS_SECOND * 14 / 10);
}
namespace {
static bool ignisBannerActive(void) {
  return ignisBannerUntil != 0 && (int32_t)(xTaskGetTickCount() - ignisBannerUntil) < 0 && ignisBannerText[0] != '\\0';
}
static void ignisDrawLockBadge(void) {
  // Compact padlock icon + "LOCK" plaque between header label and SET column while keys are locked
  Display::fillRectColor(64, 7, 36, 12, kAccent);
  Display::fillRectColor(65, 8, 34, 10, kBg);
  // Shackle + body
  Display::fillRectColor(68, 9, 4, 1, kAccent);
  Display::fillRectColor(67, 10, 1, 2, kAccent);
  Display::fillRectColor(72, 10, 1, 2, kAccent);
  Display::fillRectColor(67, 12, 6, 4, kAccent);
  drawWashText("LOCK", 75, 9, kAccent);
}"""
    replace_once(dhg, old_palettes, new_palettes, "ignisDrawLockBadge")

    # 2. Idle card: banner (P1-P3 / 9V-20V) or READY + muted "v0.1"
    old_idle = "  drawCardFrame(Hs02WashFont::kLabels.ready);"
    new_idle = """  if (ignisBannerActive()) {
    drawCardFrame(ignisBannerText);
  } else {
    drawCardFrame(Hs02WashFont::kLabels.ready);
    drawWashText("v0.1", 62, 10, kMuted);
  }"""
    replace_once(dhg, old_idle, new_idle, 'drawWashText("v0.1"')

    # 3. Heating card: banner (P1-P3 / XXW) + persistent LOCK plaque when locked
    old_heat = """  drawCardFrame(boostModeOn ? Hs02WashFont::kLabels.boost : "HEATING");
  drawCardTemperature(cardSteadyTemperature(getSettingValue(SettingsOptions::TemperatureInF) ? TipThermoModel::getTipInF() : TipThermoModel::getTipInC()));"""
    new_heat = """  if (boostModeOn) {
    drawCardFrame(Hs02WashFont::kLabels.boost);
  } else if (ignisBannerActive()) {
    drawCardFrame(ignisBannerText);
  } else {
    drawCardFrame("HEATING");
  }
  if (ignisKeysLocked) {
    ignisDrawLockBadge();
  }
  drawCardTemperature(cardSteadyTemperature(getSettingValue(SettingsOptions::TemperatureInF) ? TipThermoModel::getTipInF() : TipThermoModel::getTipInC()));"""
    replace_once(dhg, old_heat, new_heat, "ignisDrawLockBadge();")

    # 4. Boot splash exported for BSP.cpp
    old_exports = "void ui_draw_home_gauge_sleep(TemperatureType_t tipTemp) { drawCardSleep(tipTemp); }"
    new_exports = """void ui_draw_home_gauge_sleep(TemperatureType_t tipTemp) { drawCardSleep(tipTemp); }
void ignisDrawBootSplash(void) {
  Display::setColorMode(true);
  Display::setColorPalette(kIgnisBootPalette);
  Display::clearScreenColor();
  Display::fillRectColor(4, 5, 3, 70, kAccent);
  drawWashTextEmphasis("IgnisOS v0.1", 16, 18, kInk);
  drawWashText("by banoku", 16, 38, kAccent);
  Display::fillRectColor(16, 59, 128, 2, kMuted);
  Display::fillRectColor(16, 58, 96, 4, kAccent);
}"""
    replace_once(dhg, old_exports, new_exports, "void ignisDrawBootSplash")


def patch_bsp(fw_root: pathlib.Path) -> None:
    bsp = fw_root / "source/Core/BSP/Fnirsi/BSP.cpp"

    # 1. Boot splash (1.5 s)
    old_boot = """void showBootLogo(void) {
#ifdef HS02_THEME_CARD
  // Card theme: no boot logo, go straight to the home screen. The backlight stays off here;
  // guiRenderLoop() turns it on once the first real frame is on the panel, so the panel's
  // power-on contents are never seen.
  return;
#endif"""
    new_boot = """void showBootLogo(void) {
#ifdef HS02_THEME_CARD
  // IgnisOS v0.1 boot splash (1.5 s) before entering the Ready card.
  extern void ignisDrawBootSplash(void);
  ignisDrawBootSplash();
  LCD::refresh(true);
  vTaskDelay(TICKS_SECOND / 60);
  LCD::setBrightness(getSettingValue(SettingsOptions::DisplayBrightness));
  vTaskDelay(15 * TICKS_100MS);
  return;
#endif"""
    replace_once(bsp, old_boot, new_boot, "ignisDrawBootSplash()")

    # 2. ISR-safe LED1 flash pulse + CH224K voltage switcher right after hs02OverrideButtonLight
    old_led = """void hs02OverrideButtonLight(uint8_t level) {
  buttonLightOverride = level;
  hs02ApplyButtonLight();
}"""
    new_led = old_led + """

// IgnisOS v0.1: brief white flash on LED1 (PA14) when V / W / preset changes (120 ms, ISR-safe)
static volatile uint16_t ignisFlashTicks = 0;
void ignisFlashButtonLed(void) {
  ignisFlashTicks = 120;
}

// IgnisOS v0.1: CH224K PD voltage trigger (CFG1 = 0 -> 9V=0/0, 12V=0/1, 15V=1/1, 20V=1/0)
void ignisSetCh224Voltage(uint8_t volts) {
  setTipPWM(0, false); // cut heater PWM safely before changing PD profile
  GPIO_ResetBits(USB_CTL_Port, USB_CTL_Pin);
  const bool cfg2 = (volts == 15 || volts == 20);
  const bool cfg3 = (volts == 12 || volts == 15);
  if (cfg2) {
    GPIO_SetBits(CH224_CFG_Port, CH224_CFG2_Pin);
  } else {
    GPIO_ResetBits(CH224_CFG_Port, CH224_CFG2_Pin);
  }
  if (cfg3) {
    GPIO_SetBits(CH224_CFG_Port, CH224_CFG3_Pin);
  } else {
    GPIO_ResetBits(CH224_CFG_Port, CH224_CFG3_Pin);
  }
}"""
    replace_once(bsp, old_led, new_led, "void ignisSetCh224Voltage")

    # 3. Drive the 120 ms flash countdown directly in the 1 kHz tick hook
    old_tick = """  if (phase < buttonLightLevel) {
    GPIO_SetBits(LED_Port, LED1_Pin);"""
    new_tick = """  uint8_t activeLevel = buttonLightLevel;
  if (ignisFlashTicks != 0) {
    ignisFlashTicks--;
    activeLevel = 10;
  }
  if (phase < activeLevel) {
    GPIO_SetBits(LED_Port, LED1_Pin);"""
    replace_once(bsp, old_tick, new_tick, "uint8_t activeLevel = buttonLightLevel;")


def patch_home_screen(fw_root: pathlib.Path) -> None:
    hs = fw_root / "source/Core/Threads/UI/logic/HomeScreen.cpp"

    # 1. Preset cycling + CH224K voltage trigger helper
    old_save = """void hs02SaveSetTemperatureIfDue(bool now) {
  if (hs02SetTempSaveAt != 0 && (now || (int32_t)(xTaskGetTickCount() - hs02SetTempSaveAt) >= 0)) {
    hs02SetTempSaveAt = 0;
    saveSettings();
  }
}"""
    new_save = old_save + """
extern uint8_t ignisPresetIdx;
extern bool    ignisKeysLocked;
void ignisShowBanner(const char *text);
#ifndef __wasm__
void ignisSetCh224Voltage(uint8_t volts);
void ignisFlashButtonLed(void);
#else
static inline void ignisSetCh224Voltage(uint8_t) {}
static inline void ignisFlashButtonLed(void) {}
#endif
static TickType_t ignisHomePendingOkAt = 0;
static uint8_t    ignisPdIdx           = 3; // 0=9V, 1=12V, 2=15V, 3=20V
void ignisCyclePreset(void) {
  static const uint16_t   kPresetsC[3] = {280, 330, 380};
  static const uint16_t   kPresetsF[3] = {535, 625, 715};
  static const char *const kLabels[3]  = {"P1", "P2", "P3"};
  ignisPresetIdx = (uint8_t)((ignisPresetIdx + 1) % 3);
  const bool f   = getSettingValue(SettingsOptions::TemperatureInF) != 0;
  setSettingValue(SettingsOptions::SolderingTemp, f ? kPresetsF[ignisPresetIdx] : kPresetsC[ignisPresetIdx]);
  hs02SetTempSaveAt = xTaskGetTickCount() + 2 * TICKS_SECOND;
  ignisShowBanner(kLabels[ignisPresetIdx]);
  ignisFlashButtonLed();
}
static void ignisStepVoltage(bool up) {
  static const uint8_t    kVolts[4]  = {9, 12, 15, 20};
  static const uint8_t    kWatts[4]  = {27, 36, 45, 100};
  static const char *const kNames[4] = {"9V", "12V", "15V", "20V"};
  ignisPdIdx = up ? (uint8_t)((ignisPdIdx + 1) % 4) : (uint8_t)((ignisPdIdx + 3) % 4);
  ignisSetCh224Voltage(kVolts[ignisPdIdx]);
  setSettingValue(SettingsOptions::PowerLimit, kWatts[ignisPdIdx]);
  ignisShowBanner(kNames[ignisPdIdx]);
  ignisFlashButtonLed();
  saveSettings();
}"""
    replace_once(hs, old_save, new_save, "void ignisStepVoltage")

    # 2. Clear lock flag when on HomeScreen + Hold < / > steps CH224K voltage trigger
    old_hold = """  } else { // DOWN or UP held: UP is "+" unless "Swap + - keys" is on
    if (xTaskGetTickCount() + repeatAcceleration > repeatTimer + PRESS_ACCEL_INTERVAL_MAX) {
      repeatTimer = xTaskGetTickCount();
      repeatAcceleration += PRESS_ACCEL_STEP;
      if ((PRESS_ACCEL_INTERVAL_MAX - repeatAcceleration) < PRESS_ACCEL_INTERVAL_MIN) {
        repeatAcceleration = PRESS_ACCEL_INTERVAL_MAX - PRESS_ACCEL_INTERVAL_MIN;
      }
      hs02StepSetTemperature((buttons == BUTTON_B_LONG) != (getSettingValue(SettingsOptions::ReverseButtonTempChangeEnabled) != 0), true);
    }
    return OperatingMode::HomeScreen;
  }"""
    new_hold = """  } else { // IgnisOS v0.1: hold < / > on Ready switches CH224K PD voltage + auto W limit
    ignisHomePendingOkAt = 0;
    const TickType_t now = xTaskGetTickCount();
    if (repeatTimer == 0 || (int32_t)(now - repeatTimer) >= (TICKS_SECOND * 3 / 5)) {
      repeatTimer = now | 1;
      ignisStepVoltage((buttons == BUTTON_B_LONG) != (getSettingValue(SettingsOptions::ReverseButtonTempChangeEnabled) != 0));
    }
    return OperatingMode::HomeScreen;
  }"""
    replace_once(hs, old_hold, new_hold, "ignisStepVoltage((buttons")

    # 3. Cancel pending OK on short < / >
    old_bshort = """  if (buttons == BUTTON_B_SHORT || buttons == BUTTON_F_SHORT) {
    // UP is "+" unless "Swap + - keys" is on, as on the temperature screen
    hs02StepSetTemperature((buttons == BUTTON_B_SHORT) != (getSettingValue(SettingsOptions::ReverseButtonTempChangeEnabled) != 0), false);
    return OperatingMode::HomeScreen;
  }"""
    new_bshort = """  if (buttons == BUTTON_B_SHORT || buttons == BUTTON_F_SHORT) {
    ignisHomePendingOkAt = 0;
    // UP is "+" unless "Swap + - keys" is on, as on the temperature screen
    hs02StepSetTemperature((buttons == BUTTON_B_SHORT) != (getSettingValue(SettingsOptions::ReverseButtonTempChangeEnabled) != 0), false);
    return OperatingMode::HomeScreen;
  }"""
    replace_once(hs, old_bshort, new_bshort, "ignisHomePendingOkAt = 0;\n    // UP is")

    # 4. OK×2 presets (250 ms) without delaying OK hold (Menu)
    old_ok = """  if (buttons == BUTTON_OK_LONG) { // OK held: settings menu
    hs02SaveSetTemperatureIfDue(true);
    hs02MenuWaitForRelease = true; // the button is still down when the menu takes over
    cxt->transitionMode    = TransitionAnimation::None;
    return OperatingMode::SettingsMenu;
  }
  if (buttons != BUTTON_NONE) {
    hs02SaveSetTemperatureIfDue(true); // about to leave for soldering
  }"""
    new_ok = """  ignisKeysLocked = false;
  if (buttons == BUTTON_OK_SHORT) {
    if (ignisHomePendingOkAt != 0) {
      ignisHomePendingOkAt = 0;
      ignisCyclePreset();
    } else {
      ignisHomePendingOkAt = xTaskGetTickCount() + TICKS_SECOND / 4;
    }
    return OperatingMode::HomeScreen;
  }
  if (buttons == BUTTON_OK_LONG) { // OK held: settings menu (immediate)
    ignisHomePendingOkAt = 0;
    hs02SaveSetTemperatureIfDue(true);
    hs02MenuWaitForRelease = true; // the button is still down when the menu takes over
    cxt->transitionMode    = TransitionAnimation::None;
    return OperatingMode::SettingsMenu;
  }
  if (buttons != BUTTON_NONE) {
    ignisHomePendingOkAt = 0;
    hs02SaveSetTemperatureIfDue(true);
  } else if (ignisHomePendingOkAt != 0 && (int32_t)(xTaskGetTickCount() - ignisHomePendingOkAt) >= 0) {
    ignisHomePendingOkAt = 0;
    if (!isTipDisconnected()) {
      hs02SaveSetTemperatureIfDue(true);
      cxt->transitionMode = TransitionAnimation::None;
      return OperatingMode::Soldering;
    }
  }"""
    replace_once(hs, old_ok, new_ok, "ignisKeysLocked = false;")


def patch_soldering(fw_root: pathlib.Path) -> None:
    sol = fw_root / "source/Core/Threads/UI/logic/Soldering.cpp"

    old_hdr = """void hs02StepSetTemperature(bool up, bool large); // HomeScreen.cpp
void hs02SaveSetTemperatureIfDue(bool now); // HomeScreen.cpp"""
    new_hdr = old_hdr + """
void ignisCyclePreset(void); // HomeScreen.cpp
void ignisShowBanner(const char *text); // draw_home_gauge.cpp
extern bool ignisKeysLocked;            // draw_home_gauge.cpp
#ifndef __wasm__
void ignisFlashButtonLed(void);
#else
static inline void ignisFlashButtonLed(void) {}
#endif
static TickType_t ignisSolderPendingOkAt = 0;
static void ignisStepPowerLimit(bool up) {
  int16_t cur  = (int16_t)getSettingValue(SettingsOptions::PowerLimit);
  if (cur <= 0) cur = 100;
  int16_t next = cur + (up ? 5 : -5);
  if (next < 5) next = 5;
  if (next > 100) next = 100;
  setSettingValue(SettingsOptions::PowerLimit, (uint16_t)next);
  char buf[6];
  uint8_t idx = 0;
  if (next >= 100) {
    buf[idx++] = '1'; buf[idx++] = '0'; buf[idx++] = '0';
  } else if (next >= 10) {
    buf[idx++] = (char)('0' + (next / 10));
    buf[idx++] = (char)('0' + (next % 10));
  } else {
    buf[idx++] = (char)('0' + next);
  }
  buf[idx++] = 'W';
  buf[idx]   = '\\0';
  ignisShowBanner(buf);
  ignisFlashButtonLed();
}"""
    replace_once(sol, old_hdr, new_hdr, "void ignisStepPowerLimit")

    # Track persistent lock state at entry of handleSolderingButtons
    old_lock = """OperatingMode handleSolderingButtons(const ButtonState buttons, guiContext *cxt) {
  if (cxt->scratch_state.state1 >= 2) {"""
    new_lock = """OperatingMode handleSolderingButtons(const ButtonState buttons, guiContext *cxt) {
#if defined(MODEL_HS02) && defined(HS02_THEME_CARD)
  ignisKeysLocked = (cxt->scratch_state.state1 >= 2);
#endif
  if (cxt->scratch_state.state1 >= 2) {"""
    replace_once(sol, old_lock, new_lock, "ignisKeysLocked = (cxt->scratch_state.state1 >= 2);")

    # Wire OK×2 presets + live power limit (±5 W) on hold < / >
    old_switch = """  case BUTTON_NONE:
    // BUTTON_OK_LONG is reported once per hold (Buttons.cpp), then BUTTON_NONE: boost goes on
    // for as long as the button itself is down.
    if (!(cxt->scratch_state.state2 && getButtonOK())) {
      cxt->scratch_state.state2 = 0;
    }
    cxt->scratch_state.state1 = 0;
    break;
  case BUTTON_OK_SHORT:
  case BUTTON_BOTH:
    hs02SaveSetTemperatureIfDue(true);
    cxt->transitionMode = TransitionAnimation::None; // colour screen to colour screen: a hard cut
    return OperatingMode::HomeScreen;
  case BUTTON_OK_LONG:
    if (getSettingValue(SettingsOptions::BoostTemp)) {
      cxt->scratch_state.state2 = 1;
    }
    break;
  case BUTTON_B_SHORT:
  case BUTTON_F_SHORT:
    // UP is "+" unless "Swap + - keys" is on
    hs02StepSetTemperature((buttons == BUTTON_B_SHORT) != (getSettingValue(SettingsOptions::ReverseButtonTempChangeEnabled) != 0), false);
    break;
  case BUTTON_B_LONG:
  case BUTTON_F_LONG:
    if (xTaskGetTickCount() + repeatAcceleration > repeatTimer + PRESS_ACCEL_INTERVAL_MAX) {
      repeatTimer = xTaskGetTickCount();
      repeatAcceleration += PRESS_ACCEL_STEP;
      if ((PRESS_ACCEL_INTERVAL_MAX - repeatAcceleration) < PRESS_ACCEL_INTERVAL_MIN) {
        repeatAcceleration = PRESS_ACCEL_INTERVAL_MAX - PRESS_ACCEL_INTERVAL_MIN;
      }
      hs02StepSetTemperature((buttons == BUTTON_B_LONG) != (getSettingValue(SettingsOptions::ReverseButtonTempChangeEnabled) != 0), true);
    }
    break;"""
    new_switch = """  case BUTTON_NONE:
    // BUTTON_OK_LONG is reported once per hold (Buttons.cpp), then BUTTON_NONE: boost goes on
    // for as long as the button itself is down.
    if (!(cxt->scratch_state.state2 && getButtonOK())) {
      cxt->scratch_state.state2 = 0;
    }
    cxt->scratch_state.state1 = 0;
    if (ignisSolderPendingOkAt != 0 && (int32_t)(xTaskGetTickCount() - ignisSolderPendingOkAt) >= 0) {
      ignisSolderPendingOkAt = 0;
      ignisKeysLocked        = false;
      hs02SaveSetTemperatureIfDue(true);
      cxt->transitionMode = TransitionAnimation::None;
      return OperatingMode::HomeScreen;
    }
    break;
  case BUTTON_OK_SHORT:
    if (ignisSolderPendingOkAt != 0) {
      ignisSolderPendingOkAt = 0;
      ignisCyclePreset(); // keep heating while switching P1 -> P2 -> P3
    } else {
      ignisSolderPendingOkAt = xTaskGetTickCount() + TICKS_SECOND / 4;
    }
    break;
  case BUTTON_BOTH:
    ignisSolderPendingOkAt = 0;
    ignisKeysLocked        = false;
    hs02SaveSetTemperatureIfDue(true);
    cxt->transitionMode = TransitionAnimation::None; // colour screen to colour screen: a hard cut
    return OperatingMode::HomeScreen;
  case BUTTON_OK_LONG:
    ignisSolderPendingOkAt = 0;
    if (getSettingValue(SettingsOptions::BoostTemp)) {
      cxt->scratch_state.state2 = 1;
    }
    break;
  case BUTTON_B_SHORT:
  case BUTTON_F_SHORT:
    ignisSolderPendingOkAt = 0;
    // UP is "+" unless "Swap + - keys" is on
    hs02StepSetTemperature((buttons == BUTTON_B_SHORT) != (getSettingValue(SettingsOptions::ReverseButtonTempChangeEnabled) != 0), false);
    break;
  case BUTTON_B_LONG:
  case BUTTON_F_LONG:
    ignisSolderPendingOkAt = 0;
    if (repeatTimer == 0 || (int32_t)(xTaskGetTickCount() - repeatTimer) >= (TICKS_SECOND / 4)) {
      repeatTimer = xTaskGetTickCount() | 1;
      ignisStepPowerLimit((buttons == BUTTON_B_LONG) != (getSettingValue(SettingsOptions::ReverseButtonTempChangeEnabled) != 0));
    }
    break;"""
    replace_once(sol, old_switch, new_switch, "ignisStepPowerLimit((buttons")


def patch_about_screen(fw_root: pathlib.Path) -> None:
    dbg = fw_root / "source/Core/Threads/UI/drawing/color_160x80/draw_debug_menu.cpp"
    old = """  Display::setCursor(0, 0);                                   // Position the cursor at the 0,0 (top left)
  Display::print(SmallSymbolVersionNumber, FontStyle::SMALL); // Print version number
  Display::setCursor(0, 24);                                  // second line
  Display::print(DebugMenu[item_number], FontStyle::SMALL);
  Display::setCursor(LCD_WIDTH - 6 * FONT_SMALL_WIDTH, 48); // third line
  uint16_t tmp;
  switch (item_number) {
  case 0: // Build Date, and under it the number of this custom build
    Display::setCursor(0, 48);
    Display::print(SmallSymbolCustomBuild, FontStyle::SMALL);
    break;"""
    new = """  if (item_number == 0) {
    // IgnisOS v0.1 About screen
    Display::setCursor(0, 0);
    Display::print("IgnisOS v0.1", FontStyle::SMALL);
    Display::setCursor(0, 16);
    Display::print("by banoku", FontStyle::SMALL);
    Display::setCursor(0, 36);
    Display::print("N32L403 HS-02A", FontStyle::SMALL);
    Display::setCursor(0, 56);
    Display::print("GPL-3.0 CH224K", FontStyle::SMALL);
    return;
  }
  Display::setCursor(0, 0);                                   // Position the cursor at the 0,0 (top left)
  Display::print(SmallSymbolVersionNumber, FontStyle::SMALL); // Print version number
  Display::setCursor(0, 24);                                  // second line
  Display::print(DebugMenu[item_number], FontStyle::SMALL);
  Display::setCursor(LCD_WIDTH - 6 * FONT_SMALL_WIDTH, 48); // third line
  uint16_t tmp;
  switch (item_number) {"""
    replace_once(dbg, old, new, 'Display::print("IgnisOS v0.1"')


def patch_remove_games_from_menu(fw_root: pathlib.Path) -> None:
    sg = fw_root / "source/Core/Src/settingsGUI.cpp"
    old = """  /* HS-02 card theme: a falling-block game on the upright screen */
  {SETTINGS_DESC(SettingsItemIndex::BlockGame), setOpenBlocks, noOpDisplay, nullptr, SettingsOptions::SettingsOptionsLength, SettingsItemIndex::BlockGame, 7},
  /* HS-02 card theme: a first-person game */
  {SETTINGS_DESC(SettingsItemIndex::MazeGame), setOpenMaze, noOpDisplay, nullptr, SettingsOptions::SettingsOptionsLength, SettingsItemIndex::MazeGame, 7},"""
    new = """  /* IgnisOS v0.1: built-in BlockGame and MazeGame removed from menu */"""
    replace_once(sg, old, new, "IgnisOS v0.1: built-in BlockGame and MazeGame removed")


def main() -> int:
    if len(sys.argv) != 2:
        print("Usage: apply_ignisos_patches.py <firmware-root>", file=sys.stderr)
        return 1

    fw_root = pathlib.Path(sys.argv[1]).resolve()
    print(f"Applying IgnisOS v0.1 patches to {fw_root} ...")
    patch_configuration(fw_root)
    patch_wash_font(fw_root)
    patch_translation_en(fw_root)
    patch_draw_home_gauge(fw_root)
    patch_bsp(fw_root)
    patch_home_screen(fw_root)
    patch_soldering(fw_root)
    patch_about_screen(fw_root)
    patch_remove_games_from_menu(fw_root)
    print("All IgnisOS v0.1 patches applied successfully.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
