# IgnisOS

**English** | [Русский](README.ru.md) | [Українська](README.uk.md)

**Custom IronOS-based firmware for FNIRSI HS-02A**  
Version: **v0.3** · Author: **banoku** · License: **GPL-3.0**

> **[Open Live WebAssembly Emulator →](https://utaocheshir.github.io/IgnisOS/)** (`https://utaocheshir.github.io/IgnisOS/`)  
> Standalone WASM firmware demo: `https://utaocheshir.github.io/IgnisOS/demo/`  
> Release notes: [`RELEASE_v0.3.md`](RELEASE_v0.3.md)

## About This Repository

This repository hosts the **IgnisOS v0.3** standalone C++ UI layer (`firmware/ignisos/`), automated IronOS patcher (`scripts/apply_ignisos_patches.py`), and the web showcase hosting the exact compiled WebAssembly firmware demo (`docs/demo/index.html`).

On every push to `main`, GitHub Actions (`.github/workflows/build.yml`):
- Compiles the real **FNIRSI HS-02A** firmware binary (`IgnisOS_v0.3_HS02A_EN_firmware.bin` + `.hex`).
- Compiles the exact same C++ UI sources into the browser WebAssembly demo (`docs/demo/index.html`) with live bench controls.
- Publishes the web shell to GitHub Pages (`/docs`).

## What's in v0.3

- **3 built-in UI languages (`EN / RU / UA`)** switchable directly in the settings menu, powered by the bundled **Fusion Pixel 10px proportional** bitmap font (Latin + Cyrillic, including Ukrainian `І Ї Є`).
- **Games removed** (`Hs02Blocks`, `Hs02Maze`, `Hs02Tune`) to free Flash/RAM inside the N32L403 (**104 KB Flash / 24 KB RAM**).
- **5-category card menu** with crisp 10×10 pixel icons: *Heating & Power*, *Sleep & Safety*, *UI & Controls*, *Calibration & Tips*, *System*.
- **8 color card themes**: *Classic*, *Amber*, *Cyan*, *Contrast*, *Emerald*, *Crimson*, *Violet*, *Slate* — with corrected RGB565 palettes across menus, boot splash, and overlays.
- **Full-color calibration wizards (`EN / RU / UA`)**: *Calibrate CJC* (including boot-time `CalibrateCJC`) and *Calibrate at 100°C (boiling water)*, plus *Voltage divider* and per-tip thermal offset (`-30..+30 °C`) across 6 C245 tip slots (`B / C2 / I / JS / KU / K`).
- **Quick voltage trigger (`CH224K`)**: hold `<` or `>` on the **Ready** screen to step `9V / 12V / 15V / 20V` every **1.0 s** with automatic safe wattage matching for C245 tips. *28V EPR is not supported by HS-02A hardware.*
- **Live power limit**: hold `<` or `>` while **Heating** to adjust max power (`5–100 W`, step `5 W` every **0.4 s**).
- **3 temperature presets (`P1 / P2 / P3`)** via **double-click `OK`** on both *Ready* and *Heating* screens (tightened ~143 ms window for snappier single clicks).
- **Hard safety cutoffs (`PWM = 0`)**: immediate heater shutdown with localized fault screen & alarm buzzer on **board/MCU overheat**, **bad tip contact (`≥ 5.0 Ω`)**, or **shorted tip**, requiring manual `OK` reset after clearing the fault.
- **Sound sequencer & realistic monochrome LEDs**: boot jingle, tactile key pulses, smooth breathing/cooling/alarm patterns for `LED1` (white `<` / `>`) and `LED2` (`OK`), button brightness `0–10`, and **Soft OFF** (hold `< + >` for 2 s, CRT fade-out animation, short `OK` to wake).
- **Upgraded WebAssembly bench demo**: live `VBUS / TIP / PWR / MCU / LED` readout, PSU selector (`9–24 V`), C245 tip selector (`I / K / BC2`), voltage sag & `+15 W` joint load toggles, overheat / bad contact `Ω` / tip short fault triggers, zero-loss button event queue, and real monochrome `LED1` / `LED2` emulation.

## Controls

| Screen | Action | Result |
|---|---|---|
| Ready | Short `<` / `>` | Target temperature ± step (default 5°C) |
| Ready | Hold `<` / `>` | Switch CH224K voltage (9/12/15/20V, every 1.0 s) + auto W |
| Ready | Short `OK` | Start heating / wake from Soft OFF |
| Ready | Double `OK` | Cycle preset `P1 → P2 → P3` |
| Ready | Hold `OK` | Open Settings menu |
| Ready | Hold `< + >` (2 s) | Soft OFF (CRT animation, LEDs off) |
| Heating | Short `<` / `>` | Target temperature ± step |
| Heating | Hold `<` / `>` | Adjust power limit (±5 W) |
| Heating | Short `OK` | Stop heating (back to Ready) |
| Heating | Double `OK` | Cycle preset `P1 → P2 → P3` (keeps heating) |
| Heating | Hold `OK` | Boost mode (while held) |
| Heating | Hold `< + >` | Lock / unlock buttons |
| Menu | `<` / `>` | Navigate / change value |
| Menu | Short `OK` | Open / edit / save |
| Menu | Hold `OK` | Back one level / exit |

## Flashing

1. Unplug the soldering iron.
2. Hold **OK** and connect the HS-02A to your PC via USB-C. A drive named `BOOTLOADER` will appear.
3. Copy `IgnisOS_v0.3_HS02A_EN_firmware.bin` (contains all 3 UI languages: `EN / RU / UA`) onto that drive.
4. On Linux, run `sync` before ejecting so the MSD bootloader does not hang on partial writes.
5. The iron reboots automatically into **IgnisOS v0.3**.

*Flash at your own risk. Application starts at `0x08005800` (104 KB); FNIRSI factory calibration page at `0x0801F800` is untouched.*

## Credits & Sources

- **[Ralim/IronOS](https://github.com/Ralim/IronOS)** — original open-source soldering iron firmware (GPL-3.0).
- **[coldjunction/IronOS-HS02A](https://github.com/coldjunction/IronOS-HS02A)** — direct base fork (card theme, retuned PID, CJC & 100°C calibration, browser demo builder).
- **[bugparty/IronOS](https://github.com/bugparty/IronOS)**, **[PanKleszcz/IronOS](https://github.com/PanKleszcz/IronOS)**, **[ok2cm/IronOS](https://github.com/ok2cm/IronOS)** — HS-02 / N32L403 hardware port & `color_160x80` UI.
- **[yakory777/HS-02](https://github.com/yakory777/HS-02)** — community HS-02 improvements reference.
- **[Rashen2001/FNIRSI-HS02A-Reverse-Engineering](https://github.com/Rashen2001/FNIRSI-HS02A-Reverse-Engineering)** — stock firmware reverse-engineering research.
- Fonts: **Inter** and **Fusion Pixel 10px proportional** (SIL Open Font License 1.1).

## License

Published under **GNU General Public License v3.0 (GPL-3.0)**, matching IronOS.
