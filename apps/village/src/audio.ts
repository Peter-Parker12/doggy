/** All sounds are synthesised, so there is nothing to download. */
let ctx: AudioContext | null = null, out: GainNode, noiseBuf: AudioBuffer, muted = false;

export function startAudio() {
  if (ctx) { void ctx.resume(); return; }
  try {
    ctx = new AudioContext(); out = ctx.createGain(); out.gain.value = muted ? 0 : 0.8; out.connect(ctx.destination);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    music();
  } catch { ctx = null; }
}
export function setMuted(m: boolean) { muted = m; if (ctx) out.gain.setTargetAtTime(m ? 0 : 0.8, ctx.currentTime, 0.02); }
export const isMuted = () => muted;
export function pauseAudio(p: boolean) { if (ctx) void (p ? ctx.suspend() : ctx.resume()); }

function env(v: number, a: number, d: number, t0: number) { const g = ctx!.createGain(); g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(Math.max(v, 0.0002), t0 + a); g.gain.exponentialRampToValueAtTime(0.0001, t0 + a + d); g.connect(out); return g; }
function tone(type: OscillatorType, f0: number, f1: number, d: number, v: number, delay = 0, lp = 0) {
  if (!ctx || v < 0.004) return; const t = ctx.currentTime + delay, o = ctx.createOscillator(), g = env(v, 0.008, d, t);
  o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + d);
  if (lp) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = lp; o.connect(f).connect(g); } else o.connect(g);
  o.start(t); o.stop(t + d + 0.1);
}
function hiss(f0: number, f1: number, q: number, d: number, v: number, delay = 0) {
  if (!ctx || v < 0.004) return; const t = ctx.currentTime + delay, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = env(v, 0.01, d, t);
  s.buffer = noiseBuf; s.loop = true; f.type = 'bandpass'; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + d);
  s.connect(f).connect(g); s.start(t); s.stop(t + d + 0.1);
}
export const sfx = {
  bark(pitch = 1, vol = 1, delay = 0) { tone('sawtooth', 430 * pitch, 150 * pitch, 0.13, 0.42 * vol, delay, 1500 * pitch); tone('square', 210 * pitch, 95 * pitch, 0.15, 0.2 * vol, delay, 900); hiss(1100 * pitch, 500, 1.2, 0.09, 0.3 * vol, delay); },
  yelp() { tone('triangle', 900, 1500, 0.12, 0.35); tone('triangle', 1400, 700, 0.22, 0.3, 0.12); },
  grr(v = 1) { tone('sawtooth', 95, 70, 0.5, 0.28 * v, 0, 380); tone('square', 62, 78, 0.45, 0.14 * v, 0, 300); hiss(240, 180, 3, 0.45, 0.2 * v); },
  chomp() { hiss(1900, 500, 1.2, 0.07, 0.5); tone('square', 240, 90, 0.09, 0.25, 0, 900); },
  honkGoose(v = 1, delay = 0) { for (const d of [0, 0.17]) { tone('sawtooth', 520, 330, 0.15, 0.3 * v, delay + d, 1700); tone('square', 780, 480, 0.12, 0.1 * v, delay + d, 2200); } },
  hissGoose() { hiss(3600, 5200, 0.8, 0.7, 0.3); },
  meow(p = 1, v = 1) { tone('sawtooth', 520 * p, 860 * p, 0.16, 0.16 * v, 0, 1900); tone('sawtooth', 860 * p, 430 * p, 0.34, 0.18 * v, 0.15, 1700); },
  oink(p = 1, v = 1) { for (const d of [0, 0.16]) { tone('sawtooth', 190 * p, 110 * p, 0.12, 0.34 * v, d, 700); hiss(520 * p, 260, 2, 0.12, 0.3 * v, d); } },
  bleat(v = 1) { for (let i = 0; i < 6; i++) tone('sawtooth', 470 + (i % 2) * 40, 430, 0.07, 0.13 * v, i * 0.065, 1500); },
  sniff() { for (const d of [0, 0.14, 0.28]) hiss(1500, 3200, 1.5, 0.09, 0.22, d); },
  dig() { for (const d of [0, 0.12]) hiss(700, 320, 1, 0.1, 0.35, d); },
  sneeze() { hiss(900, 2600, 1, 0.16, 0.18); hiss(3000, 700, 0.8, 0.2, 0.5, 0.2); },
  wave() { hiss(420, 900, 0.7, 1.5, 0.07); },
  cricket() { for (let i = 0; i < 3; i++) tone('sine', 4300, 4250, 0.05, 0.02, i * 0.08); },
  whine() { tone('triangle', 520, 820, 0.35, 0.16); tone('triangle', 800, 540, 0.4, 0.14, 0.35); },
  howl() { tone('sawtooth', 260, 560, 0.7, 0.2, 0, 1100); tone('sawtooth', 560, 520, 1.3, 0.22, 0.6, 1100); tone('sawtooth', 520, 230, 0.8, 0.16, 1.8, 900); },
  pee() { hiss(2600, 2100, 3, 0.16, 0.09); },
  poop() { tone('sawtooth', 120, 62, 0.42, 0.3, 0, 420); tone('square', 88, 130, 0.16, 0.2, 0.38, 500); hiss(300, 160, 2, 0.4, 0.2); },
  plop() { tone('sine', 420, 110, 0.12, 0.35); },
  munch() { for (let i = 0; i < 3; i++) hiss(900, 500, 1.5, 0.06, 0.28, i * 0.13); },
  slip() { tone('sine', 380, 1500, 0.32, 0.22); tone('sine', 1500, 240, 0.4, 0.2, 0.32); hiss(220, 90, 1, 0.22, 0.6, 0.74); tone('sine', 120, 45, 0.25, 0.6, 0.74); },
  jump() { tone('sine', 240, 620, 0.16, 0.22); hiss(700, 1600, 1.2, 0.14, 0.1); },
  land(v: number) { hiss(260, 110, 1, 0.1, 0.4 * v); tone('sine', 120, 60, 0.09, 0.35 * v); },
  lick() { hiss(620, 1900, 2.2, 0.11, 0.22); tone('sine', 300, 520, 0.09, 0.07); },
  aww() { tone('triangle', 620, 930, 0.18, 0.13); tone('triangle', 930, 1240, 0.25, 0.1, 0.13); },
  whoosh() { hiss(500, 1700, 1.4, 0.25, 0.22); },
  snap() { hiss(5200, 2600, 2, 0.05, 0.4); hiss(3800, 1900, 2, 0.05, 0.3, 0.09); },
  flap() { for (let i = 0; i < 9; i++) hiss(1100, 600, 1.2, 0.05, 0.22 * (1 - i / 11), i * 0.07); },
  slap() { hiss(1600, 700, 1, 0.08, 0.5); },
  honk(v = 1) { for (const d of [0, 0.2]) { tone('square', 560, 555, 0.13, 0.13 * v, d, 2200); tone('square', 705, 700, 0.13, 0.1 * v, d, 2200); } },
  cluck(v = 1) { for (let i = 0; i < 4; i++) tone('sawtooth', 900 + i * 90, 500, 0.06, 0.12 * v, i * 0.08, 2400); },
  coin(n = 0) { tone('triangle', 660 * 2 ** (n / 12), 660 * 2 ** (n / 12), 0.1, 0.16); tone('triangle', 990 * 2 ** (n / 12), 990 * 2 ** (n / 12), 0.2, 0.14, 0.07); },
  win() { [0, 4, 7, 12].forEach((s, i) => tone('triangle', 440 * 2 ** (s / 12), 440 * 2 ** (s / 12), 0.28, 0.2, i * 0.11)); hiss(5000, 7000, 1, 0.5, 0.05, 0.4); },
  snore() { hiss(260, 140, 4, 0.7, 0.25); tone('sawtooth', 70, 90, 0.6, 0.08, 0, 300); },
  splash() { hiss(900, 300, 0.8, 0.4, 0.4); },
  gong() { tone('sine', 150, 146, 2.2, 0.4); tone('sine', 311, 306, 1.4, 0.14); tone('triangle', 452, 440, 0.8, 0.07); },
};

/** Sparse plucked tune on a five-note scale, wandering at random. */
function music() {
  const scale = [0, 2, 5, 7, 9, 12, 14, 17], root = 293.7; let i = 3, beat = 0;
  const step = () => {
    if (ctx && ctx.state === 'running' && !muted) {
      const b = beat++ % 16;
      if ([0, 3, 4, 6, 8, 11, 12, 14].includes(b) && Math.random() < 0.8) {
        i = Math.max(0, Math.min(7, i + Math.round((Math.random() - 0.5) * 4))); const f = root * 2 ** (scale[i] / 12);
        tone('triangle', f * 1.02, f, 0.5, 0.05); tone('sine', f * 2, f * 2, 0.18, 0.02);
      }
      if (b === 0 || b === 8) tone('triangle', root / 2, root / 2, 0.7, 0.055);
    }
    setTimeout(step, 235);
  };
  step();
}
