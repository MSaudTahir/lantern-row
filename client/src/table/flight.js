// Card flights. Before a new game view is applied we note where every visible card and zone is on
// screen; after React commits the view we read the server's events, work out where each moved card
// came from and went to, and fly a clone between the two in a fixed overlay while the real card
// stays hidden. A card played from a hand stops large in the middle of the table on the way, so
// everybody sees what was played. Only projected screen positions are used, so this does not care
// how the table is laid out.
import { ACTION_NAMES, COLORS, cardById, money } from '../packs/active.js';
import { play as sound } from '../ui/sound.js';
import { beam, bump, coins, confetti, curve, ring, settleIn, shake } from './effects.js';

const ASPECT = 116 / 163; // a real card's width / height
const OUT = 'cubic-bezier(0.2, 0.85, 0.3, 1)';
const IN_OUT = 'cubic-bezier(0.55, 0, 0.2, 1)';
const GLIDE_MS = 420;

export const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------- where things are ---------- */

// A two-colour property reads upright for the colour it is played as: the second one is upside down.
export function turnFor(id, color) {
  const { wild, colors } = cardById(id);
  return wild && Array.isArray(colors) && colors[1] === color ? 180 : 0;
}

// A spot is a card-shaped place on screen: its centre, true width, and how far it is turned.
function angleOf(el) {
  const slot = el.closest('.hand-slot');
  if (slot) return parseFloat(slot.style.transform.match(/rotate\((-?[\d.]+)deg/)?.[1]) || 0;
  const zone = el.closest('.seat-zone');
  const deg = zone ? parseFloat(zone.style.getPropertyValue('--srot')) || 0 : parseFloat(el.dataset.turn) || 0;
  return ((deg + 540) % 360) - 180;
}

function cardSpot(el) {
  const r = el.getBoundingClientRect();
  const a = angleOf(el);
  const rad = (a * Math.PI) / 180;
  // The rectangle is the box around a turned card; this undoes the turn to get its real width.
  const w = r.width / (Math.abs(Math.cos(rad)) + Math.abs(Math.sin(rad)) / ASPECT);
  return { x: r.left + r.width / 2, y: r.top + r.height / 2, w, a, turn: turnFor(el.dataset.cardId, el.closest('.felt-stack')?.dataset.color) };
}

function anchorSpot(el) {
  const r = el.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: Math.min(r.width, r.height * ASPECT), a: 0 };
}

function collect() {
  const cards = new Map();
  document.querySelectorAll('[data-card-id]').forEach((el) => {
    if (cards.has(el.dataset.cardId) || el.closest('#flight-stencils, #flight-layer, .card-viewer')) return;
    const spot = cardSpot(el);
    if (spot.w >= 4) cards.set(el.dataset.cardId, { el, spot });
  });
  const anchors = new Map();
  document.querySelectorAll('[data-anchor]').forEach((el) => {
    if (!anchors.has(el.dataset.anchor)) anchors.set(el.dataset.anchor, anchorSpot(el));
  });
  return { cards, anchors };
}

let prev = { cards: new Map(), anchors: new Map() };
let prevZones = new Map();
let dropped = null; // the card you just let go of over the table, and where

export function rememberDrop(id, x, y, w, turn = 0, a = -3) { dropped = { id, at: performance.now(), spot: { x, y, w, a, turn } }; }
// Where a card is right now, for something that wants to pick it up from there.
export function whereIs(id) {
  if (dropped?.id === id && performance.now() - dropped.at < 400) return dropped.spot;
  return collect().cards.get(id)?.spot || null;
}

export function snapshot() {
  prev = collect();
  prevZones = readZones();
  stopGlides(); // positions are noted, so the next layout can be measured at rest
}

/* ---------- gliding: the table making room ---------- */

let glides = [];
export const isGliding = () => glides.length > 0;
function stopGlides() { glides.forEach((g) => g.cancel()); glides = []; }

