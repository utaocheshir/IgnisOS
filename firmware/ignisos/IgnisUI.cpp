// IgnisOS v0.3 — Color UI, sound sequencer, calm LEDs, Soft OFF & Cal100uV
#include "IgnisUI.hpp"
#include "BSP.h"
#include "Display.hpp"
#include "Hs02CardDigits.hpp"
#include "Hs02WashFont.hpp"
#include "LCD.hpp"
#include "Settings.h"
#include "TipThermoModel.h"
#include "power.hpp"

#ifdef LCD_160x80
#ifdef HS02_THEME_CARD

// Forward declarations from upstream IronOS
extern bool hs02MenuWaitForRelease;
extern void hs02SaveSetTemperatureIfDue(bool now);
bool        hs02GetFactoryTipCal(uint32_t &a140, uint32_t &a240, uint32_t &a340);
void        setBuzzerTone(uint16_t hz); // BSP.cpp / demo_host.cpp
void        hs02OverrideButtonLight(uint8_t level);

// ---------------------------------------------------------------------------
// 1. Shared IgnisOS v0.3 runtime state (standalone UI engine, EN/RU/UK)
// ---------------------------------------------------------------------------
uint8_t ignisPresetIdx     = 0;
bool    ignisKeysLocked    = false;
bool    ignisFaultLatched  = false;
bool    ignisWaitOkActive  = false;
bool    ignisSoftOffActive = false;

static uint8_t    s_faultReason   = 0; // 1=overheat, 2=bad contact, 3=tip shorted
static bool       s_shuttingDown  = false;
static TickType_t s_shutdownStart = 0;

static IgnisOverlay s_overlay        = IGNIS_OV_NONE;
static TickType_t   s_overlayUntil   = 0;
static uint8_t      s_ovVoltage      = 20;
static uint16_t     s_ovWatts        = 100;
static uint8_t      s_ovPresetIdx    = 0;
static uint16_t     s_ovPresetTemp   = 280;
static uint32_t     s_peakX10W       = 0;
static bool         s_lastWasMenuTop = false;
static bool         s_lastHadBar     = false;
static uint8_t      s_lastBarFill    = 0;
static uint8_t      s_lastPeakX      = 0;
static bool         s_lastHasPeak    = false;

// Menu state machine
enum IgnisMenuSub : uint8_t {
  MENU_CATEGORIES   = 0,
  MENU_ITEMS        = 1,
  MENU_ABOUT        = 2,
  MENU_RESET        = 3,
  MENU_CAL100_ASK   = 4,
  MENU_CAL100_RUN   = 5,
  MENU_CAL100_DONE  = 6,
  MENU_CJC_ASK      = 7,
  MENU_CJC_WARM     = 8,
  MENU_CJC_RUN      = 9,
  MENU_CJC_DONE     = 10,
  MENU_CJC_FAIL     = 11,
};

static IgnisMenuSub s_menuSub    = MENU_CATEGORIES;
static uint8_t      s_catIdx     = 0;
static uint8_t      s_itemIdx    = 0;
static bool         s_editing    = false;
static uint8_t      s_menuReady  = 0; // tracks menu entry edge
static uint8_t      s_calCount   = 0;
static uint32_t     s_calSum     = 0;
static TickType_t   s_calNextAt  = 0;
static uint32_t     s_calReading = 0;
static bool         s_calOk      = false;
static uint8_t      s_cjcFailWhy = 0; // 1 = no tip, 2 = tip too hot
static bool         s_cjcBootOk  = false;
static uint8_t      s_cjcBootSt  = 0; // 0=check, 1=warm, 2=run, 3=done, 4=fail

// ---------------------------------------------------------------------------
// 2. Color Theme Palettes (exact RGB565 match to src/types/firmware.ts)
//    2bpp indices: 0 = Bg, 1 = Ink, 2 = Accent, 3 = Muted
// ---------------------------------------------------------------------------
constexpr uint8_t kBg = 0, kInk = 1, kAccent = 2, kMuted = 3;

struct IgnisPaletteSet {
  uint16_t ready[4];
  uint16_t heat[4];
  uint16_t hold[4];
  uint16_t boost[4];
  uint16_t sleep[4];
  uint16_t menu[4];
  uint16_t edit[4];
  uint16_t barStart;
  uint16_t barMid;
  uint16_t barEnd;
  uint16_t menuBorder;
};

static const IgnisPaletteSet kThemes[8] = {
    // 0: Classic (emerald ready, amber heat, orange boost, sky menu)
    {
        {0x08E2, 0xFFFF, 0x15D0, 0x63B1},
        {0x20A1, 0xFFFF, 0xF4E1, 0x7C12},
        {0x10E3, 0xFFFF, 0x15D0, 0x63B1},
        {0x2881, 0xFFFF, 0xFB82, 0x7C12},
        {0x08A4, 0xFFFF, 0x3DFF, 0x63B1},
        {0x0883, 0xFFFF, 0x3DFF, 0x63B1},
        {0x4100, 0xFFFF, 0xF4E1, 0xB44C},
        0x15D0,
        0xF4E1,
        0xEA28,
        0x320A,
    },
    // 1: Amber (warm obsidian gold)
    {
        {0x18A1, 0xFFFF, 0xDBA0, 0x8B8C},
        {0x28A1, 0xFFFF, 0xF4E1, 0x9C2D},
        {0x20C1, 0xFFFF, 0xFDE4, 0x9C2D},
        {0x3081, 0xFFFF, 0xFB90, 0x9C2D},
        {0x08A4, 0xFFFF, 0x3DFF, 0x6B92},
        {0x1081, 0xFFFF, 0xF4E1, 0x8B8C},
        {0x40C0, 0xFFFF, 0xFF08, 0xAD2F},
        0xDBA0,
        0xF4E1,
        0xF1EB,
        0x41A3,
    },
    // 2: Cyan (deep oceanic)
    {
        {0x08C4, 0xFFFF, 0x05BA, 0x5B92},
        {0x08E5, 0xFFFF, 0x3DFF, 0x5B92},
        {0x0904, 0xFFFF, 0x2EB7, 0x5B92},
        {0x2084, 0xFFFF, 0xF1EB, 0x7332},
        {0x0883, 0xFFFF, 0x2EB7, 0x5B92},
        {0x0883, 0xFFFF, 0x269D, 0x4B51},
        {0x126C, 0xFFFF, 0x675F, 0x6373},
        0x05BA,
        0x3DFF,
        0xF1EB,
        0x19CA,
    },
    // 3: Contrast (pure black, crisp white, bright yellow)
    {
        {0x0000, 0xFFFF, 0xFFFF, 0x9492},
        {0x0000, 0xFFFF, 0xFE62, 0xAD55},
        {0x0000, 0xFFFF, 0x4EF0, 0x9492},
        {0x1800, 0xFFFF, 0xF800, 0xAD55},
        {0x0000, 0xFFFF, 0x3DFF, 0x9492},
        {0x0000, 0xFFFF, 0xFFFF, 0x9492},
        {0x39E0, 0xFFFF, 0xFE62, 0xCEBC},
        0x4EF0,
        0xFE62,
        0xEA28,
        0xFFFF,
    },
    // 4: Emerald (deep forest green, neon mint & lime)
    {
        {0x0123, 0xFFFF, 0x3693, 0x64B0},
        {0x1123, 0xFFFF, 0xA726, 0x6C6F},
        {0x0143, 0xFFFF, 0x2EB7, 0x5C70},
        {0x18C1, 0xFFFF, 0xFE62, 0x8C2C},
        {0x00A2, 0xFFFF, 0x5F5A, 0x4BAE},
        {0x00C2, 0xFFFF, 0x3693, 0x542E},
        {0x0984, 0xFFFF, 0x6F36, 0x7532},
        0x3693,
        0xA726,
        0xFE62,
        0x234A,
    },
    // 5: Crimson (obsidian ruby & warm coral)
    {
        {0x1841, 0xFFFF, 0xFB90, 0x9B0D},
        {0x2061, 0xFFFF, 0xF1EB, 0x9B0D},
        {0x1862, 0xFFFF, 0xFD35, 0x932D},
        {0x2841, 0xFFFF, 0xEA28, 0xA32C},
        {0x1041, 0xFFFF, 0xFD5A, 0x7ACE},
        {0x1841, 0xFFFF, 0xF1EB, 0x8AED},
        {0x3883, 0xFFFF, 0xFD35, 0xB3B0},
        0xFB90,
        0xF1EB,
        0xF4E1,
        0x4124,
    },
    // 6: Violet (dark plum, electric lavender & magenta)
    {
        {0x1064, 0xFFFF, 0xC43F, 0x7B53},
        {0x1865, 0xFFFF, 0xEBDF, 0x8B54},
        {0x1065, 0xFFFF, 0xA45F, 0x7353},
        {0x2864, 0xFFFF, 0xF396, 0x9B31},
        {0x0843, 0xFFFF, 0x847F, 0x62D0},
        {0x1044, 0xFFFF, 0xC43F, 0x7312},
        {0x28A8, 0xFFFF, 0xEBDF, 0x9BD6},
        0xA45F,
        0xEBDF,
        0xF396,
        0x3149,
    },
    // 7: Slate (cool gunmetal, ice blue & silver)
    {
        {0x10A3, 0xFFFF, 0x963F, 0x7412},
        {0x10C4, 0xFFFF, 0xFE89, 0x7C11},
        {0x10C4, 0xFFFF, 0xCEBC, 0x6BF1},
        {0x18A3, 0xFFFF, 0xFD34, 0x8B8E},
        {0x0882, 0xFFFF, 0x9517, 0x5B2E},
        {0x08A3, 0xFFFF, 0xE75E, 0x6BD1},
        {0x2167, 0xFFFF, 0x963F, 0x8CD5},
        0x963F,
        0xCEBC,
        0xFE89,
        0x39E9,
    },
};

static const uint16_t kBootPalette[4]   = {0x0863, 0xFFFF, 0xF4E1, 0x7C12};
static const uint16_t kFaultPalette[4]  = {0x2041, 0xFFFF, 0xEA28, 0x9C92};
static const uint16_t kOvVoltPalette[4] = {0x08C4, 0xFFFF, 0x269D, 0x6B92};
static const uint16_t kOvPwrPalette[4]  = {0x20A1, 0xFFFF, 0xF4E1, 0x8B8C};
static const uint16_t kOvPrePalette[4]  = {0x08E3, 0xFFFF, 0x15D0, 0x63B1};

static inline const IgnisPaletteSet &curTheme(void) {
  const uint8_t t = ignisGetTheme();
  return kThemes[t < 8 ? t : 0];
}

// ---------------------------------------------------------------------------
// 3. Persistent Settings Helpers (mapped onto safe existing IronOS slots)
// ---------------------------------------------------------------------------
uint8_t ignisGetLang(void) {
  const uint16_t v = getSettingValue(SettingsOptions::ColourMenu);
  return v <= 2 ? (uint8_t)v : 0;
}
void ignisSetLang(uint8_t lang) { setSettingValue(SettingsOptions::ColourMenu, lang <= 2 ? lang : 0); }

uint8_t ignisGetTheme(void) {
  const uint16_t v = getSettingValue(SettingsOptions::ColourReady);
  return v <= 7 ? (uint8_t)v : 0;
}
void ignisSetTheme(uint8_t theme) { setSettingValue(SettingsOptions::ColourReady, theme <= 7 ? theme : 0); }

uint16_t ignisGetPresetC(uint8_t idx) {
  static const uint16_t kDef[3] = {280, 330, 380};
  const SettingsOptions opt     = idx == 0 ? SettingsOptions::ColourHeating : (idx == 1 ? SettingsOptions::ColourBoost : SettingsOptions::ColourSleep);
  const uint16_t        v       = getSettingValue(opt);
  return (v >= 100 && v <= 450) ? v : kDef[idx < 3 ? idx : 0];
}
void ignisSetPresetC(uint8_t idx, uint16_t tempC) {
  if (tempC < 100) tempC = 100;
  if (tempC > 450) tempC = 450;
  const SettingsOptions opt = idx == 0 ? SettingsOptions::ColourHeating : (idx == 1 ? SettingsOptions::ColourBoost : SettingsOptions::ColourSleep);
  setSettingValue(opt, tempC);
}

uint8_t ignisGetPdVoltage(void) {
  const uint16_t v = getSettingValue(SettingsOptions::QCIdealVoltage);
  if (v == 9 || v == 12 || v == 15 || v == 20) return (uint8_t)v;
  return 20;
}
void ignisSetPdVoltage(uint8_t volts) {
  if (volts != 9 && volts != 12 && volts != 15 && volts != 20) volts = 20;
  setSettingValue(SettingsOptions::QCIdealVoltage, volts);
}

uint8_t ignisGetTipProfile(void) {
  const uint16_t v = getSettingValue(SettingsOptions::SolderingTipType);
  return v < 6 ? (uint8_t)v : 1; // 0=B, 1=C2, 2=I, 3=JS, 4=KU, 5=K (default C2)
}

static SettingsOptions tipOffsetSlot(uint8_t tipIdx) {
  if (tipIdx < 2) return SettingsOptions::DetailedIDLE;       // B, C2
  if (tipIdx < 4) return SettingsOptions::DetailedSoldering;  // I, JS
  return SettingsOptions::CoolingTempBlink;                   // KU, K
}

