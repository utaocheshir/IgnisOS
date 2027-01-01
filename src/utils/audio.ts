let audioCtx: AudioContext | null = null;

function ensureContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (!audioCtx) {
    try {
      audioCtx = new Ctor();
    } catch {
      return null;
    }
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

export function playTone(
  freqHz: number,
  durationMs: number,
  enabled: boolean,
  gainValue = 0.04
): void {
  if (!enabled) return;
  const ctx = ensureContext();
  if (!ctx) return;

  try {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'square';
    osc.frequency.value = freqHz;

    const now = ctx.currentTime;
    const dur = durationMs / 1000;
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(gainValue, now + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + dur + 0.01);
  } catch {
    // Audio playback may fail before user gesture
  }
}

export const buzzer = {
  tick: (enabled: boolean) => playTone(1850, 18, enabled, 0.02),
  confirm: (enabled: boolean) => playTone(2200, 45, enabled, 0.03),
  targetReached: (enabled: boolean) => playTone(2450, 120, enabled, 0.04),
  alarm: (enabled: boolean) => {
    playTone(1350, 85, enabled, 0.045);
    setTimeout(() => playTone(980, 110, enabled, 0.045), 115);
  },
  boot: (enabled: boolean) => {
    playTone(1400, 50, enabled, 0.025);
    setTimeout(() => playTone(2100, 75, enabled, 0.03), 70);
  },
};
