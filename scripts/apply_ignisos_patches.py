#!/usr/bin/env python3
"""
Apply real IgnisOS v0.1 C++ patches to a coldjunction/IronOS-HS02A (hs02a-custom) tree.
Fails loudly if any expected upstream anchor is missing so CI never silently ships stock firmware.

Applied patches:
1. Branding metadata (IgnisOS v0.1, banoku) in configuration.h
2. Extra glyph subset in Translations/wash_font.py for "IgnisOS v0.1", "by banoku", "P1/P2/P3"
3. Boot splash screen ("IgnisOS v0.1 / by banoku") in BSP.cpp + draw_home_gauge.cpp
4. Visible "v0.1" badge on Ready card + active preset label (P1/P2/P3) in draw_home_gauge.cpp
5. Double-click OK (OK×2) temperature presets P1=280 / P2=330 / P3=380 C in HomeScreen.cpp & Soldering.cpp
6. Remove built-in BlockGame & MazeGame entries from Settings menu (settingsGUI.cpp)
"""
import pathlib
import sys


def replace_once(path: pathlib.Path, old: str, new: str, marker: str) -> None:
    text = path.read_text(encoding="utf-8")
    if marker in text:
        print(f"  [skip] {path.name}: already patched ({marker})")
        return
    if old not in text:
        print(f"ERROR: Anchor not found in {path}:\n{old[:240]}", file=sys.stderr)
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
    new = 'BASE_CHARS = " 0123456789.DCVTPWms" "AGEILZz" "NORS" "H" "abgniksuvyO"  # IgnisOS v0.1 / by banoku / P1-P3'
    replace_once(wf, old, new, "abgniksuvyO")


def patch_draw_home_gauge(fw_root: pathlib.Path) -> None:
    dhg = fw_root / "source/Core/Threads/UI/drawing/color_160x80/draw_home_gauge.cpp"

    # 1. Add globals + boot splash + preset label helper right before cardPaletteFor / kCardReadyPalette
    old_anchor = "constexpr uint16_t kCardReadyPalette[4]  = {0x0042, 0xFFFF, 0x262B, 0x9D37}; // green"
    new_block = """constexpr uint16_t kCardReadyPalette[4]  = {0x0042, 0xFFFF, 0x262B, 0x9D37}; // green
constexpr uint16_t kIgnisBootPalette[4]  = {0x0042, 0xFFFF, 0xF4E1, 0x9D37}; // amber on dark

// IgnisOS v0.1 state shared with HomeScreen.cpp / Soldering.cpp
} // namespace
uint8_t    ignisPresetIdx        = 0;
TickType_t ignisPresetShownUntil = 0;
namespace {
static const char *ignisPresetLabel(void) {
  static const char *const kNames[3] = {"P1", "P2", "P3"};
  return kNames[ignisPresetIdx % 3];
}
static bool ignisPresetBannerActive(void) {
  return ignisPresetShownUntil != 0 && (int32_t)(xTaskGetTickCount() - ignisPresetShownUntil) < 0;
}"""
    replace_once(dhg, old_anchor, new_block, "ignisPresetShownUntil")

    # 2. Show preset label or READY + muted "v0.1" badge on idle card
    old_idle = "  drawCardFrame(Hs02WashFont::kLabels.ready);"
    new_idle = """  if (ignisPresetBannerActive()) {
    drawCardFrame(ignisPresetLabel());
  } else {
    drawCardFrame(Hs02WashFont::kLabels.ready);
    drawWashText("v0.1", 62, 10, kMuted);
  }"""
    replace_once(dhg, old_idle, new_idle, 'drawWashText("v0.1"')

    # 3. Show preset label on heating card when OK×2 was just pressed
    old_heat = '  drawCardFrame(boostModeOn ? Hs02WashFont::kLabels.boost : "HEATING");'
    new_heat = """  if (boostModeOn) {
    drawCardFrame(Hs02WashFont::kLabels.boost);
  } else if (ignisPresetBannerActive()) {
    drawCardFrame(ignisPresetLabel());
  } else {
    drawCardFrame("HEATING");
  }"""
    replace_once(dhg, old_heat, new_heat, 'drawCardFrame("HEATING");')

    # 4. Export ignisDrawBootSplash() at the end of the HS02_THEME_CARD block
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