int8_t ignisGetTipOffsetFor(uint8_t tipIdx) {
  if (tipIdx >= 6) tipIdx = 0;
  const uint16_t packed = getSettingValue(tipOffsetSlot(tipIdx));
  const uint8_t  raw    = (tipIdx & 1) ? (uint8_t)((packed >> 8) & 0xFF) : (uint8_t)(packed & 0xFF);
  if (raw == 0 || raw > 61) return 0;
  return (int8_t)((int16_t)raw - 31);
}

int8_t ignisGetTipOffsetC(void) { return ignisGetTipOffsetFor(ignisGetTipProfile()); }

static void ignisSetTipOffsetFor(uint8_t tipIdx, int8_t off) {
  if (tipIdx >= 6) tipIdx = 0;
  if (off < -30) off = -30;
  if (off > 30) off = 30;
  const SettingsOptions slot   = tipOffsetSlot(tipIdx);
  uint16_t              packed = getSettingValue(slot);
  const uint8_t         enc    = (uint8_t)(off + 31);
  if (tipIdx & 1) {
    packed = (uint16_t)((packed & 0x00FFU) | ((uint16_t)enc << 8));
  } else {
    packed = (uint16_t)((packed & 0xFF00U) | enc);
  }
  setSettingValue(slot, packed);
}

uint8_t ignisGetOverheatLimitC(void) {
  const uint16_t v = getSettingValue(SettingsOptions::HallEffectSleepTime);
  return (v >= 55 && v <= 85) ? (uint8_t)v : 70;
}

bool ignisIsContactAlarmOn(void) { return getSettingValue(SettingsOptions::HallEffectSensitivity) == 0; }
bool ignisIsLowVoltageAllowed(void) { return getSettingValue(SettingsOptions::LowVoltageAllowed) != 0; }
bool ignisIsAnimOn(void) { return getSettingValue(SettingsOptions::AnimationLoop) == 0; }

uint16_t ignisCalcSafeWatts(uint8_t volts) {
  // All standard C245 HS-02A tips share ~2.4 Ohm nominal resistance (scaled x10 to avoid float)
  constexpr uint16_t kNominalRx10 = 24;
  const uint32_t     resW         = ((uint32_t)volts * volts * 10U) / kNominalRx10;
  const uint32_t     pdA          = (volts == 20) ? 5U : 3U;
  const uint32_t     pdW          = (uint32_t)volts * pdA;
  uint32_t           out          = resW < pdW ? resW : pdW;
  if (out > 100) out = 100;
  if (out < 5) out = 5;
  return (uint16_t)out;
}

uint16_t ignisMenuAccent565(void) { return curTheme().menu[kAccent]; }

// ---------------------------------------------------------------------------
// 3b. Monophonic Piezo Sound Sequencer (non-blocking, works on HW & WASM)
// ---------------------------------------------------------------------------
struct IgnisNote {
  uint16_t hz;
  uint16_t ms;
};

static const IgnisNote kSeqBoot[]   = {{523, 75}, {659, 75}, {784, 75}, {1047, 130}, {0, 0}};
static const IgnisNote kSeqClick[]  = {{1047, 22}, {0, 0}};
static const IgnisNote kSeqStart[]  = {{659, 45}, {880, 65}, {0, 0}};
static const IgnisNote kSeqStop[]   = {{784, 45}, {523, 65}, {0, 0}};
static const IgnisNote kSeqStep[]   = {{1175, 38}, {0, 0}};
static const IgnisNote kSeqBoost[]  = {{988, 40}, {1319, 65}, {0, 0}};
static const IgnisNote kSeqTarget[] = {{880, 55}, {1175, 95}, {0, 0}};
static const IgnisNote kSeqFault[]  = {{440, 110}, {0, 40}, {880, 110}, {0, 40}, {440, 130}, {0, 0}};
static const IgnisNote kSeqOff[]    = {{784, 70}, {587, 70}, {392, 130}, {0, 0}};

enum IgnisLightState : uint8_t {
  IGNIS_LS_STEADY    = 0,
  IGNIS_LS_READY_HOT = 1,
  IGNIS_LS_HEATING   = 2,
  IGNIS_LS_SLEEP     = 3,
  IGNIS_LS_NOTIP     = 4,
  IGNIS_LS_FAULT     = 5,
};

static const IgnisNote *s_sfxSeq        = nullptr;
static uint8_t          s_sfxIdx        = 0;
static TickType_t       s_sfxNext       = 0;
static IgnisSound       s_sfxCurrent    = IGNIS_SFX_NONE;
static uint8_t          s_lightState    = IGNIS_LS_STEADY;
static TickType_t       s_ledPulseUntil = 0;

void ignisPulseLed(uint16_t ms) {
  if (ignisSoftOffActive || s_shuttingDown) return;
  s_ledPulseUntil = xTaskGetTickCount() + (TickType_t)((ms * TICKS_SECOND) / 1000U);
}

void ignisPlaySound(IgnisSound sfx) {
  if (sfx != IGNIS_SFX_OFF) {
    ignisPulseLed(sfx == IGNIS_SFX_CLICK ? 55 : 80);
  }
  if (!getSettingValue(SettingsOptions::BuzzerEnabled)) {
    s_sfxSeq     = nullptr;
    s_sfxCurrent = IGNIS_SFX_NONE;
    setBuzzerTone(0);
    return;
  }
  switch (sfx) {
  case IGNIS_SFX_CLICK: s_sfxSeq = kSeqClick; break;
  case IGNIS_SFX_START: s_sfxSeq = kSeqStart; break;
  case IGNIS_SFX_STOP: s_sfxSeq = kSeqStop; break;
  case IGNIS_SFX_STEP: s_sfxSeq = kSeqStep; break;
  case IGNIS_SFX_BOOST: s_sfxSeq = kSeqBoost; break;
  case IGNIS_SFX_TARGET: s_sfxSeq = kSeqTarget; break;
  case IGNIS_SFX_FAULT: s_sfxSeq = kSeqFault; break;
  case IGNIS_SFX_OFF: s_sfxSeq = kSeqOff; break;
  default: return;
  }
  s_sfxCurrent = sfx;
  s_sfxIdx     = 0;
  s_sfxNext    = xTaskGetTickCount() + (TickType_t)((s_sfxSeq[0].ms * TICKS_SECOND) / 1000U);
  setBuzzerTone(s_sfxSeq[0].hz);
}

void ignisUpdateBuzzer(void) {
  if (!s_sfxSeq) return;
  if (!getSettingValue(SettingsOptions::BuzzerEnabled)) {
    s_sfxSeq     = nullptr;
    s_sfxCurrent = IGNIS_SFX_NONE;
    setBuzzerTone(0);
    return;
  }
  const TickType_t now = xTaskGetTickCount();
  if ((int32_t)(now - s_sfxNext) < 0) return;
  s_sfxIdx++;
  if (s_sfxSeq[s_sfxIdx].hz == 0 && s_sfxSeq[s_sfxIdx].ms == 0) {
    s_sfxSeq     = nullptr;
    s_sfxCurrent = IGNIS_SFX_NONE;
    setBuzzerTone(0);
    return;
  }
  if (s_sfxSeq[s_sfxIdx].hz != 0 && s_sfxCurrent != IGNIS_SFX_OFF && s_sfxCurrent != IGNIS_SFX_FAULT) {
    ignisPulseLed(60);
  }
  setBuzzerTone(s_sfxSeq[s_sfxIdx].hz);
  s_sfxNext = now + (TickType_t)((s_sfxSeq[s_sfxIdx].ms * TICKS_SECOND) / 1000U);
}

void ignisPlayBootJingle(void) {
  static const uint8_t kBootRamp[4] = {3, 5, 8, 10};
  const bool           sndOn        = getSettingValue(SettingsOptions::BuzzerEnabled) != 0;
  const bool           animOn       = ignisIsAnimOn();
  if (!sndOn && !animOn) return;
  for (uint8_t i = 0; kSeqBoot[i].ms != 0; ++i) {
    if (sndOn) setBuzzerTone(kSeqBoot[i].hz);
    if (animOn && i < 4) {
      hs02OverrideButtonLight(kBootRamp[i]);
      setStatusLED((i & 1) == 0 ? LED_HOT : LED_OFF);
    }
    vTaskDelay((kSeqBoot[i].ms * TICKS_SECOND) / 1000U);
  }
  setBuzzerTone(0);
  setStatusLED(LED_OFF);
  hs02OverrideButtonLight(0xFF);
}

static uint8_t triWave(uint32_t ms, uint32_t period, uint8_t lo, uint8_t hi) {
  if (hi <= lo || period < 2) return lo;
  const uint32_t half = period / 2;
  const uint32_t p    = ms % period;
  const uint32_t num  = (p < half) ? p : (period - p);
  return (uint8_t)(lo + (uint32_t)(hi - lo) * num / half);
}

void ignisUpdateButtonLights(void) {
  if (ignisSoftOffActive) {
    hs02OverrideButtonLight(0);
    setStatusLED(LED_OFF);
    return;
  }
  const uint16_t rawBase = getSettingValue(SettingsOptions::ButtonLight);
  const uint8_t  base    = rawBase > 10 ? 10 : (uint8_t)rawBase;
  const TickType_t now   = xTaskGetTickCount();

  if (s_shuttingDown) {
    const uint32_t elapsed = (uint32_t)((uint32_t)(now - s_shutdownStart) * 1000U / TICKS_SECOND);
    const uint8_t  fade    = elapsed >= 1300 ? 0 : (uint8_t)((uint32_t)base * (1300U - elapsed) / 1300U);
    hs02OverrideButtonLight(fade);
    if (elapsed >= 720) setStatusLED(LED_OFF);
    return;
  }

  uint8_t target = base;
  if (s_sfxSeq && s_sfxCurrent == IGNIS_SFX_FAULT) {
    target = (s_sfxSeq[s_sfxIdx].hz != 0) ? 10 : 1;
  } else if (s_ledPulseUntil != 0 && (int32_t)(now - s_ledPulseUntil) < 0) {
    target = (base >= 7) ? (uint8_t)(base - 4) : (uint8_t)((base + 5 > 10) ? 10 : base + 5);
  } else if (ignisIsAnimOn() && base > 0) {
    const uint32_t nowMs = (uint32_t)((uint64_t)now * 1000U / TICKS_SECOND);
    switch (s_lightState) {
    case IGNIS_LS_HEATING: {
      const uint8_t lo = (uint8_t)(base / 3 > 0 ? base / 3 : 1);
      target = triWave(nowMs, 1600, lo, base);
      break;
    }
    case IGNIS_LS_READY_HOT: {
      const uint8_t lo = (uint8_t)(base > 2 ? base - 2 : 1);
      target = triWave(nowMs, 2600, lo, base);
      break;
    }
    case IGNIS_LS_SLEEP:
      target = triWave(nowMs, 3200, 0, base < 3 ? base : 3);
      break;
    case IGNIS_LS_NOTIP:
      target = base < 3 ? base : 3;
      break;
    case IGNIS_LS_FAULT:
      target = triWave(nowMs, 900, 1, 10);
      break;
    default:
      target = base;
      break;
    }
  }
  hs02OverrideButtonLight(target);
}

// ---------------------------------------------------------------------------
// 4. Localized Strings (EN / RU / UK) — pure UTF-8 supported by Fusion Pixel
// ---------------------------------------------------------------------------
static inline const char *tr3(const char *en, const char *ru, const char *uk) {
  const uint8_t l = ignisGetLang();
  return l == 1 ? ru : (l == 2 ? uk : en);
}

static const char *tipShortName(uint8_t tipIdx) {
  static const char *const kTips[6] = {"B", "C2", "I", "JS", "KU", "K"};
  return kTips[tipIdx < 6 ? tipIdx : 1];
}

// ---------------------------------------------------------------------------
// 5. Tiny 2bpp Drawing Primitives (zero heap, zero float)
// ---------------------------------------------------------------------------
static uint8_t washAdv(uint16_t cp) {
  const int16_t idx = Hs02WashFont::glyphIndex(cp);
  return idx < 0 ? 0 : Hs02WashFont::kAdvance[idx];
}

static uint8_t washLeft(uint16_t cp) {
  const int16_t idx = Hs02WashFont::glyphIndex(cp);
  if (idx < 0) return 0;
  for (uint8_t x = 0; x < Hs02WashFont::kGlyphWidth; ++x) {
    for (uint8_t s = 0; s < Hs02WashFont::kGlyphBytes / Hs02WashFont::kGlyphWidth; ++s) {
      if (Hs02WashFont::kGlyphs[idx][s * Hs02WashFont::kGlyphWidth + x]) return x;
    }
  }
  return 0;
}

static uint8_t measureText(const char *text) {
  uint8_t w = 0;
  while (text && *text) {
    w += washAdv(Hs02WashFont::nextCodepoint(text));
  }
  return w;
}

static uint8_t drawText(const char *text, int16_t x, uint8_t y, uint8_t color, uint8_t maxX = 158) {
  while (text && *text) {
    const uint16_t cp  = Hs02WashFont::nextCodepoint(text);
    const int16_t  idx = Hs02WashFont::glyphIndex(cp);
    const uint8_t  adv = washAdv(cp);
    if (x + adv > maxX) break;
    if (idx >= 0 && x >= 0) {
      Display::drawBitmapColor(Hs02WashFont::kGlyphs[idx], Hs02WashFont::kGlyphWidth, Hs02WashFont::kGlyphHeight, (uint8_t)(x - washLeft(cp)), y - Hs02WashFont::kTopPad, color);
    }
    x += adv;
  }
  return x < 0 ? 0 : (uint8_t)x;
}

