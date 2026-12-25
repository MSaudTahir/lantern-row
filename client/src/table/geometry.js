// Where things go on the table, as plain numbers. Nothing here touches the page.
import { CH } from './rowsLayout.js';

export function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

// The felt is only as big as the game needs. Seats sit on a ring just wide enough that no two
// zones collide, and the plane is that ring plus a zone of margin, so a two-player table is small
// (and its cards therefore render large) while a five-player table grows.
export function geometry(shapeKey, n, seatW) {
  // Beyond the seat ring the plane only needs room for one seat's own cards, its hand backs and
  // its tag, at the top and at the bottom. Any more than that is empty felt that shrinks the view.
  const margin = CH + 150;
  const arc = n * seatW * 0.92;
  if (shapeKey === 'round') {
    const r = Math.max(320, arc / (2 * Math.PI));
    return { PW: r * 2 + seatW * 0.95, PH: r * 2 + margin, rx: r, ry: r };
  }
  const rx = Math.max(470, arc / 4.6);
  const ry = Math.max(235, rx * 0.46);
  return { PW: rx * 2 + seatW * 0.95, PH: ry * 2 + margin, rx, ry };
}

// Where each flat-style name plate goes: just above that player's cards, or just below when there
// is no room above, never on top of anybody's cards or another plate if a free spot exists.
// Everything is in scene pixels; boxes are {l, t, r, b}.
export function placePlates(pids, cards, sizes, w, h) {
  const overlap = (a, b) => Math.max(0, Math.min(a.r, b.r) - Math.max(a.l, b.l))
    * Math.max(0, Math.min(a.b, b.b) - Math.max(a.t, b.t));
  const taken = Object.values(cards);
  const out = {};
  for (const pid of pids) {
    const box = cards[pid];
    if (!box) continue;
    const { pw, ph } = sizes[pid] || { pw: 150, ph: 30 };
    const x = clamp((box.l + box.r) / 2, pw / 2 + 6, Math.max(pw / 2 + 6, w - pw / 2 - 6));
    const above = box.t - ph / 2 - 6, below = box.b + ph / 2 + 6, step = ph + 4;
    let best = null;
    for (const want of [above, below, above - step, below + step]) {
      const y = clamp(want, ph / 2 + 6, Math.max(ph / 2 + 6, h - ph / 2 - 6));
      const rect = { l: x - pw / 2, r: x + pw / 2, t: y - ph / 2, b: y + ph / 2 };
      const cost = taken.reduce((sum, other) => sum + overlap(rect, other), 0);
      if (!best || cost < best.cost) best = { x, y, rect, cost };
    }
    out[pid] = best;
    taken.push(best.rect);
  }
  return out;
}
