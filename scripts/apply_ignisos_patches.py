#!/usr/bin/env python3
"""
Apply standalone IgnisOS v0.3 UI & control layer to a coldjunction/IronOS-HS02A (hs02a-custom) tree.
Fails loudly if any expected upstream anchor is missing or any font glyph is absent so CI never
silently ships stock firmware. (Standalone IgnisUI v0.3 + PID tip offset + Cal100uV + About cal)

What this installs:
1.  Copies firmware/ignisos/IgnisUI.{hpp,cpp} into source/Core/Threads/UI/drawing/color_160x80/
    (automatically picked up by both source/Makefile and tools/hs02-card-demo/build.sh).
2.  Auto-scans IgnisUI.cpp for every unique character (EN / RU / UK / symbols), verifies every
    glyph exists in fusion-pixel-10px-proportional-hs02.bdf and count < 255, and updates
    Translations/wash_font.py BASE_CHARS cleanly.
3.  Adds IgnisOS v0.1 branding defines to source/Core/BSP/Fnirsi/configuration.h.
4.  Renames "Debug pages" -> "About IgnisOS" in Translations/translation_EN.json.
5.  Widens existing safe settingsConstants[] bounds in source/Core/Src/Settings.cpp
    (zero Flash struct/wear-leveling change, last 2 KB factory calibration untouched).
6.  Wires source/Core/Threads/GUIThread.cpp:
      - SettingsMenu runs in color mode (full 5-category grouped menu + RGB565 icons)
      - Accent follows active IgnisOS theme
      - Calls ignisPostRefreshOverlay() immediately after Display::refresh()
      - AutoStartMode==2 (SLEEP) opens the IgnisOS "Press OK to start" screen
7.  Delegates draw_home_gauge.cpp (idle / soldering / sleep / hs02CardAccent) to IgnisUI.cpp.
8.  Replaces gui_SettingsMenu() in SettingsMenu.cpp with ignisHandleSettingsMenu().
9.  Wires BSP.cpp: real IgnisOS boot splash (1.5 s), ISR-safe LED1 flash (120 ms), CH224K PD trigger.
10. Wires HomeScreen.cpp: Fault clear, Wait-OK dismiss, OKx2 presets + overlay, Hold < / > CH224K V.
11. Wires Soldering.cpp: Safety fault check, lock plaque state, OKx2 presets, Hold < / > +/-5 W limit.
12. Removes BlockGame & MazeGame entries from settingsGUI.cpp.
13. Wires tools/hs02-card-demo/demo_host.cpp (boot splash) and rebrands page.html with EN/RU/UK switcher.
"""
import pathlib
import re
import sys

REPO_ROOT = pathlib.Path(__file__).resolve().parent.parent
IGNIS_DIR = REPO_ROOT / "firmware" / "ignisos"
IGNIS_FILES = ("IgnisUI.hpp", "IgnisUI.cpp")


def replace_once(path: pathlib.Path, old: str, new: str, marker: str) -> None:
    text = path.read_text(encoding="utf-8")
    if marker in text:
        print(f"  [skip] {path.name}: already patched ({marker})")
        return
    if old not in text:
        print(f"ERROR: Anchor not found in {path}:\n{old[:320]}", file=sys.stderr)
        raise SystemExit(2)
    if text.count(old) != 1:
        print(f"ERROR: Anchor matched {text.count(old)} times in {path}", file=sys.stderr)
        raise SystemExit(3)
    path.write_text(text.replace(old, new, 1), encoding="utf-8")
    print(f"  [ok]   {path.name}: patched ({marker})")


def copy_ignis_ui(fw_root: pathlib.Path) -> pathlib.Path:
    dst_dir = fw_root / "source/Core/Threads/UI/drawing/color_160x80"
    dst_dir.mkdir(parents=True, exist_ok=True)
    for name in IGNIS_FILES:
        src = IGNIS_DIR / name
        dst = dst_dir / name
        if not src.exists():
            print(f"ERROR: Missing standalone UI source: {src}", file=sys.stderr)
            raise SystemExit(4)
        src_bytes = src.read_bytes()
        if dst.exists() and dst.read_bytes() == src_bytes:
            print(f"  [skip] {name}: already up to date")
        else:
            dst.write_bytes(src_bytes)
            print(f"  [ok]   {name}: copied ({len(src_bytes)} bytes)")
    return dst_dir / "IgnisUI.cpp"


def extract_ignis_chars(ignis_cpp: pathlib.Path) -> set[str]:
    src = ignis_cpp.read_text(encoding="utf-8")
    raw_lits = re.findall(r'"((?:\\.|[^"\\])*)"', src)
    chars: set[str] = set()
    for lit in raw_lits:
        if lit.endswith((".hpp", ".h")):
            continue
        b = bytearray()
        i = 0
        while i < len(lit):
            if lit[i] == "\\" and i + 3 < len(lit) and lit[i + 1] == "x":
                b.append(int(lit[i + 2 : i + 4], 16))
                i += 4
            elif lit[i] == "\\" and i + 1 < len(lit):
                i += 2
            else:
                b.extend(lit[i].encode("utf-8"))
                i += 1
        s = b.decode("utf-8")
        chars.update(s)
    chars.update(" 0123456789.%+-/:()<>VWCFsm\u00b0")
    return chars


def patch_wash_font(fw_root: pathlib.Path, ignis_cpp: pathlib.Path) -> None:
    wf = fw_root / "Translations/wash_font.py"
    bdf = fw_root / "Translations/fonts/fusion-pixel-10px-proportional-hs02.bdf"

    bdf_cps: set[int] = set()
    for line in bdf.read_text(encoding="utf-8", errors="ignore").splitlines():
        if line.startswith("ENCODING "):
            bdf_cps.add(int(line.split()[1]))

    base_existing = set(" 0123456789.DCVTPWmsAGEILZzNORSH")
    ignis_chars = extract_ignis_chars(ignis_cpp)
    all_chars = sorted(base_existing | ignis_chars, key=ord)

    missing = [ch for ch in all_chars if ord(ch) not in bdf_cps]
    if missing:
        print(
            f"ERROR: Glyphs missing from {bdf.name}: {[(c, hex(ord(c))) for c in missing]}",
            file=sys.stderr,
        )
        raise SystemExit(5)
    if len(all_chars) >= 255:
        print(
            f"ERROR: Total wash_font glyph count {len(all_chars)} exceeds uint8_t limit (254)!",
            file=sys.stderr,
        )
        raise SystemExit(6)

    escaped = "".join(
        ch if 32 <= ord(ch) <= 126 and ch not in ('"', "\\") else (f"\\{ch}" if ch in ('"', "\\") else f"\\u{ord(ch):04x}")
        for ch in all_chars
    )
    old = 'BASE_CHARS = " 0123456789.DCVTPWms" "AGEILZz" "NORS" "H"  # NORS: "NO TIP" / "INSERT TIP", H: "HEATING"'
    new = f'BASE_CHARS = "{escaped}"  # IgnisOS v0.3 ({len(all_chars)} glyphs EN/RU/UK)'
    marker = "# IgnisOS v0.3 ("
    replace_once(wf, old, new, marker)