static uint8_t drawTextClipped(const char *text, uint8_t x, uint8_t y, uint8_t maxW, uint8_t color) {
  return drawText(text, x, y, color, (uint8_t)(x + maxW));
}

static void drawCentered(const char *text, uint8_t y, uint8_t color) {
  const uint8_t w = measureText(text);
  const uint8_t x = w >= 156 ? 2 : (uint8_t)((160 - w) / 2);
  drawText(text, x, y, color, 158);
}

static void drawRight(const char *text, uint8_t rightX, uint8_t y, uint8_t color) {
  const uint8_t w = measureText(text);
  const uint8_t x = w >= rightX ? 2 : (uint8_t)(rightX - w);
  drawText(text, x, y, color, rightX + 2);
}

static uint8_t fmtUnsigned(uint32_t v, char *buf) {
  char    tmp[10];
  uint8_t n = 0;
  do {
    tmp[n++] = (char)('0' + (v % 10));
    v /= 10;
  } while (v && n < 10);
  for (uint8_t i = 0; i < n; ++i) buf[i] = tmp[n - 1 - i];
  buf[n] = '\0';
  return n;
}

static void drawRoundedFrame(uint8_t x, uint8_t y, uint8_t w, uint8_t h, uint8_t color) {
  Display::fillRectColor(x + 2, y, w - 4, 1, color);
  Display::fillRectColor(x + 2, y + h - 1, w - 4, 1, color);
  Display::fillRectColor(x, y + 2, 1, h - 4, color);
  Display::fillRectColor(x + w - 1, y + 2, 1, h - 4, color);
  Display::fillRectColor(x + 1, y + 1, 1, 1, color);
  Display::fillRectColor(x + w - 2, y + 1, 1, 1, color);
  Display::fillRectColor(x + 1, y + h - 2, 1, 1, color);
  Display::fillRectColor(x + w - 2, y + h - 2, 1, 1, color);
}

static void drawRoundedCard(uint8_t x, uint8_t y, uint8_t w, uint8_t h, uint8_t bg, uint8_t border) {
  Display::fillRectColor(x + 1, y + 1, w - 2, h - 2, bg);
  drawRoundedFrame(x, y, w, h, border);
}

static void drawLockIcon(uint8_t x, uint8_t y, uint8_t color) {
  Display::fillRectColor(x + 1, y, 4, 1, color);
  Display::fillRectColor(x, y + 1, 1, 2, color);
  Display::fillRectColor(x + 5, y + 1, 1, 2, color);
  Display::fillRectColor(x, y + 3, 6, 4, color);
}

static void drawBigTemp(TemperatureType_t temp, uint8_t x, uint8_t y, uint8_t color) {
  if (temp > 999) temp = 999;
  const uint8_t d[3] = {(uint8_t)(temp / 100 % 10), (uint8_t)(temp / 10 % 10), (uint8_t)(temp % 10)};
  bool          go   = false;
  for (uint8_t i = 0; i < 3; ++i) {
    if (i < 2 && !go && d[i] == 0) continue;
    go = true;
    Display::drawBitmapColor(Hs02CardDigits::kDigits[d[i]], Hs02CardDigits::kDigitWidth, Hs02CardDigits::kDigitHeight, x, y, color);
    x += Hs02CardDigits::kDigitWidth;
  }
  x += 2;
  Display::fillRectColor(x + 2, y, 3, 2, color);
  Display::fillRectColor(x + 2, y + 5, 3, 2, color);
  Display::fillRectColor(x, y + 2, 2, 3, color);
  Display::fillRectColor(x + 5, y + 2, 2, 3, color);
}

static void drawMedTemp(TemperatureType_t temp, uint8_t rightX, uint8_t y, uint8_t color) {
  if (temp > 999) temp = 999;
  const uint8_t d[3] = {(uint8_t)(temp / 100 % 10), (uint8_t)(temp / 10 % 10), (uint8_t)(temp % 10)};
  uint8_t       cnt  = temp >= 100 ? 3 : (temp >= 10 ? 2 : 1);
  uint8_t       x    = (uint8_t)(rightX - cnt * Hs02CardDigits::kMediumWidth - 5);
  bool          go   = false;
  for (uint8_t i = 0; i < 3; ++i) {
    if (i < 2 && !go && d[i] == 0) continue;
    go = true;
    Display::drawBitmapColor(Hs02CardDigits::kMediumDigits[d[i]], Hs02CardDigits::kMediumWidth, Hs02CardDigits::kMediumHeight, x, y, color);
    x += Hs02CardDigits::kMediumWidth;
  }
  Display::fillRectColor(x + 1, y, 2, 1, color);
  Display::fillRectColor(x + 1, y + 3, 2, 1, color);
  Display::fillRectColor(x, y + 1, 1, 2, color);
  Display::fillRectColor(x + 3, y + 1, 1, 2, color);
}

static void drawPowerBar(uint32_t x10Watt) {
  uint32_t limit = (uint32_t)getSettingValue(SettingsOptions::PowerLimit) * 10;
  if (limit == 0) limit = 1000;
  if (x10Watt == 0) {
    s_peakX10W = 0;
  } else if (x10Watt > s_peakX10W) {
    s_peakX10W = x10Watt;
  }
  if (s_peakX10W > limit) s_peakX10W = limit;
  if (x10Watt > limit) x10Watt = limit;

  constexpr uint8_t bx = 9, by = 63, bw = 104, bh = 8;
  Display::fillRectColor(bx, by, bw, bh, kMuted);
  Display::fillRectColor(bx + 1, by + 1, bw - 2, bh - 2, kBg);

  const uint8_t inner = bw - 2;
  const uint8_t fill  = (uint8_t)(x10Watt * inner / limit);
  if (fill) {
    Display::fillRectColor(bx + 1, by + 1, fill, bh - 2, kAccent);
  }
  s_lastHadBar  = true;
  s_lastBarFill = fill;
  s_lastHasPeak = (s_peakX10W >= 20);
  if (s_lastHasPeak) {
    uint8_t px = (uint8_t)(bx + 1 + (s_peakX10W * inner / limit));
    if (px >= bx + bw - 2) px = bx + bw - 3;
    s_lastPeakX = px;
    Display::fillRectColor(px, by + 1, 2, bh - 2, kInk);
  }
}

static void drawVoltageTop(void) {
  const uint32_t vx10 = getInputVoltageX10(getSettingValue(SettingsOptions::VoltageDiv), 0);
  char           buf[10];
  uint8_t        n = fmtUnsigned(vx10 / 10, buf);
  buf[n++]         = '.';
  buf[n++]         = (char)('0' + (vx10 % 10));
  buf[n++]         = 'V';
  buf[n]           = '\0';
  drawRight(buf, 152, 6, kInk);
}

static void drawWattsFooter(uint32_t x10Watt) {
  char    buf[10];
  uint8_t n = fmtUnsigned((x10Watt + 5) / 10, buf);
  buf[n++]  = 'W';
  buf[n]    = '\0';
  drawRight(buf, 152, 62, x10Watt > 0 ? kInk : kMuted);
}

static void drawRightColumn(TemperatureType_t target) {
  char hdr[16];
  const char *sLbl = tr3("SET", "ЦЕЛЬ", "ЦІЛЬ");
  const char *tip  = tipShortName(ignisGetTipProfile());
  uint8_t     i    = 0;
  for (; sLbl[i] && i < 8; ++i) hdr[i] = sLbl[i];
  hdr[i++] = ' ';
  for (uint8_t j = 0; tip[j] && i < 15; ++j) hdr[i++] = tip[j];
  hdr[i] = '\0';
  drawRight(hdr, 152, 19, kMuted);

  drawMedTemp(target, 152, 31, kAccent);

  uint16_t lim = getSettingValue(SettingsOptions::PowerLimit);
  if (lim == 0) lim = 100;
  char    mbuf[14];
  const char *mLbl = tr3("MAX ", "МАКС ", "МАКС ");
  uint8_t m = 0;
  for (; mLbl[m] && m < 8; ++m) mbuf[m] = mLbl[m];
  m += fmtUnsigned(lim, mbuf + m);
  mbuf[m++] = 'W';
  mbuf[m]   = '\0';
  drawRight(mbuf, 152, 52, kMuted);
}

static void drawHeaderFrame(const char *statusText, uint8_t accentColor) {
  drawRoundedFrame(1, 1, 158, 78, accentColor);
  Display::fillRectColor(6, 18, 148, 1, kMuted);
  drawText(statusText, 8, 6, accentColor, 110);
}

// ---------------------------------------------------------------------------
// 6. True RGB565 Post-Refresh Layer (5 colored 10x10 category icons + gradient bar)
// ---------------------------------------------------------------------------
static const uint16_t kCatIconColor[5] = {
    0xF4E1, // Power: Amber (#F59E0B)
    0x3DFF, // Safety: Sky (#38BDF8)
    0x269D, // Display: Cyan (#22D3EE)
    0x15D0, // Calibration: Emerald (#10B981)
    0xCEBC, // System: Slate (#CBD5E1)
};

// 10x10 1-bit pixel pictograms (row-major, bit 9 = leftmost pixel)
static const uint16_t kCatIconBits[5][10] = {
    // 0: Lightning bolt (Power)
    {0x030, 0x060, 0x0C0, 0x1FE, 0x3FC, 0x038, 0x070, 0x0E0, 0x180, 0x000},
    // 1: Shield (Safety)
    {0x1FE, 0x303, 0x219, 0x23C, 0x23C, 0x218, 0x110, 0x0E0, 0x040, 0x000},
    // 2: Mini screen (Display)
    {0x3FE, 0x202, 0x2DA, 0x2DA, 0x202, 0x3FE, 0x040, 0x040, 0x1F0, 0x000},
    // 3: Thermometer (Calibration)
    {0x060, 0x090, 0x09C, 0x090, 0x09C, 0x090, 0x1F8, 0x1F8, 0x0F0, 0x000},
    // 4: Info circle "i" (System)
    {0x0F0, 0x108, 0x264, 0x204, 0x264, 0x264, 0x264, 0x108, 0x0F0, 0x000},
};

static uint16_t blend565(uint16_t a, uint16_t b, uint8_t t, uint8_t maxT) {
  if (maxT == 0) return a;
  const uint16_t ar = (a >> 11) & 31, ag = (a >> 5) & 63, ab = a & 31;
  const uint16_t br = (b >> 11) & 31, bg = (b >> 5) & 63, bb = b & 31;
  const uint16_t r  = (uint16_t)(ar + ((int32_t)(br - ar) * t) / maxT);
  const uint16_t g  = (uint16_t)(ag + ((int32_t)(bg - ag) * t) / maxT);
  const uint16_t bl = (uint16_t)(ab + ((int32_t)(bb - ab) * t) / maxT);
  return (uint16_t)((r << 11) | (g << 5) | bl);
}

static void paintIcon565(uint8_t iconIdx, uint8_t ox, uint8_t oy, uint16_t col565) {
  if (iconIdx >= 5) return;
  for (uint8_t y = 0; y < 10; ++y) {
    const uint16_t row = kCatIconBits[iconIdx][y];
    uint8_t        x   = 0;
    while (x < 10) {
      if ((row >> (9 - x)) & 1) {
        uint8_t w = 1;
        while (x + w < 10 && ((row >> (9 - (x + w))) & 1)) w++;
        LCD::fillPanelRect((uint8_t)(ox + x), (uint8_t)(oy + y), w, 1, col565);
        x += w;
      } else {
        x++;
      }
    }
  }
}

void ignisPostRefreshOverlay(void) {
  const IgnisPaletteSet &th = curTheme();
  if (s_lastWasMenuTop) {
    s_lastWasMenuTop = false;
    // Draw the 3 visible category icons in true RGB565
    for (int8_t rel = -1; rel <= 1; ++rel) {
      const uint8_t idx = (uint8_t)((s_catIdx + 5 + rel) % 5);
      const uint8_t ry  = (uint8_t)(21 + (rel + 1) * 15);
      uint16_t      col = kCatIconColor[idx];
      if (rel != 0) col = blend565(th.menu[kBg], col, 1, 2); // dimmed neighbor icon
      paintIcon565(idx, 9, ry + 2, col);
    }
  }
  if (s_lastHadBar) {
    s_lastHadBar = false;
    if (s_lastBarFill > 0) {
      constexpr uint8_t bx = 10, by = 64, bh = 6, maxW = 102;
      for (uint8_t x = 0; x < s_lastBarFill; x += 4) {
        const uint8_t seg = (x + 4 <= s_lastBarFill) ? 4 : (uint8_t)(s_lastBarFill - x);
        uint16_t      c;
        if (x < (maxW * 2 / 3)) {
          c = blend565(th.barStart, th.barMid, x, (uint8_t)(maxW * 2 / 3));
        } else {
          c = blend565(th.barMid, th.barEnd, (uint8_t)(x - (maxW * 2 / 3)), (uint8_t)(maxW / 3));
        }
        LCD::fillPanelRect((uint8_t)(bx + x), by, seg, bh, c);
      }
      if (s_lastHasPeak) {
        LCD::fillPanelRect(s_lastPeakX, by, 2, bh, 0xFFFF);
      }
    }
  }
}

