// The turn passing: a gold token hops from one player's plate to the next, and when it reaches you
// the table says so once. Nothing here can be tapped or waited on.
import { layer, later, reducedMotion } from './flight.js';
import { curve, move, ring } from './effects.js';
import { seatColor } from './Table3D.jsx';

const plate = (view, pid) => document.querySelector(pid === view.you ? '.dock-me' : `.fs-plate[data-pid="${pid}"]`);
const centre = (el) => { const r = el?.getBoundingClientRect(); return r?.width ? { x: r.left + r.width / 2, y: r.top + r.height / 2, w: Math.min(r.width, 60) } : null; };

function token(from, to, hex, delay) {
  const el = document.createElement('i');
  el.className = 'fx turn-token';
  layer().appendChild(el);
  const ms = 620;
  const path = curve({ ...from, w: 1, a: 0 }, { ...to, w: 1, a: 0 }, { lift: 60, grow: 0.7 });
  el.animate(path.map(({ x, y, w }, i) => ({ transform: move(x, y, `scale(${w})`), opacity: i === 0 || i === path.length - 1 ? 0 : 1 })), { duration: ms, delay, fill: 'forwards' });
  later(() => el.remove(), delay + ms);
  ring(to, hex, { delay: delay + ms - 40, big: 1.4 });
}

function banner(delay) {
  const box = document.querySelector('.scene3d')?.getBoundingClientRect();
  if (!box) return;
  const el = document.createElement('div');
  el.className = 'turn-banner';
  el.textContent = 'Your turn';
  layer().appendChild(el);
  const { width, height } = el.getBoundingClientRect();
  const x = box.left + (box.width - width) / 2;
  const y = box.top + box.height * 0.44 - height / 2;
  const at = (dx, rest = '') => `translate(${x + dx}px, ${y}px) ${rest}`;
  const calm = reducedMotion();
  el.animate(calm
    ? [{ transform: at(0), opacity: 0 }, { transform: at(0), opacity: 1, offset: 0.15 }, { transform: at(0), opacity: 1, offset: 0.8 }, { transform: at(0), opacity: 0 }]
    : [
      { transform: at(-90, 'rotate(-7deg) scale(0.7)'), opacity: 0, easing: 'cubic-bezier(0.2, 1.3, 0.4, 1)' },
      { transform: at(0, 'rotate(-2deg)'), opacity: 1, offset: 0.28, easing: 'linear' },
      { transform: at(6, 'rotate(-2deg)'), opacity: 1, offset: 0.76, easing: 'ease-in' },
      { transform: at(110, 'rotate(3deg) scale(0.9)'), opacity: 0 },
    ], { duration: 1250, delay, fill: 'both' });
  later(() => el.remove(), delay + 1250);
}

export function showTurn(before, view, delay) {
  if (view.phase !== 'playing') return;
  const passed = before ? before.turn !== view.turn : view.turnNo === 1;
  if (!passed || (before && before.turnNo > view.turnNo)) return;
  if (before && !reducedMotion()) {
    const from = centre(plate(view, before.turn));
    const to = centre(plate(view, view.turn));
    if (from && to) token(from, to, seatColor(view, view.turn), delay);
  }
  if (view.turn === view.you) banner(before ? delay + 260 : delay);
}