function readZones() {
  const zones = new Map();
  const plane = document.querySelector('.scene3d.iso .plane3d');
  if (!plane) return zones; // only the flat camera is a plain scale, which is what this relies on
  const s = Number(plane.dataset.scale);
  plane.querySelectorAll('[data-glide]').forEach((el) => {
    const r = el.getBoundingClientRect();
    const parts = new Map();
    el.querySelectorAll('[data-part]').forEach((p) => {
      parts.set(p.dataset.part, { el: p, x: p.offsetLeft + (p.offsetParent === el ? 0 : p.offsetParent?.offsetLeft || 0), y: p.offsetTop });
    });
    zones.set(el.dataset.glide, { el, x: r.left, y: r.top, s, parts });
  });
  return zones;
}

function glide(el, dx, dy, k = 1) {
  const base = el.style.transform || '';
  const anim = el.animate(
    [{ transform: `translate(${dx}px, ${dy}px) scale(${k}) ${base}` }, { transform: `translate(0px, 0px) scale(1) ${base}` }],
    { duration: GLIDE_MS, easing: OUT },
  );
  glides.push(anim);
  anim.onfinish = () => { glides = glides.filter((g) => g !== anim); };
}

function runGlides() {
  for (const [key, now] of readZones()) {
    const was = prevZones.get(key);
    if (!was) continue;
    const dx = was.x - now.x;
    const dy = was.y - now.y;
    const k = was.s / now.s;
    if (Math.abs(dx) > 1 || Math.abs(dy) > 1 || Math.abs(k - 1) > 0.01) glide(now.el, dx / now.s, dy / now.s, k);
    for (const [id, part] of now.parts) {
      const old = was.parts.get(id);
      if (old && (old.x !== part.x || old.y !== part.y)) glide(part.el, old.x - part.x, old.y - part.y);
    }
  }
}

/* ---------- the clones ---------- */

export function layer() {
  let el = document.getElementById('flight-layer');
  if (!el) {
    el = document.createElement('div');
    el.id = 'flight-layer';
    document.body.appendChild(el);
  }
  return el;
}

let timers = new Set();
export function later(fn, ms) {
  const t = setTimeout(() => { timers.delete(t); fn(); }, ms);
  timers.add(t);
}

// Leaving the game: nothing may keep flying over the next screen.
export function clearFlights() {
  timers.forEach(clearTimeout);
  timers = new Set();
  stopGlides();
  stageFreeAt = 0;
  document.getElementById('flight-layer')?.replaceChildren();
}

function div(className, text) {
  const el = document.createElement('div');
  el.className = className;
  if (text) el.textContent = text;
  return el;
}

// A clone with a face, a back, or both (when it turns over on the way).
function cloneCard(id, { back = false } = {}) {
  const node = div('flying-card');
  const turner = div('flying-turn');
  node.appendChild(turner);
  const stencil = id && document.querySelector(`#flight-stencils [data-card-id="${id}"]`);
  if (stencil) turner.appendChild(stencil.cloneNode(true)).classList.add('flying-face');
  if (back || !stencil) {
    const b = div('flying-back');
    if (!stencil) b.style.transform = 'none';
    turner.appendChild(b);
  }
  return { node, turner, flips: !!stencil && back };
}

const at = (spot, w) => `translate(${spot.x - w / 2}px, ${spot.y - w / ASPECT / 2}px) scale(${Math.max(0.05, spot.w / w)}) rotate(${spot.a}deg)`;

// Puts a clone on the layer, moves it through `frames`, and shows the real card when it lands.
function launch({ node, turner, flips }, w, frames, { duration, delay, hideEl, hidden, turnMs, spin, settles = true }) {
  node.style.width = `${w}px`;
  node.style.height = `${w / ASPECT}px`;
  layer().appendChild(node);
  if (hideEl) hideEl.style.visibility = 'hidden';
  node.animate(frames, { duration, delay, fill: 'both' });
  if (hidden) node.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 90, delay, fill: 'both' });
  if (flips) turner.animate([{ transform: 'rotateY(180deg)' }, { transform: 'rotateY(0deg)' }], { duration: turnMs, delay, easing: IN_OUT, fill: 'both' });
  if (spin && (spin.from || spin.to)) {
    const face = turner.querySelector('.flying-face');
    face?.animate([{ transform: `rotate(${spin.from}deg)` }, { transform: `rotate(${spin.to}deg)` }], { duration: spin.ms, delay: delay + spin.at, easing: IN_OUT, fill: 'both' });
    if (spin.from !== spin.to) sound('turn', delay + spin.at);
  }
  later(() => { if (hideEl) { hideEl.style.visibility = ''; if (settles) settleIn(hideEl); } node.remove(); }, delay + duration);
}