// ---------------------------------------------------------------------------
// 7. Transient Modal Overlays & Actions
// ---------------------------------------------------------------------------
static bool overlayActive(void) {
  if (s_overlay == IGNIS_OV_NONE) return false;
  if ((int32_t)(xTaskGetTickCount() - s_overlayUntil) >= 0) {
    s_overlay = IGNIS_OV_NONE;
    return false;
  }
  return true;
}

void ignisShowVoltageOverlay(uint8_t volts, uint16_t autoWatts) {
  s_overlay      = IGNIS_OV_VOLTAGE;
  s_ovVoltage    = volts;
  s_ovWatts      = autoWatts;
  s_overlayUntil = xTaskGetTickCount() + (TICKS_SECOND * 16 / 10);
}

void ignisShowPowerOverlay(uint16_t watts) {
  s_overlay      = IGNIS_OV_POWER;
  s_ovWatts      = watts;
  s_overlayUntil = xTaskGetTickCount() + (TICKS_SECOND * 14 / 10);
}

void ignisShowPresetOverlay(uint8_t idx, uint16_t temp) {
  s_overlay      = IGNIS_OV_PRESET;
  s_ovPresetIdx  = idx;
  s_ovPresetTemp = temp;
  s_overlayUntil = xTaskGetTickCount() + (TICKS_SECOND * 14 / 10);
}

void ignisShowUnlockedOverlay(void) {
  s_overlay      = IGNIS_OV_UNLOCKED;
  s_overlayUntil = xTaskGetTickCount() + TICKS_SECOND;
}

static void drawActiveOverlay(void) {
  if (!overlayActive()) return;
  char buf[24];
  if (s_overlay == IGNIS_OV_VOLTAGE) {
    Display::setColorPalette(kOvVoltPalette);
    drawRoundedCard(16, 16, 128, 48, kBg, kAccent);
    drawCentered(tr3("CH224 TRIGGER", "ТРИГГЕР CH224", "ТРИГЕР CH224"), 21, kAccent);
    uint8_t n = fmtUnsigned(s_ovVoltage, buf);
    buf[n++]  = ' ';
    buf[n++]  = 'V';
    buf[n]    = '\0';
    drawCentered(buf, 36, kInk);
    const char *lbl = tr3("Limit: ", "Лимит: ", "Ліміт: ");
    uint8_t     k   = 0;
    for (; lbl[k]; ++k) buf[k] = lbl[k];
    k += fmtUnsigned(s_ovWatts, buf + k);
    buf[k++] = 'W';
    buf[k]   = '\0';
    drawCentered(buf, 50, kMuted);
  } else if (s_overlay == IGNIS_OV_POWER) {
    Display::setColorPalette(kOvPwrPalette);
    drawRoundedCard(16, 16, 128, 48, kBg, kAccent);
    drawCentered(tr3("POWER LIMIT", "ЛИМИТ МОЩН.", "ЛІМІТ ПОТУЖ."), 21, kAccent);
    uint8_t n = fmtUnsigned(s_ovWatts, buf);
    buf[n++]  = 'W';
    buf[n++]  = ' ';
    buf[n++]  = '(';
    n += fmtUnsigned(s_ovWatts, buf + n);
    buf[n++] = '%';
    buf[n++] = ')';
    buf[n]   = '\0';
    drawCentered(buf, 38, kInk);
    drawCentered("< / >", 51, kMuted);
  } else if (s_overlay == IGNIS_OV_PRESET) {
    Display::setColorPalette(kOvPrePalette);
    drawRoundedCard(22, 18, 116, 44, kBg, kAccent);
    const char *lbl = tr3("PRESET P", "ПРЕСЕТ P", "ПРЕСЕТ P");
    uint8_t     k   = 0;
    for (; lbl[k]; ++k) buf[k] = lbl[k];
    buf[k++] = (char)('1' + (s_ovPresetIdx % 3));
    buf[k]   = '\0';
    drawCentered(buf, 24, kAccent);
    uint8_t n = fmtUnsigned(s_ovPresetTemp, buf);
    buf[n++]  = '\xC2';
    buf[n++]  = '\xB0';
    buf[n++]  = getSettingValue(SettingsOptions::TemperatureInF) ? 'F' : 'C';
    buf[n]    = '\0';
    drawCentered(buf, 41, kInk);
  } else if (s_overlay == IGNIS_OV_UNLOCKED) {
    Display::setColorPalette(curTheme().ready);
    drawRoundedCard(22, 24, 116, 32, kBg, kAccent);
    drawCentered(tr3("UNLOCKED", "РАЗБЛОК.", "РОЗБЛОК."), 35, kInk);
  }
}

void ignisCyclePreset(void) {
  ignisPresetIdx   = (uint8_t)((ignisPresetIdx + 1) % 3);
  const uint16_t c = ignisGetPresetC(ignisPresetIdx);
  const bool     f = getSettingValue(SettingsOptions::TemperatureInF) != 0;
  const uint16_t t = f ? TipThermoModel::convertCtoF(c) : c;
  setSettingValue(SettingsOptions::SolderingTemp, t);
  ignisShowPresetOverlay(ignisPresetIdx, t);
  ignisPulseLed(80);
  ignisPlaySound(IGNIS_SFX_STEP);
  saveSettings();
}

void ignisStepVoltage(bool up) {
  static const uint8_t kVolts[4] = {9, 12, 15, 20};
  const uint8_t        cur       = ignisGetPdVoltage();
  uint8_t              idx       = 3;
  for (uint8_t i = 0; i < 4; ++i) {
    if (kVolts[i] == cur) idx = i;
  }
  idx = up ? (uint8_t)((idx + 1) % 4) : (uint8_t)((idx + 3) % 4);
  const uint8_t  v     = kVolts[idx];
  const uint16_t autoW = ignisCalcSafeWatts(v);
  ignisSetPdVoltage(v);
  ignisSetCh224Voltage(v);
  setSettingValue(SettingsOptions::PowerLimit, autoW);
  ignisShowVoltageOverlay(v, autoW);
  ignisPulseLed(80);
  ignisPlaySound(IGNIS_SFX_STEP);
  saveSettings();
}

void ignisStepPowerLimit(bool up) {
  int16_t cur  = (int16_t)getSettingValue(SettingsOptions::PowerLimit);
  if (cur <= 0) cur = 100;
  int16_t next = cur + (up ? 5 : -5);
  if (next < 5) next = 5;
  if (next > 100) next = 100;
  setSettingValue(SettingsOptions::PowerLimit, (uint16_t)next);
  ignisShowPowerOverlay((uint16_t)next);
  ignisPulseLed(80);
  ignisPlaySound(IGNIS_SFX_STEP);
}

bool ignisCheckSafetyFault(void) {
  const uint16_t mcuC = getHandleTemperature(0) / 10;
  const uint8_t  limC = ignisGetOverheatLimitC();
  uint8_t        why  = 0;
  if (isTipShorted()) {
    why = 3;
  } else if (getTipResistanceX10() >= 50) {
    why = 2;
  } else if (mcuC >= limC) {
    why = 1;
  }
  if (why != 0) {
    setTipPWM(0, false);
    if (!ignisFaultLatched) {
      ignisPlaySound(IGNIS_SFX_FAULT);
    }
    s_faultReason     = why;
    ignisFaultLatched = true;
    return true;
  }
  return ignisFaultLatched;
}

bool ignisTryClearFault(void) {
  if (!ignisFaultLatched) return true;
  const uint16_t mcuC = getHandleTemperature(0) / 10;
  const uint8_t  limC = ignisGetOverheatLimitC();
  if (isTipShorted() || getTipResistanceX10() >= 45 || mcuC + 5 > limC) return false;
  ignisFaultLatched = false;
  s_faultReason     = 0;
  return true;
}

// ---------------------------------------------------------------------------
// 8. All Main Screens (matching src/components/IronCanvasScreen.tsx)
// ---------------------------------------------------------------------------
void ignisDrawBootSplash(void) {
  Display::setColorMode(true);
  Display::setColorPalette(kBootPalette);
  Display::clearScreenColor();
  drawRoundedFrame(2, 2, 156, 76, kAccent);
  // C245 cartridge + glowing amber tip
  Display::fillRectColor(14, 21, 9, 8, kMuted);
  Display::fillRectColor(23, 23, 18, 4, kInk);
  Display::fillRectColor(41, 23, 5, 4, kAccent);
  Display::fillRectColor(46, 24, 3, 2, kAccent);
  drawText("IgnisOS", 56, 15, kInk, 152);
  drawText("v0.3 - banoku", 56, 30, kAccent, 152);
  Display::fillRectColor(16, 49, 128, 6, kMuted);
  Display::fillRectColor(17, 50, 126, 4, kBg);
  Display::fillRectColor(17, 50, 98, 4, kAccent);
  char    sub[28];
  uint8_t k = 0;
  const char *p = "CH224: ";
  for (; p[k]; ++k) sub[k] = p[k];
  k += fmtUnsigned(ignisGetPdVoltage(), sub + k);
  const char *t = "V - C245 ";
  for (uint8_t j = 0; t[j]; ++j) sub[k++] = t[j];
  const char *tn = tipShortName(ignisGetTipProfile());
  for (uint8_t j = 0; tn[j]; ++j) sub[k++] = tn[j];
  sub[k] = '\0';
  drawCentered(sub, 61, kMuted);
}

static void drawNoTipScreen(void) {
  Display::setColorPalette(kFaultPalette);
  drawHeaderFrame(tr3("NO TIP", "НЕТ ЖАЛА", "НЕМА ЖАЛА"), kAccent);
  drawVoltageTop();

  const uint32_t t   = ignisIsAnimOn() ? (xTaskGetTickCount() % (TICKS_SECOND * 8 / 5)) : 0;
  const uint8_t  gap = (t < TICKS_SECOND) ? (uint8_t)(18 - 18 * t / TICKS_SECOND) : 0;
  Display::fillRectColor(22, 34, 42, 14, kMuted);
  Display::fillRectColor(60, 36, 4, 10, kAccent);
  const uint8_t x = (uint8_t)(72 + gap);
  Display::fillRectColor(x, 38, 38, 6, kInk);
  Display::fillRectColor(x + 38, 39, 8, 4, kInk);
  Display::fillRectColor(x - 2, 36, 4, 10, kMuted);

  drawCentered(tr3("Insert C245 tip", "Вставьте жало C245", "Вставте жало C245"), 59, kInk);
}

bool ignisIsSoftOffOrClosing(void) { return ignisSoftOffActive || s_shuttingDown; }

void ignisEnterSoftOff(void) {
  if (s_shuttingDown || ignisSoftOffActive) return;
  setTipPWM(0, false);
  ignisKeysLocked = false;
  s_overlay       = IGNIS_OV_NONE;
  s_ledPulseUntil = 0;
  s_shuttingDown  = true;
  s_shutdownStart = xTaskGetTickCount();
  ignisPlaySound(IGNIS_SFX_OFF);
}

void ignisWakeFromSoftOff(void) {
  if (!ignisSoftOffActive && !s_shuttingDown) return;
  ignisSoftOffActive = false;
  s_shuttingDown     = false;
  s_ledPulseUntil    = 0;
  hs02OverrideButtonLight(0xFF);
  Display::setBrightness(getSettingValue(SettingsOptions::DisplayBrightness));
  ignisPlaySound(IGNIS_SFX_START);
}

static void drawShutdownAnim(void) {
  constexpr uint32_t kTotalMs = 1300;
  const uint32_t     elapsed  = (uint32_t)((uint32_t)(xTaskGetTickCount() - s_shutdownStart) * 1000U / TICKS_SECOND);
  if (elapsed >= kTotalMs) {
    s_shuttingDown     = false;
    ignisSoftOffActive = true;
    Display::clearScreenColor();
    Display::setBrightness(0);
    hs02OverrideButtonLight(0);
    setStatusLED(LED_OFF);
    return;
  }
  Display::setColorPalette(kBootPalette);
  if (elapsed < 720) {
    // Phase 1: Cooling C245 ember tip + drifting pixel sparks + farewell
    drawRoundedFrame(2, 2, 156, 76, kAccent);
    Display::fillRectColor(24, 37, 26, 5, kMuted);
    Display::fillRectColor(50, 38, 6, 3, kAccent);
    Display::fillRectColor(56, 39, 3, 1, kAccent);
    if (ignisIsAnimOn()) {
      const uint8_t shift = (uint8_t)(elapsed / 45);
      Display::fillRectColor((uint8_t)(60 + shift), (uint8_t)(36 - (shift % 6)), 2, 2, kAccent);
      Display::fillRectColor((uint8_t)(64 + (shift * 3 / 4)), (uint8_t)(41 + (shift % 5)), 2, 2, kAccent);
      Display::fillRectColor((uint8_t)(58 + (shift / 2)), (uint8_t)(33 - (shift % 4)), 2, 2, kInk);
    }
    drawText("IgnisOS", 78, 28, kInk, 152);
    drawText(tr3("Cooling...", "Остываю...", "Охолодж..."), 78, 44, kAccent, 152);
  } else {
    // Phase 2: Retro CRT horizontal collapse -> glowing amber center dot
    const uint32_t t    = elapsed - 720; // 0..580
    const uint32_t span = 580;
    uint8_t        barW = (uint8_t)(144 - (142 * t / span));
    if (barW < 2) barW = 2;
    uint8_t barH = (t < 230) ? (uint8_t)(26 - (24 * t / 230)) : 2;
    if (barH < 2) barH = 2;
    const uint8_t bx = (uint8_t)((160 - barW) / 2);
    const uint8_t by = (uint8_t)((80 - barH) / 2);
    Display::fillRectColor(bx, by, barW, barH, kAccent);
  }
}

