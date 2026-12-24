// All sound is synthesised: wind, footsteps, string hum and a plucked lute.
let ctx = null, master, windGain, hum, humGain, noiseBuf, nextNote = 0;
const SCALE = [0, 2, 3, 5, 7, 9, 10]; // Dorian on D

export function start() {
  if (ctx) return ctx.resume();
  ctx = new AudioContext(); master = ctx.createGain(); master.gain.value = 0.7; master.connect(ctx.destination);
  noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const n = ctx.createBufferSource(); n.buffer = noiseBuf; n.loop = true;
  const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 420; f.Q.value = 0.6;
  windGain = ctx.createGain(); windGain.gain.value = 0.05; n.connect(f).connect(windGain).connect(master); n.start();
  hum = ctx.createOscillator(); hum.type = 'triangle'; hum.frequency.value = 146; humGain = ctx.createGain(); humGain.gain.value = 0; hum.connect(humGain).connect(master); hum.start();
  nextNote = ctx.currentTime + 1.2;
}
export const mute = on => { if (ctx) master.gain.setTargetAtTime(on ? 0 : 0.7, ctx.currentTime, 0.05); };
export const suspend = off => { if (ctx) off ? ctx.suspend() : ctx.resume(); };

/** Karplus-Strong pluck rendered to a short buffer. */
function pluck(freq, when, vol = 0.22) {
  const sr = ctx.sampleRate, len = Math.floor(sr * 1.8), buf = ctx.createBuffer(1, len, sr), d = buf.getChannelData(0), P = Math.round(sr / freq);
  for (let i = 0; i < P; i++) d[i] = Math.random() * 2 - 1;
  for (let i = P; i < len; i++) d[i] = 0.4975 * (d[i - P] + (i > P ? d[i - P - 1] : 0));
  const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = buf; g.gain.value = vol; s.connect(g).connect(master); s.start(when);
}
const note = k => 146.83 * 2 ** ((SCALE[((k % 7) + 7) % 7] + 12 * Math.floor(k / 7)) / 12);

export function step() {
  if (!ctx) return;
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), t = ctx.currentTime;
  s.buffer = noiseBuf; f.type = 'lowpass'; f.frequency.value = 500 + Math.random() * 350;
  g.gain.setValueAtTime(0.16, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.09); s.connect(f).connect(g).connect(master); s.start(t, Math.random(), 0.1);
}
export function chime(up = true) { if (ctx) (up ? [0, 4, 7, 9] : [3, 1]).forEach((k, i) => pluck(note(k + 7), ctx.currentTime + i * 0.11, 0.25)); }

/** A pitch slide: from, to, seconds. Most of the small toy sounds are one or two of these. */
function slide(a, b, secs, vol = 0.15, type = 'sine', wait = 0) {
  if (!ctx) return; const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + wait; o.type = type; o.frequency.setValueAtTime(a, t); o.frequency.exponentialRampToValueAtTime(b, t + secs);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + secs * 0.15); g.gain.exponentialRampToValueAtTime(0.0001, t + secs); o.connect(g).connect(master); o.start(t); o.stop(t + secs);
}
function hiss(freq, secs, vol, wait = 0) {
  if (!ctx) return; const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), t = ctx.currentTime + wait; s.buffer = noiseBuf; f.type = 'bandpass'; f.frequency.value = freq;
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + secs); s.connect(f).connect(g).connect(master); s.start(t, Math.random(), secs);
}
export const jump = () => slide(230, 420, 0.14, 0.07), kick = () => { slide(170, 60, 0.13, 0.4); hiss(900, 0.06, 0.2); }, snap = () => { hiss(1900, 0.22, 0.4); slide(500, 1100, 0.16, 0.05); }, cut = () => { hiss(3800, 0.3, 0.5); slide(900, 180, 0.35, 0.12, 'triangle'); };
export const meow = () => { slide(520, 840, 0.16, 0.06, 'sawtooth'); slide(840, 430, 0.3, 0.06, 'sawtooth', 0.14); }, purr = () => { for (let k = 0; k < 16; k++) hiss(120, 0.06, 0.8, k * 0.075); slide(600, 900, 0.2, 0.04, 'sawtooth'); };
export const knock = () => { for (let k = 0; k < 3; k++) slide(210, 120, 0.07, 0.4, 'triangle', k * 0.17); }, splash = () => { hiss(1400, 0.4, 0.35); hiss(2600, 0.25, 0.2, 0.08); }, flutter = () => { for (let k = 0; k < 14; k++) hiss(1100 + k * 60, 0.05, 0.22, k * 0.055); };

