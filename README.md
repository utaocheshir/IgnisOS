# IgnisOS

**English** | [Русский](README.ru.md) | [Українська](README.uk.md)

**Custom IronOS-based firmware for FNIRSI HS-02A**  
Version: **v0.1** · Author: **banoku** · License: **GPL-3.0**

> **[Open Interactive Simulator →](https://utaocheshir.github.io/IgnisOS/)** (`https://utaocheshir.github.io/IgnisOS/`)  
> Firmware WebAssembly demo (once `source/` is added): `https://utaocheshir.github.io/IgnisOS/demo/`

## About This Repository

This repository currently contains the **IgnisOS v0.1 interactive studio & browser simulator** (160×80 ST7735S preview, verified C++ patch specifications, hardware pinout & Ohm's law calculations, and GitHub templates).

The GitHub Actions workflow (`.github/workflows/build.yml`) handles both setups automatically:
- **Web simulator (`package.json`)**: builds this interactive studio into `docs/` for GitHub Pages (`/docs`).
- **Firmware C++ build (`source/Makefile`)**: automatically activates once you add the firmware sources from a fork of [`coldjunction/IronOS-HS02A`](https://github.com/coldjunction/IronOS-HS02A) and builds `IgnisOS_v0.1_HS02A_firmware.bin` plus `docs/demo/index.html`.

## Highlights

- **Bilingual UI (EN / RU)** using the built-in Cyrillic + Latin **Fusion Pixel 10px proportional** bitmap font with smooth **marquee scrolling** for long labels.
- **Games removed** (`Hs02Blocks`, `Hs02Maze`, `Hs02Tune`) to free Flash/RAM inside the N32L403 (**104 KB Flash** / **24 KB RAM**).
- **Grouped 5-category card menu** with 10×10 colored pixel pictograms: *Heating & Power*, *Sleep & Safety*, *UI & Controls*, *Calibration & Tips*, *System*.
- **4 color card themes** (*Classic*, *Amber*, *Cyan*, *Contrast*), display rotation (Right / Left / Auto), and key swap (`<` `>`).
- **Quick voltage trigger (`CH224K`)**: hold `<` or `>` on the **Ready** screen to step `9V / 12V / 15V / 20V` with automatic safe power limit matching (based on C245 tip resistance and PD current caps). *Note: 28V EPR is not supported by HS-02A hardware.*
- **Live power limit**: hold `<` or `>` while **Heating** to adjust max power (`5–100 W`, step `5 W`).
- **Adaptive voltage-sag limiter**: smoothly steps down power if `VBUS` drops under load (`≥ 0.6 V` / `≥ 1.2 V`) and recovers gently when stable (`≤ 0.3 V`). Target temperature is **never artificially capped** at low voltages.
- **3 Temperature Presets (`P1 / P2 / P3`)** via **double-click `OK`** on both *Ready* and *Heating* screens (configurable in menu).
- **Hard safety cutoffs**: on bad tip contact (`Ω`) or board/MCU overheat, the heater turns **off immediately (`PWM = 0`)**, shows a red icon + alarm beep, and requires manual `OK` restart after clearing the fault.
- **Persistent lock plaque** (`LOCKED` + padlock icon) while keys are locked via long `< + >`.
- **Configurable start-up behavior**: *Wait OK* (stock-like) / *Ready screen* / *Auto-heat*.
- **Calibrations preserved**: *Calibrate CJC*, *Calibrate at 100°C (boiling water)*, *Voltage divider*, plus 3 C245 tip offset slots (`K / BC2 / ILS`).
- **Subtle monochrome LED animations** (`LED1` white `< >`, `LED2` `OK`), toggleable in menu.
- **Power Pulse** keep-alive for power banks, auto-sleep + auto-shutdown, **Boot / Sleep / CRT Shutdown / No-Tip** animations, **Factory Reset**, and **About IgnisOS** screen.

## Controls

| Screen | Action | Result |
|---|---|---|
| Ready | Short `<` / `>` | Target temperature ± step (default 5°C) |
| Ready | Hold `<` / `>` | Switch CH224K voltage trigger (9/12/15/20V) + auto W |
| Ready | Short `OK` | Start heating |
| Ready | Double `OK` | Cycle preset `P1 → P2 → P3` |
| Ready | Hold `OK` | Open Settings menu |
| Ready / Heating | Hold `< + >` | Lock / unlock buttons |
| Heating | Short `<` / `>` | Target temperature ± step |
| Heating | Hold `<` / `>` | Adjust power limit (±5 W) |
| Heating | Short `OK` | Stop heating (back to Ready) |
| Heating | Double `OK` | Cycle preset `P1 → P2 → P3` (keeps heating) |
| Heating | Hold `OK` | Boost mode (while held) |

## Flashing

1. Unplug the soldering iron.
2. Hold **OK** and connect the HS-02A to your PC via USB-C. A drive named `BOOTLOADER` will appear.
3. Copy the firmware file (`IgnisOS_v0.1_HS02A_firmware.bin`, carrying the 16-byte bootloader header) onto that drive.
4. On Linux, flush writes and unmount cleanly (`sync`) so the MSD bootloader does not hang on half-written data.
5. The iron will reboot automatically into **IgnisOS v0.1**.

*Flash at your own risk. App starts at `0x08005800` (104 KB); FNIRSI factory settings page at `0x0801F800` is untouched.*

## Credits & Sources

- **[Ralim/IronOS](https://github.com/Ralim/IronOS)** — original open-source soldering iron firmware (GPL-3.0).
- **[coldjunction/IronOS-HS02A](https://github.com/coldjunction/IronOS-HS02A)** — direct base fork (card theme, retuned PID, CJC & 100°C calibration, browser demo builder).
- **[bugparty/IronOS](https://github.com/bugparty/IronOS)**, **[PanKleszcz/IronOS](https://github.com/PanKleszcz/IronOS)**, **[ok2cm/IronOS](https://github.com/ok2cm/IronOS)** — HS-02 / N32L403 hardware port & `color_160x80` UI.
- **[yakory777/HS-02](https://github.com/yakory777/HS-02)** — community HS-02 improvements reference.
- **[Rashen2001/FNIRSI-HS02A-Reverse-Engineering](https://github.com/Rashen2001/FNIRSI-HS02A-Reverse-Engineering)** — stock firmware reverse-engineering research.
- Fonts: **Inter** and **Fusion Pixel 10px proportional** (SIL Open Font License 1.1).

## License

Published under **GNU General Public License v3.0 (GPL-3.0)**, matching IronOS.