void ignisDrawIdleScreen(TemperatureType_t tipTemp) {
  s_lastWasMenuTop = false;
  s_lastHadBar     = false;

  if (s_shuttingDown) {
    drawShutdownAnim();
    return;
  }
  if (ignisSoftOffActive) {
    setTipPWM(0, false);
    Display::clearScreenColor();
    return;
  }

  ignisCheckSafetyFault();

  if (ignisFaultLatched) {
    s_lightState = IGNIS_LS_FAULT;
    Display::setColorPalette(kFaultPalette);
    drawHeaderFrame(tr3("FAULT!", "ЗАЩИТА!", "ЗАХИСТ!"), kAccent);
    drawVoltageTop();
    if (s_faultReason == 3) {
      drawCentered(tr3("Tip shorted!", "КЗ жала!", "КЗ жала!"), 28, kInk);
      drawCentered(tr3("Check tip & press OK", "Проверьте жало и OK", "Перевірте жало і OK"), 46, kMuted);
    } else if (s_faultReason == 2) {
      drawCentered(tr3("Bad tip contact", "Плохой контакт", "Поганий контакт"), 28, kInk);
      drawCentered(tr3("Check tip & press OK", "Проверьте жало и OK", "Перевірте жало і OK"), 46, kMuted);
    } else {
      drawCentered(tr3("Board overheat", "Перегрев платы", "Перегрів плати"), 28, kInk);
      drawCentered(tr3("Cool down & press OK", "Остудите и нажмите OK", "Остудіть і тисніть OK"), 46, kMuted);
    }
    return;
  }

  if (isTipDisconnected()) {
    s_lightState = IGNIS_LS_NOTIP;
    drawNoTipScreen();
    return;
  }

  const bool              useF = getSettingValue(SettingsOptions::TemperatureInF) != 0;
  const TemperatureType_t disp = useF ? TipThermoModel::getTipInF() : tipTemp;
  const IgnisPaletteSet  &th   = curTheme();
  const bool              hot  = (tipTemp >= 55);
  s_lightState = hot ? IGNIS_LS_READY_HOT : IGNIS_LS_STEADY;

  if (ignisWaitOkActive) {
    Display::setColorPalette(th.heat);
    drawRoundedFrame(2, 2, 156, 76, kAccent);
    drawCentered("IgnisOS v0.3", 16, kInk);
    drawCentered(tr3("Press OK to start", "Нажмите OK для старта", "Натисніть OK для старту"), 38, kAccent);
    drawCentered(tipShortName(ignisGetTipProfile()), 58, kMuted);
    return;
  }

  Display::setColorPalette(hot ? th.heat : th.ready);
  drawHeaderFrame(hot ? tr3("HOT", "ГОРЯЧО", "ГАРЯЧЕ") : tr3("READY", "ГОТОВ", "ГОТОВО"), kAccent);
  drawText("v0.3", 62, 6, kMuted, 98);
  drawVoltageTop();
  drawBigTemp(disp, 6, 26, kInk);
  drawRightColumn(getSettingValue(SettingsOptions::SolderingTemp));

  uint32_t f1 = 0, f2 = 0, f3 = 0;
  if (getSettingValue(SettingsOptions::Cal100uV) == 0 && !hs02GetFactoryTipCal(f1, f2, f3)) {
    drawText("NO CAL", 10, 62, kMuted, 112);
  } else {
    drawPowerBar(0);
  }
  drawWattsFooter(0);
  drawActiveOverlay();
}

void ignisDrawSolderingScreen(bool boostModeOn) {
  s_lastWasMenuTop = false;
  s_lastHadBar     = false;

  const IgnisPaletteSet  &th      = curTheme();
  const bool              useF    = getSettingValue(SettingsOptions::TemperatureInF) != 0;
  const TemperatureType_t curTemp = useF ? TipThermoModel::getTipInF() : TipThermoModel::getTipInC();
  const TemperatureType_t tgtTemp = getSettingValue(boostModeOn ? SettingsOptions::BoostTemp : SettingsOptions::SolderingTemp);
  const int32_t           off     = useF ? ((int32_t)ignisGetTipOffsetC() * 9 / 5) : (int32_t)ignisGetTipOffsetC();
  const int32_t           err     = ((int32_t)tgtTemp + off) - (int32_t)curTemp;
  const bool              atTgt   = (err <= 4 && err >= -4);
  const uint32_t          x10W    = x10WattHistory.average();
  s_lightState = (boostModeOn || !atTgt) ? IGNIS_LS_HEATING : IGNIS_LS_STEADY;

  if (boostModeOn) {
    Display::setColorPalette(th.boost);
    drawHeaderFrame("BOOST", kAccent);
  } else if (atTgt) {
    Display::setColorPalette(th.hold);
    drawHeaderFrame(tr3("HOLD", "УДЕРЖ.", "УТРИМ."), kAccent);
  } else {
    Display::setColorPalette(th.heat);
    drawHeaderFrame(tr3("HEAT", "НАГРЕВ", "НАГРІВ"), kAccent);
  }

  drawVoltageTop();
  drawBigTemp(curTemp, 6, 26, kInk);
  drawRightColumn(tgtTemp);
  drawPowerBar(x10W);
  drawWattsFooter(x10W);

  // Persistent LOCK plaque while keys are locked (remains visible!)
  if (ignisKeysLocked && !overlayActive()) {
    drawRoundedCard(26, 25, 108, 22, kBg, kAccent);
    const char   *lt = tr3("LOCKED", "ЗАБЛОК.", "ЗАБЛОК.");
    const uint8_t lw = measureText(lt);
    const uint8_t lx = (uint8_t)((160 - (6 + 5 + lw)) / 2);
    drawLockIcon(lx, 32, kAccent);
    drawText(lt, (int16_t)(lx + 11), 30, kInk, 128);
  }
  drawActiveOverlay();
}

void ignisDrawSleepScreen(TemperatureType_t tipTemp) {
  s_lastWasMenuTop = false;
  s_lastHadBar     = false;
  s_lightState     = IGNIS_LS_SLEEP;
  Display::setColorPalette(curTheme().sleep);
  drawHeaderFrame(tr3("SLEEP", "СОН", "СОН"), kAccent);
  drawVoltageTop();
  drawBigTemp(tipTemp, 6, 26, kInk);

  const uint8_t shift = ignisIsAnimOn() ? (uint8_t)((xTaskGetTickCount() / 220) % 6) : 0;
  drawText("Z", 112, (uint8_t)(28 - shift), kAccent, 152);
  drawText("z", 124, (uint8_t)(38 - (shift / 2)), kMuted, 152);
  drawText(tr3("IDLE", "СПИТ", "СПИТЬ"), 110, 50, kMuted, 152);

  const uint16_t offMin = getSettingValue(SettingsOptions::ShutdownTime);
  char           buf[16];
  if (offMin > 0) {
    const char *p = tr3("OFF ", "ВЫКЛ ", "ВИМК ");
    uint8_t     k = 0;
    for (; p[k]; ++k) buf[k] = p[k];
    k += fmtUnsigned(offMin, buf + k);
    buf[k++] = 'm';
    buf[k]   = '\0';
  } else {
    const char *p = tr3("SET ", "ЦЕЛЬ ", "ЦІЛЬ ");
    uint8_t     k = 0;
    for (; p[k]; ++k) buf[k] = p[k];
    k += fmtUnsigned(getSettingValue(SettingsOptions::SleepTemp), buf + k);
    buf[k++] = '\xC2';
    buf[k++] = '\xB0';
    buf[k]   = '\0';
  }
  drawText(buf, 10, 62, kMuted, 112);
  drawWattsFooter(x10WattHistory.average());
}

void ignisDrawAboutPage(void) {
  Display::setColorPalette(curTheme().menu);
  drawRoundedFrame(1, 1, 158, 78, kAccent);
  drawText("IgnisOS v0.3", 8, 5, kInk, 100);
  drawRight("by banoku", 152, 5, kAccent);
  Display::fillRectColor(6, 18, 148, 1, kMuted);
  drawText("N32L403 ST7735S CH224K", 8, 22, kMuted, 152);

  uint32_t   a140 = 0, a240 = 0, a340 = 0;
  const bool fOk  = hs02GetFactoryTipCal(a140, a240, a340);
  char       buf[28];
  uint8_t    k = 0;
  buf[k++]     = 'F';
  buf[k++]     = ':';
  k += fmtUnsigned(a140, buf + k);
  buf[k++] = '/';
  k += fmtUnsigned(a240, buf + k);
  buf[k++] = '/';
  k += fmtUnsigned(a340, buf + k);
  buf[k]   = '\0';
  drawText(buf, 8, 34, fOk ? kInk : kAccent, 128);
  drawRight(fOk ? "OK" : "NO", 152, 34, fOk ? kAccent : kMuted);

  const uint16_t c100 = getSettingValue(SettingsOptions::Cal100uV);
  k                   = 0;
  buf[k++]            = '1';
  buf[k++]            = '0';
  buf[k++]            = '0';
  buf[k++]            = 'C';
  buf[k++]            = ':';
  if (c100 > 0) {
    k += fmtUnsigned(c100, buf + k);
    buf[k++] = 'u';
    buf[k++] = 'V';
  } else {
    buf[k++] = '-';
    buf[k++] = '-';
  }
  buf[k] = '\0';
  drawText(buf, 8, 46, kInk, 108);
  k        = 0;
  buf[k++] = 'C';
  buf[k++] = 'J';
  buf[k++] = ':';
  k += fmtUnsigned(getSettingValue(SettingsOptions::CalibrationOffset), buf + k);
  buf[k] = '\0';
  drawRight(buf, 152, 46, kMuted);

  Display::fillRectColor(2, 62, 156, 15, kBg);
  Display::fillRectColor(6, 61, 148, 1, kMuted);
  drawText("GPL-3.0", 8, 64, kMuted, 70);
  drawRight(tr3("OK back", "OK назад", "OK назад"), 152, 64, kAccent);
}

// ---------------------------------------------------------------------------
// 9. Grouped 5-Category Color Menu (replaces coldjunction SettingsMenu.cpp)
// ---------------------------------------------------------------------------
static const uint8_t kCatCounts[5]  = {9, 8, 8, 6, 2};
static const uint8_t kCatOffsets[5] = {0, 9, 17, 25, 31};

static const char *catLabel(uint8_t cat) {
  switch (cat) {
  case 0: return tr3("Heating & Power", "Нагрев и питание", "Нагрів і живлення");
  case 1: return tr3("Sleep & Safety", "Сон и защита", "Сон і захист");
  case 2: return tr3("UI & Controls", "Экран и кнопки", "Екран і кнопки");
  case 3: return tr3("Calib. & Tips", "Калибровка/жала", "Калібрув./жала");
  default: return tr3("System", "Система", "Система");
  }
}

static void catShortValue(uint8_t cat, char *buf) {
  uint8_t k = 0;
  switch (cat) {
  case 0:
    k += fmtUnsigned(ignisGetPdVoltage(), buf);
    buf[k++] = 'V';
    buf[k++] = ' ';
    k += fmtUnsigned(getSettingValue(SettingsOptions::PowerLimit), buf + k);
    buf[k++] = 'W';
    buf[k]   = '\0';
    break;
  case 1: {
    const uint16_t s = getSettingValue(SettingsOptions::SleepTime);
    if (s == 0) {
      for (const char *t = tr3("Off", "Выкл", "Вимк"); *t; ++t) buf[k++] = *t;
      buf[k] = '\0';
    } else {
      k += fmtUnsigned((uint32_t)s * 10U, buf);
      buf[k++] = 's';
      buf[k]   = '\0';
    }
    break;
  }
  case 2:
    buf[0] = ignisGetLang() == 1 ? 'R' : (ignisGetLang() == 2 ? 'U' : 'E');
    buf[1] = ignisGetLang() == 1 ? 'U' : (ignisGetLang() == 2 ? 'K' : 'N');
    buf[2] = '\0';
    break;
  case 3: {
    uint32_t   a = 0, b = 0, c = 0;
    const bool ok = (getSettingValue(SettingsOptions::Cal100uV) != 0) || hs02GetFactoryTipCal(a, b, c);
    for (const char *s = ok ? "OK" : "CAL"; *s; ++s) buf[k++] = *s;
    buf[k] = '\0';
    break;
  }
  default:
    for (const char *s = "v0.3"; *s; ++s) buf[k++] = *s;
    buf[k] = '\0';
    break;
  }
}

