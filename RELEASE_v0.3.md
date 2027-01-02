# IgnisOS v0.3 — FNIRSI HS-02A

> **Live WebAssembly Emulator:** https://utaocheshir.github.io/IgnisOS/  
> **Standalone Demo:** https://utaocheshir.github.io/IgnisOS/demo/  
> **Author:** banoku · **License:** GPL-3.0

---

## Что нового в v0.3

### Интерфейс и локализация
- **3 языка в одной прошивке (`EN / RU / UA`)**: исправлено обозначение украинского языка с `UK` на **`UA`** в меню прошивки, веб-оболочке, WASM-демо и документации.
- **8 цветовых тем карточек** (вместо 4): *Classic*, *Amber*, *Cyan*, *Contrast*, *Emerald*, *Crimson*, *Violet*, *Slate*.
- Исправлены сбитые цвета RGB565 в палитрах меню, экране загрузки и оверлеях.
- Поправлена вёрстка подвала меню (без наложения текста в EN/RU/UA), версия на экране загрузки (`v0.3 - banoku`) и обрезка текста при выключении (`Остываю...`).

### Калибровка и защиты
- **Цветные мастера калибровки (`EN / RU / UA`)**: переведены на нативный полноцветный UI оба мастера — **CJC** (включая стартовый `CalibrateCJC`) и **100°C (кипяток)**; убрана вспышка ошибки на 1 кадр при выходе из CJC.
- **Термопоправка жал C245 (`-30..+30 °C`)** применяется напрямую к уставке PID.
- **Расширенные жёсткие защиты (`PWM = 0`)**: мгновенное отключение нагрева с локализованным красным экраном и тревогой при:
  - перегреве платы/МК,
  - плохом контакте жала (`≥ 5.0 Ω`),
  - коротком замыкании жала.
- Исправлены границы `BoostTemp` / `SleepTemp` в режиме `°F` и единицы отображения пресетов `P1/P2/P3`.

### Управление и отклик
- **Переключение напряжения `CH224K`**: шаг повтора при удержании `<` / `>` на экране *Ready* ускорен с `1.3` до **`1.0` секунды** (`9 / 12 / 15 / 20 В` с автолимитом Вт).
- **Регулировка лимита мощности**: удержание `<` / `>` при нагреве меняет мощность `5–100 Вт` с шагом `±5 Вт` каждые **`0.4` секунды**.
- **Более быстрый одиночный `OK`**: окно ожидания двойного клика (пресеты `P1 → P2 → P3`) сокращено с `200` до **`~143` мс**.

### Веб-эмулятор (реальная C++ прошивка в WebAssembly)
- Возвращён **полный тестовый стенд** прямо в реальное WASM-демо:
  - живая строка телеметрии `VBUS / TIP / PWR / MCU / LED`,
  - выбор питания (`9V / 12V / 15V / 20V / 24V`),
  - профиль сопротивления жала C245 (`I · 2.1Ω / K · 2.4Ω / BC2 · 2.8Ω`),
  - переключатели: просадка напряжения, нагрузка полигона (`+15W`), перегрев МК, плохой контакт `Ω` и КЗ жала.
- **Очередь фронтов кнопок** с пробуждением кадра по реальному времени — быстрые клики `OK` больше не теряются между кадрами.
- **Реалистичная эмуляция белых светодиодов `LED1` (`<` / `>`) и `LED2` (`OK`)**: плавная яркость `0–10`, дыхание при нагреве, вспышки при остывании, тревога при защите, приглушение при блокировке и полное гашение в Soft OFF.

## Установка / Flashing

1. Отключите паяльник от питания.
2. Зажмите **OK** и подключите HS-02A к ПК по USB-C — появится диск `BOOTLOADER`.
3. Скопируйте файл **`IgnisOS_v0.3_HS02A_EN_firmware.bin`** (внутри уже вшиты все 3 языка: `EN / RU / UA`).
4. На Linux выполните `sync` перед извлечением диска.
5. Паяльник автоматически перезагрузится в **IgnisOS v0.3**.

> ⚠️ Прошиваете на свой страх и риск. Приложение стартует с `0x08005800` (104 КБ); заводские настройки FNIRSI по адресу `0x0801F800` не затрагиваются.  
> *28V EPR аппаратно не поддерживается HS-02A.*

---

## English Summary

- **Languages:** Single firmware image with **`EN / RU / UA`** (fixed Ukrainian label from `UK` to `UA` across firmware, web shell, WASM demo, and docs).
- **UI & Themes:** Expanded from 4 to **8 color themes** (*Classic, Amber, Cyan, Contrast, Emerald, Crimson, Violet, Slate*), fixed RGB565 palettes, boot splash version, shutdown text clipping, and menu footer spacing.
- **Calibration & Safety:** Full-color `EN / RU / UA` **CJC** (including boot-time `CalibrateCJC`) and **100°C boiling-water** wizards, active `-30..+30 °C` tip offset, plus immediate `PWM = 0` cutoffs for **board overheat**, **bad tip contact (`≥ 5.0 Ω`)**, and **shorted tip**.
- **Controls:** Faster **1.0 s** `CH224K` voltage hold repeat (`9/12/15/20V`), tightened **`~143 ms`** `OK` double-click window for `P1 → P2 → P3` presets.
- **Live WASM Bench Demo:** Added PSU (`9–24V`), C245 tip resistance (`2.1 / 2.4 / 2.8 Ω`), voltage sag, `+15W` joint load, overheat / bad contact / short fault triggers, live `VBUS / TIP / PWR / MCU / LED` bar, zero-loss button event queue, and realistic monochrome `LED1 / LED2` emulation.

### Artifacts
- `IgnisOS_v0.3_HS02A_EN_firmware.bin` — flashable image with 16-byte bootloader header (`EN / RU / UA` built in)
- `IgnisOS_v0.3_HS02A_EN.hex` — Intel HEX build