// small hard things: glass on glass, stone on stone, a tapped shell, a cracked one
export const thud = v => slide(190, 80, 0.09, Math.min(0.3, v * 0.35));
export const clink = v => { const k = Math.min(1, v / 3); slide(2900 + Math.random() * 500, 2300, 0.05, 0.05 + k * 0.16, 'triangle'); slide(5200, 4100, 0.03, 0.03 + k * 0.05); }, clack = v => { slide(420 + Math.random() * 90, 190, 0.06, 0.1 + v * 0.3, 'triangle'); hiss(1500, 0.05, 0.12 + v * 0.35); };
export const tick = h => { for (const w of [0, 0.16]) { slide(500 + h * 1700, 420 + h * 1500, 0.05 + h * 0.05, 0.28, 'triangle', w); } }, crack = () => { hiss(2600, 0.05, 0.7); hiss(1700, 0.09, 0.4, 0.05); slide(700, 240, 0.07, 0.2, 'triangle'); }, whoosh = () => hiss(700, 0.28, 0.25);
/** People speak in short plucked syllables; pitch is theirs alone. */
export const voice = p => { if (ctx) pluck(170 * p * (1 + Math.random() * 0.22), ctx.currentTime, 0.1); };
export const giggle = v => { for (let k = 0; k < 5; k++) slide(760 + Math.random() * 260, 620, 0.07, 0.09 * v, 'triangle', k * 0.095); };
export const cluck = () => { for (let k = 0; k < 3; k++) slide(560 + Math.random() * 120, 330, 0.06, 0.05, 'sawtooth', k * 0.1 + Math.random() * 0.04); };
export const shutter = () => { hiss(3200, 0.07, 0.5); hiss(1600, 0.1, 0.3, 0.08); };
export const sparkle = () => { if (ctx) [0, 4, 7, 11].forEach((k, i) => pluck(note(k + 14), ctx.currentTime + i * 0.07, 0.2)); };

/** A single rising note. */
export const tone = k => { if (ctx) pluck(note(k + 7), ctx.currentTime, 0.28); };

/** Call every frame. wind 0..1, tension 0..1 for the string, bright once the kite has its shadow. */
export function update(wind, tension, bright) {
  if (!ctx) return;
  const t = ctx.currentTime;
  windGain.gain.setTargetAtTime(0.035 + wind * 0.12, t, 0.25);
  humGain.gain.setTargetAtTime(tension * 0.07, t, 0.06); hum.frequency.setTargetAtTime(140 + tension * 90, t, 0.1);
  if (t > nextNote) {
    const k = [0, 2, 4, 3, 4, 6, 7, 4][Math.floor(Math.random() * 8)] + (bright ? 4 : 0);
    pluck(note(k), t + 0.02, 0.13); if (Math.random() < 0.4) pluck(note(k + (bright ? 2 : 1)), t + 0.2, 0.09); if (Math.random() < 0.3) pluck(note(k - 7), t + 0.02, 0.12);
    nextNote = t + [0.45, 0.9, 0.9, 1.35, 2.2][Math.floor(Math.random() * 5)] * (bright ? 0.7 : 1.15);
  }
}

/** The roofs cheer: a swell of distant voices (band-passed noise bursts) under a rising run. */
export const cheer = () => { if (!ctx) return; for (let k = 0; k < 10; k++) hiss(700 + (k % 3) * 400, 0.5, 0.12 + (k % 4) * 0.04, k * 0.09); [0, 2, 4, 7, 9, 11, 14].forEach((k, i) => pluck(note(k + 7), ctx.currentTime + 0.25 + i * 0.09, 0.22)); };

/** A held chord under the lantern flight. It opens up as the valley lights. level 0..1; 0 lets it fade away. */
let chord = null;
export const pad = level => {
  if (!ctx) return; const t = ctx.currentTime;
  if (!chord) { const f = ctx.createBiquadFilter(), g = ctx.createGain(); f.type = 'lowpass'; f.frequency.value = 300; g.gain.value = 0; f.connect(g).connect(master); for (const [k, d] of [[-7, 0], [0, 3], [4, -4], [9, 5]]) { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = note(k); o.detune.value = d; o.connect(f); o.start(); } chord = { f, g }; }
  chord.g.gain.setTargetAtTime(level * 0.05, t, 1.2); chord.f.frequency.setTargetAtTime(260 + level * 1300, t, 1.5);
};