def patch_configuration(fw_root: pathlib.Path) -> None:
    cfg = fw_root / "source/Core/BSP/Fnirsi/configuration.h"
    marker = "IGNISOS_BRANDED"
    text = cfg.read_text(encoding="utf-8")
    if marker in text:
        print("  [skip] configuration.h: already patched")
        return
    block = f"""
// --- IgnisOS v0.3 branding metadata ---
#ifndef {marker}
#define {marker} 1
#define IGNISOS_NAME        "IgnisOS"
#define IGNISOS_VERSION     "v0.3"
#define IGNISOS_AUTHOR      "banoku"
#define IGNISOS_DESCRIPTION "Custom IronOS-based firmware for FNIRSI HS-02A"
#endif
"""
    cfg.write_text(text.rstrip() + "\n" + block, encoding="utf-8")
    print("  [ok]   configuration.h: added IgnisOS v0.3 metadata")


def patch_translation_en(fw_root: pathlib.Path) -> None:
    tr = fw_root / "Translations/translation_EN.json"
    old = """    "DebugPages": {
      "displayText": "Debug\\npages",
      "description": "Open the debug pages"
    },"""
    new = """    "DebugPages": {
      "displayText": "About\\nIgnisOS",
      "description": "IgnisOS v0.3 by banoku - firmware and hardware info"
    },"""
    replace_once(tr, old, new, "About\\nIgnisOS")


def patch_settings_constants(fw_root: pathlib.Path) -> None:
    sc = fw_root / "source/Core/Src/Settings.cpp"
    # Widen reused slots inside existing settingsConstants[] (no Flash struct/size change)
    replace_once(
        sc,
        "    {                    90,                                                        QC_VOLTAGE_MAX,                 2,                           90}, // QCIdealVoltage",
        "    {                     9,                                                                    20,                 1,                           20}, // QCIdealVoltage (IgnisOS CH224 PD V)",
        "(IgnisOS CH224 PD V)",
    )
    replace_once(
        sc,
        "    {                     0,                                                                     1,                 1,               ANIMATION_LOOP}, // AnimationLoop",
        "    {                     0,                                                                     1,                 1,                            0}, // AnimationLoop (IgnisOS: 0=On,1=Off)",
        "(IgnisOS: 0=On,1=Off)",
    )
    replace_once(
        sc,
        "    {                     0,                                                                     1,                 1,           COOLING_TEMP_BLINK}, // CoolingTempBlink",
        "    {                     0,                                                                 65535,                 1,                         7967}, // CoolingTempBlink (IgnisOS KU/K offsets)",
        "(IgnisOS KU/K offsets)",
    )
    replace_once(
        sc,
        "    {                     0,                                                                     1,                 1,                DETAILED_IDLE}, // DetailedIDLE",
        "    {                     0,                                                                 65535,                 1,                         7967}, // DetailedIDLE (IgnisOS B/C2 offsets)",
        "(IgnisOS B/C2 offsets)",
    )
    replace_once(
        sc,
        "    {                     0,                                                                     1,                 1,           DETAILED_SOLDERING}, // DetailedSoldering",
        "    {                     0,                                                                 65535,                 1,                         7967}, // DetailedSoldering (IgnisOS I/JS offsets)",
        "(IgnisOS I/JS offsets)",
    )
    replace_once(
        sc,
        "    {                     0,                                                                     9,                 1,                            7}, // HallEffectSensitivity",
        "    {                     0,                                                                     9,                 1,                            0}, // HallEffectSensitivity (IgnisOS contact cutoff)",
        "(IgnisOS contact cutoff)",
    )
    replace_once(
        sc,
        "    {                     0,                                                                    12,                 1,                            0}, // HallEffectSleepTime",
        "    {                    55,                                                                    85,                 5,                           70}, // HallEffectSleepTime (IgnisOS overheat C)",
        "(IgnisOS overheat C)",
    )
    replace_once(
        sc,
        "    {                     0, (tipType_t::TIP_TYPE_MAX - 1) > 0 ? (tipType_t::TIP_TYPE_MAX - 1) : 0,                 1,                            0}, // SolderingTipType",
        "    {                     0,                                                                     5,                 1,                            1}, // SolderingTipType (IgnisOS B/C2/I/JS/KU/K)",
        "(IgnisOS B/C2/I/JS/KU/K)",
    )
    replace_once(
        sc,
        """    {                     0,                                                                     8,                 1,                            0}, // ColourReady
    {                     0,                                                                     8,                 1,                            0}, // ColourHeating
    {                     0,                                                                     8,                 1,                            0}, // ColourBoost
    {                     0,                                                                     8,                 1,                            0}, // ColourSleep
    {                     0,                                                                     8,                 1,                            0}, // ColourMenu""",
        """    {                     0,                                                                     7,                 1,                            0}, // ColourReady (IgnisOS 8 themes)
    {                   100,                                                                   450,                10,                          280}, // ColourHeating (IgnisOS P1 C)
    {                   100,                                                                   450,                10,                          330}, // ColourBoost (IgnisOS P2 C)
    {                   100,                                                                   450,                10,                          380}, // ColourSleep (IgnisOS P3 C)
    {                     0,                                                                     2,                 1,                            0}, // ColourMenu (IgnisOS lang)""",
        "(IgnisOS lang)",
    )