// The ways a card can travel. Each gives its frames between two places, how long it takes, and when
// (as a share of that) it touches down.
const PATHS = {
  // a card dealt, drawn or put down: a small arc
  arc(src, dst) {
    const dx = dst.x - src.x;
    return { ms: 500, frames: curve(src, dst, { lift: Math.min(70, Math.hypot(dx, dst.y - src.y) * 0.12 + 16), lean: Math.sign(dx) * 6, grow: 0.06 }) };
  },
  // thrown away: it spins loosely onto the pile
  toss: (src, dst, i) => ({ ms: 580, frames: curve(src, dst, { lift: 60, turns: i % 2 ? -1 : 1, grow: 0.12 }) }),
  // handed over in payment: a high lob, one after another
  pay: (src, dst, i) => ({ ms: 680, frames: curve(src, dst, { lift: 110, turns: dst.x < src.x ? -1 : 1, grow: 0.22, bow: ((i % 3) - 1) * 26 }) }),
  // snatched: it is tugged at, comes loose, and is whipped away
  steal(src, dst) {
    const big = src.w * 1.12;
    const pull = { x: (dst.x - src.x) * 0.05, y: (dst.y - src.y) * 0.05 };
    return { ms: 940, frames: [
      { ...src }, { ...src, w: big, a: src.a - 7, offset: 0.09 }, { ...src, w: big, a: src.a + 7, offset: 0.18 }, { ...src, w: big, a: src.a - 5, offset: 0.27 },
      { x: src.x - pull.x, y: src.y - pull.y, w: big, a: src.a, offset: 0.36, easing: 'cubic-bezier(0.7, 0, 0.3, 1)' },
      { x: dst.x + pull.x * 1.4, y: dst.y + pull.y * 1.4, w: dst.w * 1.14, a: dst.a + 6, offset: 0.84, easing: 'ease-out' }, dst,
    ] };
  },
  // a trade: both cards leave together and pass each other on opposite sides
  swap: (src, dst) => ({ ms: 960, frames: curve(src, dst, { lift: 26, bow: Math.min(110, Math.hypot(dst.x - src.x, dst.y - src.y) * 0.34), turns: 1, grow: 0.3 }) }),
  // a whole set carried off: it rattles, lifts as a fan, and lands as one
  breaker(src, dst, i, n) {
    const off = i - (n - 1) / 2;
    const fan = { x: (src.x + dst.x) / 2 + off * src.w * 0.55, y: (src.y + dst.y) / 2 - 24 + Math.abs(off) * 8, w: Math.max(src.w, dst.w) * 1.35, a: off * 9 };
    return { ms: 1350, frames: [
      { ...src }, { ...src, x: src.x - 6, offset: 0.06 }, { ...src, x: src.x + 6, offset: 0.12 }, { ...src, x: src.x - 5, offset: 0.18 }, { ...src, offset: 0.24, easing: OUT },
      { ...fan, offset: 0.52, easing: 'linear' }, { ...fan, y: fan.y - 5, offset: 0.7, easing: 'cubic-bezier(0.7, 0, 0.8, 0.5)' }, dst,
    ] };
  },
};

// What a card in the air leaves on the table: the higher it is, the further off and the fainter.
function shadow(w, frames, { ms, delay }) {
  const el = div('flying-shadow');
  el.style.width = `${w}px`;
  el.style.height = `${w / ASPECT}px`;
  layer().prepend(el);
  el.animate(frames.map(({ x, ground, w: size, a, up }) => ({ transform: at({ x: x + up * 10, y: ground + up * 16, w: size * 0.96, a }, w), opacity: 0.34 - up * 0.2 })), { duration: ms, delay, fill: 'forwards' });
  el.style.opacity = 0;
  later(() => el.remove(), delay + ms);
}