static const char *itemLabel(uint8_t gid) {
  switch (gid) {
  // 0..8: Heating & Power
  case 0: return tr3("Start-up mode", "Запуск", "Запуск");
  case 1: return tr3("Temp step", "Шаг темп.", "Крок темп.");
  case 2: return tr3("Preset P1", "Пресет P1", "Пресет P1");
  case 3: return tr3("Preset P2", "Пресет P2", "Пресет P2");
  case 4: return tr3("Preset P3", "Пресет P3", "Пресет P3");
  case 5: return tr3("CH224 PD V", "Напряж. CH224", "Напруга CH224");
  case 6: return tr3("Power limit", "Лимит мощн.", "Ліміт потуж.");
  case 7: return tr3("Boost temp", "Темп. Boost", "Темп. Boost");
  case 8: return tr3("Power pulse", "Power Pulse", "Power Pulse");
  // 9..16: Sleep & Safety
  case 9: return tr3("Sleep temp", "Темп. сна", "Темп. сну");
  case 10: return tr3("Sleep time", "Таймер сна", "Таймер сну");
  case 11: return tr3("Shutdown", "Автовыкл.", "Автовимк.");
  case 12: return tr3("Motion sens", "Акселер.", "Акселер.");
  case 13: return tr3("Lock buttons", "Блокировка", "Блокування");
  case 14: return tr3("Contact cutoff", "Защита Ом", "Захист Ом");
  case 15: return tr3("Board overheat", "Перегрев платы", "Перегрів плати");
  case 16: return tr3("Undervoltage", "Ниже 9В", "Нижче 9В");
  // 17..24: UI & Controls
  case 17: return tr3("Language", "Язык", "Мова");
  case 18: return tr3("Color theme", "Тема", "Тема");
  case 19: return tr3("Orientation", "Ориентация", "Орієнтація");
  case 20: return tr3("Swap < >", "Смена < >", "Зміна < >");
  case 21: return tr3("Brightness", "Яркость", "Яскравість");
  case 22: return tr3("Key light", "Подсветка", "Підсвітка");
  case 23: return tr3("Buzzer", "Звук", "Звук");
  case 24: return tr3("Animations", "Анимации", "Анімації");
  // 25..30: Calibration & Tips
  case 25: return tr3("Tip profile", "Жало C245", "Жало C245");
  case 26: return tr3("Tip offset", "Поправка", "Поправка");
  case 27: return tr3("Voltage div", "Делитель V", "Дільник V");
  case 28: return tr3("Units", "Единицы", "Одиниці");
  case 29: return tr3("Calibrate CJC", "Калибр. CJC", "Калібр. CJC");
  case 30: return tr3("Calib. 100C", "Кипяток 100C", "Окріп 100C");
  // 31..32: System
  case 31: return tr3("About IgnisOS", "О прошивке", "Про прошивку");
  default: return tr3("Factory reset", "Сброс", "Скидання");
  }
}

static void copyStr(char *dst, const char *src) {
  uint8_t i = 0;
  for (; src[i] && i < 15; ++i) dst[i] = src[i];
  dst[i] = '\0';
}

static void fmtOnOff(char *dst, bool on) { copyStr(dst, on ? tr3("On", "Вкл", "Увімк") : tr3("Off", "Выкл", "Вимк")); }

static void itemValue(uint8_t gid, char *buf) {
  uint8_t k = 0;
  switch (gid) {
  case 0: {
    const uint16_t m = getSettingValue(SettingsOptions::AutoStartMode);
    copyStr(buf, m == 1 ? tr3("Heat", "Греть", "Гріти") : (m == 2 ? tr3("Wait", "Ждать", "Чекати") : tr3("Ready", "Готов", "Готов")));
    break;
  }
  case 1:
    k += fmtUnsigned(getSettingValue(SettingsOptions::TempChangeShortStep), buf);
    buf[k++] = '\xC2';
    buf[k++] = '\xB0';
    buf[k]   = '\0';
    break;
  case 2:
  case 3:
  case 4:
    k += fmtUnsigned(ignisGetPresetC((uint8_t)(gid - 2)), buf);
    buf[k++] = '\xC2';
    buf[k++] = '\xB0';
    if (getSettingValue(SettingsOptions::TemperatureInF)) buf[k++] = 'C';
    buf[k]   = '\0';
    break;
  case 5:
    k += fmtUnsigned(ignisGetPdVoltage(), buf);
    buf[k++] = 'V';
    buf[k]   = '\0';
    break;
  case 6:
    k += fmtUnsigned(getSettingValue(SettingsOptions::PowerLimit), buf);
    buf[k++] = 'W';
    buf[k]   = '\0';
    break;
  case 7: {
    const uint16_t b = getSettingValue(SettingsOptions::BoostTemp);
    if (b == 0) copyStr(buf, tr3("Off", "Выкл", "Вимк"));
    else {
      k += fmtUnsigned(b, buf);
      buf[k++] = '\xC2';
      buf[k++] = '\xB0';
      buf[k]   = '\0';
    }
    break;
  }
  case 8: {
    const uint16_t p = getSettingValue(SettingsOptions::KeepAwakePulse);
    if (p == 0) copyStr(buf, tr3("Off", "Выкл", "Вимк"));
    else {
      k += fmtUnsigned(p / 10, buf);
      buf[k++] = '.';
      buf[k++] = (char)('0' + (p % 10));
      buf[k++] = 'W';
      buf[k]   = '\0';
    }
    break;
  }
  case 9:
    k += fmtUnsigned(getSettingValue(SettingsOptions::SleepTemp), buf);
    buf[k++] = '\xC2';
    buf[k++] = '\xB0';
    buf[k]   = '\0';
    break;
  case 10: {
    const uint16_t s = getSettingValue(SettingsOptions::SleepTime);
    if (s == 0) copyStr(buf, tr3("Off", "Выкл", "Вимк"));
    else {
      k += fmtUnsigned((uint32_t)s * 10U, buf);
      buf[k++] = 's';
      buf[k]   = '\0';
    }
    break;
  }
  case 11: {
    const uint16_t s = getSettingValue(SettingsOptions::ShutdownTime);
    if (s == 0) copyStr(buf, tr3("Off", "Выкл", "Вимк"));
    else {
      k += fmtUnsigned(s, buf);
      buf[k++] = 'm';
      buf[k]   = '\0';
    }
    break;
  }
  case 12: {
    const uint16_t s = getSettingValue(SettingsOptions::Sensitivity);
    if (s == 0) copyStr(buf, tr3("Off", "Выкл", "Вимк"));
    else {
      k += fmtUnsigned(s, buf);
      buf[k++] = '/';
      buf[k++] = '9';
      buf[k]   = '\0';
    }
    break;
  }
  case 13: {
    const uint16_t m = getSettingValue(SettingsOptions::LockingMode);
    copyStr(buf, m == 0 ? tr3("Off", "Выкл", "Вимк") : (m == 1 ? "Boost" : tr3("Full", "Полн.", "Повн.")));
    break;
  }
  case 14: fmtOnOff(buf, ignisIsContactAlarmOn()); break;
  case 15:
    k += fmtUnsigned(ignisGetOverheatLimitC(), buf);
    buf[k++] = '\xC2';
    buf[k++] = '\xB0';
    buf[k]   = '\0';
    break;
  case 16: fmtOnOff(buf, ignisIsLowVoltageAllowed()); break;
  case 17: copyStr(buf, ignisGetLang() == 1 ? "RU" : (ignisGetLang() == 2 ? "UA" : "EN")); break;
  case 18: {
    const uint8_t t = ignisGetTheme();
    switch (t) {
    case 0: copyStr(buf, tr3("Classic", "Класс.", "Класич.")); break;
    case 1: copyStr(buf, tr3("Amber", "Янтарь", "Буршт.")); break;
    case 2: copyStr(buf, tr3("Cyan", "Циан", "Ціан")); break;
    case 3: copyStr(buf, tr3("Contr.", "Контр.", "Контр.")); break;
    case 4: copyStr(buf, tr3("Emerald", "Изумр.", "Смарагд")); break;
    case 5: copyStr(buf, tr3("Crimson", "Рубин", "Рубін")); break;
    case 6: copyStr(buf, tr3("Violet", "Фиолет.", "Фіолет.")); break;
    default: copyStr(buf, tr3("Slate", "Графит", "Графіт")); break;
    }
    break;
  }
  case 19: {
    const uint16_t o = getSettingValue(SettingsOptions::OrientationMode);
    copyStr(buf, o == 0 ? tr3("Right", "Прав.", "Прав.") : (o == 1 ? tr3("Left", "Лев.", "Лів.") : tr3("Auto", "Авто", "Авто")));
    break;
  }
  case 20: fmtOnOff(buf, getSettingValue(SettingsOptions::ReverseButtonTempChangeEnabled) != 0); break;
  case 21: {
    const uint16_t raw = getSettingValue(SettingsOptions::DisplayBrightness);
    const uint16_t lvl = raw <= 6 ? 1 : (uint16_t)(((raw - 6) + 5) / 11 + 1);
    k += fmtUnsigned(lvl > 10 ? 10 : lvl, buf);
    buf[k++] = '/';
    buf[k++] = '1';
    buf[k++] = '0';
    buf[k]   = '\0';
    break;
  }
  case 22: {
    const uint16_t b = getSettingValue(SettingsOptions::ButtonLight);
    if (b == 0) copyStr(buf, tr3("Off", "Выкл", "Вимк"));
    else {
      k += fmtUnsigned(b, buf);
      buf[k++] = '/';
      buf[k++] = '1';
      buf[k++] = '0';
      buf[k]   = '\0';
    }
    break;
  }
  case 23: fmtOnOff(buf, getSettingValue(SettingsOptions::BuzzerEnabled) != 0); break;
  case 24: fmtOnOff(buf, ignisIsAnimOn()); break;
  case 25: copyStr(buf, tipShortName(ignisGetTipProfile())); break;
  case 26: {
    int8_t off = ignisGetTipOffsetC();
    if (off >= 0) buf[k++] = '+';
    else {
      buf[k++] = '-';
      off      = (int8_t)(-off);
    }
    k += fmtUnsigned((uint32_t)off, buf + k);
    buf[k++] = '\xC2';
    buf[k++] = '\xB0';
    buf[k]   = '\0';
    break;
  }
  case 27: fmtUnsigned(getSettingValue(SettingsOptions::VoltageDiv), buf); break;
  case 28: copyStr(buf, getSettingValue(SettingsOptions::TemperatureInF) ? "F" : "C"); break;
  case 29: copyStr(buf, tr3("Run", "Старт", "Старт")); break;
  case 30: {
    const uint16_t c100 = getSettingValue(SettingsOptions::Cal100uV);
    if (c100 == 0) copyStr(buf, tr3("Run", "Старт", "Старт"));
    else {
      k += fmtUnsigned(c100, buf);
      buf[k++] = 'u';
      buf[k++] = 'V';
      buf[k]   = '\0';
    }
    break;
  }
  case 31: copyStr(buf, "v0.3"); break;
  default: copyStr(buf, tr3("Reset", "Сброс", "Скид.")); break;
  }
}

static int16_t clampI(int16_t v, int16_t lo, int16_t hi) { return v < lo ? lo : (v > hi ? hi : v); }