def patch_gui_thread(fw_root: pathlib.Path) -> None:
    gt = fw_root / "source/Core/Threads/GUIThread.cpp"

    replace_once(
        gt,
        '#include "ui_drawing.hpp"',
        '#include "ui_drawing.hpp"\n#if defined(LCD_160x80) && defined(HS02_THEME_CARD)\n#include "IgnisUI.hpp"\n#endif',
        '#include "IgnisUI.hpp"',
    )
    replace_once(
        gt,
        """  case OperatingMode::Sleeping:
  case OperatingMode::Hibernating:
    return true;""",
        """  case OperatingMode::Sleeping:
  case OperatingMode::Hibernating:
  case OperatingMode::SettingsMenu:
    return true; // IgnisOS v0.1 color menu""",
        "// IgnisOS v0.1 color menu",
    )
    replace_once(
        gt,
        "LCD::setMonoAccentColour(hs02CardAccent(SettingsOptions::ColourMenu, 0x3DFF)); // menus: blue unless a menu colour is chosen",
        "LCD::setMonoAccentColour(ignisMenuAccent565()); // IgnisOS theme accent",
        "ignisMenuAccent565()",
    )
    replace_once(
        gt,
        """    if (getSettingValue(SettingsOptions::AutoStartMode) == autoStartMode_t::SLEEP) {
      lastMovementTime = lastButtonTime = 0; // We mask the values so that sleep goes until user moves again or presses a button
      newMode                           = OperatingMode::Sleeping;""",
        """    if (getSettingValue(SettingsOptions::AutoStartMode) == autoStartMode_t::SLEEP) {
#if defined(LCD_160x80) && defined(HS02_THEME_CARD)
      ignisWaitOkActive = true;
      newMode           = OperatingMode::HomeScreen;
#else
      lastMovementTime = lastButtonTime = 0; // We mask the values so that sleep goes until user moves again or presses a button
      newMode                           = OperatingMode::Sleeping;
#endif""",
        "ignisWaitOkActive = true;",
    )
    replace_once(
        gt,
        """    if (currentOperatingMode == OperatingMode::Soldering) {
      setBuzzer(false); // a beep that started just before leaving would otherwise never be ended
    }""",
        """    if (currentOperatingMode == OperatingMode::Soldering) {
      // IgnisOS v0.2: sound sequencer finishes the exit cue automatically
    }""",
        "sound sequencer finishes the exit cue",
    )
    replace_once(
        gt,
        """  if (!nativeStartupLogo) {
    Display::refresh();
  }""",
        """  if (!nativeStartupLogo) {
    Display::refresh();
#if defined(LCD_160x80) && defined(HS02_THEME_CARD)
    ignisPostRefreshOverlay();
#endif
  }
#if defined(LCD_160x80) && defined(HS02_THEME_CARD)
  ignisUpdateBuzzer();
#endif""",
        "ignisUpdateBuzzer();",
    )
    replace_once(
        gt,
        """    if (currentOperatingMode != OperatingMode::Soldering && currentOperatingMode != OperatingMode::SolderingProfile && currentOperatingMode != OperatingMode::Hs02Maze) {
      // Not in soldering mode, so set this based on temp (the first-person game drives the LED itself)
      if (tipTemp > 55) {
        setStatusLED(LED_COOLING_STILL_HOT);
      } else {
        setStatusLED(LED_STANDBY);
      }
    }""",
        """    if (currentOperatingMode != OperatingMode::Soldering && currentOperatingMode != OperatingMode::SolderingProfile && currentOperatingMode != OperatingMode::Hs02Maze) {
      // IgnisOS v0.2: keep OK status LED completely off during Soft OFF
#if defined(LCD_160x80) && defined(HS02_THEME_CARD)
      if (ignisSoftOffActive) {
        setStatusLED(LED_OFF);
      } else
#endif
      if (tipTemp > 55) {
        setStatusLED(LED_COOLING_STILL_HOT);
      } else {
        setStatusLED(LED_STANDBY);
      }
    }""",
        "if (ignisSoftOffActive) {\n        setStatusLED(LED_OFF);",
    )
    replace_once(
        gt,
        """  if (currentOperatingMode != OperatingMode::Hs02Maze) {
    hs02OverrideButtonLight(0xFF); // only that game flashes the button light
  }""",
        """#if defined(LCD_160x80) && defined(HS02_THEME_CARD)
  ignisUpdateButtonLights(); // IgnisOS v0.2: calm breathing, cue wink, and Soft OFF blackout
#else
  if (currentOperatingMode != OperatingMode::Hs02Maze) {
    hs02OverrideButtonLight(0xFF); // only that game flashes the button light
  }
#endif""",
        "ignisUpdateButtonLights();",
    )


def patch_draw_home_gauge(fw_root: pathlib.Path) -> None:
    dhg = fw_root / "source/Core/Threads/UI/drawing/color_160x80/draw_home_gauge.cpp"

    replace_once(
        dhg,
        '#include "ui_drawing.hpp"',
        '#include "ui_drawing.hpp"\n#ifdef HS02_THEME_CARD\n#include "IgnisUI.hpp"\n#endif',
        '#include "IgnisUI.hpp"',
    )
    replace_once(
        dhg,
        """uint16_t hs02CardAccent(SettingsOptions setting, uint16_t ownColour) {
  // Auto, Blue, Green, Red, Orange, Yellow, Purple, Pink, White
  static const uint16_t choices[] = {0, 0x3DFF, 0x262B, 0xEA28, 0xF4E1, 0xFE62, 0xA45F, 0xF396, 0xFFFF};
  const uint16_t        choice    = getSettingValue(setting);
  return (choice == 0 || choice >= sizeof(choices) / sizeof(choices[0])) ? ownColour : choices[choice];
}""",
        """uint16_t hs02CardAccent(SettingsOptions setting, uint16_t ownColour) {
  (void)setting;
  (void)ownColour;
  return ignisMenuAccent565(); // IgnisOS v0.1 theme accent
}""",
        "// IgnisOS v0.1 theme accent",
    )
    replace_once(
        dhg,
        """#ifdef HS02_THEME_CARD
void ui_draw_home_gauge_idle(TemperatureType_t tipTemp) { drawCardIdle(tipTemp); }
void ui_draw_home_gauge_soldering(bool boostModeOn) { drawCardSoldering(boostModeOn); }
void ui_draw_home_gauge_sleep(TemperatureType_t tipTemp) { drawCardSleep(tipTemp); }
#else""",
        """#ifdef HS02_THEME_CARD
void ui_draw_home_gauge_idle(TemperatureType_t tipTemp) { ignisDrawIdleScreen(tipTemp); }
void ui_draw_home_gauge_soldering(bool boostModeOn) { ignisDrawSolderingScreen(boostModeOn); }
void ui_draw_home_gauge_sleep(TemperatureType_t tipTemp) { ignisDrawSleepScreen(tipTemp); }
#else""",
        "ignisDrawIdleScreen(tipTemp)",
    )


def patch_settings_menu(fw_root: pathlib.Path) -> None:
    sm = fw_root / "source/Core/Threads/UI/logic/SettingsMenu.cpp"
    replace_once(
        sm,
        '#include "OperatingModes.h"',
        '#include "OperatingModes.h"\n#if defined(LCD_160x80) && defined(HS02_THEME_CARD)\n#include "IgnisUI.hpp"\n#endif',
        '#include "IgnisUI.hpp"',
    )
    replace_once(
        sm,
        "OperatingMode gui_SettingsMenu(const ButtonState buttons, guiContext *cxt) {",
        """OperatingMode gui_SettingsMenu(const ButtonState buttons, guiContext *cxt) {
#if defined(LCD_160x80) && defined(HS02_THEME_CARD)
  return ignisHandleSettingsMenu(buttons, cxt);
#endif""",
        "return ignisHandleSettingsMenu(buttons, cxt);",
    )


def patch_cjc(fw_root: pathlib.Path) -> None:
    cjc = fw_root / "source/Core/Threads/UI/logic/CJC.cpp"
    replace_once(
        cjc,
        '#include "ui_drawing.hpp"',
        '#include "ui_drawing.hpp"\n#if defined(MODEL_HS02) && defined(HS02_THEME_CARD)\n#include "IgnisUI.hpp"\n#endif',
        '#include "IgnisUI.hpp"',
    )
    replace_once(
        cjc,
        "OperatingMode performCJCC(const ButtonState buttons, guiContext *cxt) {",
        """OperatingMode performCJCC(const ButtonState buttons, guiContext *cxt) {
#if defined(MODEL_HS02) && defined(HS02_THEME_CARD)
  return ignisHandleCjcBoot(buttons, cxt);
#endif""",
        "return ignisHandleCjcBoot(buttons, cxt);",
    )


