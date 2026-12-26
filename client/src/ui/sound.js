// Every sound is made here, on the spot, from a few tones and bursts of filtered noise: there are
// no audio files to fetch, so it works offline and a deck costs nothing extra. Browsers only allow
// sound after a touch, so the first press anywhere starts it. On an iPhone the silent switch applies.
let ctx = null;
let out = null;
let hiss = null;
let on = true;
try { on = localStorage.getItem('md-sound') !== 'off'; } catch { /* private window */ }

export const soundOn = () => on;
export function setSound(v) {
  on = v;
  try { localStorage.setItem('md-sound', v ? 'on' : 'off'); } catch { /* private window */ }
  if (v) { wake(); play('coin'); }
}

function wake() {
  if (!on) return;
  if (!ctx) {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    ctx = new Ctx();
    out = ctx.createDynamicsCompressor(); // several cards landing together must not clip
    const level = ctx.createGain();
    level.gain.value = 0.55;
    out.connect(level).connect(ctx.destination);
    hiss = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = hiss.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
  if (ctx.state !== 'running') ctx.resume().catch(() => {});
}

// Quick attack, smooth fall to nothing.
function envelope(t, len, gain, attack) {
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  g.connect(out);
  return g;
}

function tone(t, freq, len, { to = freq, type = 'sine', gain = 0.2, attack = 0.005 } = {}) {
  const o = ctx.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (to !== freq) o.frequency.exponentialRampToValueAtTime(to, t + len);
  o.connect(envelope(t, len, gain, attack));
  o.start(t);
  o.stop(t + len + 0.02);
}

function puff(t, freq, len, { to = freq, q = 1, gain = 0.2, attack = 0.004, type = 'bandpass' } = {}) {
  const n = ctx.createBufferSource();
  n.buffer = hiss;
  const f = ctx.createBiquadFilter();
  f.type = type;
  f.Q.value = q;
  f.frequency.setValueAtTime(freq, t);
  if (to !== freq) f.frequency.exponentialRampToValueAtTime(to, t + len);
  n.connect(f).connect(envelope(t, len, gain, attack));
  n.start(t, Math.random() * 0.5);
  n.stop(t + len + 0.02);
}

const tune = (t, notes, gap, len, opts) => notes.forEach((f, i) => tone(t + i * gap, f, len, opts));

const SOUNDS = {
  press: (t) => { tone(t, 420, 0.05, { to: 260, type: 'triangle', gain: 0.1 }); },
  tick: (t) => { tone(t, 900, 0.035, { to: 700, type: 'triangle', gain: 0.09 }); },
  lift: (t) => { puff(t, 1400, 0.09, { to: 3200, gain: 0.12 }); },
  turn: (t) => { puff(t, 900, 0.16, { to: 2600, q: 2, gain: 0.16 }); tone(t + 0.12, 620, 0.06, { type: 'triangle', gain: 0.08 }); },
  draw: (t) => { puff(t, 2600, 0.1, { to: 1200, q: 0.8, gain: 0.14 }); },
  shuffle: (t) => { for (let i = 0; i < 14; i++) puff(t + i * 0.038, 2200 + (i % 3) * 500, 0.04, { q: 1.4, gain: 0.13 }); },
  land: (t) => { tone(t, 170, 0.1, { to: 80, gain: 0.32 }); puff(t, 1500, 0.05, { gain: 0.12 }); },
  toss: (t) => { puff(t, 1800, 0.14, { to: 600, gain: 0.13 }); },
  coin: (t) => { tone(t, 1319, 0.09, { type: 'triangle', gain: 0.13 }); tone(t + 0.06, 1976, 0.28, { type: 'triangle', gain: 0.13 }); },
  coins: (t) => { [0, 0.07, 0.13, 0.21, 0.27].forEach((d, i) => { tone(t + d, 1500 + (i * 397) % 900, 0.16, { type: 'triangle', gain: 0.09 }); }); },
  play: (t) => { puff(t, 500, 0.28, { to: 1900, gain: 0.13, attack: 0.1 }); tune(t + 0.16, [523, 784], 0.07, 0.22, { type: 'triangle', gain: 0.12 }); },
  rent: (t) => { puff(t, 3200, 0.05, { gain: 0.16 }); tone(t + 0.06, 2093, 0.5, { gain: 0.13 }); tone(t + 0.06, 2637, 0.4, { gain: 0.08 }); puff(t + 0.02, 380, 0.12, { gain: 0.2 }); },
  steal: (t) => { [0, 0.07, 0.14].forEach((d) => tone(t + d, 240, 0.05, { type: 'square', gain: 0.05 })); puff(t + 0.26, 700, 0.3, { to: 3600, q: 2, gain: 0.24 }); },
  swap: (t) => { puff(t, 700, 0.42, { to: 2300, q: 3, gain: 0.18, attack: 0.15 }); puff(t + 0.3, 2300, 0.42, { to: 700, q: 3, gain: 0.18, attack: 0.1 }); },
  breaker: (t) => { tone(t, 110, 0.5, { to: 45, type: 'sawtooth', gain: 0.18 }); puff(t, 2400, 0.28, { to: 300, gain: 0.3 }); puff(t + 0.42, 600, 0.4, { to: 3000, q: 2, gain: 0.2 }); },
  build: (t) => { [0, 0.11, 0.22].forEach((d) => { tone(t + d, 330, 0.06, { to: 180, type: 'square', gain: 0.07 }); puff(t + d, 2200, 0.04, { gain: 0.18 }); }); tone(t + 0.34, 110, 0.2, { to: 60, gain: 0.35 }); },
  party: (t) => { puff(t, 1200, 0.09, { gain: 0.32 }); tune(t + 0.08, [523, 659, 784, 1047], 0.08, 0.2, { type: 'triangle', gain: 0.12 }); },
  no: (t) => { tone(t, 196, 0.16, { type: 'square', gain: 0.1 }); tone(t + 0.17, 147, 0.34, { type: 'square', gain: 0.1 }); puff(t, 300, 0.1, { gain: 0.3 }); },
  full: (t) => { tune(t, [523, 659, 784, 1047, 1319], 0.075, 0.32, { type: 'triangle', gain: 0.13 }); },
  face: (t) => { tone(t, 380, 0.09, { to: 760, type: 'triangle', gain: 0.13 }); },
  nudge: (t) => { [0, 0.3].forEach((d) => tune(t + d, [988, 740], 0.1, 0.16, { type: 'square', gain: 0.07 })); },
  myturn: (t) => { tune(t, [587, 880], 0.13, 0.4, { gain: 0.16 }); },
  win: (t) => { tune(t, [523, 523, 523, 698, 880, 1047], 0.14, 0.4, { type: 'triangle', gain: 0.16 }); [698, 880, 1047].forEach((f) => tone(t + 0.95, f, 1.3, { type: 'triangle', gain: 0.1 })); },
  lose: (t) => { tune(t, [440, 392, 349, 294], 0.19, 0.4, { type: 'triangle', gain: 0.13 }); },
};

// `after` is in milliseconds, so a sound can be lined up with the moment a card lands.
export function play(name, after = 0) {
  if (!on || !ctx || ctx.state !== 'running' || (document.hidden && name !== 'nudge')) return;
  SOUNDS[name]?.(ctx.currentTime + 0.005 + after / 1000);
}

// Safari puts audio to sleep in the background, so every press checks that it is awake.
export function listenForPresses() {
  for (const type of ['pointerdown', 'pointerup', 'touchend', 'keydown']) window.addEventListener(type, wake, { passive: true, capture: true });
  window.addEventListener('click', (e) => { if (e.target.closest?.('button:not(:disabled), a[href]')) play('press'); }, true);
}
