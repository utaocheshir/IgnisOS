import { useEffect, useRef } from 'react';
import {
  ActiveOverlay,
  CARD_THEMES,
  FW_AUTHOR,
  FW_NAME,
  FW_VERSION,
  FirmwareSettings,
  MENU_CATEGORIES,
  MENU_ITEMS,
  MenuCategoryId,
  OperatingScreen,
  calcRecommendedPowerW,
} from '../types/firmware';

export interface DisplayState {
  screen: OperatingScreen;
  tipTempC: number;
  targetTempC: number;
  mcuTempC: number;
  vBusV: number;
  nominalVbusV: number;
  powerW: number;
  effectiveLimitW: number;
  tipResistanceOhm: number;
  isBoost: boolean;
  isLocked: boolean;
  sagLimiting: boolean;
  alarmBadContact: boolean;
  alarmOverheat: boolean;
  faultLatched: boolean;
  sleepCountdownSec: number;
  shutdownCountdownSec: number;
  bootProgress: number;
  shutdownProgress: number;
  menuCategory: MenuCategoryId | null;
  menuCatIndex: number;
  menuItemIndex: number;
  menuEditing: boolean;
  menuSlideOffset: number;
  overlay: ActiveOverlay;
  overlayVoltage: number;
  overlayPowerW: number;
  overlayPresetIdx: number;
  overlayPresetTemp: number;
  peakPowerW: number;
  settings: FirmwareSettings;
  reducedMotion: boolean;
}

const W = 160;
const H = 80;

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function drawOhmIcon(ctx: CanvasRenderingContext2D, x: number, y: number, color: string) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(x + 4.5, y + 4.2, 3.2, Math.PI * 0.78, Math.PI * 2.22, false);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x + 1, y + 7.5);
  ctx.lineTo(x + 3.2, y + 7.5);
  ctx.moveTo(x + 5.8, y + 7.5);
  ctx.lineTo(x + 8, y + 7.5);
  ctx.stroke();
  ctx.restore();
}

function drawThermometerIcon(ctx: CanvasRenderingContext2D, x: number, y: number, color: string) {
  ctx.save();
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(x + 3.5, y + 7, 2.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(x + 2.5, y + 1.5, 2, 5);
  ctx.strokeRect(x + 2, y + 0.8, 3, 5.2);
  ctx.restore();
}

function drawLockIcon(ctx: CanvasRenderingContext2D, x: number, y: number, color: string) {
  ctx.save();
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.arc(x + 3.5, y + 3, 2, Math.PI, 0);
  ctx.stroke();
  ctx.fillRect(x + 1, y + 3.5, 5, 4);
  ctx.restore();
}

function drawPulseIcon(ctx: CanvasRenderingContext2D, x: number, y: number, color: string) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(x, y + 4);
  ctx.lineTo(x + 2.5, y + 4);
  ctx.lineTo(x + 4, y + 1);
  ctx.lineTo(x + 5.5, y + 7);
  ctx.lineTo(x + 7, y + 4);
  ctx.lineTo(x + 9, y + 4);
  ctx.stroke();
  ctx.restore();
}

