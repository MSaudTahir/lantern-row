// The small physical things that happen around a card when it lands or takes effect. All of it is
// drawn on the flight layer in screen pixels and cleans up after itself. Nothing here runs with
// reduced motion: flight.js and moments.js check that before calling.
import { layer, later } from './flight.js';

const OUT = 'cubic-bezier(0.15, 0.8, 0.3, 1)';

function bit(className, css, frames, opts) {
  const el = document.createElement('i');
  el.className = `fx ${className}`;
  el.style.cssText = css;
  layer().appendChild(el);
  el.animate(frames, { fill: 'forwards', ...opts }); // unseen until its delay is up
  later(() => el.remove(), opts.duration + (opts.delay || 0));
}
export const move = (x, y, rest = '') => `translate(${x}px, ${y}px) ${rest}`;

// A throw, as one smooth curve: it leaves gently, slows as it arrives, and rises and falls on the
// way. `lift` is how high in pixels, `bow` how far it swings to the side, `turns` whole spins.
export function curve(src, dst, { lift = 40, bow = 0, turns = 0, grow = 0, lean = 0, steps = 18 } = {}) {
  const dx = dst.x - src.x;
  const dy = dst.y - src.y;
  const d = Math.hypot(dx, dy) || 1;
  return Array.from({ length: steps + 1 }, (_, i) => {
    const t = i / steps;
    const go = 0.4 * t * t * (3 - 2 * t) + 0.6 * (1 - (1 - t) ** 2.3);
    const up = 4 * go * (1 - go);
    const side = Math.sin(Math.PI * go) * bow;
    return {
      x: src.x + dx * go - (dy / d) * side,
      y: src.y + dy * go + (dx / d) * side - up * lift,
      ground: src.y + dy * go + (dx / d) * side,
      w: (src.w + (dst.w - src.w) * go) * (1 + grow * up),
      a: src.a + (dst.a - src.a) * go + turns * 360 * go + Math.sin(Math.PI * go) * lean,
      up,
    };
  });
}

// A card put down: a ring of its own colour spreads out from under it.
export function ring(spot, hex, { delay = 0, big = 1 } = {}) {
  if (!spot) return;
  const w = spot.w * 1.1;
  const h = w * 1.4;
  bit('fx-ring', `width:${w}px;height:${h}px;border-color:${hex};border-radius:${w * 0.09}px`, [
    { transform: move(spot.x - w / 2, spot.y - h / 2, 'scale(0.9)'), opacity: 0.95 },
    { transform: move(spot.x - w / 2, spot.y - h / 2, `scale(${1 + 0.5 * big})`), opacity: 0 },
  ], { duration: 520, delay, easing: OUT });
}

// Coins hop out of a bank and drop back in.
export function coins(spot, n, { delay = 0 } = {}) {
  if (!spot) return;
  for (let i = 0; i < n; i++) {
    const side = (i - (n - 1) / 2) / Math.max(1, n);
    const x = spot.x + side * spot.w * 1.3;
    const up = spot.w * (0.7 + ((i * 37) % 10) / 22);
    bit('fx-coin', '', [
      { transform: move(spot.x, spot.y, 'rotateY(0deg) scale(0.6)'), opacity: 0, easing: 'cubic-bezier(0.2, 0.7, 0.5, 1)' },
      { transform: move((spot.x + x) / 2, spot.y - up, 'rotateY(360deg)'), opacity: 1, offset: 0.45, easing: 'cubic-bezier(0.5, 0, 0.8, 0.4)' },
      { transform: move(x, spot.y, 'rotateY(720deg) scale(0.8)'), opacity: 1, offset: 0.92 },
      { transform: move(x, spot.y, 'rotateY(720deg) scale(0.5)'), opacity: 0 },
    ], { duration: 640, delay: delay + i * 45 });
  }
}

// A bill going round: a string of lights runs from one place to another.
export function beam(from, to, hex, { delay = 0 } = {}) {
  if (!from || !to) return;
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const bow = Math.min(70, Math.hypot(dx, dy) * 0.18);
  for (let i = 0; i < 9; i++) {
    bit('fx-dot', `background:${hex}`, [
      { transform: move(from.x, from.y, 'scale(0.3)'), opacity: 0, easing: 'ease-in' },
      { transform: move(from.x + dx / 2 + bow * Math.sign(dy || 1), from.y + dy / 2 - bow * Math.sign(dx || 1) * 0.4, 'scale(1.2)'), opacity: 1, offset: 0.5, easing: 'ease-out' },
      { transform: move(to.x, to.y, 'scale(0.5)'), opacity: 0.2 },
    ], { duration: 520, delay: delay + i * 38 });
  }
}

const PARTY = ['#ffc35c', '#ff7a6b', '#6fd3e8', '#8fdc7a', '#d58cf0', '#ffe9b8'];
export function confetti(spot, { delay = 0, n = 34 } = {}) {
  if (!spot) return;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const far = spot.w * (0.8 + ((i * 53) % 10) / 9);
    const x = spot.x + Math.cos(a) * far;
    const y = spot.y + Math.sin(a) * far * 0.8;
    bit('fx-paper', `background:${PARTY[i % PARTY.length]}`, [
      { transform: move(spot.x, spot.y, 'scale(0.3)'), opacity: 1, easing: OUT },
      { transform: move(x, y - 20, `rotate(${i * 90}deg)`), opacity: 1, offset: 0.45, easing: 'ease-in' },
      { transform: move(x + ((i % 5) - 2) * 9, y + 90, `rotate(${i * 90 + 320}deg)`), opacity: 0 },
    ], { duration: 1200, delay });
  }
}

// Something was done to them: it shakes on top of whatever transform the element already has.
export function shake(el, { delay = 0, by = 6 } = {}) {
  el?.animate([0, -1, 1, -0.7, 0.6, -0.3, 0].map((k) => ({ transform: `translateX(${k * by}px)` })), { duration: 420, delay, composite: 'add' });
}
// A card touching down gives a little under its own speed.
export function settleIn(el) {
  el?.animate([{ transform: 'scale(1.06)' }, { transform: 'scale(0.985)', offset: 0.55 }, { transform: 'scale(1)' }], { duration: 190, composite: 'add', easing: 'ease-out' });
}
// A finished set: its cards jump one after another.
export function wave(el) {
  el?.querySelectorAll('.c3').forEach((card, i) => {
    card.animate([{ transform: 'translateY(0) scale(1)' }, { transform: 'translateY(-20px) scale(1.06)', offset: 0.4 }, { transform: 'translateY(0) scale(1)' }], { duration: 420, delay: i * 90, composite: 'add', easing: 'cubic-bezier(0.3, 0, 0.4, 1)' });
  });
}
// A pile that just received something dips under the weight.
export function bump(el, { delay = 0 } = {}) {
  el?.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.07)' }, { transform: 'scale(0.98)' }, { transform: 'scale(1)' }], { duration: 300, delay, composite: 'add', easing: 'ease-out' });
}
