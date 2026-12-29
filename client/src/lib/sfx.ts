// WebAudio blips — بلا أي ملفات صوت. إذا الصوت مقفول بالمتصفح بيتجاهل بهدوء.
let ctx: AudioContext | null = null;
let muted = false;

export function setMuted(v: boolean): void {
  muted = v;
}

export function isMuted(): boolean {
  return muted;
}

function audio(): AudioContext | null {
  if (muted || typeof window === 'undefined') return null;
  const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (!ctx) ctx = new Ctor();
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

function blip(freq: number, duration = 0.07, type: OscillatorType = 'triangle', gainValue = 0.05, delay = 0) {
  const c = audio();
  if (!c) return;
  try {
    const t0 = c.currentTime + delay;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    gain.gain.setValueAtTime(gainValue, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
    osc.connect(gain).connect(c.destination);
    osc.start(t0);
    osc.stop(t0 + duration);
  } catch {
    /* ignore */
  }
}

export const sfx = {
  tap: () => blip(520, 0.04, 'sine', 0.03),
  card: () => blip(380, 0.06, 'triangle', 0.05),
  bid: () => blip(620, 0.07, 'sine', 0.05),
  deal: () => {
    blip(300, 0.04, 'triangle', 0.03);
    blip(360, 0.04, 'triangle', 0.03, 0.05);
    blip(420, 0.04, 'triangle', 0.03, 0.1);
  },
  win: () => {
    blip(660, 0.1, 'sine', 0.05);
    blip(880, 0.14, 'sine', 0.05, 0.09);
  },
  lose: () => blip(180, 0.18, 'sawtooth', 0.04),
  collect: () => {
    blip(430, 0.05, 'sine', 0.025);
    blip(560, 0.06, 'sine', 0.02, 0.05);
  },
  coin: () => {
    blip(980, 0.06, 'square', 0.03);
    blip(1320, 0.08, 'square', 0.03, 0.05);
  },
};
