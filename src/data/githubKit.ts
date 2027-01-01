export interface RepoFileDef {
  id: string;
  filename: string;
  label: string;
  language: string;
  content: string;
}

export const GITHUB_KIT_FILES: RepoFileDef[] = [
  {
    id: 'readme-en',
    filename: 'README.md',
    label: 'README.md (EN)',
    language: 'markdown',
    content: `# IgnisOS

**English** | [Русский](README.ru.md) | [Українська](README.uk.md)

**Custom IronOS-based firmware for FNIRSI HS-02A**  
Version: **v0.1** · Author: **banoku** · License: **GPL-3.0**

> **[Open Interactive Simulator →](https://utaocheshir.github.io/IgnisOS/)** (\`https://utaocheshir.github.io/IgnisOS/\`)  
> Firmware WebAssembly demo (once \`source/\` is added): \`https://utaocheshir.github.io/IgnisOS/demo/\`

## Highlights

- **Bilingual UI (EN / RU)** using the built-in Cyrillic + Latin **Fusion Pixel 10px proportional** bitmap font with smooth **marquee scrolling** for long labels.
- **Games removed** (\`Hs02Blocks\`, \`Hs02Maze\`, \`Hs02Tune\`) to free Flash/RAM inside the N32L403 (**104 KB Flash** / **24 KB RAM**).
- **Grouped 5-category card menu** with 10×10 colored pixel pictograms: *Heating & Power*, *Sleep & Safety*, *UI & Controls*, *Calibration & Tips*, *System*.
- **4 color card themes** (*Classic*, *Amber*, *Cyan*, *Contrast*), display rotation (Right / Left / Auto), and key swap (\`<\` \`>\`).
- **Quick voltage trigger (\`CH224K\`)**: hold \`<\` or \`>\` on the **Ready** screen to step \`9V / 12V / 15V / 20V\` with automatic safe power limit matching (based on C245 tip resistance and PD current caps). *Note: 28V EPR is not supported by HS-02A hardware.*
- **Live power limit**: hold \`<\` or \`>\` while **Heating** to adjust max power (\`5–100 W\`, step \`5 W\`).
- **Adaptive voltage-sag limiter**: smoothly steps down power if \`VBUS\` drops under load (\`≥ 0.6 V\` / \`≥ 1.2 V\`) and recovers gently when stable (\`≤ 0.3 V\`). Target temperature is **never artificially capped** at low voltages.
- **3 Temperature Presets (\`P1 / P2 / P3\`)** via **double-click \`OK\`** on both *Ready* and *Heating* screens (configurable in menu).
- **Hard safety cutoffs**: on bad tip contact (\`Ω\`) or board/MCU overheat, the heater turns **off immediately (\`PWM = 0\`)**, shows a red icon + alarm beep, and requires manual \`OK\` restart after clearing the fault.
- **Persistent lock plaque** (\`LOCKED\` + padlock icon) while keys are locked via long \`< + >\`.
- **Configurable start-up behavior**: *Wait OK* (stock-like) / *Ready screen* / *Auto-heat*.
- **Calibrations preserved**: *Calibrate CJC*, *Calibrate at 100°C (boiling water)*, *Voltage divider*, plus 3 C245 tip offset slots (\`K / BC2 / ILS\`).
- **Subtle monochrome LED animations** (\`LED1\` white \`< >\`, \`LED2\` \`OK\`), toggleable in menu.
- **Power Pulse** keep-alive for power banks, auto-sleep + auto-shutdown, **Boot / Sleep / CRT Shutdown / No-Tip** animations, **Factory Reset**, and **About IgnisOS** screen.

## Controls

| Screen | Action | Result |
|---|---|---|
| Ready | Short \`<\` / \`>\` | Target temperature ± step (default 5°C) |
| Ready | Hold \`<\` / \`>\` | Switch CH224K voltage trigger (9/12/15/20V) + auto W |
| Ready | Short \`OK\` | Start heating |
| Ready | Double \`OK\` | Cycle preset \`P1 → P2 → P3\` |
| Ready | Hold \`OK\` | Open Settings menu |
| Ready / Heating | Hold \`< + >\` | Lock / unlock buttons |
| Heating | Short \`<\` / \`>\` | Target temperature ± step |
| Heating | Hold \`<\` / \`>\` | Adjust power limit (±5 W) |
| Heating | Short \`OK\` | Stop heating (back to Ready) |
| Heating | Double \`OK\` | Cycle preset \`P1 → P2 → P3\` (keeps heating) |
| Heating | Hold \`OK\` | Boost mode (while held) |

## Flashing

1. Unplug the soldering iron.
2. Hold **OK** and connect the HS-02A to your PC via USB-C. A drive named \`BOOTLOADER\` will appear.
3. Copy the firmware file (\`IgnisOS_v0.1_HS02A_firmware.bin\`, carrying the 16-byte bootloader header) onto that drive.
4. On Linux, flush writes and unmount cleanly (\`sync\`) so the MSD bootloader does not hang on half-written data.
5. The iron will reboot automatically into **IgnisOS v0.1**.

*Flash at your own risk. App starts at \`0x08005800\` (104 KB); FNIRSI factory settings page at \`0x0801F800\` is untouched.*

## Credits & Sources

- **[Ralim/IronOS](https://github.com/Ralim/IronOS)** — original open-source soldering iron firmware (GPL-3.0).
- **[coldjunction/IronOS-HS02A](https://github.com/coldjunction/IronOS-HS02A)** — direct base fork (card theme, retuned PID, CJC & 100°C calibration, browser demo builder).
- **[bugparty/IronOS](https://github.com/bugparty/IronOS)**, **[PanKleszcz/IronOS](https://github.com/PanKleszcz/IronOS)**, **[ok2cm/IronOS](https://github.com/ok2cm/IronOS)** — HS-02 / N32L403 hardware port & \`color_160x80\` UI.
- **[yakory777/HS-02](https://github.com/yakory777/HS-02)** — community HS-02 improvements reference.
- **[Rashen2001/FNIRSI-HS02A-Reverse-Engineering](https://github.com/Rashen2001/FNIRSI-HS02A-Reverse-Engineering)** — stock firmware reverse-engineering research.
- Fonts: **Inter** and **Fusion Pixel 10px proportional** (SIL Open Font License 1.1).

## License

Published under **GNU General Public License v3.0 (GPL-3.0)**, matching IronOS. See \`LICENSE\`.
`,
  },
  {
    id: 'readme-ru',
    filename: 'README.ru.md',
    label: 'README.ru.md (RU)',
    language: 'markdown',
    content: `# IgnisOS

[English](README.md) | **Русский** | [Українська](README.uk.md)

**Custom IronOS-based firmware for FNIRSI HS-02A**  
Версия: **v0.1** · Автор: **banoku** · Лицензия: **GPL-3.0**

> **[Открыть интерактивный симулятор →](https://utaocheshir.github.io/IgnisOS/)** (\`https://utaocheshir.github.io/IgnisOS/\`)  
> WebAssembly-демо прошивки (после добавления \`source/\`): \`https://utaocheshir.github.io/IgnisOS/demo/\`

## Основные возможности

- **Два языка (RU / EN)** на базе встроенного шрифта **Fusion Pixel 10px proportional** (латиница + кириллица) с плавной **бегущей строкой** для длинных подписей.
- **Вырезаны встроенные игры** (\`Hs02Blocks\`, \`Hs02Maze\`, \`Hs02Tune\`), чтобы освободить память N32L403 (**104 КБ Flash / 24 КБ RAM**).
- **Сгруппированное меню (5 разделов)** с цветными пиктограммками 10×10 px: *Нагрев и питание*, *Сон и защита*, *Экран и кнопки*, *Калибровка и жала*, *Система*.
- **4 цветовые темы карточек** (*Классика*, *Янтарь*, *Циан*, *Контраст*), поворот экрана (Правша / Левша / Авто) и смена кнопок \`<\` \`>\`.
- **Быстрый триггер напряжения (\`CH224K\`)**: удержание \`<\` / \`>\` на экране **Ready** переключает \`9 / 12 / 15 / 20 В\` с авто-подбором безопасного лимита мощности под жало C245. *28 В EPR аппаратно не поддерживается.*
- **Мощность на лету**: удержание \`<\` / \`>\` при **нагреве** меняет лимит \`5–100 Вт\` (шаг \`5 Вт\`).
- **Адаптивный лимит при просадке \`VBUS\`**: плавно снижает мощность при просадке БП (\`≥ 0.6 / ≥ 1.2 В\`) и возвращает её при стабилизации (\`≤ 0.3 В\`). Целевая температура при низком напряжении **не режется**.
- **3 пресета температуры (\`P1 / P2 / P3\`)** по **двойному нажатию \`OK\`** в режимах *Ready* и *Heating* (значения настраиваются в меню).
- **Жёсткие защиты**: при плохом контакте жала (\`Ω\`) или перегреве платы/МК **нагрев немедленно отключается (\`PWM = 0\`)**, выводятся красный значок и писк; повторный запуск — только вручную по \`OK\`.
- **Постоянная табличка «ЗАБЛОК.» с замочком**, пока экран заблокирован (\`< + >\`).
- **Пункт «Поведение при запуске»**: *Ждать OK* (как в стоке) / *Экран готовности* / *Сразу греть*.
- **Сохранены калибровки** *CJC*, *100°C (кипяток)* и *делитель VBUS*, добавлены 3 слота поправок для жал C245 (\`K / BC2 / ILS\`).
- **Монохромная анимация кнопок** (\`LED1\` белая \`< >\`, \`LED2\` \`OK\`), отключаемая в меню.
- **Power Pulse** для повербанков, автосон + автовыключение, анимации **загрузки (с версией) / сна / отключения (CRT) / No-Tip**, **сброс к заводским** и окно **О прошивке**.

## Управление

| Режим | Действие | Результат |
|---|---|---|
| Ready | Короткое \`<\` / \`>\` | Температура ± шаг (по умолч. 5°C) |
| Ready | Долгое \`<\` / \`>\` | Триггер CH224K (9/12/15/20 В) + авто-Вт |
| Ready | Короткое \`OK\` | Запуск нагрева |
| Ready | Двойное \`OK\` | Пресет \`P1 → P2 → P3\` |
| Ready | Долгое \`OK\` | Открыть меню настроек |
| Ready / Heating | Долгое \`< + >\` | Блокировка / разблокировка |
| Heating | Короткое \`<\` / \`>\` | Температура ± шаг |
| Heating | Долгое \`<\` / \`>\` | Лимит мощности (±5 Вт) |
| Heating | Короткое \`OK\` | Стоп (возврат в Ready) |
| Heating | Двойное \`OK\` | Пресет \`P1 → P2 → P3\` (нагрев продолжается) |
| Heating | Долгое \`OK\` | Boost (пока удерживается) |

## Прошивка

1. Отключите паяльник от питания.
2. Зажмите **OK** и подключите HS-02A к ПК по USB-C — появится диск \`BOOTLOADER\`.
3. Скопируйте файл прошивки (\`IgnisOS_v0.1_HS02A_firmware.bin\`, с 16-байтным заголовком).
4. На Linux обязательно выполните \`sync\` перед извлечением диска.
5. Паяльник автоматически перезагрузится в **IgnisOS v0.1**.

*Прошиваете на свой страх и риск. Приложение стартует с \`0x08005800\` (104 КБ); заводские настройки FNIRSI по адресу \`0x0801F800\` не затрагиваются.*

## Источники и благодарности

- **[Ralim/IronOS](https://github.com/Ralim/IronOS)** — оригинальная прошивка IronOS (GPL-3.0).
- **[coldjunction/IronOS-HS02A](https://github.com/coldjunction/IronOS-HS02A)** — прямой базовый форк (card theme, PID, калибровка CJC/100°C, сборка веб-демо).
- **[bugparty/IronOS](https://github.com/bugparty/IronOS)**, **[PanKleszcz/IronOS](https://github.com/PanKleszcz/IronOS)**, **[ok2cm/IronOS](https://github.com/ok2cm/IronOS)** — порт на железо HS-02 / N32L403.
- **[yakory777/HS-02](https://github.com/yakory777/HS-02)** — ориентир по доработкам под HS-02.
- **[Rashen2001/FNIRSI-HS02A-Reverse-Engineering](https://github.com/Rashen2001/FNIRSI-HS02A-Reverse-Engineering)** — реверс-инжиниринг стоковой прошивки.
- Шрифты: **Inter** и **Fusion Pixel 10px proportional** (SIL OFL 1.1).

## Лицензия

**GNU General Public License v3.0 (GPL-3.0)**, как и IronOS. См. \`LICENSE\`.
`,
  },
  {
    id: 'readme-uk',
    filename: 'README.uk.md',
    label: 'README.uk.md (UA)',
    language: 'markdown',
    content: `# IgnisOS

[English](README.md) | [Русский](README.ru.md) | **Українська**

**Custom IronOS-based firmware for FNIRSI HS-02A**  
Версія: **v0.1** · Автор: **banoku** · Ліцензія: **GPL-3.0**

> **[Відкрити інтерактивний симулятор →](https://utaocheshir.github.io/IgnisOS/)** (\`https://utaocheshir.github.io/IgnisOS/\`)  
> WebAssembly-демо прошивки (після додавання \`source/\`): \`https://utaocheshir.github.io/IgnisOS/demo/\`

## Основні можливості

- **Дві мови (RU / EN)** на основі вбудованого шрифту **Fusion Pixel 10px proportional** (латиниця + кирилиця) з плавним **біжучим рядком** для довгих підписів.
- **Вирізано вбудовані ігри** (\`Hs02Blocks\`, \`Hs02Maze\`, \`Hs02Tune\`), щоб звільнити пам'ять N32L403 (**104 КБ Flash / 24 КБ RAM**).
- **Згруповане меню (5 розділів)** із кольоровими піктограмами 10×10 px: *Нагрів і живлення*, *Сон і захист*, *Екран і кнопки*, *Калібрування і жала*, *Система*.
- **4 колірні теми карток** (*Класика*, *Бурштин*, *Ціан*, *Контраст*), поворот екрана (Правша / Лівша / Авто) та інверсія кнопок \`<\` \`>\`.
- **Швидкий тригер напруги (\`CH224K\`)**: утримання \`<\` / \`>\` на екрані **Ready** перемикає \`9 / 12 / 15 / 20 В\` з авто-підбором безпечного ліміту потужності під жало C245. *28 В EPR апаратно не підтримується.*
- **Потужність на льоту**: утримання \`<\` / \`>\` під час **нагріву** змінює ліміт \`5–100 Вт\` (крок \`5 Вт\`).
- **Адаптивний ліміт при просіданні \`VBUS\`**: плавно знижує потужність при просіданні БЖ (\`≥ 0.6 / ≥ 1.2 В\`) і відновлює її при стабілізації (\`≤ 0.3 В\`). Цільова температура на низькій напрузі **не обмежується**.
- **3 пресети температури (\`P1 / P2 / P3\`)** за **подвійним натисканням \`OK\`** у режимах *Ready* і *Heating* (налаштовуються в меню).
- **Жорсткий захист**: при поганому контакті жала (\`Ω\`) або перегріві плати/МК **нагрів негайно вимикається (\`PWM = 0\`)**, показуються червоний значок і сигнал; повторний старт — лише вручну через \`OK\`.
- **Постійна табличка блокування із замком**, поки екран заблоковано (\`< + >\`).
- **Пункт «Поведінка при запуску»**: *Чекати OK* / *Екран готовності* / *Одразу гріти*.
- **Збережено калібрування** *CJC*, *100°C (окріп)* та *дільник VBUS*, додано 3 слоти поправок для жал C245 (\`K / BC2 / ILS\`).
- **Монохромна анімація кнопок** (\`LED1\` біла \`< >\`, \`LED2\` \`OK\`), вимикається в меню.
- **Power Pulse** для повербанків, автосон + автовимкнення, анімації **завантаження (з версією) / сну / вимкнення (CRT) / No-Tip**, **скидання до заводських** та екран **Про прошивку**.

## Керування

| Режим | Дія | Результат |
|---|---|---|
| Ready | Коротке \`<\` / \`>\` | Температура ± крок (типово 5°C) |
| Ready | Довге \`<\` / \`>\` | Тригер CH224K (9/12/15/20 В) + авто-Вт |
| Ready | Коротке \`OK\` | Старт нагріву |
| Ready | Подвійне \`OK\` | Пресет \`P1 → P2 → P3\` |
| Ready | Довге \`OK\` | Відкрити меню налаштувань |
| Ready / Heating | Довге \`< + >\` | Блокування / розблокування |
| Heating | Коротке \`<\` / \`>\` | Температура ± крок |
| Heating | Довге \`<\` / \`>\` | Ліміт потужності (±5 Вт) |
| Heating | Коротке \`OK\` | Стоп (повернення в Ready) |
| Heating | Подвійне \`OK\` | Пресет \`P1 → P2 → P3\` (нагрів триває) |
| Heating | Довге \`OK\` | Boost (поки утримується) |

## Прошивка

1. Відключіть паяльник від живлення.
2. Затисніть **OK** і підключіть HS-02A до ПК через USB-C — з'явиться диск \`BOOTLOADER\`.
3. Скопіюйте файл прошивки (\`IgnisOS_v0.1_HS02A_firmware.bin\`, із 16-байтним заголовком).
4. На Linux обов'язково виконайте \`sync\` перед відключенням диска.
5. Паяльник автоматично перезавантажиться в **IgnisOS v0.1**.

*Прошиваєте на власний ризик. Прошивка стартує з \`0x08005800\` (104 КБ); заводські налаштування FNIRSI за адресою \`0x0801F800\` не зачіпаються.*

## Джерела та подяки

- **[Ralim/IronOS](https://github.com/Ralim/IronOS)** — оригінальна прошивка IronOS (GPL-3.0).
- **[coldjunction/IronOS-HS02A](https://github.com/coldjunction/IronOS-HS02A)** — базовий форк (card theme, PID, калібрування CJC/100°C, збірка веб-демо).
- **[bugparty/IronOS](https://github.com/bugparty/IronOS)**, **[PanKleszcz/IronOS](https://github.com/PanKleszcz/IronOS)**, **[ok2cm/IronOS](https://github.com/ok2cm/IronOS)** — порт на HS-02 / N32L403.
- **[yakory777/HS-02](https://github.com/yakory777/HS-02)** — орієнтир по доопрацюваннях для HS-02.
- **[Rashen2001/FNIRSI-HS02A-Reverse-Engineering](https://github.com/Rashen2001/FNIRSI-HS02A-Reverse-Engineering)** — реверс-інжиніринг стокової прошивки.
- Шрифти: **Inter** та **Fusion Pixel 10px proportional** (SIL OFL 1.1).

## Ліцензія

**GNU General Public License v3.0 (GPL-3.0)**, як і IronOS. Див. \`LICENSE\`.
`,
  },
  {
    id: 'gh-workflow',
    filename: '.github/workflows/build.yml',
    label: 'build.yml (GitHub Actions)',
    language: 'yaml',
    content: `name: Build IgnisOS v0.1

on:
  push:
    branches: [ main, hs02a-custom ]
    tags: [ 'v*' ]
  pull_request:
  workflow_dispatch:

permissions:
  contents: write

concurrency:
  group: build-\${{ github.ref }}
  cancel-in-progress: true

jobs:
  build-web-demo:
    runs-on: ubuntu-latest
    steps:
      - name: Checkout repository
        uses: actions/checkout@v4

      - name: Check for package.json
        id: check
        run: |
          if [ -f package.json ]; then
            echo "exists=true" >> "$GITHUB_OUTPUT"
          else
            echo "exists=false" >> "$GITHUB_OUTPUT"
          fi

      - name: Set up Node.js
        if: steps.check.outputs.exists == 'true'
        uses: actions/setup-node@v4
        with:
          node-version: '22'

      - name: Install dependencies
        if: steps.check.outputs.exists == 'true'
        run: npm install --no-audit --no-fund --legacy-peer-deps

      - name: Build interactive simulator into docs/ for GitHub Pages
        if: steps.check.outputs.exists == 'true'
        run: |
          npx vite build --base=./ --outDir=docs --emptyOutDir
          touch docs/.nojekyll

      - name: Upload web simulator artifact
        if: steps.check.outputs.exists == 'true'
        uses: actions/upload-artifact@v4
        with:
          name: web-docs
          path: docs/

  build-firmware:
    needs: [build-web-demo]
    runs-on: ubuntu-latest
    steps:
      - name: Checkout repository
        uses: actions/checkout@v4
        with:
          submodules: recursive

      - name: Download built web simulator docs/
        continue-on-error: true
        uses: actions/download-artifact@v4
        with:
          name: web-docs
          path: docs/

      - name: Set up Python
        uses: actions/setup-python@v5
        with:
          python-version: '3.12'

      - name: Install ARM GCC toolchain & Python dependencies
        run: |
          sudo apt-get update
          sudo apt-get install -y gcc-arm-none-eabi binutils-arm-none-eabi libnewlib-arm-none-eabi libstdc++-arm-none-eabi-newlib make gcc git
          pip install --upgrade pip bdflib ziglang

      - name: Prepare firmware source (local source/ or clone coldjunction/IronOS-HS02A)
        id: fw
        run: |
          if [ -f source/Makefile ]; then
            echo "root=." >> "$GITHUB_OUTPUT"
          else
            git clone --depth 1 --branch hs02a-custom --recurse-submodules --shallow-submodules https://github.com/coldjunction/IronOS-HS02A.git _firmware
            echo "root=_firmware" >> "$GITHUB_OUTPUT"
          fi

      - name: Apply IgnisOS v0.1 metadata patch
        run: |
          if [ -f scripts/apply_ignisos_patches.py ]; then
            python3 scripts/apply_ignisos_patches.py "\${{ steps.fw.outputs.root }}"
          fi

      - name: Build IgnisOS HS-02A firmware (EN + optional RU) & WebAssembly demo
        run: |
          FW_ROOT="\${{ steps.fw.outputs.root }}"
          mkdir -p artifacts docs/demo
          make -C "$FW_ROOT/source" model=HS02 firmware-EN -j"$(nproc)"
          cp "$FW_ROOT/source/Hexfile/HS02_EN_firmware.bin" artifacts/IgnisOS_v0.1_HS02A_EN_firmware.bin
          if [ -f "$FW_ROOT/tools/hs02-card-demo/build.sh" ]; then
            chmod +x "$FW_ROOT/tools/hs02-card-demo/build.sh"
            if "$FW_ROOT/tools/hs02-card-demo/build.sh" && [ -f "$FW_ROOT/docs/demo/index.html" ]; then
              cp "$FW_ROOT/docs/demo/index.html" docs/demo/index.html
              cp "$FW_ROOT/docs/demo/index.html" artifacts/demo-index.html
            fi
          fi
          if make -C "$FW_ROOT/source" model=HS02 firmware-RU -j"$(nproc)"; then
            cp "$FW_ROOT/source/Hexfile/HS02_RU_firmware.bin" artifacts/IgnisOS_v0.1_HS02A_RU_firmware.bin
          fi
          [ "$FW_ROOT" = "_firmware" ] && rm -rf _firmware

      - name: Upload firmware .bin & demo artifacts
        uses: actions/upload-artifact@v4
        with:
          name: IgnisOS-v0.1-HS02A-firmware
          path: artifacts/
          if-no-files-found: error

      - name: Commit docs/ for GitHub Pages (/docs)
        if: github.event_name == 'push' && github.ref_name == 'main'
        run: |
          touch docs/.nojekyll
          rmdir docs/demo 2>/dev/null || true
          git config user.name "github-actions[bot]"
          git config user.email "41898282+github-actions[bot]@users.noreply.github.com"
          git add docs/
          git diff --cached --quiet || (git commit -m "chore(pages): rebuild IgnisOS simulator & demo [skip ci]" && git push)

      - name: Create GitHub Release on version tag
        if: startsWith(github.ref, 'refs/tags/v')
        uses: softprops/action-gh-release@v2
        with:
          files: artifacts/*_firmware.bin
`,
  },
];
