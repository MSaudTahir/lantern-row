// Uno-style card flights. Before a new game view is applied we snapshot where every visible card
// (and every zone anchor) is on screen; after React commits the new view we look at the server's
// events, work out where each moved card came from and landed, and fly a clone between the two
// spots in a fixed overlay while the real destination card stays hidden. This works in both the
// 2D and 3D views because it only uses projected screen rectangles.

let prevCards = new Map();
let prevAnchors = new Map();

function rectOf(el) {
  const r = el.getBoundingClientRect();
  return { x: r.left, y: r.top, w: r.width, h: r.height };
}

function collect() {
  const cards = new Map();
  document.querySelectorAll('[data-card-id]').forEach((el) => {
    // Prefer the first (most "canonical") occurrence: stencils are marked and skipped.
    if (el.closest('#flight-stencils') || el.closest('#flight-layer')) return;
    const rect = rectOf(el);
    if (rect.w < 4 || rect.h < 4) return;
    if (!cards.has(el.dataset.cardId)) cards.set(el.dataset.cardId, { el, rect });
  });
  const anchors = new Map();
  document.querySelectorAll('[data-anchor]').forEach((el) => {
    if (!anchors.has(el.dataset.anchor)) anchors.set(el.dataset.anchor, { el, rect: rectOf(el) });
  });
  return { cards, anchors };
}

export function snapshot() {
  const { cards, anchors } = collect();
  prevCards = new Map([...cards].map(([k, v]) => [k, v.rect]));
  prevAnchors = new Map([...anchors].map(([k, v]) => [k, v.rect]));
}

function layer() {
  let el = document.getElementById('flight-layer');
  if (!el) {
    el = document.createElement('div');
    el.id = 'flight-layer';
    document.body.appendChild(el);
  }
  return el;
}

// Clones keep their own internal SVG references: without this a cloned url(#id) would point at
// the original element and the clone would render blank.
function uniquifyIds(node) {
  const owners = node.querySelectorAll('[id]');
  if (!owners.length) return node;
  const suffix = `-f${Math.random().toString(36).slice(2, 8)}`;
  let html = node.innerHTML;
  owners.forEach((el) => {
    const id = el.id;
    html = html.split(`"${id}"`).join(`"${id}${suffix}"`).split(`url(#${id})`).join(`url(#${id}${suffix})`);
  });
  node.innerHTML = html;
  return node;
}

function stencilFor(cardId) {
  const s = document.querySelector(`#flight-stencils [data-card-id="${cardId}"]`);
  return s ? uniquifyIds(s.cloneNode(true)) : null;
}

function backStencil() {
  const s = document.querySelector('#flight-stencils [data-stencil-back]');
  return s ? s.cloneNode(true) : null;
}

const ASPECT = 116 / 163; // a real card's width / height