def patch_bsp(fw_root: pathlib.Path) -> None:
    bsp = fw_root / "source/Core/BSP/Fnirsi/BSP.cpp"

    replace_once(
        bsp,
        """void showBootLogo(void) {
#ifdef HS02_THEME_CARD
  // Card theme: no boot logo, go straight to the home screen. The backlight stays off here;
  // guiRenderLoop() turns it on once the first real frame is on the panel, so the panel's
  // power-on contents are never seen.
  return;
#endif""",
        """void showBootLogo(void) {
#ifdef HS02_THEME_CARD
  // IgnisOS v0.2 boot splash (1.5 s) + ascending monophonic startup jingle.
  extern void ignisDrawBootSplash(void);
  extern void ignisPlayBootJingle(void);
  ignisDrawBootSplash();
  LCD::refresh(true);
  vTaskDelay(TICKS_SECOND / 60);
  LCD::setBrightness(getSettingValue(SettingsOptions::DisplayBrightness));
  ignisPlayBootJingle();
  vTaskDelay(11 * TICKS_100MS);
  return;
#endif""",
        "ignisPlayBootJingle();",
    )
    replace_once(
        bsp,
        """void hs02OverrideButtonLight(uint8_t level) {
  buttonLightOverride = level;
  hs02ApplyButtonLight();
}""",
        """void hs02OverrideButtonLight(uint8_t level) {
  buttonLightOverride = level;
  hs02ApplyButtonLight();
}

// IgnisOS v0.1: brief white flash on LED1 (PA14) on V / W / preset change (120 ms, ISR-safe)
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
}""",
        "void ignisSetCh224Voltage",
    )
    replace_once(
        bsp,
        """  if (phase < buttonLightLevel) {
    GPIO_SetBits(LED_Port, LED1_Pin);""",
        """  uint8_t activeLevel = buttonLightLevel;
  if (buttonLightOverride != 0 && ignisFlashTicks != 0) {
    ignisFlashTicks--;
    activeLevel = 10;
  } else if (buttonLightOverride == 0) {
    ignisFlashTicks = 0;
  }
  if (phase < activeLevel) {
    GPIO_SetBits(LED_Port, LED1_Pin);""",
        "uint8_t activeLevel = buttonLightLevel;",
    )


def patch_home_screen(fw_root: pathlib.Path) -> None:
    hs = fw_root / "source/Core/Threads/UI/logic/HomeScreen.cpp"

    replace_once(
        hs,
        '#include "ui_drawing.hpp"',
        '#include "ui_drawing.hpp"\n#if defined(MODEL_HS02) && defined(HS02_THEME_CARD)\n#include "IgnisUI.hpp"\n#endif',
        '#include "IgnisUI.hpp"',
    )
    replace_once(
        hs,
        """void hs02SaveSetTemperatureIfDue(bool now) {
  if (hs02SetTempSaveAt != 0 && (now || (int32_t)(xTaskGetTickCount() - hs02SetTempSaveAt) >= 0)) {
    hs02SetTempSaveAt = 0;
    saveSettings();
  }
}""",
        """void hs02SaveSetTemperatureIfDue(bool now) {
  if (hs02SetTempSaveAt != 0 && (now || (int32_t)(xTaskGetTickCount() - hs02SetTempSaveAt) >= 0)) {
    hs02SetTempSaveAt = 0;
    saveSettings();
  }
}
static TickType_t ignisHomePendingOkAt = 0;""",
        "ignisHomePendingOkAt",
    )
    replace_once(
        hs,
        """  // UP and DOWN held together for five seconds: a tune. Nothing happens before that, so a brief
  // press of both does not set it off. Each time it is the next of the tunes, starting with
  // the first after power-on.
  // (BUTTON_BOTH_LONG is first reported 400 ms into the hold, hence 4.6 s from then.)
  static TickType_t bothHeldSince = 0;
  static bool       bothFired     = false;
  static uint8_t    nextTune      = 0;
  if (buttons == BUTTON_BOTH_LONG) {
    const TickType_t now = xTaskGetTickCount();
    if (bothHeldSince == 0) {
      bothHeldSince = now | 1;
      bothFired     = false;
    } else if (!bothFired && (now - bothHeldSince) >= 5 * TICKS_SECOND - 4 * TICKS_100MS) {
      bothFired = true;
      hs02TuneStart(nextTune);
      nextTune = (uint8_t)((nextTune + 1) % hs02TuneCount());
    }
    return OperatingMode::HomeScreen;
  }
  bothHeldSince = 0;
  if (buttons != BUTTON_NONE && hs02TunePlaying()) { // any press stops the tune, and does nothing else
    hs02TuneStop();
    return OperatingMode::HomeScreen;
  }""",
        """  // IgnisOS v0.2: Soft OFF (CRT + cooling ember animation, backlight/LEDs off).
  // UP and DOWN held together for 2 seconds enters Soft OFF; short OK wakes back to Ready.
  // (BUTTON_BOTH_LONG is first reported 400 ms into the hold, hence 1.6 s from then.)
  static TickType_t bothHeldSince = 0;
  static bool       bothFired     = false;
  if (ignisIsSoftOffOrClosing()) {
    bothHeldSince = 0;
    bothFired     = false;
    ignisHomePendingOkAt = 0;
    if (buttons == BUTTON_OK_SHORT) {
      ignisWakeFromSoftOff();
    }
    return OperatingMode::HomeScreen;
  }
  if (buttons == BUTTON_BOTH_LONG) {
    ignisHomePendingOkAt = 0;
    const TickType_t now = xTaskGetTickCount();
    if (bothHeldSince == 0) {
      bothHeldSince = now | 1;
      bothFired     = false;
    } else if (!bothFired && (now - bothHeldSince) >= 2 * TICKS_SECOND - 4 * TICKS_100MS) {
      bothFired = true;
      hs02SaveSetTemperatureIfDue(true);
      ignisEnterSoftOff();
    }
    return OperatingMode::HomeScreen;
  }
  bothHeldSince = 0;
  bothFired     = false;""",
        "ignisEnterSoftOff();",
    )
    replace_once(
        hs,
        """  } else { // DOWN or UP held: UP is "+" unless "Swap + - keys" is on
    if (xTaskGetTickCount() + repeatAcceleration > repeatTimer + PRESS_ACCEL_INTERVAL_MAX) {
      repeatTimer = xTaskGetTickCount();
      repeatAcceleration += PRESS_ACCEL_STEP;
      if ((PRESS_ACCEL_INTERVAL_MAX - repeatAcceleration) < PRESS_ACCEL_INTERVAL_MIN) {
        repeatAcceleration = PRESS_ACCEL_INTERVAL_MAX - PRESS_ACCEL_INTERVAL_MIN;
      }
      hs02StepSetTemperature((buttons == BUTTON_B_LONG) != (getSettingValue(SettingsOptions::ReverseButtonTempChangeEnabled) != 0), true);
    }
    return OperatingMode::HomeScreen;
  }""",
        """  } else { // IgnisOS v0.1: hold < / > on Ready switches CH224K PD voltage + auto W limit
    ignisHomePendingOkAt = 0;
    const TickType_t now = xTaskGetTickCount();
    if (repeatTimer == 0 || (int32_t)(now - repeatTimer) >= (TICKS_SECOND * 13 / 10)) {
      repeatTimer = now | 1;
      ignisStepVoltage((buttons == BUTTON_B_LONG) != (getSettingValue(SettingsOptions::ReverseButtonTempChangeEnabled) != 0));
    }
    return OperatingMode::HomeScreen;
  }""",
        "ignisStepVoltage((buttons",
    )
    replace_once(
        hs,
        """  if (buttons == BUTTON_B_SHORT || buttons == BUTTON_F_SHORT) {
    // UP is "+" unless "Swap + - keys" is on, as on the temperature screen
    hs02StepSetTemperature((buttons == BUTTON_B_SHORT) != (getSettingValue(SettingsOptions::ReverseButtonTempChangeEnabled) != 0), false);
    return OperatingMode::HomeScreen;
  }""",
        """  if (buttons == BUTTON_B_SHORT || buttons == BUTTON_F_SHORT) {
    ignisHomePendingOkAt = 0;
    // UP is "+" unless "Swap + - keys" is on, as on the temperature screen
    hs02StepSetTemperature((buttons == BUTTON_B_SHORT) != (getSettingValue(SettingsOptions::ReverseButtonTempChangeEnabled) != 0), false);
    return OperatingMode::HomeScreen;
  }""",
        "ignisHomePendingOkAt = 0;\n    // UP is",
    )
    replace_once(
        hs,
        """  if (buttons == BUTTON_OK_LONG) { // OK held: settings menu
    hs02SaveSetTemperatureIfDue(true);
    hs02MenuWaitForRelease = true; // the button is still down when the menu takes over
    cxt->transitionMode    = TransitionAnimation::None;
    return OperatingMode::SettingsMenu;
  }
  if (buttons != BUTTON_NONE) {
    hs02SaveSetTemperatureIfDue(true); // about to leave for soldering
  }""",
        """  ignisKeysLocked = false;
  if (buttons == BUTTON_OK_SHORT) {
    if (ignisFaultLatched) {
      ignisTryClearFault();
      ignisPlaySound(IGNIS_SFX_CLICK);
      return OperatingMode::HomeScreen;
    }
    if (ignisWaitOkActive) {
      ignisWaitOkActive = false;
      ignisPlaySound(IGNIS_SFX_CLICK);
      return OperatingMode::HomeScreen;
    }
    if (ignisHomePendingOkAt != 0) {
      ignisHomePendingOkAt = 0;
      ignisCyclePreset();
    } else {
      ignisHomePendingOkAt = xTaskGetTickCount() + TICKS_SECOND / 5;
    }
    return OperatingMode::HomeScreen;
  }
  if (buttons == BUTTON_OK_LONG) { // OK held: settings menu (immediate)
    ignisHomePendingOkAt = 0;
    hs02SaveSetTemperatureIfDue(true);
    hs02MenuWaitForRelease = true; // the button is still down when the menu takes over
    ignisPlaySound(IGNIS_SFX_CLICK);
    cxt->transitionMode    = TransitionAnimation::None;
    return OperatingMode::SettingsMenu;
  }
  if (buttons != BUTTON_NONE) {
    ignisHomePendingOkAt = 0;
    hs02SaveSetTemperatureIfDue(true);
  } else if (ignisHomePendingOkAt != 0 && (int32_t)(xTaskGetTickCount() - ignisHomePendingOkAt) >= 0) {
    ignisHomePendingOkAt = 0;
    if (!ignisFaultLatched && !ignisWaitOkActive && !isTipDisconnected()) {
      hs02SaveSetTemperatureIfDue(true);
      ignisPlaySound(IGNIS_SFX_START);
      cxt->transitionMode = TransitionAnimation::None;
      return OperatingMode::Soldering;
    }
  }""",
        "ignisTryClearFault();",
    )


