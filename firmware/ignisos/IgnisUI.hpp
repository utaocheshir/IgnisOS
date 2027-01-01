#pragma once

#include "Buttons.hpp"
#include "OperatingModes.h"
#include <stdint.h>

// ---------------------------------------------------------------------------
// IgnisOS v0.1 — Standalone UI & Control Layer for FNIRSI HS-02A
// Author: banoku  |  License: GPL-3.0
// Based on Ralim/IronOS & coldjunction/IronOS-HS02A (low-level BSP/PID/Flash)
// Sync: IgnisOS v0.1 standalone UI layer (EN/RU/UK, 4 themes, 5-category menu)
// ---------------------------------------------------------------------------

enum IgnisLang : uint8_t {
  IGNIS_LANG_EN = 0,
  IGNIS_LANG_RU = 1,
  IGNIS_LANG_UK = 2,
};

enum IgnisTheme : uint8_t {
  IGNIS_THEME_CLASSIC  = 0,
  IGNIS_THEME_AMBER    = 1,
  IGNIS_THEME_CYAN     = 2,
  IGNIS_THEME_CONTRAST = 3,
};

enum IgnisOverlay : uint8_t {
  IGNIS_OV_NONE    = 0,
  IGNIS_OV_VOLTAGE = 1,
  IGNIS_OV_POWER   = 2,
  IGNIS_OV_PRESET  = 3,
};

// Shared IgnisOS runtime state
extern uint8_t ignisPresetIdx;
extern bool    ignisKeysLocked;
extern bool    ignisFaultLatched;
extern bool    ignisWaitOkActive;

// Persistent settings helpers (mapped onto safe existing IronOS SettingsOptions slots)
uint8_t  ignisGetLang(void);
void     ignisSetLang(uint8_t lang);
uint8_t  ignisGetTheme(void);
void     ignisSetTheme(uint8_t theme);
uint16_t ignisGetPresetC(uint8_t idx);
void     ignisSetPresetC(uint8_t idx, uint16_t tempC);
uint8_t  ignisGetPdVoltage(void);
void     ignisSetPdVoltage(uint8_t volts);
uint8_t  ignisGetTipProfile(void);
int8_t   ignisGetTipOffsetC(void);
uint8_t  ignisGetOverheatLimitC(void);
bool     ignisIsContactAlarmOn(void);
bool     ignisIsAnimOn(void);
uint16_t ignisCalcSafeWatts(uint8_t volts, uint8_t tipIdx);
uint16_t ignisMenuAccent565(void);

// Transient modal overlays (centered cards over Ready / Heating)
void ignisShowVoltageOverlay(uint8_t volts, uint16_t autoWatts);
void ignisShowPowerOverlay(uint16_t watts);
void ignisShowPresetOverlay(uint8_t idx, uint16_t temp);

// Actions called from HomeScreen.cpp / Soldering.cpp
void ignisCyclePreset(void);
void ignisStepVoltage(bool up);
void ignisStepPowerLimit(bool up);
bool ignisCheckSafetyFault(void);
bool ignisTryClearFault(void);

// Screens & rendering
void          ignisDrawBootSplash(void);
void          ignisDrawIdleScreen(TemperatureType_t tipTemp);
void          ignisDrawSolderingScreen(bool boostModeOn);
void          ignisDrawSleepScreen(TemperatureType_t tipTemp);
void          ignisDrawAboutPage(void);
void          ignisPostRefreshOverlay(void);
OperatingMode ignisHandleSettingsMenu(const ButtonState buttons, guiContext *cxt);

// Hardware hooks implemented in BSP.cpp (no-op stubs in WASM demo)
#ifndef __wasm__
void ignisSetCh224Voltage(uint8_t volts);
void ignisFlashButtonLed(void);
#else
static inline void ignisSetCh224Voltage(uint8_t) {}
static inline void ignisFlashButtonLed(void) {}
#endif