// 10x10 colored pixel pictograms for the 5 grouped menu categories (~22 bytes each in Flash)
function drawCategoryIcon(
  ctx: CanvasRenderingContext2D,
  catId: MenuCategoryId,
  x: number,
  y: number,
  color: string,
  dimmed: boolean
) {
  ctx.save();
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  ctx.globalAlpha = dimmed ? 0.45 : 1;
  ctx.lineWidth = 1;

  if (catId === 'power') {
    // Lightning bolt
    ctx.beginPath();
    ctx.moveTo(x + 6, y + 1);
    ctx.lineTo(x + 2, y + 5.5);
    ctx.lineTo(x + 5, y + 5.5);
    ctx.lineTo(x + 4, y + 9.5);
    ctx.lineTo(x + 8.5, y + 4.5);
    ctx.lineTo(x + 5.5, y + 4.5);
    ctx.closePath();
    ctx.fill();
  } else if (catId === 'safety') {
    // Shield
    ctx.beginPath();
    ctx.moveTo(x + 5, y + 1);
    ctx.lineTo(x + 9, y + 2.5);
    ctx.lineTo(x + 8.2, y + 6.8);
    ctx.lineTo(x + 5, y + 9.5);
    ctx.lineTo(x + 1.8, y + 6.8);
    ctx.lineTo(x + 1, y + 2.5);
    ctx.closePath();
    ctx.stroke();
    ctx.fillRect(x + 4, y + 3.5, 2, 3);
  } else if (catId === 'display') {
    // Mini screen
    ctx.strokeRect(x + 1, y + 1.5, 8, 6);
    ctx.fillRect(x + 3, y + 8.5, 4, 1);
    ctx.fillRect(x + 2.5, y + 3.5, 5, 2);
  } else if (catId === 'calibration') {
    // Mini thermometer
    ctx.beginPath();
    ctx.arc(x + 5, y + 7.5, 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(x + 4, y + 1.5, 2, 5.5);
    ctx.fillRect(x + 7, y + 2.5, 1.5, 1);
    ctx.fillRect(x + 7, y + 4.5, 1.5, 1);
  } else {
    // Info "i" circle
    ctx.beginPath();
    ctx.arc(x + 5, y + 5, 4, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillRect(x + 4.4, y + 2.8, 1.2, 1.2);
    ctx.fillRect(x + 4.4, y + 4.8, 1.2, 2.8);
  }
  ctx.restore();
}

function drawMarqueeText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxW: number,
  timeMs: number,
  color: string,
  font: string,
  animate: boolean
) {
  ctx.save();
  ctx.font = font;
  ctx.fillStyle = color;
  ctx.textBaseline = 'top';
  const measured = ctx.measureText(text).width;

  ctx.beginPath();
  ctx.rect(x, y - 1, maxW, 16);
  ctx.clip();

  if (measured <= maxW || !animate) {
    ctx.fillText(text, x, y);
  } else {
    const span = measured - maxW + 6;
    const speedPxPerSec = 22;
    const scrollMs = (span / speedPxPerSec) * 1000;
    const pauseMs = 950;
    const cycle = pauseMs + scrollMs + pauseMs;
    const phase = timeMs % cycle;
    let offset = 0;
    if (phase < pauseMs) {
      offset = 0;
    } else if (phase > pauseMs + scrollMs) {
      offset = span;
    } else {
      offset = ((phase - pauseMs) / scrollMs) * span;
    }
    ctx.fillText(text, x - offset, y);
  }
  ctx.restore();
}

function formatMinSec(totalSec: number, ru: boolean): string {
  const m = Math.floor(totalSec / 60);
  const s = Math.floor(totalSec % 60);
  if (m > 0) return `${m}${ru ? 'м' : 'm'}${s.toString().padStart(2, '0')}`;
  return `${s}${ru ? 'с' : 's'}`;
}

interface IronCanvasScreenProps {
  state: DisplayState;
}

export function IronCanvasScreen({ state }: IronCanvasScreenProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stateRef = useRef<DisplayState>(state);
  stateRef.current = state;

  useEffect(() => {
    let rafId = 0;
    const render = (timeMs: number) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const s = stateRef.current;
      const ru = s.settings.language === 'ru';
      const theme = CARD_THEMES[s.settings.colorTheme] ?? CARD_THEMES.classic;
      const anim = s.settings.animationsEnabled && !s.reducedMotion;
      const pulse = anim ? 0.5 + 0.5 * Math.sin(timeMs * 0.005) : 0.7;
      const fastBlink = anim ? Math.floor(timeMs / 280) % 2 === 0 : true;
      const rotated = s.settings.orientation === 'left';

      ctx.save();
      ctx.imageSmoothingEnabled = false;
      ctx.fillStyle = '#070A0F';
      ctx.fillRect(0, 0, W, H);

      if (rotated) {
        ctx.translate(W, H);
        ctx.rotate(Math.PI);
      }

      // ----- LIVELIER CRT + EMBER SHUTDOWN ANIMATION -----
      if (s.screen === 'shutdown') {
        const p = s.shutdownProgress;
        if (p < 0.55) {
          const t = p / 0.55;
          roundRect(ctx, 2, 2, W - 4, H - 4, 7);
          ctx.fillStyle = `rgba(28, 16, 8, ${1 - t * 0.6})`;
          ctx.fill();
          ctx.strokeStyle = `rgba(245, 158, 11, ${1 - t * 0.5})`;
          ctx.lineWidth = 1;
          ctx.stroke();

          // Cooling tip ember + tiny drifting sparks
          ctx.fillStyle = '#94A3B8';
          ctx.fillRect(28, 37, 26, 5);
          ctx.fillStyle = `rgba(249, 115, 22, ${Math.max(0.2, 1 - t)})`;
          ctx.beginPath();
          ctx.moveTo(54, 37);
          ctx.lineTo(64, 39.5);
          ctx.lineTo(54, 42);
          ctx.closePath();
          ctx.fill();

          if (anim) {
            for (let i = 0; i < 4; i++) {
              const sx = 66 + t * (10 + i * 7);
              const sy = 38 - Math.sin(t * Math.PI + i) * (6 + i * 3);
              ctx.fillStyle = `rgba(253, 186, 116, ${Math.max(0, 1 - t)})`;
              ctx.fillRect(sx, sy, 2, 2);
            }
          }

          ctx.font = '700 11px "JetBrains Mono", monospace';
          ctx.fillStyle = '#F8FAFC';
          ctx.fillText(FW_NAME, 78, 36);
          ctx.font = '500 8px "Plus Jakarta Sans", sans-serif';
          ctx.fillStyle = '#FCD34D';
          ctx.fillText(ru ? 'Остываю... Пока!' : 'Cooling... Bye!', 78, 49);
        } else {
          // Retro CRT horizontal line collapse -> glowing dot
          const t = (p - 0.55) / 0.45;
          const barW = Math.max(2, Math.round((1 - t) * 144));
          const barH = t < 0.4 ? Math.max(2, Math.round((1 - t * 2.5) * 26)) : 2;
          const alpha = Math.max(0.06, 1 - t * 0.94);
          ctx.fillStyle = `rgba(251, 191, 36, ${alpha})`;
          ctx.fillRect((W - barW) / 2, (H - barH) / 2, barW, barH);
        }
        ctx.restore();
        rafId = requestAnimationFrame(render);
        return;
      }

      // ----- BOOT ANIMATION (IgnisOS v0.1) -----
      if (s.screen === 'boot') {
        const p = s.bootProgress;
        roundRect(ctx, 4, 4, W - 8, H - 8, 7);
        ctx.fillStyle = '#0F1520';
        ctx.fill();
        ctx.strokeStyle = `rgba(245, 158, 11, ${0.4 + p * 0.5})`;
        ctx.lineWidth = 1.1;
        ctx.stroke();

        // Flame + C245 cartridge glyph
        const tipX = Math.round(16 + Math.min(1, p * 1.4) * 12);
        ctx.fillStyle = '#334155';
        ctx.fillRect(tipX - 6, 20, 9, 8);
        ctx.fillStyle = '#94A3B8';
        ctx.fillRect(tipX + 3, 22, 20, 4);
        ctx.fillStyle = '#F59E0B';
        ctx.beginPath();
        ctx.moveTo(tipX + 23, 22);
        ctx.lineTo(tipX + 31, 24);
        ctx.lineTo(tipX + 23, 26);
        ctx.closePath();
        ctx.fill();

        ctx.font = '700 13px "JetBrains Mono", monospace';
        ctx.fillStyle = '#F8FAFC';
        ctx.fillText(FW_NAME, 66, 28);
        ctx.font = '600 8px "JetBrains Mono", monospace';
        ctx.fillStyle = '#F59E0B';
        ctx.fillText(`${FW_VERSION} · ${FW_AUTHOR}`, 66, 39);

        ctx.fillStyle = '#1E293B';
        ctx.fillRect(18, 53, 124, 5);
        ctx.fillStyle = '#F59E0B';
        ctx.fillRect(18, 53, Math.round(124 * p), 5);

        ctx.font = '500 7px "JetBrains Mono", monospace';
        ctx.fillStyle = '#94A3B8';
        ctx.textAlign = 'center';
        ctx.fillText(
          `CH224: ${s.nominalVbusV.toFixed(0)}V · C245 ${s.tipResistanceOhm.toFixed(1)}Ω`,
          W / 2,
          68
        );
        ctx.textAlign = 'left';

        ctx.restore();
        rafId = requestAnimationFrame(render);
        return;
      }

      // ----- WAIT OK START SCREEN (StartupMode = waitOk) -----
      if (s.screen === 'waitOk') {
        roundRect(ctx, 3, 3, W - 6, H - 6, 7);
        ctx.fillStyle = '#0C1420';
        ctx.fill();
        ctx.strokeStyle = anim ? `rgba(245, 158, 11, ${0.45 + pulse * 0.45})` : '#F59E0B';
        ctx.lineWidth = 1.2;
        ctx.stroke();

        ctx.font = '700 12px "JetBrains Mono", monospace';
        ctx.fillStyle = '#F8FAFC';
        ctx.textAlign = 'center';
        ctx.fillText(`${FW_NAME} ${FW_VERSION}`, W / 2, 26);

        ctx.font = '600 9px "Plus Jakarta Sans", sans-serif';
        ctx.fillStyle = fastBlink ? '#FCD34D' : '#94A3B8';
        ctx.fillText(ru ? 'Нажмите OK для старта' : 'Press OK to start', W / 2, 46);

        ctx.font = '500 7.5px "JetBrains Mono", monospace';
        ctx.fillStyle = '#64748B';
        ctx.fillText(
          `${s.vBusV.toFixed(1)}V · ${s.settings.manualPowerLimitW}W · ${s.settings.activeTip}`,
          W / 2,
          66
        );
        ctx.textAlign = 'left';

        drawBrightnessOverlay(ctx, s.settings.displayBrightness);
        ctx.restore();
        rafId = requestAnimationFrame(render);
        return;
      }

      // ----- ABOUT SCREEN (IgnisOS v0.1 by banoku) -----
      if (s.screen === 'about') {
        roundRect(ctx, 2, 2, W - 4, H - 4, 7);
        ctx.fillStyle = theme.menuBg;
        ctx.fill();
        ctx.strokeStyle = '#F59E0B';
        ctx.lineWidth = 1.1;
        ctx.stroke();

        ctx.font = '700 10px "JetBrains Mono", monospace';
        ctx.fillStyle = '#F8FAFC';
        ctx.fillText(`${FW_NAME} ${FW_VERSION}`, 9, 15);
        ctx.textAlign = 'right';
        ctx.fillStyle = '#F59E0B';
        ctx.font = '600 7.5px "JetBrains Mono", monospace';
        ctx.fillText(`by ${FW_AUTHOR}`, W - 9, 14);
        ctx.textAlign = 'left';

        ctx.fillStyle = '#1E293B';
        ctx.fillRect(8, 20, W - 16, 1);

        ctx.font = '500 7px "JetBrains Mono", monospace';
        ctx.fillStyle = '#CBD5E1';
        ctx.fillText('IronOS / coldjunction / bugparty', 9, 31);
        ctx.fillStyle = '#7DD3FC';
        ctx.fillText('MCU: N32L403 · 104K / 24K', 9, 43);
        ctx.fillStyle = '#94A3B8';
        ctx.fillText('LCD: ST7735S · PD: CH224K', 9, 54);

        ctx.fillStyle = '#141B27';
        ctx.fillRect(3, H - 14, W - 6, 11);
        ctx.font = '600 7px "JetBrains Mono", monospace';
        ctx.fillStyle = '#64748B';
        ctx.fillText('GPL-3.0', 8, H - 5.5);
        ctx.textAlign = 'right';
        ctx.fillStyle = '#F59E0B';
        ctx.fillText(ru ? 'OK / Hold назад' : 'OK back', W - 8, H - 5.5);
        ctx.textAlign = 'left';

        drawBrightnessOverlay(ctx, s.settings.displayBrightness);
        ctx.restore();
        rafId = requestAnimationFrame(render);
        return;
      }

      // ----- FACTORY RESET CONFIRMATION SCREEN -----
      if (s.screen === 'factoryReset') {
        roundRect(ctx, 2, 2, W - 4, H - 4, 7);
        ctx.fillStyle = '#240E10';
        ctx.fill();
        ctx.strokeStyle = '#EF4444';
        ctx.lineWidth = 1.25;
        ctx.stroke();

        ctx.font = '700 9px "Plus Jakarta Sans", sans-serif';
        ctx.fillStyle = '#FCA5A5';
        ctx.textAlign = 'center';
        ctx.fillText(ru ? 'Сброс настроек?' : 'Factory reset?', W / 2, 26);
        ctx.font = '500 7.5px "Plus Jakarta Sans", sans-serif';
        ctx.fillStyle = '#E2E8F0';
        ctx.fillText(
          ru ? 'Все параметры станут по умолч.' : 'Restore all defaults & cal?',
          W / 2,
          44
        );
        ctx.textAlign = 'left';

        ctx.fillStyle = '#1A0A0B';
        ctx.fillRect(3, H - 14, W - 6, 11);
        ctx.font = '600 7px "JetBrains Mono", monospace';
        ctx.fillStyle = '#94A3B8';
        ctx.fillText(ru ? '< / > отмена' : '< / > cancel', 8, H - 5.5);
        ctx.textAlign = 'right';
        ctx.fillStyle = '#EF4444';
        ctx.fillText(ru ? 'OK сбросить' : 'OK reset', W - 8, H - 5.5);
        ctx.textAlign = 'left';

        drawBrightnessOverlay(ctx, s.settings.displayBrightness);
        ctx.restore();
        rafId = requestAnimationFrame(render);
        return;
      }

      // ----- BOILING WATER 100°C CALIBRATION SCREEN -----
      if (s.screen === 'cal100') {
        roundRect(ctx, 2, 2, W - 4, H - 4, 7);
        ctx.fillStyle = '#071928';
        ctx.fill();
        ctx.strokeStyle = '#38BDF8';
        ctx.lineWidth = 1.3;
        ctx.stroke();

        ctx.font = '700 8px "JetBrains Mono", monospace';
        ctx.fillStyle = '#7DD3FC';
        ctx.fillText(ru ? 'КАЛИБРОВКА 100°C' : 'CALIBRATE 100°C', 9, 13);

        ctx.strokeStyle = '#94A3B8';
        ctx.lineWidth = 1;
        ctx.strokeRect(12, 32, 28, 28);
        ctx.fillStyle = 'rgba(14, 165, 233, 0.35)';
        ctx.fillRect(13, 40, 26, 19);
        ctx.fillStyle = '#E2E8F0';
        ctx.fillRect(24, 21, 3, 27);
        if (anim) {
          for (let i = 0; i < 3; i++) {
            const by = 56 - ((timeMs * 0.025 + i * 6) % 16);
            ctx.fillStyle = '#BAE6FD';
            ctx.fillRect(16 + i * 8, by, 2, 2);
          }
        }

        ctx.font = '500 8px "Plus Jakarta Sans", sans-serif';
        ctx.fillStyle = '#E2E8F0';
        ctx.fillText(ru ? 'Опустите жало' : 'Dip cold tip in', 50, 32);
        ctx.fillText(ru ? 'в кипящую воду' : 'boiling water', 50, 44);
        ctx.font = '600 7px "JetBrains Mono", monospace';
        ctx.fillStyle = '#38BDF8';
        ctx.fillText(ru ? 'Нагрев отключён' : 'Heater OFF', 50, 56);

        ctx.fillStyle = '#0B2336';
        ctx.fillRect(3, H - 14, W - 6, 11);
        ctx.font = '600 7px "JetBrains Mono", monospace';
        ctx.fillStyle = '#94A3B8';
        ctx.fillText(ru ? 'Hold OK отмена' : 'Hold OK cancel', 8, H - 5.5);
        ctx.textAlign = 'right';
        ctx.fillStyle = '#F59E0B';
        ctx.fillText(ru ? 'OK запомнить' : 'OK capture', W - 8, H - 5.5);
        ctx.textAlign = 'left';

        drawBrightnessOverlay(ctx, s.settings.displayBrightness);
        ctx.restore();
        rafId = requestAnimationFrame(render);
        return;
      }

      // ----- CJC COLD-JUNCTION CALIBRATION SCREEN -----
      if (s.screen === 'calCjc') {
        const isWarm = s.mcuTempC >= 35;
        roundRect(ctx, 2, 2, W - 4, H - 4, 7);
        ctx.fillStyle = isWarm ? '#231308' : '#091A14';
        ctx.fill();
        ctx.strokeStyle = isWarm ? '#F59E0B' : '#10B981';
        ctx.lineWidth = 1.3;
        ctx.stroke();

        ctx.font = '700 8px "JetBrains Mono", monospace';
        ctx.fillStyle = isWarm ? '#FCD34D' : '#6EE7B7';
        ctx.fillText(ru ? 'КАЛИБРОВКА CJC' : 'CALIBRATE CJC', 9, 13);

        ctx.font = '600 8px "Plus Jakarta Sans", sans-serif';
        ctx.fillStyle = '#F8FAFC';
        if (isWarm) {
          ctx.fillText(
            ru ? `Плата тёплая (${Math.round(s.mcuTempC)}°C)!` : `Iron is warm (${Math.round(s.mcuTempC)}°C)!`,
            10,
            34
          );
          ctx.fillStyle = '#FDE68A';
          ctx.font = '500 7.5px "Plus Jakarta Sans", sans-serif';
          ctx.fillText(ru ? 'Всё равно записать ноль?' : 'Calibrate anyway?', 10, 48);
        } else {
          ctx.fillText(ru ? 'Паяльник холодный — ОК' : 'Iron is cold — ready', 10, 34);
          ctx.fillStyle = '#94A3B8';
          ctx.font = '500 7.5px "JetBrains Mono", monospace';
          ctx.fillText(`MCU: ${Math.round(s.mcuTempC)}°C · Zero: ${s.settings.cjcOffsetUv}µV`, 10, 48);
        }

        ctx.fillStyle = '#111827';
        ctx.fillRect(3, H - 14, W - 6, 11);
        ctx.font = '600 7px "JetBrains Mono", monospace';
        ctx.fillStyle = '#94A3B8';
        ctx.fillText(ru ? '< / > отмена' : '< / > cancel', 8, H - 5.5);
        ctx.textAlign = 'right';
        ctx.fillStyle = isWarm ? '#F59E0B' : '#10B981';
        ctx.fillText(ru ? 'OK сохранить' : 'OK save', W - 8, H - 5.5);
        ctx.textAlign = 'left';

        drawBrightnessOverlay(ctx, s.settings.displayBrightness);
        ctx.restore();
        rafId = requestAnimationFrame(render);
        return;
      }

      // ----- NO TIP ANIMATION -----
      if (s.screen === 'noTip') {
        roundRect(ctx, 2, 2, W - 4, H - 4, 7);
        ctx.fillStyle = '#1F0C0E';
        ctx.fill();
        ctx.strokeStyle = fastBlink ? '#EF4444' : '#7F1D1D';
        ctx.lineWidth = 1.5;
        ctx.stroke();

        ctx.font = '600 9px "JetBrains Mono", monospace';
        ctx.fillStyle = '#FCA5A5';
        ctx.textAlign = 'right';
        ctx.fillText(`${s.vBusV.toFixed(1)}V`, W - 9, 13);
        ctx.textAlign = 'left';

        ctx.font = '700 10px "Plus Jakarta Sans", sans-serif';
        ctx.fillStyle = '#FCA5A5';
        ctx.fillText(ru ? 'НЕТ ЖАЛА' : 'NO TIP', 10, 14);

        const slide = anim ? Math.sin(timeMs * 0.004) * 14 : 0;
        ctx.fillStyle = '#334155';
        roundRect(ctx, 20, 36, 46, 16, 4);
        ctx.fill();
        ctx.fillStyle = '#F59E0B';
        ctx.fillRect(62, 39, 4, 10);
        const cx = Math.round(92 + slide);
        ctx.fillStyle = '#CBD5E1';
        ctx.fillRect(cx, 41, 34, 6);
        ctx.fillStyle = '#F8FAFC';
        ctx.beginPath();
        ctx.moveTo(cx + 34, 41);
        ctx.lineTo(cx + 44, 44);
        ctx.lineTo(cx + 34, 47);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#94A3B8';
        ctx.fillRect(cx - 2, 39, 5, 10);

        ctx.font = '500 8px "Plus Jakarta Sans", sans-serif';
        ctx.fillStyle = '#E2E8F0';
        ctx.textAlign = 'center';
        ctx.fillText(ru ? 'Вставьте жало C245' : 'Insert C245 tip', W / 2, 69);
        ctx.textAlign = 'left';

        drawBrightnessOverlay(ctx, s.settings.displayBrightness);
        ctx.restore();
        rafId = requestAnimationFrame(render);
        return;
      }

      // ----- SLEEP ANIMATION -----
      if (s.screen === 'sleep') {
        const bgGrad = ctx.createLinearGradient(0, 0, 0, H);
        bgGrad.addColorStop(0, '#091526');
        bgGrad.addColorStop(1, '#060B14');
        roundRect(ctx, 2, 2, W - 4, H - 4, 7);
        ctx.fillStyle = bgGrad;
        ctx.fill();
        ctx.strokeStyle = `rgba(56, 189, 248, ${0.28 + pulse * 0.42})`;
        ctx.lineWidth = 1.2;
        ctx.stroke();

        ctx.font = '600 8px "JetBrains Mono", monospace';
        ctx.fillStyle = '#7DD3FC';
        ctx.fillText(ru ? 'СОН' : 'SLEEP', 9, 13);
        ctx.textAlign = 'right';
        ctx.fillStyle = '#94A3B8';
        ctx.fillText(`${s.vBusV.toFixed(1)}V`, W - 9, 13);
        ctx.textAlign = 'left';

        ctx.font = '700 32px "JetBrains Mono", monospace';
        ctx.fillStyle = '#E0F2FE';
        ctx.fillText(`${Math.round(s.tipTempC)}°`, 12, 50);

        if (anim) {
          const zShift = (timeMs * 0.018) % 24;
          ctx.font = '700 9px "JetBrains Mono", monospace';
          ctx.fillStyle = `rgba(56, 189, 248, ${Math.max(0.15, 1 - zShift / 24)})`;
          ctx.fillText('Z', 112 + zShift * 0.25, 42 - zShift * 0.55);
          const zShift2 = ((timeMs * 0.018) + 12) % 24;
          ctx.font = '700 7px "JetBrains Mono", monospace';
          ctx.fillStyle = `rgba(125, 211, 252, ${Math.max(0.15, 1 - zShift2 / 24)})`;
          ctx.fillText('z', 124 + zShift2 * 0.2, 48 - zShift2 * 0.55);
        } else {
          ctx.font = '700 10px "JetBrains Mono", monospace';
          ctx.fillStyle = '#38BDF8';
          ctx.fillText('Zzz', 112, 42);
        }

        ctx.font = '500 7.5px "JetBrains Mono", monospace';
        ctx.fillStyle = '#64748B';
        const offText =
          s.settings.shutdownTimeoutMin > 0
            ? `${ru ? 'ВЫКЛ ' : 'OFF '}${formatMinSec(s.shutdownCountdownSec, ru)}`
            : `${ru ? 'ЦЕЛЬ ' : 'SET '}${s.settings.sleepTempC}°`;
        ctx.fillText(offText, 12, 68);
        ctx.textAlign = 'right';
        ctx.fillStyle = '#38BDF8';
        ctx.fillText(`${Math.round(s.powerW)}W`, W - 9, 68);
        ctx.textAlign = 'left';

        renderAlarms(ctx, s, fastBlink);
        drawBrightnessOverlay(ctx, s.settings.displayBrightness);
        ctx.restore();
        rafId = requestAnimationFrame(render);
        return;
      }

      // ----- GROUPED 5-CATEGORY MENU WITH COLORED 10×10 PICTOGRAMS -----
      if (s.screen === 'menu') {
        roundRect(ctx, 2, 2, W - 4, H - 4, 7);
        ctx.fillStyle = theme.menuBg;
        ctx.fill();
        ctx.strokeStyle = theme.menuBorder;
        ctx.lineWidth = 1;
        ctx.stroke();

        const inCategory = s.menuCategory !== null;
        const activeCat = inCategory
          ? MENU_CATEGORIES.find((c) => c.id === s.menuCategory)
          : null;
        const list = inCategory
          ? MENU_ITEMS.filter((i) => i.category === s.menuCategory)
          : MENU_CATEGORIES;
        const curIdx = inCategory ? s.menuItemIndex : s.menuCatIndex;

        ctx.font = '600 8px "JetBrains Mono", monospace';
        ctx.fillStyle = '#94A3B8';
        const headerTitle = s.menuEditing
          ? ru
            ? 'ИЗМЕНЕНИЕ'
            : 'EDIT'
          : activeCat
          ? activeCat.label[s.settings.language].toUpperCase()
          : ru
          ? 'НАСТРОЙКИ'
          : 'SETTINGS';
        ctx.fillText(headerTitle.slice(0, 18), 8, 12);
        ctx.textAlign = 'right';
        ctx.fillText(`${curIdx + 1}/${list.length}`, W - 8, 12);
        ctx.textAlign = 'left';

        ctx.fillStyle = '#1E293B';
        ctx.fillRect(6, 16, W - 12, 1);

        const slideY = anim ? s.menuSlideOffset : 0;
        const rows = [-1, 0, 1];
        rows.forEach((rel) => {
          const idx = (curIdx + rel + list.length) % list.length;
          const entry = list[idx];
          const isCurrent = rel === 0;
          const ry = Math.round(20 + (rel + 1) * 16 + slideY);
          if (ry < 14 || ry > 60) return;

          if (isCurrent) {
            roundRect(ctx, 6, ry - 1, W - 12, 15, 3);
            ctx.fillStyle = s.menuEditing ? theme.menuEditBg : theme.menuActiveBg;
            ctx.fill();
            ctx.strokeStyle = s.menuEditing ? theme.menuEditAccent : theme.menuAccent;
            ctx.lineWidth = 0.8;
            ctx.stroke();
          }

          let textStartX = 10;
          if (!inCategory) {
            const cat = entry as (typeof MENU_CATEGORIES)[number];
            drawCategoryIcon(ctx, cat.id, 9, ry + 1.5, cat.iconColor, !isCurrent);
            textStartX = 22;
          }

          const val = inCategory
            ? (entry as (typeof MENU_ITEMS)[number]).getValue(s.settings)
            : (entry as (typeof MENU_CATEGORIES)[number]).shortValue(s.settings);

          ctx.font = isCurrent
            ? '600 7.5px "JetBrains Mono", monospace'
            : '500 7px "JetBrains Mono", monospace';
          const valW = ctx.measureText(val).width;
          const labelMaxW = W - textStartX - 15 - valW;

          drawMarqueeText(
            ctx,
            entry.label[s.settings.language],
            textStartX,
            ry + 3,
            Math.max(32, labelMaxW),
            timeMs,
            isCurrent ? '#F8FAFC' : '#64748B',
            isCurrent
              ? '600 8px "Plus Jakarta Sans", sans-serif'
              : '400 7px "Plus Jakarta Sans", sans-serif',
            isCurrent && anim
          );

          ctx.font = isCurrent
            ? '700 7.5px "JetBrains Mono", monospace'
            : '500 7px "JetBrains Mono", monospace';
          ctx.fillStyle = isCurrent
            ? s.menuEditing
              ? theme.menuEditAccent
              : theme.menuAccent
            : '#475569';
          ctx.textAlign = 'right';
          ctx.fillText(val, W - 10, ry + 10);
          ctx.textAlign = 'left';
        });

        ctx.fillStyle = '#141B27';
        ctx.fillRect(3, H - 14, W - 6, 11);
        ctx.font = '600 7px "JetBrains Mono", monospace';
        ctx.fillStyle = '#94A3B8';
        ctx.fillText(
          s.menuEditing ? (ru ? '− умен.' : '- dec') : ru ? '< пред.' : '< prev',
          8,
          H - 5.5
        );
        ctx.textAlign = 'center';
        ctx.fillText(
          s.menuEditing ? (ru ? '+ увел.' : '+ inc') : ru ? '> след.' : '> next',
          W / 2 - 4,
          H - 5.5
        );
        ctx.textAlign = 'right';
        ctx.fillStyle = '#F59E0B';
        ctx.fillText(
          s.menuEditing
            ? ru
              ? 'OK сохр.'
              : 'OK save'
            : inCategory
            ? ru
              ? 'OK изм.'
              : 'OK edit'
            : ru
            ? 'OK откр.'
            : 'OK open',
          W - 8,
          H - 5.5
        );
        ctx.textAlign = 'left';

        drawBrightnessOverlay(ctx, s.settings.displayBrightness);
        ctx.restore();
        rafId = requestAnimationFrame(render);
        return;
      }

      // ----- READY / HEATING / BOOST CARD SCREEN -----
      const isHeating = s.screen === 'heating';
      const atTarget = isHeating && Math.abs(s.tipTempC - s.targetTempC) <= 4;
      const isHotIdle = !isHeating && s.tipTempC >= 55;
      const lowVoltWarn = s.nominalVbusV <= 9 && s.targetTempC >= 350;

      let cardBg = theme.readyBg;
      let cardBorder = theme.readyBorder;
      let statusLabel = ru ? 'ГОТОВ' : 'READY';
      let labelColor = theme.readyText;

      if (s.faultLatched) {
        cardBg = '#280A0C';
        cardBorder = fastBlink ? '#EF4444' : '#7F1D1D';
        statusLabel = ru ? 'ЗАЩИТА!' : 'FAULT!';
        labelColor = '#FCA5A5';
      } else if (s.isBoost) {
        cardBg = theme.boostBg;
        cardBorder = theme.boostBorder;
        statusLabel = 'BOOST';
        labelColor = theme.boostText;
      } else if (isHeating) {
        if (atTarget) {
          cardBg = theme.holdBg;
          cardBorder = theme.holdBorder;
          statusLabel = ru ? 'НАГРЕВ' : 'HEAT';
          labelColor = theme.holdText;
        } else {
          cardBg = theme.heatBg;
          cardBorder = theme.heatBorder;
          statusLabel = ru ? 'РАЗГОН' : 'RAMP';
          labelColor = theme.heatText;
        }
      } else if (isHotIdle) {
        cardBg = theme.heatBg;
        cardBorder = theme.heatBorder;
        statusLabel = ru ? 'ГОРЯЧО' : 'HOT';
        labelColor = theme.heatText;
      }

      roundRect(ctx, 2, 2, W - 4, H - 4, 7);
      ctx.fillStyle = cardBg;
      ctx.fill();
      ctx.globalAlpha = isHeating && !atTarget && anim ? 0.65 + pulse * 0.35 : 1;
      ctx.strokeStyle = cardBorder;
      ctx.lineWidth = 1.25;
      ctx.stroke();
      ctx.globalAlpha = 1;

      ctx.font = '700 8px "JetBrains Mono", monospace';
      ctx.fillStyle = labelColor;
      ctx.fillText(statusLabel, 9, 13);

      let iconX = 52;
      if (s.settings.powerPulseW > 0) {
        drawPulseIcon(ctx, iconX, 6, '#38BDF8');
        iconX += 12;
      }
      if (s.sagLimiting) {
        ctx.font = '700 7px "JetBrains Mono", monospace';
        ctx.fillStyle = '#F59E0B';
        ctx.fillText('↓V', iconX, 13);
        iconX += 14;
      } else if (lowVoltWarn) {
        ctx.font = '700 6.5px "JetBrains Mono", monospace';
        ctx.fillStyle = '#FBBF24';
        ctx.fillText('LOW V', iconX, 13);
      }

      ctx.font = '600 9px "JetBrains Mono", monospace';
      ctx.fillStyle = s.sagLimiting ? '#FBBF24' : '#CBD5E1';
      ctx.textAlign = 'right';
      ctx.fillText(`${s.vBusV.toFixed(1)}V`, W - 9, 13);
      ctx.textAlign = 'left';

      ctx.font = '700 34px "JetBrains Mono", monospace';
      ctx.fillStyle = '#F8FAFC';
      ctx.fillText(`${Math.round(s.tipTempC)}°`, 10, 50);

      if (isHeating && !atTarget && anim) {
        ctx.strokeStyle = s.isBoost ? 'rgba(249,115,22,0.75)' : 'rgba(245,158,11,0.6)';
        ctx.lineWidth = 1;
        for (let i = 0; i < 3; i++) {
          const wy = 24 - ((timeMs * 0.02 + i * 7) % 14);
          const wx = 98 + i * 6;
          ctx.beginPath();
          ctx.moveTo(wx, wy + 5);
          ctx.quadraticCurveTo(wx + 2, wy + 2.5, wx, wy);
          ctx.stroke();
        }
      }

      ctx.textAlign = 'right';
      ctx.font = '500 7px "JetBrains Mono", monospace';
      ctx.fillStyle = '#94A3B8';
      ctx.fillText(`${ru ? 'ЦЕЛЬ' : 'SET'} · ${s.settings.activeTip}`, W - 9, 28);
      ctx.font = '700 16px "JetBrains Mono", monospace';
      ctx.fillStyle = s.isBoost ? '#FDBA74' : '#E2E8F0';
      ctx.fillText(`${s.targetTempC}°`, W - 9, 44);
      ctx.font = '500 7px "JetBrains Mono", monospace';
      ctx.fillStyle = s.sagLimiting ? '#FBBF24' : '#64748B';
      ctx.fillText(
        s.sagLimiting
          ? `${ru ? 'ЛИМ' : 'LIM'} ${Math.round(s.effectiveLimitW)}W`
          : `${ru ? 'МАКС' : 'MAX'} ${s.settings.manualPowerLimitW}W`,
        W - 9,
        54
      );
      ctx.textAlign = 'left';

      // Bottom power bar with peak-hold marker
      const barX = 9;
      const barY = 63;
      const barMaxW = 104;
      const barH = 8;
      ctx.fillStyle = '#070A0F';
      ctx.fillRect(barX, barY, barMaxW, barH);
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 0.7;
      ctx.strokeRect(barX, barY, barMaxW, barH);

      const denom = Math.max(10, s.settings.manualPowerLimitW);
      const fillFrac = Math.min(1, s.powerW / denom);
      const peakFrac = Math.min(1, s.peakPowerW / denom);
      const fillW = Math.round(barMaxW * fillFrac);

      if (fillW > 0) {
        const grad = ctx.createLinearGradient(barX, 0, barX + barMaxW, 0);
        grad.addColorStop(0, theme.barStart);
        grad.addColorStop(0.65, theme.barMid);
        grad.addColorStop(1, theme.barEnd);
        ctx.fillStyle = grad;
        ctx.fillRect(barX + 1, barY + 1, Math.max(1, fillW - 1), barH - 2);
      }

      if (s.peakPowerW >= 2) {
        const px = barX + Math.round(barMaxW * peakFrac);
        ctx.fillStyle = '#F8FAFC';
        ctx.fillRect(Math.min(barX + barMaxW - 1, px), barY, 1.5, barH);
      }

      ctx.font = '700 10px "JetBrains Mono", monospace';
      ctx.fillStyle = isHeating ? '#F8FAFC' : '#64748B';
      ctx.textAlign = 'right';
      ctx.fillText(`${Math.round(s.powerW)}W`, W - 9, 71);
      ctx.textAlign = 'left';

      renderAlarms(ctx, s, fastBlink);

      // PERSISTENT LOCK PLAQUE (stays visible while locked!)
      if (s.isLocked) {
        roundRect(ctx, 26, 23, W - 52, 20, 4);
        ctx.fillStyle = 'rgba(15, 23, 42, 0.94)';
        ctx.fill();
        ctx.strokeStyle = '#F59E0B';
        ctx.lineWidth = 1.1;
        ctx.stroke();
        drawLockIcon(ctx, 36, 29, '#FBBF24');
        ctx.font = '700 8px "JetBrains Mono", monospace';
        ctx.fillStyle = '#FDE68A';
        ctx.fillText(ru ? 'ЗАБЛОК.' : 'LOCKED', 48, 36);
      }

      // Transient overlays (voltage, power, preset P1/P2/P3)
      if (s.overlay === 'voltage') {
        const recW = calcRecommendedPowerW(
          (s.overlayVoltage as 5 | 9 | 12 | 20) || 20,
          s.tipResistanceOhm
        );
        roundRect(ctx, 18, 18, W - 36, 44, 6);
        ctx.fillStyle = 'rgba(8, 22, 34, 0.96)';
        ctx.fill();
        ctx.strokeStyle = '#06B6D4';
        ctx.lineWidth = 1.4;
        ctx.stroke();
        ctx.font = '600 8px "JetBrains Mono", monospace';
        ctx.fillStyle = '#67E8F9';
        ctx.textAlign = 'center';
        ctx.fillText(ru ? 'ТРИГГЕР CH224' : 'CH224 TRIGGER', W / 2, 30);
        ctx.font = '700 16px "JetBrains Mono", monospace';
        ctx.fillStyle = '#F8FAFC';
        ctx.fillText(`${s.overlayVoltage} V`, W / 2, 47);
        ctx.font = '500 7px "JetBrains Mono", monospace';
        ctx.fillStyle = '#94A3B8';
        ctx.fillText(`${ru ? 'Авто-лимит' : 'Auto limit'}: ${recW}W`, W / 2, 57);
        ctx.textAlign = 'left';
      } else if (s.overlay === 'power') {
        roundRect(ctx, 18, 18, W - 36, 44, 6);
        ctx.fillStyle = 'rgba(30, 18, 8, 0.96)';
        ctx.fill();
        ctx.strokeStyle = '#F59E0B';
        ctx.lineWidth = 1.4;
        ctx.stroke();
        ctx.font = '600 8px "JetBrains Mono", monospace';
        ctx.fillStyle = '#FCD34D';
        ctx.textAlign = 'center';
        ctx.fillText(ru ? 'ЛИМИТ МОЩНОСТИ' : 'POWER LIMIT', W / 2, 30);
        ctx.font = '700 16px "JetBrains Mono", monospace';
        ctx.fillStyle = '#F8FAFC';
        ctx.fillText(`${s.overlayPowerW}W · ${s.overlayPowerW}%`, W / 2, 47);
        ctx.font = '500 7px "JetBrains Mono", monospace';
        ctx.fillStyle = '#94A3B8';
        ctx.fillText(`VBUS ${s.vBusV.toFixed(1)}V · < / >`, W / 2, 57);
        ctx.textAlign = 'left';
      } else if (s.overlay === 'preset') {
        roundRect(ctx, 26, 20, W - 52, 40, 6);
        ctx.fillStyle = 'rgba(10, 24, 28, 0.96)';
        ctx.fill();
        ctx.strokeStyle = '#10B981';
        ctx.lineWidth = 1.4;
        ctx.stroke();
        ctx.font = '600 8px "JetBrains Mono", monospace';
        ctx.fillStyle = '#6EE7B7';
        ctx.textAlign = 'center';
        ctx.fillText(`${ru ? 'ПРЕСЕТ' : 'PRESET'} P${s.overlayPresetIdx + 1}`, W / 2, 33);
        ctx.font = '700 16px "JetBrains Mono", monospace';
        ctx.fillStyle = '#F8FAFC';
        ctx.fillText(`${s.overlayPresetTemp}°C`, W / 2, 51);
        ctx.textAlign = 'left';
      }

      drawBrightnessOverlay(ctx, s.settings.displayBrightness);
      ctx.restore();
      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, []);

  return (
    <canvas
      ref={canvasRef}
      width={W}
      height={H}
      className="pixelated block w-full max-w-[640px] aspect-[2/1] rounded-md bg-[#070A0F]"
      aria-label="Симулятор экрана ST7735S 160x80 прошивки IgnisOS v0.1 для FNIRSI HS-02A"
    />
  );
}

function renderAlarms(
  ctx: CanvasRenderingContext2D,
  s: DisplayState,
  fastBlink: boolean
) {
  if (!fastBlink) return;
  let ax = 90;
  if (s.alarmBadContact && s.settings.contactAlarmEnabled) {
    drawOhmIcon(ctx, ax, 5, '#EF4444');
    ax += 11;
  }
  if (s.alarmOverheat) {
    drawThermometerIcon(ctx, ax, 5, '#EF4444');
  }
}

function drawBrightnessOverlay(ctx: CanvasRenderingContext2D, brightness: number) {
  const dim = (10 - brightness) * 0.062;
  if (dim > 0.01) {
    ctx.fillStyle = `rgba(0, 0, 0, ${dim.toFixed(3)})`;
    ctx.fillRect(0, 0, W, H);
  }
}
