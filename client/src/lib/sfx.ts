// Tiny WebAudio blips (no assets). Failures are silently ignored on locked audio.
let ctx: AudioContext | null = null;

function audio(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctor =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (!ctx) ctx = new Ctor();
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

function blip(freq: number, duration = 0.07, type: OscillatorType = 'triangle', gainValue = 0.05) {
  const c = audio();
  if (!c) return;
  try {
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(gainValue, c.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + duration);
    osc.connect(gain).connect(c.destination);
    osc.start();
    osc.stop(c.currentTime + duration);
  } catch {
    /* ignore */
  }
}

export const sfx = {
  card: () => blip(420, 0.06, 'triangle'),
  bid: () => blip(600, 0.07, 'sine'),
  win: () => {
    blip(660, 0.1, 'sine');
    window.setTimeout(() => blip(880, 0.14, 'sine'), 90);
  },
  lose: () => blip(180, 0.18, 'sawtooth', 0.04),
};