static void adjustItem(uint8_t gid, int8_t dir) {
  switch (gid) {
  case 0: setSettingValue(SettingsOptions::AutoStartMode, (uint16_t)((getSettingValue(SettingsOptions::AutoStartMode) + 3 + dir) % 3)); break;
  case 1: setSettingValue(SettingsOptions::TempChangeShortStep, (uint16_t)clampI((int16_t)getSettingValue(SettingsOptions::TempChangeShortStep) + dir * 5, 1, 50)); break;
  case 2:
  case 3:
  case 4: {
    const uint8_t pi = (uint8_t)(gid - 2);
    ignisSetPresetC(pi, (uint16_t)clampI((int16_t)ignisGetPresetC(pi) + dir * 10, 100, 450));
    break;
  }
  case 5: ignisStepVoltage(dir > 0); break;
  case 6: setSettingValue(SettingsOptions::PowerLimit, (uint16_t)clampI((int16_t)getSettingValue(SettingsOptions::PowerLimit) + dir * 5, 5, 100)); break;
  case 7: {
    const bool useF = getSettingValue(SettingsOptions::TemperatureInF) != 0;
    const int16_t lo = useF ? 570 : 300;
    const int16_t hi = useF ? 840 : 450;
    int16_t b = (int16_t)getSettingValue(SettingsOptions::BoostTemp);
    if (b == 0 && dir > 0) b = lo;
    else if (b <= lo && dir < 0) b = 0;
    else b = clampI(b + dir * 10, lo, hi);
    setSettingValue(SettingsOptions::BoostTemp, (uint16_t)b);
    break;
  }
  case 8: setSettingValue(SettingsOptions::KeepAwakePulse, (uint16_t)clampI((int16_t)getSettingValue(SettingsOptions::KeepAwakePulse) + dir * 5, 0, 100)); break;
  case 9: {
    const bool useF = getSettingValue(SettingsOptions::TemperatureInF) != 0;
    setSettingValue(SettingsOptions::SleepTemp, (uint16_t)clampI((int16_t)getSettingValue(SettingsOptions::SleepTemp) + dir * 10, useF ? 210 : 100, useF ? 480 : 250));
    break;
  }
  case 10: setSettingValue(SettingsOptions::SleepTime, (uint16_t)clampI((int16_t)getSettingValue(SettingsOptions::SleepTime) + dir, 0, 15)); break;
  case 11: setSettingValue(SettingsOptions::ShutdownTime, (uint16_t)clampI((int16_t)getSettingValue(SettingsOptions::ShutdownTime) + dir * 5, 0, 60)); break;
  case 12: setSettingValue(SettingsOptions::Sensitivity, (uint16_t)clampI((int16_t)getSettingValue(SettingsOptions::Sensitivity) + dir, 0, 9)); break;
  case 13: setSettingValue(SettingsOptions::LockingMode, (uint16_t)((getSettingValue(SettingsOptions::LockingMode) + 3 + dir) % 3)); break;
  case 14: setSettingValue(SettingsOptions::HallEffectSensitivity, ignisIsContactAlarmOn() ? 1 : 0); break;
  case 15: setSettingValue(SettingsOptions::HallEffectSleepTime, (uint16_t)clampI((int16_t)ignisGetOverheatLimitC() + dir * 5, 55, 85)); break;
  case 16: setSettingValue(SettingsOptions::LowVoltageAllowed, ignisIsLowVoltageAllowed() ? 0 : 1); break;
  case 17: ignisSetLang((uint8_t)((ignisGetLang() + 3 + dir) % 3)); break;
  case 18: ignisSetTheme((uint8_t)((ignisGetTheme() + 8 + dir) % 8)); break;
  case 19: {
    const uint16_t o = (uint16_t)((getSettingValue(SettingsOptions::OrientationMode) + 3 + dir) % 3);
    setSettingValue(SettingsOptions::OrientationMode, o);
    if (o < 2) Display::setRotation(o & 1, false);
    break;
  }
  case 20: setSettingValue(SettingsOptions::ReverseButtonTempChangeEnabled, getSettingValue(SettingsOptions::ReverseButtonTempChangeEnabled) ? 0 : 1); break;
  case 21: {
    const uint16_t b = (uint16_t)clampI((int16_t)getSettingValue(SettingsOptions::DisplayBrightness) + dir * 11, 6, 105);
    setSettingValue(SettingsOptions::DisplayBrightness, b);
    Display::setBrightness(b);
    break;
  }
  case 22: setSettingValue(SettingsOptions::ButtonLight, (uint16_t)clampI((int16_t)getSettingValue(SettingsOptions::ButtonLight) + dir, 0, 10)); break;
  case 23: setSettingValue(SettingsOptions::BuzzerEnabled, getSettingValue(SettingsOptions::BuzzerEnabled) ? 0 : 1); break;
  case 24: setSettingValue(SettingsOptions::AnimationLoop, ignisIsAnimOn() ? 1 : 0); break;
  case 25: setSettingValue(SettingsOptions::SolderingTipType, (uint16_t)((ignisGetTipProfile() + 6 + dir) % 6)); break;
  case 26: {
    const uint8_t ti = ignisGetTipProfile();
    ignisSetTipOffsetFor(ti, (int8_t)clampI(ignisGetTipOffsetFor(ti) + dir * 2, -30, 30));
    break;
  }
  case 27: setSettingValue(SettingsOptions::VoltageDiv, (uint16_t)clampI((int16_t)getSettingValue(SettingsOptions::VoltageDiv) + dir * 2, 480, 620)); break;
  case 28: setSettingValue(SettingsOptions::TemperatureInF, getSettingValue(SettingsOptions::TemperatureInF) ? 0 : 1); break;
  default: break;
  }
  ignisPulseLed(55);
  if (gid != 5) ignisPlaySound(IGNIS_SFX_CLICK);
}

static void drawMenuFrame(void) {
  s_lightState = IGNIS_LS_STEADY;
  const IgnisPaletteSet &th = curTheme();
  Display::setColorPalette(s_editing ? th.edit : th.menu);
  drawRoundedFrame(1, 1, 158, 78, kMuted);

  const bool  inCat = (s_menuSub == MENU_ITEMS);
  const char *title = s_editing ? tr3("EDIT", "ИЗМЕН.", "ЗМІНА") : (inCat ? catLabel(s_catIdx) : tr3("SETTINGS", "НАСТРОЙКИ", "НАЛАШТУВ."));
  drawTextClipped(title, 8, 5, 118, kMuted);

  char    cnt[10];
  uint8_t k   = 0;
  uint8_t cur = inCat ? s_itemIdx : s_catIdx;
  uint8_t tot = inCat ? kCatCounts[s_catIdx] : 5;
  k += fmtUnsigned((uint32_t)(cur + 1), cnt);
  cnt[k++] = '/';
  k += fmtUnsigned(tot, cnt + k);
  cnt[k] = '\0';
  drawRight(cnt, 152, 5, kMuted);
  Display::fillRectColor(6, 17, 148, 1, kMuted);

  for (int8_t rel = -1; rel <= 1; ++rel) {
    const uint8_t idx  = (uint8_t)((cur + tot + rel) % tot);
    const uint8_t ry   = (uint8_t)(21 + (rel + 1) * 15);
    const bool    isCur = (rel == 0);
    if (isCur) {
      drawRoundedCard(6, ry - 1, 148, 14, kBg, kAccent);
    }
    char val[16];
    const char *lbl;
    uint8_t     tx = 10;
    if (!inCat) {
      lbl = catLabel(idx);
      catShortValue(idx, val);
      tx = 22; // leave room for 10x10 true RGB565 icon
    } else {
      const uint8_t gid = (uint8_t)(kCatOffsets[s_catIdx] + idx);
      lbl               = itemLabel(gid);
      itemValue(gid, val);
    }
    const uint8_t vw   = measureText(val);
    const uint8_t maxW = (vw + tx + 16 < 152) ? (uint8_t)(152 - tx - vw - 4) : 40;
    drawTextClipped(lbl, tx, ry, maxW, isCur ? kInk : kMuted);
    drawRight(val, 149, ry, isCur ? kAccent : kMuted);
  }

  Display::fillRectColor(6, 63, 148, 1, kMuted);
  drawText(s_editing ? "-/+" : "</>", 6, 65, kMuted, 36);
  drawText(tr3("Hold:back", "Уд:назад", "Ут:назад"), 34, 65, kMuted, 98);
  drawRight(s_editing ? tr3("OK save", "OK сохр.", "OK збер.") : (inCat ? tr3("OK edit", "OK изм.", "OK змін.") : tr3("OK open", "OK откр.", "OK відкр.")), 152, 65, kAccent);
}

static void drawResetConfirm(void) {
  Display::setColorPalette(kFaultPalette);
  drawRoundedFrame(1, 1, 158, 78, kAccent);
  drawCentered(tr3("Factory reset?", "Сброс настроек?", "Скинути все?"), 16, kAccent);
  drawCentered(tr3("Restore defaults", "Вернуть по умолч.", "Стандартні парам."), 35, kInk);
  Display::fillRectColor(6, 61, 148, 1, kMuted);
  drawText(tr3("< > cancel", "< > отмена", "< > скасув."), 8, 65, kMuted, 96);
  drawRight(tr3("OK reset", "OK сброс", "OK скид."), 152, 65, kAccent);
}

static void drawCalProgress(const char *title, const char *sub) {
  Display::setColorPalette(kOvVoltPalette);
  drawRoundedFrame(1, 1, 158, 78, kAccent);
  drawCentered(title, 8, kAccent);
  drawCentered(sub, 24, kInk);
  drawRoundedFrame(20, 40, 120, 10, kMuted);
  const uint8_t fill = (uint8_t)((uint32_t)s_calCount * 116U / 16U);
  if (fill > 0) Display::fillRectColor(22, 42, fill, 6, kAccent);
  char    buf[12];
  uint8_t n = fmtUnsigned(s_calCount, buf);
  buf[n++]  = '/';
  buf[n++]  = '1';
  buf[n++]  = '6';
  buf[n]    = '\0';
  drawCentered(buf, 58, kMuted);
}

static void drawCal100Screen(void) {
  if (s_menuSub == MENU_CAL100_RUN) {
    drawCalProgress(tr3("CALIBRATE 100C", "КИПЯТОК 100C", "ОКРІП 100C"), tr3("Measuring...", "Замер ЭДС...", "Вимірювання..."));
    return;
  }
  Display::setColorPalette(s_menuSub == MENU_CAL100_DONE ? (s_calOk ? curTheme().ready : kFaultPalette) : kOvVoltPalette);
  drawRoundedFrame(1, 1, 158, 78, kAccent);
  drawCentered(tr3("CALIBRATE 100C", "КИПЯТОК 100C", "ОКРІП 100C"), 8, kAccent);
  if (s_menuSub == MENU_CAL100_ASK) {
    drawCentered(tr3("Tip in boiling water", "Кончик жала в кипяток", "Кінчик жала в окріп"), 28, kInk);
    drawCentered(tr3("Do not wet handle", "Не мочите корпус!", "Не мочіть корпус!"), 42, kMuted);
    Display::fillRectColor(6, 61, 148, 1, kMuted);
    drawText(tr3("< > cancel", "< > отмена", "< > скасув."), 8, 65, kMuted, 96);
    drawRight(tr3("OK start", "OK старт", "OK старт"), 152, 65, kAccent);
  } else {
    char    buf[20];
    uint8_t n = fmtUnsigned(s_calReading, buf);
    buf[n++]  = ' ';
    buf[n++]  = 'u';
    buf[n++]  = 'V';
    buf[n]    = '\0';
    drawCentered(s_calOk ? tr3("SAVED", "СОХРАНЕНО", "ЗБЕРЕЖЕНО") : tr3("OUT OF RANGE", "ВНЕ ДИАПАЗ.", "ПОЗА МЕЖАМИ"), 26, s_calOk ? kAccent : kInk);
    drawCentered(buf, 42, kInk);
    Display::fillRectColor(6, 61, 148, 1, kMuted);
    drawRight(tr3("OK back", "OK назад", "OK назад"), 152, 65, kAccent);
  }
}

static void drawCjcScreen(uint8_t stage) {
  // stage: 0=ask, 1=warm, 2=run, 3=done, 4=fail
  if (stage == 2) {
    drawCalProgress(tr3("CALIBRATE CJC", "КАЛИБР. CJC", "КАЛІБР. CJC"), tr3("Measuring...", "Замер нуля...", "Вимірювання..."));
    return;
  }
  const bool isErr = (stage == 4);
  Display::setColorPalette(stage == 3 ? curTheme().ready : ((stage == 1 || isErr) ? kFaultPalette : kOvVoltPalette));
  drawRoundedFrame(1, 1, 158, 78, kAccent);
  drawCentered(tr3("CALIBRATE CJC", "КАЛИБР. CJC", "КАЛІБР. CJC"), 8, kAccent);
  if (stage == 0) {
    drawCentered(tr3("Cool tip at room C", "Остудите жало (~25C)", "Остудіть жало (~25C)"), 28, kInk);
    drawCentered(tr3("Keep tip inserted", "Жало должно стоять", "Жало має стояти"), 42, kMuted);
    Display::fillRectColor(6, 61, 148, 1, kMuted);
    drawText(tr3("< > cancel", "< > отмена", "< > скасув."), 8, 65, kMuted, 96);
    drawRight(tr3("OK start", "OK старт", "OK старт"), 152, 65, kAccent);
  } else if (stage == 1) {
    drawCentered(tr3("Board is warm!", "Плата тёплая!", "Плата тепла!"), 28, kInk);
    drawCentered(tr3("Calibrate anyway?", "Калибровать сейчас?", "Калібрувати зараз?"), 42, kMuted);
    Display::fillRectColor(6, 61, 148, 1, kMuted);
    drawText(tr3("< > cancel", "< > отмена", "< > скасув."), 8, 65, kMuted, 96);
    drawRight(tr3("OK yes", "OK да", "OK так"), 152, 65, kAccent);
  } else if (stage == 3) {
    char    buf[20];
    uint8_t n = fmtUnsigned(s_calReading, buf);
    buf[n++]  = ' ';
    buf[n++]  = 'u';
    buf[n++]  = 'V';
    buf[n]    = '\0';
    drawCentered(tr3("SAVED", "СОХРАНЕНО", "ЗБЕРЕЖЕНО"), 26, kAccent);
    drawCentered(buf, 42, kInk);
    Display::fillRectColor(6, 61, 148, 1, kMuted);
    drawRight(tr3("OK back", "OK назад", "OK назад"), 152, 65, kAccent);
  } else {
    drawCentered(s_cjcFailWhy == 1 ? tr3("Insert C245 tip", "Вставьте жало C245", "Вставте жало C245") : tr3("Tip too hot (<40C)", "Жало горячее (<40C)", "Жало гаряче (<40C)"), 32, kInk);
    Display::fillRectColor(6, 61, 148, 1, kMuted);
    drawRight(tr3("OK back", "OK назад", "OK назад"), 152, 65, kAccent);
  }
}

static bool cjcCheckReady(void) {
  if (isTipDisconnected()) {
    s_cjcFailWhy = 1;
    return false;
  }
  if (TipThermoModel::getTipInC() >= 40) {
    s_cjcFailWhy = 2;
    return false;
  }
  return true;
}

static void cjcStartSampling(void) {
  s_calCount  = 0;
  s_calSum    = 0;
  s_calNextAt = xTaskGetTickCount();
  ignisPlaySound(IGNIS_SFX_STEP);
}