def patch_bsp_boot_logo(fw_root: pathlib.Path) -> None:
    bsp = fw_root / "source/Core/BSP/Fnirsi/BSP.cpp"
    old = """void showBootLogo(void) {
#ifdef HS02_THEME_CARD
  // Card theme: no boot logo, go straight to the home screen. The backlight stays off here;
  // guiRenderLoop() turns it on once the first real frame is on the panel, so the panel's
  // power-on contents are never seen.
  return;
#endif"""
    new = """void showBootLogo(void) {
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
    replace_once(bsp, old, new, "ignisDrawBootSplash()")


def patch_home_screen(fw_root: pathlib.Path) -> None:
    hs = fw_root / "source/Core/Threads/UI/logic/HomeScreen.cpp"

    # 1. Add ignisCyclePreset() helper right after hs02SaveSetTemperatureIfDue
    old_save = """void hs02SaveSetTemperatureIfDue(bool now) {
  if (hs02SetTempSaveAt != 0 && (now || (int32_t)(xTaskGetTickCount() - hs02SetTempSaveAt) >= 0)) {
    hs02SetTempSaveAt = 0;
    saveSettings();
  }
}"""
    new_save = old_save + """
extern uint8_t    ignisPresetIdx;
extern TickType_t ignisPresetShownUntil;
static TickType_t ignisHomePendingOkAt = 0;
void ignisCyclePreset(void) {
  static const uint16_t kPresetsC[3] = {280, 330, 380};
  static const uint16_t kPresetsF[3] = {535, 625, 715};
  ignisPresetIdx = (uint8_t)((ignisPresetIdx + 1) % 3);
  const bool f   = getSettingValue(SettingsOptions::TemperatureInF) != 0;
  setSettingValue(SettingsOptions::SolderingTemp, f ? kPresetsF[ignisPresetIdx] : kPresetsC[ignisPresetIdx]);
  hs02SetTempSaveAt     = xTaskGetTickCount() + 2 * TICKS_SECOND;
  ignisPresetShownUntil = xTaskGetTickCount() + 14 * TICKS_100MS;
}"""
    replace_once(hs, old_save, new_save, "void ignisCyclePreset")

    # 2. Wire OK×2 double-click (250 ms) in Ready mode without delaying OK hold (Menu)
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
    replace_once(hs, old_bshort, new_bshort, "BUTTON_B_SHORT || buttons == BUTTON_F_SHORT) {\n    ignisHomePendingOkAt = 0;")

    old_ok = """  if (buttons == BUTTON_OK_LONG) { // OK held: settings menu
    hs02SaveSetTemperatureIfDue(true);
    hs02MenuWaitForRelease = true; // the button is still down when the menu takes over
    cxt->transitionMode    = TransitionAnimation::None;
    return OperatingMode::SettingsMenu;
  }
  if (buttons != BUTTON_NONE) {
    hs02SaveSetTemperatureIfDue(true); // about to leave for soldering
  }"""
    new_ok = """  if (buttons == BUTTON_OK_SHORT) {
    if (ignisHomePendingOkAt != 0) {
      ignisHomePendingOkAt = 0;
      ignisCyclePreset();
    } else {
      ignisHomePendingOkAt = xTaskGetTickCount() + TICKS_SECOND / 4;
    }
    return OperatingMode::HomeScreen;
  }
  if (buttons == BUTTON_OK_LONG) { // OK held: settings menu (immediate, cancels pending single-OK)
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
    replace_once(hs, old_ok, new_ok, "ignisHomePendingOkAt = 0;\n      ignisCyclePreset();")


def patch_soldering(fw_root: pathlib.Path) -> None:
    sol = fw_root / "source/Core/Threads/UI/logic/Soldering.cpp"

    old_hdr = """void hs02StepSetTemperature(bool up, bool large); // HomeScreen.cpp
void hs02SaveSetTemperatureIfDue(bool now); // HomeScreen.cpp"""
    new_hdr = old_hdr + """
void ignisCyclePreset(void); // HomeScreen.cpp
static TickType_t ignisSolderPendingOkAt = 0;"""
    replace_once(sol, old_hdr, new_hdr, "ignisSolderPendingOkAt")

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
    break;"""
    replace_once(sol, old_switch + """
  case BUTTON_B_SHORT:
  case BUTTON_F_SHORT:
    // UP is "+" unless "Swap + - keys" is on
    hs02StepSetTemperature((buttons == BUTTON_B_SHORT) != (getSettingValue(SettingsOptions::ReverseButtonTempChangeEnabled) != 0), false);
    break;""", new_switch, "ignisCyclePreset(); // keep heating")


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
    patch_draw_home_gauge(fw_root)
    patch_bsp_boot_logo(fw_root)
    patch_home_screen(fw_root)
    patch_soldering(fw_root)
    patch_remove_games_from_menu(fw_root)
    print("All IgnisOS v0.1 patches applied successfully.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
