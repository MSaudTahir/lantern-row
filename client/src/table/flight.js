// Card flights. Before a new game view is applied we note where every visible card and zone is on
// screen; after React commits the view we read the server's events, work out where each moved card
// came from and went to, and fly a clone between the two in a fixed overlay while the real card
// stays hidden. A card played from a hand stops large in the middle of the table on the way, so
// everybody sees what was played. Only projected screen positions are used, so this does not care
// how the table is laid out.
import { ACTION_NAMES, cardById, money } from '../packs/active.js';

const ASPECT = 116 / 163; // a real card's width / height
const OUT = 'cubic-bezier(0.2, 0.85, 0.3, 1)';
const IN_OUT = 'cubic-bezier(0.55, 0, 0.2, 1)';
const GLIDE_MS = 420;

export const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------- where things are ---------- */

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
  return { x: r.left + r.width / 2, y: r.top + r.height / 2, w, a };
}

function anchorSpot(el) {
  const r = el.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: Math.min(r.width, r.height * ASPECT), a: 0 };
}

function collect() {
  const cards = new Map();
  document.querySelectorAll('[data-card-id]').forEach((el) => {
    if (cards.has(el.dataset.cardId) || el.closest('#flight-stencils, #flight-layer, .card-viewer, .log-drawer')) return;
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

export function rememberDrop(id, x, y, w) { dropped = { id, at: performance.now(), spot: { x, y, w, a: -3 } }; }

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
function launch({ node, turner, flips }, w, frames, { duration, delay, hideEl, hidden, turnMs }) {
  node.style.width = `${w}px`;
  node.style.height = `${w / ASPECT}px`;
  layer().appendChild(node);
  if (hideEl) hideEl.style.visibility = 'hidden';
  node.animate(frames, { duration, delay, fill: 'both' });
  if (hidden) node.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 90, delay, fill: 'both' });
  if (flips) turner.animate([{ transform: 'rotateY(180deg)' }, { transform: 'rotateY(0deg)' }], { duration: turnMs, delay, easing: IN_OUT, fill: 'both' });
  later(() => { if (hideEl) hideEl.style.visibility = ''; node.remove(); }, delay + duration);
}

// Straight from one place to another, with a little arc.
function fly(clone, src, dst, { delay = 0, hideEl = null, hidden = false } = {}) {
  const w = Math.max(src.w, dst.w, 20);
  const dx = dst.x - src.x;
  const lift = Math.min(64, (Math.abs(dx) + Math.abs(dst.y - src.y)) * 0.1 + 18);
  const mid = { x: src.x + dx * 0.5, y: (src.y + dst.y) / 2 - lift, w: (src.w + dst.w) / 2, a: (src.a + dst.a) / 2 + Math.sign(dx) * 5 };
  const duration = 520;
  launch(clone, w, [
    { transform: at(src, w), easing: 'ease-in' },
    { transform: at(mid, w), offset: 0.45, easing: OUT },
    { transform: at(dst, w) },
  ], { duration, delay, hideEl, hidden, turnMs: duration * 0.8 });
}

/* ---------- centre stage ---------- */

const BACKLOG = 2500; // past this much waiting, cards go straight to their places
let stageFreeAt = 0; // when the card now being shown off starts moving to its place

function showOff(moves, { delay, mine, caption, dim }) {
  const box = document.querySelector('.scene3d')?.getBoundingClientRect();
  if (!box) return delay;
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
    launch(clone, w, [
      { transform: at(src, w), easing: OUT },
      { transform: at(stage, w), offset: rise / duration, easing: 'linear' },
      { transform: at({ ...stage, y: cy - 4, w: w * 1.03 }, w), offset: (rise + hold) / duration, easing: IN_OUT },
      { transform: at(dst, w) },
    ], { duration, delay, hideEl, hidden: !mine, turnMs: rise });
  });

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
  return delay + rise + hold + land / 2;
}

/* ---------- reading the events ---------- */

function zoneKey(zone, pid) {
  if (zone === 'deck' || zone === 'discard') return zone;
  if (zone === 'hand') return `hand-${pid}`;
  if (zone === 'bank') return `bank-${pid}`;
  if (zone === 'property') return `props-${pid}`;
  return `seat-${pid}`;
}

// What a card leaving a hand was for. Throwing cards away at the end of a turn is not a play.
function playOf(ev, events) {
  if (ev.from.zone !== 'hand') return null;
  if (ev.to.zone !== 'discard') return { kind: ev.to.zone };
  const use = events.find((e) => (e.type === 'action' || e.type === 'jsn') && ev.cardIds.includes(e.cardId));
  if (use) return { kind: 'action', targetId: use.targetId };
  return events.some((e) => e.type === 'draw' && e.pid === ev.from.pid) ? { kind: 'action' } : null;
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

// Returns how long it will be, in milliseconds, until the last card has landed.
export function runFlights(view) {
  const events = view.events || [];
  if (reducedMotion()) return 0;
  const now = collect();
  runGlides();
  const anchor = (key) => now.anchors.get(key) || prev.anchors.get(key);
  let delay = Math.max(0, stageFreeAt - performance.now());
  const step = 70;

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
      if (play && mine && delay > 250) {
        // Playing quickly: your own card never queues behind the last one's bow.
        for (const m of moves) fly(cloneCard(m.id), m.src, m.dst, { hideEl: m.hideEl });
      } else if (play && delay <= BACKLOG) {
        delay = showOff(moves, { delay, mine, caption: mine ? null : captionFor(play, ev, view), dim: play.kind === 'action' });
      } else {
        for (const m of moves) { fly(cloneCard(m.id), m.src, m.dst, { delay, hideEl: m.hideEl }); delay += step; }
      }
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
          delay += step;
        }
      } else {
        const dst = anchor(`hand-${ev.pid}`) || anchor(`seat-${ev.pid}`);
        for (let i = 0; dst && i < ev.count; i++) { fly(cloneCard(null), deck, dst, { delay, hidden: true }); delay += step; }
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
      if (dst) fly(cloneCard(id, { back: true }), deck, dst, { delay, hideEl: real?.el, hidden: true });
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