function fly(clone, src, dst, { delay = 0, hideEl = null, hidden = false, path = 'arc', i = 0, n = 1, shaded = true } = {}) {
  const w = Math.max(src.w, dst.w, 20) * (path === 'arc' ? 1 : 1.35); // drawn at its largest, so it stays sharp
  const { ms, frames } = PATHS[path](src, dst, i, n);
  if (shaded && frames[0].up !== undefined) shadow(w, frames, { ms, delay });
  launch(clone, w, frames.map(({ x, y, w: size, a, offset, easing }) => ({ transform: at({ x, y, w: size, a }, w), ...(offset !== undefined && { offset }), ...(easing && { easing }) })),
    { duration: ms, delay, hideEl, hidden, turnMs: ms * 0.8, spin: { from: src.turn || 0, to: dst.turn || 0, at: ms * 0.25, ms: ms * 0.5 }, settles: shaded });
  return ms;
}

/* ---------- centre stage ---------- */

const BACKLOG = 2500; // past this much waiting, cards go straight to their places
let stageFreeAt = 0; // when the card now being shown off starts moving to its place

function showOff(moves, { delay, mine, caption, dim, build, onStage }) {
  const box = document.querySelector('.scene3d')?.getBoundingClientRect();
  if (!box) return { next: delay, landed: delay };
  const w = Math.min(230, box.width * 0.46, box.height * 0.56 * ASPECT);
  const cx = box.left + box.width / 2;
  const cy = box.top + box.height * 0.46;
  const rise = mine ? 320 : 420;
  const busy = stageFreeAt - performance.now() > 1200;          // plays are queueing: keep up
  const hold = (busy ? 180 : mine ? 380 : 900) * (dim && !mine ? 1.2 : 1);
  const land = 440;
  const duration = rise + hold + land;
  const spread = Math.min(w * 0.7, (box.width - w) / Math.max(1, moves.length - 1));

  moves.forEach(({ id, src, dst, hideEl }, i) => {
    const off = i - (moves.length - 1) / 2;
    const stage = { x: cx + off * spread, y: cy, w, a: off * 5 };
    const clone = cloneCard(id, { back: !mine });
    clone.node.classList.add('on-stage');
    const turnAt = mine ? 0 : rise + hold * 0.25; // others see it turn over to the colour it will be
    launch(clone, w, [
      { transform: at(src, w), easing: OUT },
      { transform: at(stage, w), offset: rise / duration, easing: 'linear' },
      { transform: at({ ...stage, y: cy - 4, w: w * 1.03 }, w), offset: (rise + hold) / duration, easing: IN_OUT },
      // a building is carried over its set, then dropped onto it
      ...(build ? [{ transform: at({ ...dst, y: dst.y - dst.w * 0.9, w: dst.w * 1.25 }, w), offset: 1 - 130 / duration, easing: 'cubic-bezier(0.6, 0, 1, 0.6)' }] : []),
      { transform: at(dst, w) },
    ], { duration, delay, hideEl, hidden: !mine, turnMs: rise, spin: { from: src.turn || 0, to: dst.turn || 0, at: turnAt, ms: 340 } });
  });

  sound('play', delay);
  if (onStage) later(() => onStage({ x: cx, y: cy, w }), delay + rise + hold * 0.35);

  const fade = (el, peak = 1) => {
    layer().prepend(el);
    const ms = rise + hold + 160;
    el.animate([{ opacity: 0 }, { opacity: peak, offset: rise / ms }, { opacity: peak, offset: (rise + hold) / ms }, { opacity: 0 }], { duration: ms, delay, fill: 'both' });
    later(() => el.remove(), delay + ms);
  };
  if (caption) {
    const el = div('stage-caption');
    el.appendChild(div('', caption));
    el.style.cssText = `left:${box.left}px;width:${box.width}px;top:${cy + w / ASPECT / 2 + 16}px`;
    fade(el);
  }
  if (dim) {
    const el = div('stage-dim');
    el.style.cssText = `left:${box.left}px;top:${box.top}px;width:${box.width}px;height:${box.height}px`;
    fade(el);
  }
  stageFreeAt = performance.now() + delay + rise + hold + land / 2;
  return { next: delay + rise + hold + land / 2, landed: delay + duration };
}

