// IgnisOS v0.2 Web Simulator (CH224K hold repeat: 1300 ms)
import { useCallback, useEffect, useRef, useState } from 'react';
import { GitHubKitView } from './components/GitHubKitView';
import { HardwareSpecsView } from './components/HardwareSpecsView';
import { PatchesView } from './components/PatchesView';
import { SimulatorView } from './components/SimulatorView';
import {
  ActiveOverlay,
  DEFAULT_SETTINGS,
  FW_NAME,
  FW_VERSION,
  FirmwareEvent,
  FirmwareSettings,
  MENU_CATEGORIES,
  MENU_ITEMS,
  MenuCategoryId,
  OperatingScreen,
  POWER_SOURCES,
  PowerSourceId,
  TIP_PROFILES,
  TipProfileId,
  TriggerVoltage,
  calcRecommendedPowerW,
} from './types/firmware';
import { buzzer } from './utils/audio';

type StudioTab = 'simulator' | 'patches' | 'specs' | 'github';

function nowTimeStr(): string {
  const d = new Date();
  return d.toLocaleTimeString('ru-RU', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

function getCh224Bits(v: TriggerVoltage): { cfg2: number | string; cfg3: number | string; label: string } {
  switch (v) {
    case 5:
      return { cfg2: '—', cfg3: '—', label: '5В внеш.' };
    case 9:
      return { cfg2: 0, cfg3: 0, label: '9В PD' };
    case 12:
      return { cfg2: 0, cfg3: 1, label: '12В PD' };
    case 20:
    default:
      return { cfg2: 1, cfg3: 0, label: '20В PD' };
  }
}

export default function App() {
  const [activeTab, setActiveTab] = useState<StudioTab>('simulator');
  const [settings, setSettings] = useState<FirmwareSettings>(DEFAULT_SETTINGS);
  const [sourceId, setSourceId] = useState<PowerSourceId>('pd100');
  const [screen, setScreen] = useState<OperatingScreen>('boot');

  // Physical / simulated state
  const [tipTempC, setTipTempC] = useState<number>(26);
  const [mcuTempC, setMcuTempC] = useState<number>(34);
  const [vBusV, setVBusV] = useState<number>(20.0);
  const [powerW, setPowerW] = useState<number>(0);
  const [effectiveLimitW, setEffectiveLimitW] = useState<number>(100);
  const [peakPowerW, setPeakPowerW] = useState<number>(0);
  const [currentA, setCurrentA] = useState<number>(0);
  const [sagLimiting, setSagLimiting] = useState<boolean>(false);

  // Modes & grouped menu state
  const [isBoost, setIsBoost] = useState<boolean>(false);
  const [isLocked, setIsLocked] = useState<boolean>(false);
  const [faultLatched, setFaultLatched] = useState<boolean>(false);
  const [presetIdx, setPresetIdx] = useState<number>(0);
  const [menuCategory, setMenuCategory] = useState<MenuCategoryId | null>(null);
  const [menuCatIndex, setMenuCatIndex] = useState<number>(0);
  const [menuItemIndex, setMenuItemIndex] = useState<number>(0);
  const [menuEditing, setMenuEditing] = useState<boolean>(false);
  const [menuSlideOffset, setMenuSlideOffset] = useState<number>(0);
  const [overlay, setOverlay] = useState<ActiveOverlay>('none');
  const [overlayVoltage, setOverlayVoltage] = useState<number>(20);
  const [overlayPowerW, setOverlayPowerW] = useState<number>(100);
  const [overlayPresetIdx, setOverlayPresetIdx] = useState<number>(0);
  const [overlayPresetTemp, setOverlayPresetTemp] = useState<number>(280);
  const [ledFlashPulse, setLedFlashPulse] = useState<boolean>(false);
  const [bootProgress, setBootProgress] = useState<number>(0);
  const [shutdownProgress, setShutdownProgress] = useState<number>(0);
  const [sleepCountdownSec, setSleepCountdownSec] = useState<number>(50);
  const [shutdownCountdownSec, setShutdownCountdownSec] = useState<number>(600);

  // Fault injection toggles
  const [heavyLoad, setHeavyLoad] = useState<boolean>(false);
  const [badContactSim, setBadContactSim] = useState<boolean>(false);
  const [overheatSim, setOverheatSim] = useState<boolean>(false);
  const [tipRemovedSim, setTipRemovedSim] = useState<boolean>(false);

  const [pressedButtons, setPressedButtons] = useState({
    left: false,
    right: false,
    ok: false,
  });

  const [events, setEvents] = useState<FirmwareEvent[]>([]);
  const eventIdRef = useRef(1);

  const pushEvent = useCallback((text: string, tone: FirmwareEvent['tone'] = 'info') => {
    setEvents((prev) =>
      [{ id: eventIdRef.current++, time: nowTimeStr(), text, tone }, ...prev].slice(0, 8)
    );
  }, []);

  const [reducedMotion, setReducedMotion] = useState<boolean>(false);
  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    if (!mq) return;
    setReducedMotion(mq.matches);
    const handler = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener?.('change', handler);
    return () => mq.removeEventListener?.('change', handler);
  }, []);

  // Refs for fresh state inside timers
  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  const screenRef = useRef(screen);
  screenRef.current = screen;
  const sourceIdRef = useRef(sourceId);
  sourceIdRef.current = sourceId;
  const isBoostRef = useRef(isBoost);
  isBoostRef.current = isBoost;
  const isLockedRef = useRef(isLocked);
  isLockedRef.current = isLocked;
  const faultLatchedRef = useRef(faultLatched);
  faultLatchedRef.current = faultLatched;
  const presetIdxRef = useRef(presetIdx);
  presetIdxRef.current = presetIdx;
  const menuCatRef = useRef(menuCategory);
  menuCatRef.current = menuCategory;
  const menuCatIdxRef = useRef(menuCatIndex);
  menuCatIdxRef.current = menuCatIndex;
  const menuItemIdxRef = useRef(menuItemIndex);
  menuItemIdxRef.current = menuItemIndex;
  const menuEditingRef = useRef(menuEditing);
  menuEditingRef.current = menuEditing;
  const tipTempRef = useRef(tipTempC);
  tipTempRef.current = tipTempC;
  const mcuTempRef = useRef(mcuTempC);
  mcuTempRef.current = mcuTempC;
  const effLimitRef = useRef(effectiveLimitW);
  effLimitRef.current = effectiveLimitW;
  const peakPowerRef = useRef(peakPowerW);
  peakPowerRef.current = peakPowerW;
  const heavyLoadRef = useRef(heavyLoad);
  heavyLoadRef.current = heavyLoad;
  const badContactRef = useRef(badContactSim);
  badContactRef.current = badContactSim;
  const overheatRef = useRef(overheatSim);
  overheatRef.current = overheatSim;
  const tipRemovedRef = useRef(tipRemovedSim);
  tipRemovedRef.current = tipRemovedSim;

  const overlayTimerRef = useRef<number | null>(null);
  const ledFlashTimerRef = useRef<number | null>(null);
  const beepedTargetRef = useRef<boolean>(false);
  const lastAlarmBeepRef = useRef<number>(0);
  const lastSagStepRef = useRef<number>(0);
  const idleSecondsRef = useRef<number>(0);
  const sleepSecondsRef = useRef<number>(0);

  const showOverlay = useCallback((kind: ActiveOverlay, durationMs = 1400) => {
    setOverlay(kind);
    if (overlayTimerRef.current) window.clearTimeout(overlayTimerRef.current);
    overlayTimerRef.current = window.setTimeout(() => setOverlay('none'), durationMs);
  }, []);

  const triggerLedFlash = useCallback(() => {
    if (ledFlashTimerRef.current) window.clearTimeout(ledFlashTimerRef.current);
    setLedFlashPulse(false);
    // Restart animation cleanly on next tick
    window.setTimeout(() => {
      setLedFlashPulse(true);
      ledFlashTimerRef.current = window.setTimeout(() => setLedFlashPulse(false), 150);
    }, 10);
  }, []);

  const triggerCardSlide = useCallback((dir: 1 | -1) => {
    setMenuSlideOffset(dir * 7);
    window.setTimeout(() => setMenuSlideOffset(0), 110);
  }, []);

  const getActiveTip = useCallback(
    () => TIP_PROFILES.find((t) => t.id === settingsRef.current.activeTip) ?? TIP_PROFILES[1],
    []
  );

  const getActiveSource = useCallback(
    () => POWER_SOURCES.find((p) => p.id === sourceIdRef.current) ?? POWER_SOURCES[0],
    []
  );

  const getBtnDir = useCallback((btn: 'left' | 'right'): 1 | -1 => {
    const raw: 1 | -1 = btn === 'right' ? 1 : -1;
    return settingsRef.current.swapButtons ? (raw === 1 ? -1 : 1) : raw;
  }, []);

  const negotiatedVoltage = Math.min(
    settings.targetVoltage,
    (POWER_SOURCES.find((p) => p.id === sourceId) ?? POWER_SOURCES[0]).maxVoltage
  ) as TriggerVoltage;

  const tipResistanceOhm = badContactSim
    ? Number((getActiveTip().resistanceOhm + 2.4).toFixed(2))
    : getActiveTip().resistanceOhm;

  const alarmBadContact = badContactSim && settings.contactAlarmEnabled && !tipRemovedSim;
  const alarmOverheat = mcuTempC >= settings.mcuOverheatAlarmC;

  // Displayed voltage scales slightly with user's VoltageDiv calibration
  const displayedVbusV = Number(((vBusV * 540) / settings.voltageDiv).toFixed(2));

  const stepTriggerVoltage = useCallback(
    (dir: 1 | -1) => {
      const src = getActiveSource();
      const allowed = src.supportedVoltages;
      const tip = getActiveTip();
      setSettings((prev) => {
        const curIdx = allowed.indexOf(prev.targetVoltage);
        const safeIdx = curIdx === -1 ? allowed.length - 1 : curIdx;
        const nextV = allowed[(safeIdx + dir + allowed.length) % allowed.length];
        const recW = calcRecommendedPowerW(nextV, tip.resistanceOhm);
        setOverlayVoltage(nextV);
        setEffectiveLimitW(recW);
        setVBusV(nextV);
        pushEvent(
          `Триггер CH224: ${nextV} В · авто-лимит ${recW} Вт (C245 ${tip.resistanceOhm.toFixed(1)} Ω)`,
          'info'
        );
        buzzer.tick(prev.buzzerEnabled);
        return { ...prev, targetVoltage: nextV, manualPowerLimitW: recW };
      });
      showOverlay('voltage', 1500);
      triggerLedFlash();
    },
    [getActiveSource, getActiveTip, pushEvent, showOverlay, triggerLedFlash]
  );

  const stepPowerLimit = useCallback(
    (dir: 1 | -1) => {
      setSettings((prev) => {
        const nextW = Math.max(5, Math.min(100, prev.manualPowerLimitW + dir * 5));
        setOverlayPowerW(nextW);
        setEffectiveLimitW(nextW);
        buzzer.tick(prev.buzzerEnabled);
        return { ...prev, manualPowerLimitW: nextW };
      });
      showOverlay('power', 1400);
      triggerLedFlash();
    },
    [showOverlay, triggerLedFlash]
  );

  const stepTemp = useCallback((dir: 1 | -1) => {
    setSettings((prev) => {
      const step = Math.max(1, prev.tempStepShortC);
      const nextT = Math.max(100, Math.min(450, prev.solderingTempC + dir * step));
      if (Math.abs(nextT - prev.solderingTempC) >= 20) {
        beepedTargetRef.current = false;
      }
      buzzer.tick(prev.buzzerEnabled);
      return { ...prev, solderingTempC: nextT };
    });
  }, []);

  const cyclePreset = useCallback(() => {
    const nextIdx = (presetIdxRef.current + 1) % 3;
    const targetTemp = settingsRef.current.presetsC[nextIdx];
    setPresetIdx(nextIdx);
    setOverlayPresetIdx(nextIdx);
    setOverlayPresetTemp(targetTemp);
    setSettings((prev) => ({ ...prev, solderingTempC: targetTemp }));
    beepedTargetRef.current = false;
    buzzer.confirm(settingsRef.current.buzzerEnabled);
    showOverlay('preset', 1200);
    pushEvent(`Пресет P${nextIdx + 1} (OK×2): цель ${targetTemp} °C`, 'info');
  }, [pushEvent, showOverlay]);

  const startBoot = useCallback(() => {
    setScreen('boot');
    setIsBoost(false);
    setIsLocked(false);
    setFaultLatched(false);
    faultLatchedRef.current = false;
    setMenuCategory(null);
    setMenuEditing(false);
    setOverlay('none');
    setBootProgress(0);
    beepedTargetRef.current = false;
    idleSecondsRef.current = 0;
    sleepSecondsRef.current = 0;

    const src = getActiveSource();
    const tip = getActiveTip();
    const initV = Math.min(settingsRef.current.targetVoltage, src.maxVoltage) as TriggerVoltage;
    const recW = calcRecommendedPowerW(initV, tip.resistanceOhm);
    setSettings((prev) => ({
      ...prev,
      targetVoltage: initV,
      manualPowerLimitW: recW,
    }));
    setEffectiveLimitW(recW);
    setVBusV(initV);
    buzzer.boot(settingsRef.current.buzzerEnabled);
    pushEvent(
      `Старт: опрос БП (${src.shortName}) -> ${initV} В, авто-лимит ${recW} Вт`,
      'ok'
    );
  }, [getActiveSource, getActiveTip, pushEvent]);

  useEffect(() => {
    startBoot();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSelectSource = useCallback(
    (id: PowerSourceId) => {
      setSourceId(id);
      const src = POWER_SOURCES.find((p) => p.id === id) ?? POWER_SOURCES[0];
      const tip = getActiveTip();
      const targetV = src.maxVoltage;
      const recW = calcRecommendedPowerW(targetV, tip.resistanceOhm);
      setSettings((prev) => ({
        ...prev,
        targetVoltage: targetV,
        manualPowerLimitW: recW,
      }));
      setEffectiveLimitW(recW);
      setVBusV(targetV);
      setSagLimiting(false);
      pushEvent(
        `Источник «${src.shortName}»: выставлено ${targetV} В · лимит ${recW} Вт`,
        id === 'weakSag' ? 'warn' : 'info'
      );
      buzzer.confirm(settingsRef.current.buzzerEnabled);
    },
    [getActiveTip, pushEvent]
  );

  const handleSelectTip = useCallback(
    (id: TipProfileId) => {
      const tip = TIP_PROFILES.find((t) => t.id === id) ?? TIP_PROFILES[1];
      const src = getActiveSource();
      const volt = Math.min(settingsRef.current.targetVoltage, src.maxVoltage) as TriggerVoltage;
      const recW = calcRecommendedPowerW(volt, tip.resistanceOhm);
      setSettings((prev) => ({
        ...prev,
        activeTip: id,
        manualPowerLimitW: recW,
      }));
      setEffectiveLimitW(recW);
      pushEvent(
        `Жало ${tip.name} (${tip.resistanceOhm.toFixed(1)} Ω): авто-лимит ${recW} Вт`,
        'info'
      );
    },
    [getActiveSource, pushEvent]
  );

  const handleToggleTipRemoved = useCallback(() => {
    setTipRemovedSim((prev) => {
      const next = !prev;
      if (next) {
        setScreen('noTip');
        setIsBoost(false);
        pushEvent('Жало извлечено: нагрев остановлен (анимация No Tip)', 'alarm');
        buzzer.alarm(settingsRef.current.buzzerEnabled);
      } else {
        setScreen('ready');
        pushEvent('Жало C245 установлено: готовность к работе', 'ok');
        buzzer.confirm(settingsRef.current.buzzerEnabled);
      }
      return next;
    });
  }, [pushEvent]);

  // Conflict-free locking on BOTH Ready and Heating screens
  const handleChordBoth = useCallback(() => {
    if (settingsRef.current.lockingMode === 'off') {
      pushEvent('Блокировка кнопок отключена в меню «Сон и защита»', 'info');
      return;
    }
    const sc = screenRef.current;
    if (sc === 'heating' || sc === 'ready') {
      setIsLocked((prev) => {
        const next = !prev;
        pushEvent(
          next ? 'Экран заблокирован (< + >)' : 'Экран разблокирован (< + >)',
          'info'
        );
        buzzer.confirm(settingsRef.current.buzzerEnabled);
        return next;
      });
      showOverlay('locked', 1100);
    }
  }, [pushEvent, showOverlay]);

  // Button press/hold/release engine
  const holdTimersRef = useRef<Record<string, number | null>>({
    left: null,
    right: null,
    ok: null,
  });
  const repeatTimersRef = useRef<Record<string, number | null>>({
    left: null,
    right: null,
  });
  const longFiredRef = useRef<Record<string, boolean>>({
    left: false,
    right: false,
    ok: false,
  });
  const singleOkTimerRef = useRef<number | null>(null);
  const isSecondOkTapRef = useRef<boolean>(false);

  const clearBtnTimers = useCallback((btn: 'left' | 'right' | 'ok') => {
    if (holdTimersRef.current[btn]) {
      window.clearTimeout(holdTimersRef.current[btn]!);
      holdTimersRef.current[btn] = null;
    }
    if (btn !== 'ok' && repeatTimersRef.current[btn]) {
      window.clearInterval(repeatTimersRef.current[btn]!);
      repeatTimersRef.current[btn] = null;
    }
  }, []);

  const clearSingleOkTimer = useCallback(() => {
    if (singleOkTimerRef.current !== null) {
      window.clearTimeout(singleOkTimerRef.current);
      singleOkTimerRef.current = null;
    }
  }, []);

  const stepMenu = useCallback(
    (dir: 1 | -1) => {
      const cat = menuCatRef.current;
      if (cat === null) {
        setMenuCatIndex(
          (i) => (i + dir + MENU_CATEGORIES.length) % MENU_CATEGORIES.length
        );
        triggerCardSlide(dir);
        buzzer.tick(settingsRef.current.buzzerEnabled);
        return;
      }
      const items = MENU_ITEMS.filter((i) => i.category === cat);
      if (menuEditingRef.current) {
        const item = items[menuItemIdxRef.current];
        if (item?.adjust) {
          setSettings((prev) => item.adjust!(prev, dir));
          buzzer.tick(settingsRef.current.buzzerEnabled);
        }
      } else {
        setMenuItemIndex((i) => (i + dir + items.length) % items.length);
        triggerCardSlide(dir);
        buzzer.tick(settingsRef.current.buzzerEnabled);
      }
    },
    [triggerCardSlide]
  );

  const handleButtonDown = useCallback(
    (btn: 'left' | 'right' | 'ok') => {
      setPressedButtons((prev) => ({ ...prev, [btn]: true }));
      idleSecondsRef.current = 0;
      longFiredRef.current[btn] = false;
      clearBtnTimers(btn);

      if (screenRef.current === 'sleep' || screenRef.current === 'shutdown') {
        if (screenRef.current === 'sleep') {
          setScreen('heating');
          sleepSecondsRef.current = 0;
          pushEvent('Выход из сна по нажатию кнопки', 'ok');
          buzzer.confirm(settingsRef.current.buzzerEnabled);
        } else {
          startBoot();
        }
        longFiredRef.current[btn] = true;
        return;
      }

      if (btn === 'ok') {
        if (singleOkTimerRef.current !== null) {
          clearSingleOkTimer();
          isSecondOkTapRef.current = true;
        } else {
          isSecondOkTapRef.current = false;
        }
      }

      if (btn === 'left' || btn === 'right') {
        const dir = getBtnDir(btn);
        holdTimersRef.current[btn] = window.setTimeout(() => {
          longFiredRef.current[btn] = true;
          const sc = screenRef.current;
          if (sc === 'ready' && !isLockedRef.current) {
            stepTriggerVoltage(dir);
            repeatTimersRef.current[btn] = window.setInterval(
              () => stepTriggerVoltage(dir),
              1300
            );
          } else if (sc === 'heating' && !isLockedRef.current) {
            stepPowerLimit(dir);
            repeatTimersRef.current[btn] = window.setInterval(
              () => stepPowerLimit(dir),
              210
            );
          } else if (sc === 'menu') {
            stepMenu(dir);
            repeatTimersRef.current[btn] = window.setInterval(
              () => stepMenu(dir),
              170
            );
          } else if ((sc === 'ready' || sc === 'heating') && isLockedRef.current) {
            showOverlay('locked', 900);
          }
        }, 420);
      } else {
        holdTimersRef.current.ok = window.setTimeout(() => {
          longFiredRef.current.ok = true;
          isSecondOkTapRef.current = false;
          clearSingleOkTimer();
          const sc = screenRef.current;
          if (sc === 'ready' || sc === 'noTip') {
            if (isLockedRef.current && sc === 'ready') {
              showOverlay('locked', 900);
              return;
            }
            setScreen('menu');
            setMenuCategory(null);
            setMenuEditing(false);
            setOverlay('none');
            buzzer.confirm(settingsRef.current.buzzerEnabled);
          } else if (sc === 'heating') {
            if (settingsRef.current.boostTempC === 0) {
              pushEvent('Режим Boost выключен в настройках', 'info');
              return;
            }
            if (isLockedRef.current && settingsRef.current.lockingMode === 'full') {
              showOverlay('locked', 900);
              return;
            }
            setIsBoost(true);
            beepedTargetRef.current = false;
            pushEvent(
              `Boost активен: цель ${settingsRef.current.boostTempC} °C`,
              'warn'
            );
            buzzer.confirm(settingsRef.current.buzzerEnabled);
          } else if (sc === 'menu') {
            if (menuEditingRef.current) {
              setMenuEditing(false);
              buzzer.tick(settingsRef.current.buzzerEnabled);
            } else if (menuCatRef.current !== null) {
              setMenuCategory(null);
              buzzer.tick(settingsRef.current.buzzerEnabled);
            } else {
              setScreen(tipRemovedRef.current ? 'noTip' : 'ready');
              buzzer.confirm(settingsRef.current.buzzerEnabled);
            }
          } else if (sc === 'cal100' || sc === 'calCjc' || sc === 'about' || sc === 'factoryReset') {
            setScreen('menu');
            buzzer.tick(settingsRef.current.buzzerEnabled);
          }
        }, 420);
      }
    },
    [
      clearBtnTimers,
      clearSingleOkTimer,
      getBtnDir,
      pushEvent,
      showOverlay,
      startBoot,
      stepMenu,
      stepPowerLimit,
      stepTriggerVoltage,
    ]
  );

  const tryStartHeating = useCallback(() => {
    if (tipRemovedRef.current) {
      setScreen('noTip');
      buzzer.alarm(settingsRef.current.buzzerEnabled);
      return;
    }
    if (faultLatchedRef.current) {
      const badContactStill =
        badContactRef.current && settingsRef.current.contactAlarmEnabled;
      const overheatStill =
        mcuTempRef.current > settingsRef.current.mcuOverheatAlarmC - 5;
      if (badContactStill) {
        pushEvent('Защита Ω: устраните плохой контакт жала перед нагревом', 'alarm');
        buzzer.alarm(settingsRef.current.buzzerEnabled);
        return;
      }
      if (overheatStill) {
        pushEvent(
          `Защита от перегрева: дождитесь остывания МК ≤ ${settingsRef.current.mcuOverheatAlarmC - 5} °C`,
          'alarm'
        );
        buzzer.alarm(settingsRef.current.buzzerEnabled);
        return;
      }
      setFaultLatched(false);
      faultLatchedRef.current = false;
      pushEvent('Защита сброшена вручную: запуск нагрева', 'ok');
    }
    setScreen('heating');
    beepedTargetRef.current = false;
    idleSecondsRef.current = 0;
    sleepSecondsRef.current = 0;
    pushEvent(
      `Нагрев запущен -> ${settingsRef.current.solderingTempC} °C (лимит ${settingsRef.current.manualPowerLimitW} Вт)`,
      'ok'
    );
    buzzer.confirm(settingsRef.current.buzzerEnabled);
  }, [pushEvent]);

  const handleButtonUp = useCallback(
    (btn: 'left' | 'right' | 'ok') => {
      setPressedButtons((prev) => ({ ...prev, [btn]: false }));
      clearBtnTimers(btn);

      if (btn === 'ok' && isBoostRef.current) {
        setIsBoost(false);
        pushEvent('Boost отпущен: возврат к рабочей температуре', 'info');
      }

      if (longFiredRef.current[btn]) {
        longFiredRef.current[btn] = false;
        return;
      }

      const sc = screenRef.current;
      if (btn === 'left' || btn === 'right') {
        const dir = getBtnDir(btn);
        if (sc === 'calCjc') {
          setScreen('menu');
          pushEvent('Калибровка CJC отменена', 'info');
          buzzer.tick(settingsRef.current.buzzerEnabled);
          return;
        }
        if (sc === 'factoryReset') {
          setScreen('menu');
          pushEvent('Сброс настроек отменён', 'info');
          buzzer.tick(settingsRef.current.buzzerEnabled);
          return;
        }
        if (sc === 'ready' || sc === 'heating') {
          if (isLockedRef.current) {
            showOverlay('locked', 1000);
          } else {
            stepTemp(dir);
          }
        } else if (sc === 'menu') {
          stepMenu(dir);
        }
      } else {
        // Short OK
        if (sc === 'waitOk') {
          setScreen(tipRemovedRef.current ? 'noTip' : 'ready');
          pushEvent('Экран готовности открыт (OK)', 'ok');
          buzzer.confirm(settingsRef.current.buzzerEnabled);
        } else if (sc === 'about') {
          setScreen('menu');
          buzzer.tick(settingsRef.current.buzzerEnabled);
        } else if (sc === 'factoryReset') {
          setSettings(DEFAULT_SETTINGS);
          setFaultLatched(false);
          faultLatchedRef.current = false;
          setPresetIdx(0);
          setHeavyLoad(false);
          setBadContactSim(false);
          setOverheatSim(false);
          setTipRemovedSim(false);
          pushEvent('Выполнен сброс к заводским настройкам IgnisOS', 'warn');
          startBoot();
        } else if (sc === 'cal100') {
          const fakeUv = 1320 + Math.round((Math.random() - 0.5) * 40);
          setSettings((prev) => ({ ...prev, cal100Uv: fakeUv }));
          setScreen('menu');
          pushEvent(`Калибровка 100°C сохранена: ${fakeUv} µV`, 'ok');
          buzzer.targetReached(settingsRef.current.buzzerEnabled);
        } else if (sc === 'calCjc') {
          setSettings((prev) => ({ ...prev, cjcOffsetUv: 18 }));
          setScreen('menu');
          pushEvent('Калибровка холодного спая (CJC) сохранена', 'ok');
          buzzer.targetReached(settingsRef.current.buzzerEnabled);
        } else if (sc === 'ready' || sc === 'heating') {
          if (isLockedRef.current) {
            isSecondOkTapRef.current = false;
            showOverlay('locked', 1000);
            return;
          }
          if (isSecondOkTapRef.current) {
            isSecondOkTapRef.current = false;
            cyclePreset();
            return;
          }
          // 250 ms double-click window for OK×2 presets (zero delay on OK hold!)
          const capturedScreen = sc;
          singleOkTimerRef.current = window.setTimeout(() => {
            singleOkTimerRef.current = null;
            if (screenRef.current !== capturedScreen) return;
            if (capturedScreen === 'ready') {
              tryStartHeating();
            } else {
              setScreen('ready');
              setIsBoost(false);
              pushEvent('Нагрев остановлен', 'info');
              buzzer.tick(settingsRef.current.buzzerEnabled);
            }
          }, 250);
        } else if (sc === 'menu') {
          const cat = menuCatRef.current;
          if (cat === null) {
            const picked = MENU_CATEGORIES[menuCatIdxRef.current];
            setMenuCategory(picked.id);
            setMenuItemIndex(0);
            setMenuEditing(false);
            buzzer.confirm(settingsRef.current.buzzerEnabled);
          } else {
            const items = MENU_ITEMS.filter((i) => i.category === cat);
            const item = items[menuItemIdxRef.current];
            if (!item) return;
            if (item.action === 'cal100') {
              setScreen('cal100');
              buzzer.confirm(settingsRef.current.buzzerEnabled);
            } else if (item.action === 'calCjc') {
              setScreen('calCjc');
              buzzer.confirm(settingsRef.current.buzzerEnabled);
            } else if (item.action === 'about') {
              setScreen('about');
              buzzer.confirm(settingsRef.current.buzzerEnabled);
            } else if (item.action === 'factoryReset') {
              setScreen('factoryReset');
              buzzer.confirm(settingsRef.current.buzzerEnabled);
            } else if (item.isCycle && item.adjust) {
              setSettings((prev) => item.adjust!(prev, 1));
              buzzer.confirm(settingsRef.current.buzzerEnabled);
            } else {
              setMenuEditing((ed) => {
                const next = !ed;
                if (!next) {
                  pushEvent(
                    `Сохранено: ${item.label.ru} = ${item.getValue(settingsRef.current)}`,
                    'ok'
                  );
                }
                return next;
              });
              buzzer.confirm(settingsRef.current.buzzerEnabled);
            }
          }
        }
      }
    },
    [
      clearBtnTimers,
      cyclePreset,
      getBtnDir,
      pushEvent,
      showOverlay,
      startBoot,
      stepMenu,
      stepTemp,
      tryStartHeating,
    ]
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (activeTab !== 'simulator') return;
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.repeat) return;

      if (e.key === 'ArrowLeft' || e.key.toLowerCase() === 'a') {
        e.preventDefault();
        handleButtonDown('left');
      } else if (e.key === 'ArrowRight' || e.key.toLowerCase() === 'd') {
        e.preventDefault();
        handleButtonDown('right');
      } else if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        handleButtonDown('ok');
      } else if (e.key.toLowerCase() === 'b') {
        e.preventDefault();
        handleChordBoth();
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (activeTab !== 'simulator') return;
      if (e.key === 'ArrowLeft' || e.key.toLowerCase() === 'a') {
        handleButtonUp('left');
      } else if (e.key === 'ArrowRight' || e.key.toLowerCase() === 'd') {
        handleButtonUp('right');
      } else if (e.key === 'Enter' || e.key === ' ') {
        handleButtonUp('ok');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [activeTab, handleButtonDown, handleButtonUp, handleChordBoth]);

  // Thermal, voltage-sag, sleep & auto-shutdown simulation (10 Hz)
  useEffect(() => {
    const dt = 0.1;
    const timer = window.setInterval(() => {
      const sc = screenRef.current;
      const st = settingsRef.current;
      const src = POWER_SOURCES.find((p) => p.id === sourceIdRef.current) ?? POWER_SOURCES[0];
      const tip = TIP_PROFILES.find((t) => t.id === st.activeTip) ?? TIP_PROFILES[1];
      const rTip = badContactRef.current ? tip.resistanceOhm + 2.4 : tip.resistanceOhm;
      const nominalV = Math.min(st.targetVoltage, src.maxVoltage);

      if (sc === 'boot') {
        setBootProgress((p) => {
          const next = Math.min(1, p + (st.animationsEnabled ? 0.11 : 1));
          if (next >= 1) {
            if (tipRemovedRef.current) {
              setScreen('noTip');
            } else if (st.startupMode === 'waitOk') {
              setScreen('waitOk');
            } else if (st.startupMode === 'autoHeat') {
              setScreen('heating');
              pushEvent('Автостарт нагрева (Поведение при запуске = Греть)', 'ok');
            } else {
              setScreen('ready');
            }
          }
          return next;
        });
        return;
      }

      if (sc === 'shutdown') {
        setShutdownProgress((p) => Math.min(1, p + (st.animationsEnabled ? 0.1 : 1)));
        setPowerW(0);
        setCurrentA(0);
        setTipTempC((t) => Math.max(25, t - 1.5));
        setMcuTempC((m) => Math.max(28, m - 0.5));
        return;
      }

      const activeHeating = (sc === 'heating' || sc === 'sleep') && !tipRemovedRef.current;
      const targetT =
        sc === 'sleep'
          ? st.sleepTempC
          : isBoostRef.current && st.boostTempC > 0
          ? st.boostTempC
          : st.solderingTempC;

      const curT = tipTempRef.current;
      const error = targetT - curT;

      if (sc === 'heating') {
        idleSecondsRef.current += dt;
        const left = Math.max(0, st.sleepTimeoutSec - idleSecondsRef.current);
        setSleepCountdownSec(Math.ceil(left));
        if (st.accelSensitivity > 0 && left <= 0 && !heavyLoadRef.current) {
          setScreen('sleep');
          setIsBoost(false);
          sleepSecondsRef.current = 0;
          pushEvent(`Автосон: простой ${st.sleepTimeoutSec} с -> ${st.sleepTempC} °C`, 'info');
        }
      } else if (sc === 'sleep' && st.shutdownTimeoutMin > 0) {
        sleepSecondsRef.current += dt;
        const totalOffSec = st.shutdownTimeoutMin * 60;
        const leftOff = Math.max(0, totalOffSec - sleepSecondsRef.current);
        setShutdownCountdownSec(Math.ceil(leftOff));
        if (leftOff <= 0) {
          setShutdownProgress(0);
          setScreen('shutdown');
          pushEvent(`Автовыключение спустя ${st.shutdownTimeoutMin} мин сна`, 'info');
          return;
        }
      } else {
        setShutdownCountdownSec(st.shutdownTimeoutMin * 60);
      }

      let reqPowerW = 0;
      if (activeHeating) {
        if (error > 1) {
          const kp = Math.abs(error) < 12 ? 4.0 : 2.8;
          reqPowerW = Math.max(0, kp * error + (heavyLoadRef.current ? 38 : 6));
        } else {
          reqPowerW = heavyLoadRef.current ? 34 : 5;
        }
      }

      const maxResistiveW = (nominalV * nominalV) / rTip;
      const desiredW = Math.min(reqPowerW, st.manualPowerLimitW, maxResistiveW);

      const estEffW = Math.min(desiredW, effLimitRef.current);
      const tentI = nominalV > 0 ? estEffW / nominalV : 0;
      let sagV = tentI * src.internalResistanceOhm;
      if (tentI > src.kneeCurrentA) {
        sagV += (tentI - src.kneeCurrentA) * 1.95;
      }
      const nextVbus = Math.max(3.8, nominalV - sagV);

      let nextEffLimit = effLimitRef.current;
      let limiting = false;
      const nowMs = Date.now();

      if (!activeHeating || !st.adaptiveSagLimit) {
        nextEffLimit = st.manualPowerLimitW;
      } else {
        if (nextEffLimit > st.manualPowerLimitW) nextEffLimit = st.manualPowerLimitW;
        const sagDrop = nominalV - nextVbus;
        const nearLimit = estEffW >= nextEffLimit * 0.88;
        if (sagDrop >= 1.2 && nowMs - lastSagStepRef.current >= 140) {
          nextEffLimit = Math.max(5, nextEffLimit - 8);
          lastSagStepRef.current = nowMs;
          limiting = true;
          if (Math.random() < 0.35) {
            pushEvent(
              `Просадка ${nominalV.toFixed(1)} -> ${nextVbus.toFixed(1)} В: лимит ${Math.round(nextEffLimit)} Вт`,
              'warn'
            );
          }
        } else if (sagDrop >= 0.6 && nowMs - lastSagStepRef.current >= 180) {
          nextEffLimit = Math.max(5, nextEffLimit - 3);
          lastSagStepRef.current = nowMs;
          limiting = true;
        } else if (
          sagDrop <= 0.3 &&
          nearLimit &&
          nextEffLimit < st.manualPowerLimitW &&
          nowMs - lastSagStepRef.current >= 650
        ) {
          nextEffLimit = Math.min(st.manualPowerLimitW, nextEffLimit + 2);
          lastSagStepRef.current = nowMs;
        } else if (nextEffLimit < st.manualPowerLimitW - 1) {
          limiting = true;
        }
      }

      const contactFaultNow = badContactRef.current && st.contactAlarmEnabled && !tipRemovedRef.current;
      const overheatNow = mcuTempRef.current >= st.mcuOverheatAlarmC;

      if (activeHeating && (contactFaultNow || overheatNow)) {
        // Hard safety cutoff: PWM = 0, latch fault until manually restarted via OK
        const wasLatched = faultLatchedRef.current;
        faultLatchedRef.current = true;
        setFaultLatched(true);
        setScreen('ready');
        setIsBoost(false);
        setPowerW(0);
        setCurrentA(0);
        setSagLimiting(false);
        if (!wasLatched) {
          pushEvent(
            contactFaultNow
              ? 'АВАРИЙНОЕ ОТКЛЮЧЕНИЕ (Ω): плохой контакт жала, ШИМ = 0'
              : `АВАРИЙНОЕ ОТКЛЮЧЕНИЕ: перегрев платы/МК (${Math.round(mcuTempRef.current)} °C), ШИМ = 0`,
            'alarm'
          );
          buzzer.alarm(st.buzzerEnabled);
        }
        const mcuTargetCut = overheatRef.current ? 78 : 32;
        setMcuTempC(mcuTempRef.current + (mcuTargetCut - mcuTempRef.current) * 0.14);
        setTipTempC((t) => Math.max(25, t - (t - 25) * 0.085 * dt));
        setVBusV(nominalV);
        return;
      }

      const appliedW = activeHeating && !faultLatchedRef.current
        ? Math.min(desiredW, nextEffLimit, (nextVbus * nextVbus) / rTip)
        : 0;
      const actualI = nextVbus > 0 ? appliedW / nextVbus : 0;

      const heatGain = (appliedW * 1.48) / tip.thermalMassFactor;
      const ambientLoss = (curT - 25) * 0.085;
      const loadLoss = heavyLoadRef.current && sc === 'heating' ? 32 : 0;
      const nextTemp = Math.max(25, Math.min(480, curT + (heatGain - ambientLoss - loadLoss) * dt));

      if (sc === 'heating' && !beepedTargetRef.current && nextTemp >= targetT - 2) {
        beepedTargetRef.current = true;
        buzzer.targetReached(st.buzzerEnabled);
        pushEvent(`Цель ${targetT} °C достигнута`, 'ok');
      }

      const mcuTarget = overheatRef.current ? 78 : 32 + appliedW * 0.24;
      const nextMcu = mcuTempRef.current + (mcuTarget - mcuTempRef.current) * 0.14;

      if (
        (nextMcu >= st.mcuOverheatAlarmC || (badContactRef.current && st.contactAlarmEnabled)) &&
        nowMs - lastAlarmBeepRef.current > 3500
      ) {
        lastAlarmBeepRef.current = nowMs;
        buzzer.alarm(st.buzzerEnabled);
      }

      const nextPeak =
        appliedW >= peakPowerRef.current
          ? appliedW
          : Math.max(appliedW, peakPowerRef.current - 2.2);

      setVBusV(nextVbus);
      setPowerW(appliedW);
      setCurrentA(actualI);
      setEffectiveLimitW(nextEffLimit);
      setSagLimiting(limiting);
      setTipTempC(nextTemp);
      setMcuTempC(nextMcu);
      setPeakPowerW(nextPeak);
    }, 100);

    return () => window.clearInterval(timer);
  }, [pushEvent]);

  const handleResetBench = () => {
    setSettings(DEFAULT_SETTINGS);
    setSourceId('pd100');
    setHeavyLoad(false);
    setBadContactSim(false);
    setOverheatSim(false);
    setTipRemovedSim(false);
    setFaultLatched(false);
    faultLatchedRef.current = false;
    setPresetIdx(0);
    setTipTempC(26);
    setMcuTempC(34);
    setPeakPowerW(0);
    setEvents([]);
    startBoot();
  };

  const ch224Bits = getCh224Bits(negotiatedVoltage);

  return (
    <div className="min-h-screen bg-[#0B0E14] text-slate-100 flex flex-col">
      <header className="border-b border-[#1E2634] bg-[#0B0E14]/95 sticky top-0 z-20 backdrop-blur-sm">
        <div className="max-w-[1440px] mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-8">
          <span className="text-base font-bold tracking-tight text-slate-100 whitespace-nowrap shrink-0">
            {FW_NAME} <span className="text-amber-400 font-mono text-sm font-semibold">{FW_VERSION}</span>
          </span>

          <nav className="flex items-center gap-6 overflow-x-auto">
            {(
              [
                { id: 'simulator', label: 'Симулятор' },
                { id: 'patches', label: 'Прошивка и патчи' },
                { id: 'specs', label: 'Схема и расчёты' },
                { id: 'github', label: 'GitHub и Actions' },
              ] as { id: StudioTab; label: string }[]
            ).map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`py-2 text-sm font-medium border-b-2 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    active
                      ? 'border-amber-500 text-slate-100'
                      : 'border-transparent text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </nav>

          <div className="shrink-0 hidden sm:flex">
            <button
              type="button"
              onClick={handleResetBench}
              className="px-4 py-2 rounded-lg text-xs font-semibold bg-amber-500 text-[#0B0E14] hover:bg-amber-400 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              Сбросить стенд
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-[1440px] w-full mx-auto px-5 sm:px-8 py-6">
        {activeTab === 'simulator' && (
          <SimulatorView
            displayState={{
              screen,
              tipTempC,
              targetTempC:
                isBoost && settings.boostTempC > 0
                  ? settings.boostTempC
                  : settings.solderingTempC,
              mcuTempC,
              vBusV: displayedVbusV,
              nominalVbusV: negotiatedVoltage,
              powerW,
              effectiveLimitW,
              tipResistanceOhm,
              isBoost,
              isLocked,
              sagLimiting,
              alarmBadContact,
              alarmOverheat,
              faultLatched,
              sleepCountdownSec,
              shutdownCountdownSec,
              bootProgress,
              shutdownProgress,
              menuCategory,
              menuCatIndex,
              menuItemIndex,
              menuEditing,
              menuSlideOffset,
              overlay,
              overlayVoltage,
              overlayPowerW,
              overlayPresetIdx,
              overlayPresetTemp,
              peakPowerW,
              settings,
              reducedMotion,
            }}
            settings={settings}
            sourceId={sourceId}
            onSelectSource={handleSelectSource}
            onSelectTip={handleSelectTip}
            onButtonDown={handleButtonDown}
            onButtonUp={handleButtonUp}
            onChordBoth={handleChordBoth}
            pressedButtons={pressedButtons}
            heavyLoad={heavyLoad}
            onToggleHeavyLoad={() => {
              setHeavyLoad((prev) => {
                const next = !prev;
                idleSecondsRef.current = 0;
                pushEvent(
                  next
                    ? 'Нагрузка: касание массивного полигона XT60'
                    : 'Нагрузка снята: жало на холостом ходу',
                  next ? 'warn' : 'info'
                );
                return next;
              });
            }}
            badContactSim={badContactSim}
            onToggleBadContact={() => {
              setBadContactSim((prev) => {
                const next = !prev;
                pushEvent(
                  next
                    ? 'Ухудшение контакта жала (+2.4 Ω) -> красный аларм Ω'
                    : 'Контакт жала восстановлен',
                  next ? 'alarm' : 'ok'
                );
                if (next) buzzer.alarm(settings.buzzerEnabled);
                return next;
              });
            }}
            overheatSim={overheatSim}
            onToggleOverheat={() => {
              setOverheatSim((prev) => {
                const next = !prev;
                pushEvent(
                  next
                    ? 'Тест перегрева платы/МК (>70 °C) -> значок + сигнал'
                    : 'Охлаждение платы/МК в норме',
                  next ? 'alarm' : 'ok'
                );
                if (next) buzzer.alarm(settings.buzzerEnabled);
                return next;
              });
            }}
            tipRemovedSim={tipRemovedSim}
            onToggleTipRemoved={handleToggleTipRemoved}
            onWakeMotion={() => {
              idleSecondsRef.current = 0;
              sleepSecondsRef.current = 0;
              if (screen === 'sleep') {
                setScreen('heating');
                pushEvent('Акселерометр: встряска -> выход из сна', 'ok');
                buzzer.confirm(settingsRef.current.buzzerEnabled);
              } else {
                pushEvent('Акселерометр: сброс таймера сна', 'info');
              }
            }}
            onTriggerSleep={() => {
              if (!tipRemovedSim && screen !== 'shutdown') {
                sleepSecondsRef.current = 0;
                setScreen('sleep');
                setIsBoost(false);
                pushEvent(`Переход в сон (${settings.sleepTempC} °C)`, 'info');
              }
            }}
            onTriggerShutdown={() => {
              setShutdownProgress(0);
              setScreen('shutdown');
              setIsBoost(false);
              pushEvent('Выключение с анимацией затухания', 'info');
            }}
            onTriggerReboot={startBoot}
            currentA={currentA}
            ch224Bits={ch224Bits}
            events={events}
            screen={screen}
            faultLatched={faultLatched}
            ledFlashPulse={ledFlashPulse}
            buttonAnimEnabled={settings.buttonAnimEnabled}
          />
        )}

        {activeTab === 'patches' && <PatchesView />}
        {activeTab === 'specs' && <HardwareSpecsView />}
        {activeTab === 'github' && <GitHubKitView />}
      </main>
    </div>
  );
}
