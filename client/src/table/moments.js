// Short notes on the table when something matters: money changing hands, a card taken, a set
// finished. They read the same events the flights do, and wait until the cards have landed.
// With reduced motion they simply appear and fade.
import { cardById, COLORS, money } from '../packs/active.js';
import { layer, later, reducedMotion } from './flight.js';
import { wave } from './effects.js';
import { play as sound } from '../ui/sound.js';

const centre = (el) => { const r = el?.getBoundingClientRect(); return r && r.width ? { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width, h: r.height } : null; };
const anchor = (key) => document.querySelector(`[data-anchor="${key}"]`);
const stackOf = (pid, color) => anchor(`props-${pid}`)?.querySelector(`[data-color="${color}"]`);
const isFull = (s) => s.cards.length >= COLORS[s.color].size;

function note(spot, text, kind) {
  if (!spot) return;
  const el = document.createElement('div');
  el.className = `moment ${kind}`;
  el.textContent = text;
  layer().appendChild(el);
  const { width, height } = el.getBoundingClientRect();
  const x = Math.max(8, Math.min(window.innerWidth - width - 8, spot.x - width / 2));
  const y = Math.max(8, spot.y - height / 2);
  const at = (dy, k = 1) => `translate(${x}px, ${y + dy}px) scale(${k})`;
  el.animate(reducedMotion()
    ? [{ transform: at(0), opacity: 0 }, { transform: at(0), opacity: 1, offset: 0.1 }, { transform: at(0), opacity: 1, offset: 0.85 }, { transform: at(0), opacity: 0 }]
    : [{ transform: at(14, 0.7), opacity: 0 }, { transform: at(0, 1.08), opacity: 1, offset: 0.12 }, { transform: at(0), opacity: 1, offset: 0.2 }, { transform: at(-10), opacity: 1, offset: 0.8 }, { transform: at(-26), opacity: 0 }],
  { duration: 1900, easing: 'ease-out', fill: 'both' });
  later(() => el.remove(), 1900);
}

// A finished set throws off a ring of paper in its own colour.
function burst(spot, hex) {
  if (!spot || reducedMotion()) return;
  for (let i = 0; i < 16; i++) {
    const bit = document.createElement('i');
    bit.className = 'moment-bit';
    bit.style.background = i % 3 ? hex : '#ffe9b8';
    layer().appendChild(bit);
    const a = (i / 16) * Math.PI * 2;
    const far = 0.75 + (i % 3) * 0.2;
    const to = `translate(${spot.x + Math.cos(a) * spot.w * far}px, ${spot.y + Math.sin(a) * spot.h * far}px) rotate(${i * 80}deg)`;
    bit.animate([{ transform: `translate(${spot.x}px, ${spot.y}px) scale(0.4)`, opacity: 1 }, { transform: to, opacity: 1, offset: 0.6 }, { transform: `${to} translateY(18px)`, opacity: 0 }], { duration: 900, easing: 'cubic-bezier(0.15, 0.8, 0.3, 1)', fill: 'both' });
    later(() => bit.remove(), 900);
  }
}

export function runMoments(before, view, delay) {
  if (!before || before.turnNo > view.turnNo) return; // the first look at a game, or a new one
  const jobs = [];
  const taken = new Set();

  for (const ev of view.events || []) {
    const { from, to } = ev;
    if (ev.type !== 'cardsMoved' || !to.pid || from.pid === to.pid) continue;
    if (from.zone === 'mixed') { // a payment
      const sum = ev.cardIds.reduce((t, id) => t + cardById(id).value, 0);
      if (sum) jobs.push(() => { note(centre(anchor(`bank-${from.pid}`)), `\u2212${money(sum)}`, 'loss'); note(centre(anchor(`bank-${to.pid}`)), `+${money(sum)}`, 'gain'); });
    } else if (from.zone === 'property') {
      ev.cardIds.forEach((id) => taken.add(id));
      const what = ev.cardIds.length > 1 ? `the ${COLORS[to.color].name} set` : cardById(ev.cardIds[0]).name;
      const who = (pid) => (pid === view.you ? 'You' : view.players.find((p) => p.id === pid)?.name);
      jobs.push(() => note(centre(stackOf(to.pid, to.color)), `${who(to.pid)} took ${what}`, 'theft'));
    }
  }

  for (const p of view.players) {
    const was = before.players.find((x) => x.id === p.id);
    for (const s of p.sets.filter(isFull)) {
      const already = was?.sets.some((x) => isFull(x) && x.color === s.color && x.cards.some((id) => s.cards.includes(id)));
      if (already || s.cards.every((id) => taken.has(id))) continue;
      jobs.push(() => { const stack = stackOf(p.id, s.color); const spot = centre(stack); if (!reducedMotion()) wave(stack); burst(spot, COLORS[s.color].hex); note(spot, `${COLORS[s.color].name} finished`, 'done'); sound('full'); });
    }
  }
  if (jobs.length) later(() => jobs.forEach((run) => run()), delay);
}