/* ---------- reading the events ---------- */

function zoneKey(zone, pid) {
  if (zone === 'deck' || zone === 'discard') return zone;
  if (zone === 'hand') return `hand-${pid}`;
  if (zone === 'bank' || zone === 'mixed') return `bank-${pid}`; // a payment whose card is deep in the pile
  if (zone === 'property') return `props-${pid}`;
  return `seat-${pid}`;
}

// What a card leaving a hand was for. Throwing cards away at the end of a turn is not a play.
function playOf(ev, events) {
  if (ev.from.zone !== 'hand') return null;
  if (ev.to.zone !== 'discard') return { kind: ev.to.zone };
  const use = events.find((e) => (e.type === 'action' || e.type === 'jsn') && ev.cardIds.includes(e.cardId));
  if (use) return { kind: 'action', targetId: use.targetId, action: use.type === 'jsn' ? 'jsn' : use.action };
  return events.some((e) => e.type === 'draw' && e.pid === ev.from.pid) ? { kind: 'action', action: 'passGo' } : null;
}

function captionFor(play, ev, view) {
  const nameOf = (pid) => view.players.find((p) => p.id === pid)?.name;
  const who = nameOf(ev.from.pid);
  const card = cardById(ev.cardIds[0]);
  if (play.kind === 'bank') return `${who} banked ${money(card.value)}`;
  const target = play.targetId && (play.targetId === view.you ? ' on you' : ` on ${nameOf(play.targetId)}`);
  return `${who} played ${card.action ? ACTION_NAMES[card.action] : card.name}${target || ''}`;
}

// The first card of a set brings its stack with it, so the count does not appear before the card.
function wholeStack(el) {
  const stack = el.closest('.felt-stack');
  return stack && stack.querySelectorAll('[data-card-id]').length === 1 ? stack : el;
}

const centreOf = (el) => (el ? anchorSpot(el) : null);
const plateOf = (pid) => document.querySelector(`.fs-plate[data-pid="${pid}"]`) || document.querySelector(`[data-anchor="hand-${pid}"]`);

// What an action does as it is shown: a bill runs to whoever pays, a party pops, a refusal jolts.
function takeEffect(play, ev, view) {
  const others = view.players.filter((p) => p.id !== ev.from.pid).map((p) => p.id);
  const hit = play.targetId ? [play.targetId] : others;
  return (stage) => {
    if (play.action === 'birthday') { confetti(stage); sound('party'); }
    if (play.action === 'jsn') { sound('no'); shake(document.querySelector('.scene3d'), { by: 7 }); return; }
    if (play.action === 'passGo') return;
    if (play.action === 'rent') sound('rent');
    const color = play.action === 'rent' && view.pending?.payload?.color;
    const hex = color ? COLORS[color].hex : play.action === 'birthday' ? '#ffc35c' : '#ff7a6b';
    if (color) {
      const set = document.querySelector(`[data-anchor="props-${ev.from.pid}"] [data-color="${color}"]`);
      ring(centreOf(set), hex);
      bump(set);
    }
    hit.forEach((pid) => {
      const el = plateOf(pid);
      beam(stage, centreOf(el), hex);
      shake(el, { delay: 640 });
    });
  };
}

// Where a card went, for anything that is not a play from a hand.
function pathOf(ev, events) {
  if (ev.from.zone === 'hand' && ev.to.zone === 'discard') return 'toss';
  if (ev.from.zone === 'mixed') return 'pay';
  if (ev.from.zone !== 'property' || ev.from.pid === ev.to.pid) return 'arc';
  if (ev.cardIds.length > 1) return 'breaker';
  const back = events.some((e) => e !== ev && e.type === 'cardsMoved' && e.from.zone === 'property' && e.from.pid === ev.to.pid && e.to.pid === ev.from.pid);
  return back ? 'swap' : 'steal';
}