function fly(node, src, dst, delay = 0, hideEl = null) {
  if (!node || !src || !dst) return;
  const root = layer();
  // The clone is always a true card shape. A rect measured on the tilted table is foreshortened
  // (the deck especially), and copying that rect is what made flying cards look squat and fat.
  const w0 = src.w;
  const h0 = w0 / ASPECT;
  node.style.cssText += `position:fixed;left:0;top:0;margin:0;width:${w0}px;height:${h0}px;visibility:visible;pointer-events:none;z-index:1;transform-origin:50% 50%;`;
  node.classList.add('flying-card');
  root.appendChild(node);

  if (hideEl) hideEl.style.visibility = 'hidden';

  // One uniform scale, never separate x/y.
  const k = Math.max(0.15, Math.min(4, dst.w / Math.max(w0, 1)));
  const x0 = src.x;
  const y0 = src.y + src.h / 2 - h0 / 2;   // keep the clone centred on the rect it grew out of
  const dx = (dst.x + dst.w / 2) - (x0 + w0 / 2);
  const dy = (dst.y + dst.h / 2) - (y0 + h0 / 2);
  // The scale only ever moves one way. It used to overshoot on the way past, which is what made a
  // card drawn from the deck balloon towards you before dropping into your hand.
  const midScale = 1 + (k - 1) * 0.55;
  const lift = -Math.min(64, (Math.abs(dx) + Math.abs(dy)) * 0.1 + 18);
  const spin = (dx > 0 ? 1 : -1) * Math.min(10, Math.abs(dx) / 40 + 3);
  const duration = 520;
  const land = 0.92;

  const anim = node.animate(
    [
      { transform: `translate(${x0}px, ${y0}px) scale(1) rotate(0deg)`, opacity: 1, offset: 0 },
      { transform: `translate(${x0 + dx * 0.5}px, ${y0 + dy * 0.5 + lift}px) scale(${midScale}) rotate(${spin}deg)`, opacity: 1, offset: 0.55 },
      { transform: `translate(${x0 + dx}px, ${y0 + dy}px) scale(${k}) rotate(0deg)`, opacity: 1, offset: land },
      { transform: `translate(${x0 + dx}px, ${y0 + dy}px) scale(${k}) rotate(0deg)`, opacity: 0, offset: 1 },
    ],
    { duration, delay, easing: 'cubic-bezier(0.3, 0.85, 0.35, 1)', fill: 'both' }
  );

  // Reveal the real card as the clone lands, so the hand-off is invisible.
  const reveal = setTimeout(() => { if (hideEl) hideEl.style.visibility = ''; }, delay + duration * land);
  anim.onfinish = () => { clearTimeout(reveal); node.remove(); if (hideEl) hideEl.style.visibility = ''; };
  setTimeout(() => { clearTimeout(reveal); node.remove(); if (hideEl) hideEl.style.visibility = ''; }, delay + duration + 400);
}

function anchorRect(anchors, key) {
  const a = anchors.get(key);
  return a ? a.rect : null;
}

function zoneKey(zone, pid) {
  if (zone === 'deck') return 'deck';
  if (zone === 'discard') return 'discard';
  if (zone === 'hand') return `hand-${pid}`;
  if (zone === 'bank') return `bank-${pid}`;
  if (zone === 'property') return `props-${pid}`;
  return `seat-${pid}`;
}

export function runFlights(view) {
  const events = view.events || [];
  if (!events.length) return;
  const { cards: nowCards, anchors: nowAnchors } = collect();
  let delay = 0;
  const step = 70;

  for (const ev of events) {
    if (ev.type === 'cardsMoved') {
      for (const id of ev.cardIds) {
        const src = prevCards.get(id) || anchorRect(prevAnchors, zoneKey(ev.from.zone, ev.from.pid)) || anchorRect(nowAnchors, zoneKey(ev.from.zone, ev.from.pid));
        const dstEntry = nowCards.get(id);
        const dst = dstEntry ? dstEntry.rect : (anchorRect(nowAnchors, zoneKey(ev.to.zone, ev.to.pid)) || anchorRect(nowAnchors, `seat-${ev.to.pid}`));
        if (!src || !dst) continue;
        const node = stencilFor(id) || (dstEntry ? dstEntry.el.cloneNode(true) : null);
        fly(node, src, dst, delay, dstEntry ? dstEntry.el : null);
        delay += step;
      }
    } else if (ev.type === 'draw') {
      const deck = anchorRect(nowAnchors, 'deck') || anchorRect(prevAnchors, 'deck');
      if (!deck) continue;
      if (ev.pid === view.you) {
        const me = view.players.find((p) => p.id === view.you);
        const handBox = anchorRect(nowAnchors, `hand-${view.you}`);
        for (const id of me.hand) {
          if (prevCards.has(id)) continue;
          const dstEntry = nowCards.get(id);
          const dst = dstEntry ? dstEntry.rect : handBox;
          if (!dst) continue;
          const node = stencilFor(id);
          if (!node) continue;
          fly(node, deck, dst, delay, dstEntry ? dstEntry.el : null);
          delay += step;
        }
      } else {
        const dst = anchorRect(nowAnchors, `hand-${ev.pid}`) || anchorRect(nowAnchors, `seat-${ev.pid}`);
        if (!dst) continue;
        for (let i = 0; i < ev.count; i++) {
          fly(backStencil(), deck, dst, delay, null);
          delay += step;
        }
      }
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