def patch_soldering(fw_root: pathlib.Path) -> None:
    sol = fw_root / "source/Core/Threads/UI/logic/Soldering.cpp"

    replace_once(
        sol,
        '#include "ui_drawing.hpp"',
        '#include "ui_drawing.hpp"\n#if defined(MODEL_HS02) && defined(HS02_THEME_CARD)\n#include "IgnisUI.hpp"\n#endif',
        '#include "IgnisUI.hpp"',
    )
    replace_once(
        sol,
        """void hs02StepSetTemperature(bool up, bool large); // HomeScreen.cpp
void hs02SaveSetTemperatureIfDue(bool now); // HomeScreen.cpp""",
        """void hs02StepSetTemperature(bool up, bool large); // HomeScreen.cpp
void hs02SaveSetTemperatureIfDue(bool now); // HomeScreen.cpp
static TickType_t ignisSolderPendingOkAt = 0;""",
        "ignisSolderPendingOkAt",
    )
    replace_once(
        sol,
        """OperatingMode handleSolderingButtons(const ButtonState buttons, guiContext *cxt) {
  if (cxt->scratch_state.state1 >= 2) {""",
        """OperatingMode handleSolderingButtons(const ButtonState buttons, guiContext *cxt) {
#if defined(MODEL_HS02) && defined(HS02_THEME_CARD)
  if (ignisCheckSafetyFault()) {
    ignisKeysLocked = false;
    hs02SaveSetTemperatureIfDue(true);
    cxt->transitionMode = TransitionAnimation::None;
    return OperatingMode::HomeScreen;
  }
  ignisKeysLocked = (cxt->scratch_state.state1 >= 2);
#endif
  if (cxt->scratch_state.state1 >= 2) {""",
        "ignisCheckSafetyFault()",
    )
    replace_once(
        sol,
        """  if (cxt->scratch_state.state1 >= 2) {
    // Buttons are currently locked
    if (buttons == BUTTON_BOTH_LONG) {
      if (cxt->scratch_state.state1 == 3) {
        // Unlocking
        if (warnUser(translatedString(Tr->UnlockingKeysString), buttons)) {
          cxt->scratch_state.state1 = 1;
          cxt->scratch_state.state7 = 0;
        }
      } else {
        warnUser(translatedString(Tr->LockingKeysString), buttons);
      }
      return OperatingMode::Soldering;
    }
    if (cxt->scratch_state.state7 != 0) {
      // show locked until timer is up
      if (xTaskGetTickCount() >= cxt->scratch_state.state7) {
        cxt->scratch_state.state7 = 0;
      } else {
        warnUser(translatedString(Tr->WarningKeysLockedString), buttons);
        return OperatingMode::Soldering;
      }
    }""",
        """  if (cxt->scratch_state.state1 >= 2) {
    // Buttons are currently locked (IgnisOS v0.2: pure color plaque, no legacy mono warnUser)
    if (buttons == BUTTON_BOTH_LONG) {
      if (cxt->scratch_state.state1 == 3) {
        cxt->scratch_state.state1 = 1;
        cxt->scratch_state.state7 = 0;
#if defined(MODEL_HS02) && defined(HS02_THEME_CARD)
        ignisKeysLocked = false;
        ignisShowUnlockedOverlay();
        ignisPlaySound(IGNIS_SFX_START);
#endif
      }
      return OperatingMode::Soldering;
    }""",
        "ignisShowUnlockedOverlay();",
    )
    replace_once(
        sol,
        """    default: // Set timer for and display a lock warning
      cxt->scratch_state.state7 = xTaskGetTickCount() + TICKS_SECOND;
      warnUser(translatedString(Tr->WarningKeysLockedString), buttons);
      break;""",
        """    default: // Keep color LOCKED plaque visible, give subtle tactile cue instead of mono warnUser
      cxt->scratch_state.state7 = 0;
#if defined(MODEL_HS02) && defined(HS02_THEME_CARD)
      ignisPulseLed(60);
      ignisPlaySound(IGNIS_SFX_CLICK);
#endif
      break;""",
        "Keep color LOCKED plaque visible",
    )
    replace_once(
        sol,
        """  case BUTTON_BOTH_LONG:
    if (getSettingValue(SettingsOptions::LockingMode)) {
      if (cxt->scratch_state.state1 == 0) {
        if (warnUser(translatedString(Tr->LockingKeysString), buttons)) {
          cxt->scratch_state.state1 = 2;
        }
      } else {
        warnUser(translatedString(Tr->UnlockingKeysString), buttons);
      }
    }
    break;""",
        """  case BUTTON_BOTH_LONG:
    if (getSettingValue(SettingsOptions::LockingMode) && cxt->scratch_state.state1 == 0) {
      cxt->scratch_state.state1 = 2;
      ignisKeysLocked           = true;
      ignisPulseLed(90);
      ignisPlaySound(IGNIS_SFX_STOP);
    }
    break;""",
        "ignisKeysLocked           = true;",
    )
    replace_once(
        sol,
        """  case BUTTON_NONE:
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
    break;""",
        """  case BUTTON_NONE:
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
      ignisPlaySound(IGNIS_SFX_STOP);
      cxt->transitionMode = TransitionAnimation::None;
      return OperatingMode::HomeScreen;
    }
    break;
  case BUTTON_OK_SHORT:
    if (ignisSolderPendingOkAt != 0) {
      ignisSolderPendingOkAt = 0;
      ignisCyclePreset(); // keep heating while switching P1 -> P2 -> P3
    } else {
      ignisSolderPendingOkAt = xTaskGetTickCount() + TICKS_SECOND / 5;
    }
    break;
  case BUTTON_BOTH:
    ignisSolderPendingOkAt = 0;
    ignisKeysLocked        = false;
    hs02SaveSetTemperatureIfDue(true);
    ignisPlaySound(IGNIS_SFX_STOP);
    cxt->transitionMode = TransitionAnimation::None; // colour screen to colour screen: a hard cut
    return OperatingMode::HomeScreen;
  case BUTTON_OK_LONG:
    ignisSolderPendingOkAt = 0;
    if (getSettingValue(SettingsOptions::BoostTemp)) {
      if (!cxt->scratch_state.state2) ignisPlaySound(IGNIS_SFX_BOOST);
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
    break;""",
        "ignisStepPowerLimit((buttons",
    )
    replace_once(
        sol,
        """  // Update status
  int error = currentTempTargetDegC - TipThermoModel::getTipInC();""",
        """#if defined(MODEL_HS02) && defined(HS02_THEME_CARD)
  // IgnisOS v0.3: apply active C245 tip thermal offset (-30..+30 C) to PID target
  {
    int32_t adj = (int32_t)currentTempTargetDegC + (int32_t)ignisGetTipOffsetC();
    if (adj < MIN_TEMP_C) adj = MIN_TEMP_C;
    if (adj > MAX_TEMP_C) adj = MAX_TEMP_C;
    currentTempTargetDegC = (TemperatureType_t)adj;
  }
#endif
  // Update status
  int error = currentTempTargetDegC - TipThermoModel::getTipInC();""",
        "apply active C245 tip thermal offset",
    )
    replace_once(
        sol,
        """    if (!cxt->scratch_state.state5 || currentTempTargetDegC >= (TemperatureType_t)cxt->scratch_state.state6 + 20) {
      setBuzzer(true);
      cxt->scratch_state.state3 = xTaskGetTickCount() + TICKS_SECOND / 3;
      cxt->scratch_state.state5 = true;
      cxt->scratch_state.state6 = (uint16_t)currentTempTargetDegC;
    }""",
        """    if (!cxt->scratch_state.state5 || currentTempTargetDegC >= (TemperatureType_t)cxt->scratch_state.state6 + 20) {
      ignisPlaySound(IGNIS_SFX_TARGET);
      cxt->scratch_state.state3 = 0;
      cxt->scratch_state.state5 = true;
      cxt->scratch_state.state6 = (uint16_t)currentTempTargetDegC;
    }""",
        "ignisPlaySound(IGNIS_SFX_TARGET);",
    )
    replace_once(
        sol,
        """  if (cxt->scratch_state.state3 != 0 && xTaskGetTickCount() >= cxt->scratch_state.state3) {
    setBuzzer(false);
  }""",
        """  // IgnisOS v0.2: ignisUpdateBuzzer() handles note duration & silencing""",
        "ignisUpdateBuzzer() handles note duration",
    )