// What it sounds and looks like where it comes to rest.
function settle(ev, { dst, id, last }, path, landed) {
  const bank = document.querySelector(`[data-anchor="bank-${ev.to.pid}"]`);
  if (ev.to.zone === 'bank') {
    if (last) { coins(dst, Math.min(8, 2 + cardById(id).value), { delay: landed - 60 }); bump(bank, { delay: landed }); sound(cardById(id).value > 2 ? 'coins' : 'coin', landed); }
  } else if (path === 'pay') {
    if (last) { coins(centreOf(bank), 5, { delay: landed }); sound('coins', landed); } else sound('land', landed);
  } else if (ev.to.zone === 'property') {
    const building = ['house', 'hotel'].includes(cardById(id).action);
    if (last || path !== 'breaker') ring(dst, COLORS[ev.to.color].hex, { delay: landed - 30, big: building || path === 'breaker' ? 1.7 : 1 });
    if (last) sound(building ? 'build' : 'land', building ? landed - 300 : landed);
  } else if (last) sound('toss', Math.max(0, landed - 200));
}

// The plain sounds, for when nothing is flying.
function onlySounds(events, view) {
  events.forEach((ev, i) => {
    if (ev.type === 'jsn') sound('no', i * 90);
    else if (ev.type === 'draw') sound('draw', i * 90);
    else if (ev.type === 'cardsMoved') sound(ev.to.zone === 'bank' || ev.from.zone === 'mixed' ? 'coin' : ev.to.zone === 'property' ? 'land' : 'play', i * 90);
  });
}

// Returns how long it will be, in milliseconds, until the last card has landed.
export function runFlights(view) {
  const events = view.events || [];
  if (reducedMotion()) { onlySounds(events, view); return 0; }
  const now = collect();
  runGlides();
  const anchor = (key) => now.anchors.get(key) || prev.anchors.get(key);
  let delay = Math.max(0, stageFreeAt - performance.now());
  const step = 70;
  let trading = false;

  for (const ev of events) {
    if (ev.type === 'cardsMoved') {
      const moves = ev.cardIds.map((id) => {
        const real = now.cards.get(id);
        const letGo = dropped?.id === id && performance.now() - dropped.at < 3000 ? dropped.spot : null;
        const src = letGo || prev.cards.get(id)?.spot || prev.anchors.get(zoneKey(ev.from.zone, ev.from.pid)) || anchor(zoneKey(ev.from.zone, ev.from.pid));
        const dst = real?.spot || anchor(zoneKey(ev.to.zone, ev.to.pid)) || anchor(`seat-${ev.to.pid}`);
        return { id, src, dst, hideEl: real ? wholeStack(real.el) : null };
      }).filter((m) => m.src && m.dst);
      if (!moves.length) continue;
      const play = playOf(ev, events);
      const mine = ev.from.pid === view.you;
      const path = play ? 'arc' : pathOf(ev, events);
      const done = (landed, apart = 0) => moves.forEach((m, i) => settle(ev, { ...m, last: i === moves.length - 1 }, path, landed + i * apart));
      if (play && mine && delay > 250) {
        // Playing quickly: your own card never queues behind the last one's bow.
        for (const m of moves) fly(cloneCard(m.id), m.src, m.dst, { hideEl: m.hideEl });
        done(500);
      } else if (play && delay <= BACKLOG) {
        const { next, landed } = showOff(moves, {
          delay, mine, caption: mine ? null : captionFor(play, ev, view), dim: play.kind === 'action',
          build: ['house', 'hotel'].includes(cardById(moves[0].id).action) && ev.to.zone === 'property',
          onStage: play.kind === 'action' ? takeEffect(play, ev, view) : null,
        });
        done(landed);
        delay = next;
      } else {
        const together = path === 'swap' || path === 'breaker';
        const apart = together ? 0 : path === 'pay' ? 130 : step;
        if (path === 'steal' || path === 'swap' || path === 'breaker') sound(path, delay);
        if (path === 'steal' || path === 'breaker') shake(plateOf(ev.from.pid), { delay });
        let ms = 0;
        moves.forEach((m, i) => { ms = fly(cloneCard(m.id), m.src, m.dst, { delay: delay + i * apart, hideEl: m.hideEl, path, i, n: moves.length }); });
        done(delay + ms, apart);
        // The other half of a trade leaves at the same moment.
        if (path !== 'swap' || trading) delay += (moves.length - 1) * apart + ms * 0.8;
        trading = path === 'swap' && !trading;
      }
    } else if (ev.type === 'shuffle') {
      const from = prev.anchors.get('discard') || anchor('discard');
      const deck = anchor('deck');
      if (!from || !deck) continue;
      const n = Math.min(9, ev.count);
      for (let i = 0; i < n; i++) fly(cloneCard(null), from, deck, { delay: delay + i * 45, hidden: true, path: 'toss', i, shaded: false });
      sound('shuffle', delay);
      bump(document.querySelector('[data-anchor="deck"]'), { delay: delay + n * 45 + 520 });
      delay += n * 45 + 480;
    } else if (ev.type === 'left') {
      const from = prev.anchors.get(`seat-${ev.pid}`);
      const pile = anchor('discard');
      for (let i = 0; from && pile && i < 6; i++) fly(cloneCard(null), { ...from, w: pile.w }, pile, { delay: delay + i * 60, hidden: true, path: 'toss', i, shaded: false });
    } else if (ev.type === 'draw') {
      const deck = anchor('deck');
      if (!deck) continue;
      if (ev.pid === view.you) {
        const me = view.players.find((p) => p.id === view.you);
        for (const id of me.hand) {
          if (prev.cards.has(id)) continue;
          const real = now.cards.get(id);
          const dst = real?.spot || anchor(`hand-${view.you}`);
          if (!dst) continue;
          fly(cloneCard(id, { back: true }), deck, dst, { delay, hideEl: real?.el, hidden: true });
          sound('draw', delay);
          delay += 110;
        }
      } else {
        const dst = anchor(`hand-${ev.pid}`) || anchor(`seat-${ev.pid}`);
        for (let i = 0; dst && i < ev.count; i++) { fly(cloneCard(null), deck, dst, { delay, hidden: true }); sound('draw', delay); delay += step; }
      }
    }
  }
  dropped = null;
  return events.some((e) => e.type === 'cardsMoved') ? delay + 480 : 0;
}

