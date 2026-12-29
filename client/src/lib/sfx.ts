// WebAudio blips + paper noise — بلا أي ملفات صوت. إذا الصوت مقفول بالمتصفح بيتجاهل بهدوء.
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

function blip(freq: number, duration = 0.07, type: OscillatorType = 'triangle', gainValue = 0.05, delay = 0, slideTo?: number) {
  const c = audio();
  if (!c) return;
  try {
    const t0 = c.currentTime + delay;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo !== undefined) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + duration);
    gain.gain.setValueAtTime(gainValue, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
    osc.connect(gain).connect(c.destination);
    osc.start(t0);
    osc.stop(t0 + duration);
  } catch {
    /* ignore */
  }
}

/** Short filtered noise burst — the paper / card / clap texture. */
function noise(duration = 0.1, gainValue = 0.07, freq = 1800, q = 0.8, delay = 0, type: BiquadFilterType = 'bandpass') {
  const c = audio();
  if (!c) return;
  try {
    const t0 = c.currentTime + delay;
    const len = Math.max(1, Math.floor(c.sampleRate * duration));
    const buf = c.createBuffer(1, len, c.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = c.createBufferSource();
    src.buffer = buf;
    const filter = c.createBiquadFilter();
    filter.type = type;
    filter.frequency.setValueAtTime(freq, t0);
    filter.Q.setValueAtTime(q, t0);
    const gain = c.createGain();
    gain.gain.setValueAtTime(gainValue, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
    src.connect(filter).connect(gain).connect(c.destination);
    src.start(t0);
  } catch {
    /* ignore */
  }
}

export type StickerSoundKind =
  | 'laugh'
  | 'sad'
  | 'wow'
  | 'clap'
  | 'mind'
  | 'cool'
  | 'party'
  | 'dead'
  | 'fire'
  | 'king'
  | 'clown'
  | 'sleep';

export const sfx = {
  tap: () => blip(520, 0.04, 'sine', 0.03),
  /** ورقة بتنزل عالطاولة — نقرة ورق خفيفة. */
  card: () => {
    noise(0.055, 0.095, 2600, 1.1);
    blip(420, 0.035, 'triangle', 0.02);
  },
  bid: () => blip(620, 0.07, 'sine', 0.05),
  /** توزيع: كم ورقة بتنزل واحدة ورا التانية. */
  deal: () => {
    noise(0.05, 0.07, 2800, 1.1, 0);
    noise(0.05, 0.065, 2500, 1.1, 0.06);
    noise(0.05, 0.06, 2300, 1.1, 0.12);
    noise(0.06, 0.055, 2100, 1.1, 0.18);
  },
  win: () => {
    blip(660, 0.1, 'sine', 0.05);
    blip(880, 0.14, 'sine', 0.05, 0.09);
  },
  lose: () => blip(180, 0.18, 'sawtooth', 0.04),
  /** الورق بينشال من الطاولة — سحبة ورق خفيفة. */
  collect: () => {
    noise(0.16, 0.09, 1500, 0.55);
    noise(0.09, 0.05, 2300, 0.8, 0.05);
    blip(460, 0.05, 'sine', 0.02, 0.02);
  },
  coin: () => {
    blip(980, 0.06, 'square', 0.03);
    blip(1320, 0.08, 'square', 0.03, 0.05);
  },
  /** صوت تعبيري لكل ملصق بالدردشة. */
  sticker: (kind: StickerSoundKind | string) => {
    switch (kind) {
      case 'laugh':
        blip(760, 0.07, 'triangle', 0.06, 0);
        blip(680, 0.07, 'triangle', 0.06, 0.09);
        blip(600, 0.08, 'triangle', 0.055, 0.18);
        blip(520, 0.09, 'triangle', 0.05, 0.28);
        break;
      case 'sad':
        blip(440, 0.16, 'sawtooth', 0.04, 0, 360);
        blip(340, 0.18, 'sawtooth', 0.038, 0.17, 220);
        blip(240, 0.26, 'sawtooth', 0.035, 0.36, 140);
        break;
      case 'wow':
        blip(330, 0.07, 'sine', 0.05, 0, 480);
        blip(520, 0.1, 'sine', 0.055, 0.08, 820);
        break;
      case 'clap':
        noise(0.04, 0.1, 2100, 0.7, 0);
        noise(0.04, 0.09, 2000, 0.7, 0.07);
        noise(0.045, 0.1, 1900, 0.7, 0.15);
        noise(0.05, 0.085, 1800, 0.7, 0.24);
        break;
      case 'mind':
        noise(0.18, 0.08, 900, 0.5);
        blip(300, 0.06, 'square', 0.04, 0, 620);
        blip(700, 0.12, 'sine', 0.05, 0.1, 1300);
        break;
      case 'cool':
        blip(240, 0.09, 'sine', 0.05, 0, 300);
        blip(300, 0.12, 'sine', 0.045, 0.1, 250);
        break;
      case 'party':
        blip(523, 0.07, 'triangle', 0.05, 0);
        blip(659, 0.07, 'triangle', 0.05, 0.07);
        blip(784, 0.07, 'triangle', 0.05, 0.14);
        blip(1046, 0.14, 'triangle', 0.055, 0.21);
        noise(0.12, 0.04, 3200, 0.8, 0.22);
        break;
      case 'dead':
        blip(520, 0.1, 'sawtooth', 0.05, 0, 300);
        blip(240, 0.24, 'sawtooth', 0.045, 0.12, 90);
        break;
      case 'fire':
        noise(0.28, 0.09, 700, 0.4, 0, 'lowpass');
        noise(0.18, 0.05, 2400, 0.6, 0.05);
        break;
      case 'king':
        blip(523, 0.1, 'triangle', 0.05, 0);
        blip(659, 0.1, 'triangle', 0.05, 0.11);
        blip(784, 0.1, 'triangle', 0.05, 0.22);
        blip(1046, 0.22, 'triangle', 0.06, 0.33);
        break;
      case 'clown':
        blip(300, 0.1, 'sine', 0.055, 0, 720);
        blip(720, 0.14, 'sine', 0.05, 0.11, 260);
        blip(260, 0.1, 'sine', 0.045, 0.26, 500);
        break;
      case 'sleep':
        blip(200, 0.22, 'sine', 0.04, 0, 170);
        blip(170, 0.28, 'sine', 0.035, 0.26, 120);
        break;
      default:
        blip(560, 0.07, 'sine', 0.05);
    }
  },
};