def patch_remove_games_from_menu(fw_root: pathlib.Path) -> None:
    sg = fw_root / "source/Core/Src/settingsGUI.cpp"
    old = """  /* HS-02 card theme: a falling-block game on the upright screen */
  {SETTINGS_DESC(SettingsItemIndex::BlockGame), setOpenBlocks, noOpDisplay, nullptr, SettingsOptions::SettingsOptionsLength, SettingsItemIndex::BlockGame, 7},
  /* HS-02 card theme: a first-person game */
  {SETTINGS_DESC(SettingsItemIndex::MazeGame), setOpenMaze, noOpDisplay, nullptr, SettingsOptions::SettingsOptionsLength, SettingsItemIndex::MazeGame, 7},"""
    new = """  /* IgnisOS v0.1: built-in BlockGame and MazeGame removed from menu */"""
    replace_once(sg, old, new, "IgnisOS v0.1: built-in BlockGame and MazeGame removed")


def patch_wasm_demo(fw_root: pathlib.Path) -> None:
    # 1. demo_host.cpp: real IgnisOS v0.1 boot splash on browser demo startup
    dh = fw_root / "tools/hs02-card-demo/demo_host.cpp"
    if dh.exists():
        replace_once(
            dh,
            """void showBootLogo(void) { // as Core/BSP/Fnirsi/BSP.cpp
#ifdef HS02_THEME_CARD
  return;
#endif""",
            """void showBootLogo(void) { // as Core/BSP/Fnirsi/BSP.cpp
#ifdef HS02_THEME_CARD
  extern void ignisDrawBootSplash(void);
  extern void ignisPlayBootJingle(void);
  ignisDrawBootSplash();
  LCD::refresh(true);
  vTaskDelay(TICKS_SECOND / 60);
  LCD::setBrightness(getSettingValue(SettingsOptions::DisplayBrightness));
  ignisPlayBootJingle();
  vTaskDelay(TICKS_SECOND * 11 / 10);
  return;
#endif""",
            "ignisPlayBootJingle();",
        )

        replace_once(
            dh,
            "void              hs02ApplyButtonLight(void) { state.buttonLight = (buttonLightOverride != 0xFF ? buttonLightOverride : getSettingValue(SettingsOptions::ButtonLight)) ? 1 : 0; }",
            "void              hs02ApplyButtonLight(void) { const uint16_t lv = buttonLightOverride != 0xFF ? buttonLightOverride : getSettingValue(SettingsOptions::ButtonLight); state.buttonLight = lv > 10 ? 10 : (uint8_t)lv; }",
            "state.buttonLight = lv > 10 ? 10",
        )

    # 2. page.html: full IgnisOS v0.2 rebrand + 3-language (EN / RU / UK) demo shell switcher
    pg = fw_root / "tools/hs02-card-demo/page.html"
    if not pg.exists():
        return

    replace_once(
        pg,
        "<title>HS-02A card theme demo</title>",
        "<title>IgnisOS v0.3 — HS-02A Firmware Demo</title>",
        "IgnisOS v0.3 — HS-02A Firmware Demo",
    )
    replace_once(
        pg,
        "--accent:#21c65a;",
        "--accent:#f59e0b;",
        "--accent:#f59e0b;",
    )
    replace_once(
        pg,
        "main { width:100%; max-width:540px; padding:36px 16px 44px; }",
        "main { width:100%; max-width:560px; padding:20px 16px 24px; }",
        "padding:20px 16px 24px",
    )
    replace_once(
        pg,
        "transition:transform .06s ease, box-shadow .15s ease, border-color .15s ease; }",
        "transition:transform .04s ease, border-color .06s ease; }",
        "transition:transform .04s ease",
    )
    replace_once(
        pg,
        ".key button.down { transform:translateY(2px); border-color:var(--accent); color:var(--accent); background:#12241a; }",
        ".key button.down { transform:translateY(2px); border-color:var(--accent); color:var(--accent); background:#2a1d09; }",
        "background:#2a1d09",
    )
    replace_once(
        pg,
        "const FRAME_MS = 40;",
        "const FRAME_MS = 25;",
        "const FRAME_MS = 25;",
    )
    replace_once(
        pg,
        "body.lit #kDown, body.lit #kUp { box-shadow:0 0 0 1px #5b6676, 0 0 16px -2px var(--glow); }",
        "#kDown, #kUp { box-shadow:0 0 0 calc(var(--lit, 0) * 1px) rgba(91,102,118,var(--lit, 0)), 0 0 calc(var(--lit, 0) * 18px) -2px rgba(232,241,255,calc(var(--lit, 0) * 0.95)); }",
        "--lit, 0",
    )
    replace_once(
        pg,
        "document.body.classList.toggle('lit', v.getUint8(s + 18) === 1);",
        "const bl = Math.min(10, v.getUint8(s + 18)); document.body.style.setProperty('--lit', (bl / 10).toFixed(2)); document.body.classList.toggle('lit', bl > 0);",
        "const bl = Math.min(10, v.getUint8(s + 18));",
    )
    replace_once(
        pg,
        "<h1>HS-02A card theme</h1>\n  <p class=\"sub\">The firmware's real screens and menus, running in your browser. Press the three buttons as you would on the iron; hold one for a long press.</p>",
        """<div style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap">
    <h1 style="margin:0">IgnisOS v0.3</h1>
    <div id="langBar" style="display:flex;gap:4px">
      <button type="button" data-lang="en" style="padding:4px 8px;font-size:11px;border-radius:6px;border:1px solid #334155;background:#0f172a;color:#cbd5e1;cursor:pointer">EN</button>
      <button type="button" data-lang="ru" style="padding:4px 8px;font-size:11px;border-radius:6px;border:1px solid #334155;background:#0f172a;color:#cbd5e1;cursor:pointer">RU</button>
      <button type="button" data-lang="uk" style="padding:4px 8px;font-size:11px;border-radius:6px;border:1px solid #334155;background:#0f172a;color:#cbd5e1;cursor:pointer">UK</button>
    </div>
  </div>
  <p class="sub" id="demoSub">Custom IronOS-based firmware for FNIRSI HS-02A by banoku — real C++ screens compiled to WebAssembly. Double-click OK for P1/P2/P3 presets, hold ▼/▲ for CH224 V (Ready) or ±5W limit (Heating), hold ▼+▲ 2s for Soft OFF.</p>""",
        'id="langBar"',
    )
    replace_once(
        pg,
        "  0:  ['<b>Press</b> cooler<br><b>Hold</b> cooler, fast', '<b>Press</b> hotter<br><b>Hold</b> hotter, fast', '<b>Press</b> start heating<br><b>Hold</b> settings'],\n"
        "  1:  ['<b>Press</b> cooler<br><b>Hold</b> cooler, fast', '<b>Press</b> hotter<br><b>Hold</b> hotter, fast', '<b>Press</b> stop heating<br><b>Hold</b> boost'],",
        "  0:  ['<b>Press</b> cooler<br><b>Hold</b> CH224 V · <b>▼+▲ 2s</b> off', '<b>Press</b> hotter<br><b>Hold</b> CH224 V · <b>▼+▲ 2s</b> off', '<b>Press</b> heat/wake · <b>×2</b> P1-P3<br><b>Hold</b> menu'],\n"
        "  1:  ['<b>Press</b> cooler<br><b>Hold</b> -5W limit', '<b>Press</b> hotter<br><b>Hold</b> +5W limit', '<b>Press</b> stop · <b>×2</b> P1-P3<br><b>Hold</b> boost'],",
        "<b>×2</b> P1-P3",
    )
    replace_once(
        pg,
        '<a href="https://github.com/coldjunction/IronOS-HS02A">Firmware and guide on GitHub</a>.',
        '<a href="https://github.com/utaocheshir/IgnisOS">IgnisOS v0.3 on GitHub</a> (based on IronOS / coldjunction).',
        "https://github.com/utaocheshir/IgnisOS",
    )
    replace_once(
        pg,
        "$('tRestart').addEventListener('click', restart);",
        """$('tRestart').addEventListener('click', restart);

// IgnisOS v0.2: 3-language switcher (EN / RU / UK) for the demo page shell
const I18N = {
  en: {
    sub: 'Custom IronOS-based firmware for FNIRSI HS-02A by banoku — real C++ screens compiled to WebAssembly. Double-click OK for P1/P2/P3 presets, hold ▼/▲ for CH224 V (Ready) or ±5W limit (Heating), hold ▼+▲ 2s for Soft OFF.',
    down: '▼ Down', up: '▲ Up',
    tipOff: 'Pull the tip out', tipOn: 'Put the tip back',
    move: 'Move the iron', sndOn: 'Sound on', sndOff: 'Sound off', restart: 'Unplug and replug',
    does: {
      0: ['<b>Press</b> cooler<br><b>Hold</b> CH224 V · <b>▼+▲ 2s</b> off', '<b>Press</b> hotter<br><b>Hold</b> CH224 V · <b>▼+▲ 2s</b> off', '<b>Press</b> heat/wake · <b>×2</b> P1-P3<br><b>Hold</b> menu'],
      1: ['<b>Press</b> cooler<br><b>Hold</b> -5W limit', '<b>Press</b> hotter<br><b>Hold</b> +5W limit', '<b>Press</b> stop · <b>×2</b> P1-P3<br><b>Hold</b> boost'],
      3: ['Wake', 'Wake', 'Wake'], 14: ['Wake', 'Wake', 'Wake'],
      4: ['Prev / less', 'Next / more', '<b>Press</b> open / save<br><b>Hold</b> back'],
      11: ['No', 'No', 'Yes'],
    },
  },
  ru: {
    sub: 'Кастомная прошивка для FNIRSI HS-02A от banoku — реальный C++ UI в WebAssembly. Двойной OK переключает пресеты P1/P2/P3, удержание ▼/▲ меняет CH224 V (Готов) или лимит ±5W (Нагрев), ▼+▲ 2с — выключение.',
    down: '▼ Вниз', up: '▲ Вверх',
    tipOff: 'Вынуть жало', tipOn: 'Вставить жало',
    move: 'Встряхнуть', sndOn: 'Звук вкл', sndOff: 'Звук выкл', restart: 'Перезагрузить',
    does: {
      0: ['<b>Нажатие</b> ниже<br><b>Удерж.</b> CH224 V · <b>▼+▲ 2с</b> выкл', '<b>Нажатие</b> выше<br><b>Удерж.</b> CH224 V · <b>▼+▲ 2с</b> выкл', '<b>Наж.</b> нагрев/пуск · <b>×2</b> P1-P3<br><b>Удерж.</b> меню'],
      1: ['<b>Нажатие</b> ниже<br><b>Удерж.</b> -5W лимит', '<b>Нажатие</b> выше<br><b>Удерж.</b> +5W лимит', '<b>Наж.</b> стоп · <b>×2</b> P1-P3<br><b>Удерж.</b> boost'],
      3: ['Разбудить', 'Разбудить', 'Разбудить'], 14: ['Разбудить', 'Разбудить', 'Разбудить'],
      4: ['Назад / меньше', 'Далее / больше', '<b>Наж.</b> откр. / сохр.<br><b>Удерж.</b> назад'],
      11: ['Нет', 'Нет', 'Да'],
    },
  },
  uk: {
    sub: 'Кастомна прошивка для FNIRSI HS-02A від banoku — реальний C++ UI у WebAssembly. Подвійний OK перемикає пресети P1/P2/P3, утримання ▼/▲ змінює CH224 V (Готово) або ліміт ±5W (Нагрів), ▼+▲ 2с — вимкнення.',
    down: '▼ Вниз', up: '▲ Вгору',
    tipOff: 'Вийняти жало', tipOn: 'Вставити жало',
    move: 'Струснути', sndOn: 'Звук увімк', sndOff: 'Звук вимк', restart: 'Перезавантажити',
    does: {
      0: ['<b>Натиск</b> нижче<br><b>Утрим.</b> CH224 V · <b>▼+▲ 2с</b> вимк', '<b>Натиск</b> вище<br><b>Утрим.</b> CH224 V · <b>▼+▲ 2с</b> вимк', '<b>Нат.</b> нагрів/пуск · <b>×2</b> P1-P3<br><b>Утрим.</b> меню'],
      1: ['<b>Натиск</b> нижче<br><b>Утрим.</b> -5W ліміт', '<b>Натиск</b> вище<br><b>Утрим.</b> +5W ліміт', '<b>Нат.</b> стоп · <b>×2</b> P1-P3<br><b>Утрим.</b> boost'],
      3: ['Розбудити', 'Розбудити', 'Розбудити'], 14: ['Розбудити', 'Розбудити', 'Розбудити'],
      4: ['Назад / менше', 'Далі / більше', '<b>Нат.</b> відкр. / збер.<br><b>Утрим.</b> назад'],
      11: ['Ні', 'Ні', 'Так'],
    },
  },
};
function applyDemoLang(code) {
  const L = I18N[code] || I18N.en;
  try { localStorage.setItem('ignis_demo_lang', code); } catch (_) {}
  Object.keys(L.does).forEach(k => { DOES[k] = L.does[k]; });
  if ($('demoSub')) $('demoSub').textContent = L.sub;
  $('kDown').textContent = L.down;
  $('kUp').textContent = L.up;
  $('tTip').textContent = tipOut ? L.tipOn : L.tipOff;
  $('tMove').textContent = L.move;
  $('tSound').textContent = soundOn ? L.sndOn : L.sndOff;
  $('tRestart').textContent = L.restart;
  const does = DOES[shownMode] ?? ['', '', ''];
  $('dDown').innerHTML = does[0]; $('dUp').innerHTML = does[1]; $('dOk').innerHTML = does[2];
  document.querySelectorAll('#langBar button').forEach(b => {
    const active = b.dataset.lang === code;
    b.style.borderColor = active ? '#f59e0b' : '#334155';
    b.style.color = active ? '#f59e0b' : '#cbd5e1';
  });
}
document.querySelectorAll('#langBar button').forEach(b => {
  b.addEventListener('click', () => applyDemoLang(b.dataset.lang));
});
$('tTip').addEventListener('click', () => {
  const code = (localStorage.getItem('ignis_demo_lang') || 'en');
  const L = I18N[code] || I18N.en;
  $('tTip').textContent = tipOut ? L.tipOn : L.tipOff;
});
$('tSound').addEventListener('click', () => {
  const code = (localStorage.getItem('ignis_demo_lang') || 'en');
  const L = I18N[code] || I18N.en;
  $('tSound').textContent = soundOn ? L.sndOn : L.sndOff;
});
applyDemoLang((() => { try { return localStorage.getItem('ignis_demo_lang') || 'en'; } catch (_) { return 'en'; } })());""",
        "const I18N =",
    )


def main() -> int:
    if len(sys.argv) != 2:
        print("Usage: apply_ignisos_patches.py <firmware-root>", file=sys.stderr)
        return 1

    fw_root = pathlib.Path(sys.argv[1]).resolve()
    print(f"Applying standalone IgnisOS v0.3 UI & patches to {fw_root} ...")
    ignis_cpp = copy_ignis_ui(fw_root)
    patch_wash_font(fw_root, ignis_cpp)
    patch_configuration(fw_root)
    patch_translation_en(fw_root)
    patch_settings_constants(fw_root)
    patch_gui_thread(fw_root)
    patch_draw_home_gauge(fw_root)
    patch_settings_menu(fw_root)
    patch_cjc(fw_root)
    patch_bsp(fw_root)
    patch_home_screen(fw_root)
    patch_soldering(fw_root)
    patch_remove_games_from_menu(fw_root)
    patch_wasm_demo(fw_root)
    print("All IgnisOS v0.3 patches applied successfully.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
