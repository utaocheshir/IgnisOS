#pragma once

#include "Buttons.hpp"
#include "OperatingModes.h"
#include <stdint.h>

// ---------------------------------------------------------------------------
// IgnisOS v0.3 — Standalone UI & Control Layer for FNIRSI HS-02A
// (Color LOCKED/UNLOCKED, calm LEDs, 8 themes, color CJC & Cal100uV wizards)
// Author: banoku  |  License: GPL-3.0
// Based on Ralim/IronOS & coldjunction/IronOS-HS02A (low-level BSP/PID/Flash)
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
  IGNIS_THEME_EMERALD  = 4,
  IGNIS_THEME_CRIMSON  = 5,
  IGNIS_THEME_VIOLET   = 6,
  IGNIS_THEME_SLATE    = 7,
};

enum IgnisOverlay : uint8_t {
  IGNIS_OV_NONE     = 0,
  IGNIS_OV_VOLTAGE  = 1,
  IGNIS_OV_POWER    = 2,
  IGNIS_OV_PRESET   = 3,
  IGNIS_OV_UNLOCKED = 4,
};

enum IgnisSound : uint8_t {
  IGNIS_SFX_NONE   = 0,
  IGNIS_SFX_CLICK  = 1,
  IGNIS_SFX_START  = 2,
  IGNIS_SFX_STOP   = 3,
  IGNIS_SFX_STEP   = 4,
  IGNIS_SFX_BOOST  = 5,
  IGNIS_SFX_TARGET = 6,
  IGNIS_SFX_FAULT  = 7,
  IGNIS_SFX_OFF    = 8,
};

// Shared IgnisOS runtime state
extern uint8_t ignisPresetIdx;
extern bool    ignisKeysLocked;
extern bool    ignisFaultLatched;
extern bool    ignisWaitOkActive;
extern bool    ignisSoftOffActive;

// Persistent settings helpers (mapped onto safe existing IronOS SettingsOptions slots)
uint8_t  ignisGetLang(void);
void     ignisSetLang(uint8_t lang);
uint8_t  ignisGetTheme(void);
void     ignisSetTheme(uint8_t theme);
uint16_t ignisGetPresetC(uint8_t idx);
void     ignisSetPresetC(uint8_t idx, uint16_t tempC);
uint8_t  ignisGetPdVoltage(void);
void     ignisSetPdVoltage(uint8_t volts);
uint8_t  ignisGetTipProfile(void); // 0=B, 1=C2, 2=I, 3=JS, 4=KU, 5=K
int8_t   ignisGetTipOffsetC(void);
int8_t   ignisGetTipOffsetFor(uint8_t tipIdx);
uint8_t  ignisGetOverheatLimitC(void);
bool     ignisIsContactAlarmOn(void);
bool     ignisIsLowVoltageAllowed(void);
bool     ignisIsAnimOn(void);
uint16_t ignisCalcSafeWatts(uint8_t volts);
uint16_t ignisMenuAccent565(void);

// Monophonic piezo sound cues (respects BuzzerEnabled)
void ignisPlaySound(IgnisSound sfx);
void ignisUpdateBuzzer(void);
void ignisPlayBootJingle(void);

// Calm, non-disco button lighting (LED1 PWM 0..10 + LED2 status)
void ignisPulseLed(uint16_t ms);
void ignisUpdateButtonLights(void);

// Transient modal overlays (centered cards over Ready / Heating)
void ignisShowVoltageOverlay(uint8_t volts, uint16_t autoWatts);
void ignisShowPowerOverlay(uint16_t watts);
void ignisShowPresetOverlay(uint8_t idx, uint16_t temp);
void ignisShowUnlockedOverlay(void);

// Actions called from HomeScreen.cpp / Soldering.cpp
void ignisCyclePreset(void);
void ignisStepVoltage(bool up);
void ignisStepPowerLimit(bool up);
bool ignisCheckSafetyFault(void);
bool ignisTryClearFault(void);
void ignisEnterSoftOff(void);
void ignisWakeFromSoftOff(void);
bool ignisIsSoftOffOrClosing(void);

// Screens & rendering
void          ignisDrawBootSplash(void);
void          ignisDrawIdleScreen(TemperatureType_t tipTemp);
void          ignisDrawSolderingScreen(bool boostModeOn);
void          ignisDrawSleepScreen(TemperatureType_t tipTemp);
void          ignisDrawAboutPage(void);
void          ignisPostRefreshOverlay(void);
OperatingMode ignisHandleSettingsMenu(const ButtonState buttons, guiContext *cxt);
OperatingMode ignisHandleCjcBoot(const ButtonState buttons, guiContext *cxt);

// Hardware hooks implemented in BSP.cpp (no-op stubs in WASM demo)
#ifndef __wasm__
void ignisSetCh224Voltage(uint8_t volts);
void ignisFlashButtonLed(void);
#else
static inline void ignisSetCh224Voltage(uint8_t) {}
static inline void ignisFlashButtonLed(void) {}
#endif