static bool cjcStepSampling(void) {
  setTipPWM(0, false);
  const TickType_t now = xTaskGetTickCount();
  if ((int32_t)(now - s_calNextAt) < 0) return false;
  s_calSum += getTipRawTemp(1);
  s_calCount++;
  s_calNextAt = now + TICKS_100MS;
  if (s_calCount < 16) return false;
  const uint16_t setOffset = (uint16_t)TipThermoModel::convertTipRawADCTouV((uint16_t)(s_calSum / 16U), true);
  s_calReading             = setOffset;
  setSettingValue(SettingsOptions::CalibrationOffset, setOffset);
  setSettingValue(SettingsOptions::CalibrateCJC, 0);
  saveSettings();
  ignisPlaySound(IGNIS_SFX_TARGET);
  return true;
}

OperatingMode ignisHandleCjcBoot(const ButtonState buttons, guiContext *cxt) {
  (void)cxt;
  Display::setColorMode(true);
  if (preStartChecks() == 0) {
    drawCalProgress(tr3("CALIBRATE CJC", "КАЛИБР. CJC", "КАЛІБР. CJC"), tr3("Checking tip...", "Проверка жала...", "Перевірка жала..."));
    return OperatingMode::CJCCalibration;
  }
  if (s_cjcBootSt == 0) {
    if (!cjcCheckReady()) {
      s_cjcBootSt = 4;
    } else if (getHandleTemperature(0) >= 350) {
      s_cjcBootSt = 1;
    } else {
      cjcStartSampling();
      s_cjcBootSt = 2;
    }
  }
  if (s_cjcBootSt == 1) {
    if (buttons == BUTTON_OK_SHORT) {
      cjcStartSampling();
      s_cjcBootSt = 2;
    } else if (buttons == BUTTON_B_SHORT || buttons == BUTTON_F_SHORT || buttons == BUTTON_OK_LONG) {
      s_cjcBootSt = 0;
      setSettingValue(SettingsOptions::CalibrateCJC, 0);
      saveSettings();
      return OperatingMode::InitialisationDone;
    }
  } else if (s_cjcBootSt == 2) {
    if (cjcStepSampling()) {
      s_cjcBootOk = true;
      s_cjcBootSt = 3;
    }
  } else if (s_cjcBootSt == 3 || s_cjcBootSt == 4) {
    if (buttons == BUTTON_OK_SHORT || buttons == BUTTON_OK_LONG || buttons == BUTTON_B_SHORT || buttons == BUTTON_F_SHORT) {
      s_cjcBootSt = 0;
      if (!s_cjcBootOk) {
        setSettingValue(SettingsOptions::CalibrateCJC, 0);
        saveSettings();
      }
      s_cjcBootOk = false;
      return OperatingMode::InitialisationDone;
    }
  }
  drawCjcScreen(s_cjcBootSt);
  return OperatingMode::CJCCalibration;
}

OperatingMode ignisHandleSettingsMenu(const ButtonState buttons, guiContext *cxt) {
  s_lastWasMenuTop = false;
  s_lastHadBar     = false;

  if (s_menuReady == 0) {
    s_menuReady = 1;
    s_menuSub   = MENU_CATEGORIES;
    s_editing   = false;
  }

  if (hs02MenuWaitForRelease) {
    if (!getButtonOK()) hs02MenuWaitForRelease = false;
    drawMenuFrame();
    s_lastWasMenuTop = (s_menuSub == MENU_CATEGORIES);
    return OperatingMode::SettingsMenu;
  }

  // Sub-screens
  if (s_menuSub == MENU_ABOUT) {
    if (buttons == BUTTON_OK_SHORT || buttons == BUTTON_OK_LONG || buttons == BUTTON_B_SHORT || buttons == BUTTON_F_SHORT) {
      s_menuSub = MENU_ITEMS;
    }
    ignisDrawAboutPage();
    return OperatingMode::SettingsMenu;
  }
  if (s_menuSub == MENU_RESET) {
    if (buttons == BUTTON_OK_SHORT) {
      resetSettings();
      saveSettings();
      reboot();
    } else if (buttons == BUTTON_B_SHORT || buttons == BUTTON_F_SHORT || buttons == BUTTON_OK_LONG) {
      s_menuSub = MENU_ITEMS;
    }
    drawResetConfirm();
    return OperatingMode::SettingsMenu;
  }
  if (s_menuSub == MENU_CAL100_ASK) {
    if (buttons == BUTTON_OK_SHORT) {
      s_calCount  = 0;
      s_calSum    = 0;
      s_calNextAt = xTaskGetTickCount();
      s_menuSub   = MENU_CAL100_RUN;
      ignisPlaySound(IGNIS_SFX_STEP);
    } else if (buttons == BUTTON_B_SHORT || buttons == BUTTON_F_SHORT || buttons == BUTTON_OK_LONG) {
      s_menuSub = MENU_ITEMS;
      ignisPlaySound(IGNIS_SFX_CLICK);
    }
    drawCal100Screen();
    return OperatingMode::SettingsMenu;
  }
  if (s_menuSub == MENU_CAL100_RUN) {
    setTipPWM(0, false);
    const TickType_t now = xTaskGetTickCount();
    if ((int32_t)(now - s_calNextAt) >= 0) {
      s_calSum += getTipRawTemp(1);
      s_calCount++;
      s_calNextAt = now + TICKS_100MS;
      if (s_calCount >= 16) {
        const uint32_t readinguV = TipThermoModel::convertTipRawADCTouV((uint16_t)(s_calSum / 16U), true);
        const uint32_t zerouV    = getSettingValue(SettingsOptions::CalibrationOffset);
        s_calReading             = readinguV;
        s_calOk                  = (readinguV >= zerouV + 50U && readinguV <= zerouV + 3000U && readinguV <= 6000U);
        if (s_calOk) {
          setSettingValue(SettingsOptions::Cal100uV, (uint16_t)readinguV);
          saveSettings();
          ignisPlaySound(IGNIS_SFX_TARGET);
        } else {
          ignisPlaySound(IGNIS_SFX_FAULT);
        }
        s_menuSub = MENU_CAL100_DONE;
      }
    }
    drawCal100Screen();
    return OperatingMode::SettingsMenu;
  }
  if (s_menuSub == MENU_CAL100_DONE) {
    if (buttons == BUTTON_OK_SHORT || buttons == BUTTON_OK_LONG || buttons == BUTTON_B_SHORT || buttons == BUTTON_F_SHORT) {
      s_menuSub = MENU_ITEMS;
      ignisPlaySound(IGNIS_SFX_CLICK);
    }
    drawCal100Screen();
    return OperatingMode::SettingsMenu;
  }
  if (s_menuSub == MENU_CJC_ASK) {
    if (buttons == BUTTON_OK_SHORT) {
      if (!cjcCheckReady()) {
        s_menuSub = MENU_CJC_FAIL;
        ignisPlaySound(IGNIS_SFX_FAULT);
      } else if (getHandleTemperature(0) >= 350) {
        s_menuSub = MENU_CJC_WARM;
        ignisPlaySound(IGNIS_SFX_CLICK);
      } else {
        cjcStartSampling();
        s_menuSub = MENU_CJC_RUN;
      }
    } else if (buttons == BUTTON_B_SHORT || buttons == BUTTON_F_SHORT || buttons == BUTTON_OK_LONG) {
      s_menuSub = MENU_ITEMS;
      ignisPlaySound(IGNIS_SFX_CLICK);
      drawMenuFrame();
      return OperatingMode::SettingsMenu;
    }
    drawCjcScreen((uint8_t)(s_menuSub - MENU_CJC_ASK));
    return OperatingMode::SettingsMenu;
  }
  if (s_menuSub == MENU_CJC_WARM) {
    if (buttons == BUTTON_OK_SHORT) {
      cjcStartSampling();
      s_menuSub = MENU_CJC_RUN;
    } else if (buttons == BUTTON_B_SHORT || buttons == BUTTON_F_SHORT || buttons == BUTTON_OK_LONG) {
      s_menuSub = MENU_ITEMS;
      ignisPlaySound(IGNIS_SFX_CLICK);
      drawMenuFrame();
      return OperatingMode::SettingsMenu;
    }
    drawCjcScreen((uint8_t)(s_menuSub - MENU_CJC_ASK));
    return OperatingMode::SettingsMenu;
  }
  if (s_menuSub == MENU_CJC_RUN) {
    if (cjcStepSampling()) {
      s_menuSub = MENU_CJC_DONE;
    }
    drawCjcScreen((uint8_t)(s_menuSub - MENU_CJC_ASK));
    return OperatingMode::SettingsMenu;
  }
  if (s_menuSub == MENU_CJC_DONE || s_menuSub == MENU_CJC_FAIL) {
    if (buttons == BUTTON_OK_SHORT || buttons == BUTTON_OK_LONG || buttons == BUTTON_B_SHORT || buttons == BUTTON_F_SHORT) {
      s_menuSub = MENU_ITEMS;
      ignisPlaySound(IGNIS_SFX_CLICK);
      drawMenuFrame();
      return OperatingMode::SettingsMenu;
    }
    drawCjcScreen((uint8_t)(s_menuSub - MENU_CJC_ASK));
    return OperatingMode::SettingsMenu;
  }

  const bool swap = (getSettingValue(SettingsOptions::ReverseButtonTempChangeEnabled) != 0);
  const bool next = ((buttons == BUTTON_B_SHORT || buttons == BUTTON_B_LONG) != swap) && (buttons == BUTTON_F_SHORT || buttons == BUTTON_B_SHORT || buttons == BUTTON_F_LONG || buttons == BUTTON_B_LONG);
  const bool step = (buttons == BUTTON_F_SHORT || buttons == BUTTON_B_SHORT || buttons == BUTTON_F_LONG || buttons == BUTTON_B_LONG);

  if (s_editing) {
    const uint8_t gid = (uint8_t)(kCatOffsets[s_catIdx] + s_itemIdx);
    if (step) {
      adjustItem(gid, next ? 1 : -1);
    } else if (buttons == BUTTON_OK_SHORT || buttons == BUTTON_OK_LONG) {
      s_editing = false;
      ignisPlaySound(IGNIS_SFX_CLICK);
      saveSettings();
    }
  } else if (s_menuSub == MENU_CATEGORIES) {
    if (step) {
      s_catIdx = (uint8_t)((s_catIdx + (next ? 1 : 4)) % 5);
      ignisPlaySound(IGNIS_SFX_CLICK);
    } else if (buttons == BUTTON_OK_SHORT) {
      s_itemIdx = 0;
      s_menuSub = MENU_ITEMS;
      ignisPlaySound(IGNIS_SFX_CLICK);
    } else if (buttons == BUTTON_OK_LONG) {
      s_menuReady = 0;
      saveSettings();
      ignisPlaySound(IGNIS_SFX_CLICK);
      cxt->transitionMode = TransitionAnimation::None;
      return OperatingMode::HomeScreen;
    }
  } else { // MENU_ITEMS
    const uint8_t tot = kCatCounts[s_catIdx];
    const uint8_t gid = (uint8_t)(kCatOffsets[s_catIdx] + s_itemIdx);
    if (step) {
      s_itemIdx = (uint8_t)((s_itemIdx + (next ? 1 : (tot - 1))) % tot);
      ignisPlaySound(IGNIS_SFX_CLICK);
    } else if (buttons == BUTTON_OK_SHORT) {
      if (gid == 29) {
        s_menuSub = MENU_CJC_ASK;
        ignisPlaySound(IGNIS_SFX_CLICK);
      } else if (gid == 30) {
        s_menuSub = MENU_CAL100_ASK;
        ignisPlaySound(IGNIS_SFX_CLICK);
      } else if (gid == 31) {
        s_menuSub = MENU_ABOUT;
        ignisPlaySound(IGNIS_SFX_CLICK);
      } else if (gid == 32) {
        s_menuSub = MENU_RESET;
        ignisPlaySound(IGNIS_SFX_CLICK);
      } else if (gid == 0 || gid == 13 || gid == 14 || gid == 16 || gid == 17 || gid == 18 || gid == 19 || gid == 20 || gid == 23 || gid == 24 || gid == 25 || gid == 28) {
        // Instant single-tap cycle for toggles & short enums
        adjustItem(gid, 1);
        saveSettings();
      } else {
        s_editing = true;
        ignisPlaySound(IGNIS_SFX_CLICK);
      }
    } else if (buttons == BUTTON_OK_LONG) {
      s_menuSub = MENU_CATEGORIES;
      ignisPlaySound(IGNIS_SFX_CLICK);
      saveSettings();
    }
  }

  if (s_menuSub == MENU_ABOUT) {
    ignisDrawAboutPage();
  } else if (s_menuSub == MENU_RESET) {
    drawResetConfirm();
  } else if (s_menuSub >= MENU_CJC_ASK) {
    drawCjcScreen((uint8_t)(s_menuSub - MENU_CJC_ASK));
  } else if (s_menuSub >= MENU_CAL100_ASK) {
    drawCal100Screen();
  } else {
    drawMenuFrame();
    s_lastWasMenuTop = (s_menuSub == MENU_CATEGORIES);
  }
  return OperatingMode::SettingsMenu;
}

#endif // HS02_THEME_CARD
#endif // LCD_160x80
