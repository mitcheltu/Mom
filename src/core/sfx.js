// Synthesized sound effects (no audio files needed).
let ac = null;
let master = null;
let muted = localStorage.getItem('momBday.muted') === '1';

export function unlockAudio() {
  if (!ac) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ac = new AC();
    master = ac.createGain();
    master.gain.value = muted ? 0 : 0.6;
    master.connect(ac.destination);
  }
  if (ac.state === 'suspended') ac.resume();
}
export const isMuted = () => muted;
export function toggleMute() {
  muted = !muted;
  localStorage.setItem('momBday.muted', muted ? '1' : '0');
  if (master) master.gain.value = muted ? 0 : 0.6;
  return muted;
}

function tone(f, d = 0.15, type = 'sine', v = 0.25, f2 = null, delay = 0) {
  if (!ac) return;
  const t0 = ac.currentTime + delay;
  const o = ac.createOscillator();
  const g = ac.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f, t0);
  if (f2) o.frequency.exponentialRampToValueAtTime(f2, t0 + d);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(v, t0 + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + d);
  o.connect(g).connect(master);
  o.start(t0);
  o.stop(t0 + d + 0.05);
}

let noiseBuf = null;
function noise(d = 0.2, v = 0.2, freq = 1200, q = 1, delay = 0, type = 'bandpass') {
  if (!ac) return;
  if (!noiseBuf) {
    noiseBuf = ac.createBuffer(1, ac.sampleRate * 1.5, ac.sampleRate);
    const data = noiseBuf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
  const t0 = ac.currentTime + delay;
  const src = ac.createBufferSource();
  src.buffer = noiseBuf;
  const filt = ac.createBiquadFilter();
  filt.type = type;
  filt.frequency.value = freq;
  filt.Q.value = q;
  const g = ac.createGain();
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(v, t0 + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + d);
  src.connect(filt).connect(g).connect(master);
  src.start(t0);
  src.stop(t0 + d + 0.05);
}

const rnd = (a, b) => a + Math.random() * (b - a);

export const sfx = {
  tap: () => tone(rnd(600, 720), 0.08, 'triangle', 0.18, 900),
  pop: () => tone(rnd(380, 460), 0.13, 'sine', 0.3, 950),
  plop: () => tone(300, 0.15, 'sine', 0.3, 120),
  ding: () => {
    tone(1320, 0.6, 'sine', 0.2);
    tone(1980, 0.4, 'sine', 0.06);
  },
  success: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.3, 'triangle', 0.17, null, i * 0.09)),
  fanfare: () =>
    [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, 0.35, 'triangle', 0.17, null, i * 0.12)),
  wrong: () => tone(240, 0.28, 'square', 0.06, 170),
  boing: () => tone(180, 0.35, 'sine', 0.3, 520),
  whoosh: () => noise(0.28, 0.16, 900, 0.6),
  crunch: () => noise(0.12, 0.35, 2600, 1.5),
  crack: () => {
    noise(0.08, 0.4, 3500, 2);
    tone(900, 0.05, 'square', 0.05, 400);
  },
  sizzle: () => noise(0.35, 0.05, 6000, 0.4, 0, 'highpass'),
  splash: () => noise(0.35, 0.2, 700, 0.5),
  squawk: () => {
    tone(1000, 0.12, 'sawtooth', 0.07, 650);
    tone(1100, 0.1, 'sawtooth', 0.06, 700, 0.13);
  },
  moo: () => tone(150, 0.9, 'sawtooth', 0.07, 105),
  giggle: () => [820, 980, 840, 1040].forEach((f, i) => tone(f, 0.07, 'sine', 0.15, null, i * 0.075)),
  ouch: () => tone(700, 0.25, 'triangle', 0.15, 300),
  sparkle: () => [1568, 2093, 2637].forEach((f, i) => tone(f, 0.25, 'sine', 0.08, null, i * 0.06)),
  thud: () => tone(120, 0.18, 'sine', 0.35, 60),
  tick: () => tone(2000, 0.03, 'square', 0.04),
  blow: () => noise(0.6, 0.15, 500, 0.3, 0, 'lowpass'),
};

/** notes: [[midi, beats], ...]  (midi 0 = rest) */
export function melody(notes, bpm = 110, type = 'triangle', vol = 0.16) {
  if (!ac) return 0;
  const beat = 60 / bpm;
  let t = 0;
  for (const [m, b] of notes) {
    if (m > 0) {
      const f = 440 * Math.pow(2, (m - 69) / 12);
      tone(f, Math.max(0.15, b * beat * 0.95), type, vol, null, t);
      tone(f * 2, Math.max(0.1, b * beat * 0.5), 'sine', vol * 0.25, null, t);
    }
    t += b * beat;
  }
  return t;
}

// "Happy Birthday to You" (public domain)
export const HAPPY_BIRTHDAY = [
  [67, 0.75], [67, 0.25], [69, 1], [67, 1], [72, 1], [71, 2],
  [67, 0.75], [67, 0.25], [69, 1], [67, 1], [74, 1], [72, 2],
  [67, 0.75], [67, 0.25], [79, 1], [76, 1], [72, 1], [71, 1], [69, 2],
  [77, 0.75], [77, 0.25], [76, 1], [72, 1], [74, 1], [72, 3],
];