// The opening deal: one card each, round the table, until every hand is full.
export const isOpening = (view) => view?.turnNo === 1 && (view.events || []).some((e) => e.type === 'draw');
export function dealHands(view) {
  const { cards, anchors } = collect();
  const deck = anchors.get('deck');
  if (!deck || reducedMotion()) return;
  const start = view.order.indexOf(view.turn);
  const seats = view.order.map((_, i) => view.players.find((p) => p.id === view.order[(start + i) % view.order.length]));
  const count = (p) => (p.id === view.you ? p.hand.length : p.handCount);
  const step = Math.min(70, 1500 / seats.reduce((t, p) => t + count(p), 0));
  let delay = 0;
  for (let round = 0; round < Math.max(...seats.map(count)); round++) {
    for (const p of seats) {
      if (round >= count(p)) continue;
      const id = p.id === view.you ? p.hand[round] : null;
      const real = id && cards.get(id);
      const dst = real?.spot || anchors.get(`hand-${p.id}`) || anchors.get(`seat-${p.id}`);
      if (dst) fly(cloneCard(id, { back: true }), deck, dst, { delay, hideEl: real?.el, hidden: true, shaded: false });
      sound('draw', delay);
      delay += step;
    }
  }
}

// Every card id mentioned by the events, so the screen can render hidden stencils for them.
export function eventCardIds(view) {
  const ids = new Set();
  for (const ev of view?.events || []) {
    if (ev.type === 'cardsMoved') ev.cardIds.forEach((id) => ids.add(id));
    if (ev.type === 'draw' && ev.pid === view.you) {
      const me = view.players.find((p) => p.id === view.you);
      me?.hand.forEach((id) => ids.add(id));
    }
  }
  return [...ids];
}
