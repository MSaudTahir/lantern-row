import { ACTION_NAMES, cardById, COLORS, money } from '../packs/active.js';
import { canBeColor } from '@shared/cards.js';
import { isValidTarget, ownedColors, rentAmount, whyNotBuild } from './targeting.js';

// Where a card from your hand may be let go. Anything that takes a drop carries `data-drop`, and
// `dropInfo` turns it back into the same description that tapping it would give.
const REACH = 30; // how near a miss still counts, in screen pixels: sets are small on a phone

export function dropInfo(el, view) {
  const { drop, pid, color, index, cardId } = el.dataset;
  if (drop === 'color') return { type: 'colorChip', color };
  if (drop === 'bank' || drop === 'player') return { type: drop, pid };
  const player = view.players.find((p) => p.id === pid);
  const set = drop === 'card' ? player?.sets.find((s) => s.cards.includes(cardId)) : player?.sets[Number(index)];
  if (!set) return null;
  const full = set.cards.length >= COLORS[set.color].size;
  if (drop === 'card') return { type: 'card', pid, cardId, zone: 'props', inFullSet: full };
  return { type: 'set', pid, index: Number(index), color: set.color, full, house: !!set.house, hotel: !!set.hotel };
}

const KIND = { slyDeal: 'stealCard', forcedDeal: 'forcedTheirs', dealBreaker: 'stealSet', debtCollector: 'playerTarget' };

// Can this card do something with that? The table lights up whatever says yes during a drag.
export function takesDrop(cardId, d, view) {
  const card = cardById(cardId);
  const mine = d.pid === view.you;
  if (d.type === 'bank') return card.kind !== 'property';
  if (card.kind === 'property') return (d.type === 'colorChip' || (d.type === 'set' && mine)) && canBeColor(card, d.color);
  if (card.kind === 'rent') {
    if (d.type === 'player') return card.colors === 'any' && !mine && ownedColors(view).length > 0;
    return d.type === 'set' && mine && (card.colors === 'any' || card.colors.includes(d.color));
  }
  if (card.action === 'house' || card.action === 'hotel') return isValidTarget({ kind: 'buildSet', build: card.action }, d, view);
  return KIND[card.action] ? isValidTarget({ kind: KIND[card.action] }, d, view) : false;
}

// Your own set, but this house or hotel can't go on it: says why.
export function dropRefusal(cardId, d, view) {
  const { action } = cardById(cardId);
  return (action === 'house' || action === 'hotel') && d?.type === 'set' && d.pid === view.you ? whyNotBuild(action, d) : null;
}

// What letting go here would do, in a few words to show beside the card, and the colour it would be.
export function dropWords(cardId, d, view) {
  const card = cardById(cardId);
  const name = (pid) => view.players.find((p) => p.id === pid)?.name;
  if (!d) {
    if (card.kind === 'money') return { text: `Bank ${money(card.value)}` };
    if (card.colors === 'any' || (card.colors?.length > 1)) return { text: 'Let go to pick a colour' };
    return { text: 'Let go to play' };
  }
  const no = dropRefusal(cardId, d, view);
  if (no) return { text: no[1] };
  if (d.type === 'bank') return { text: `Bank ${money(card.value)}` };
  if (d.color && card.kind === 'property') {
    const { size, name: set } = COLORS[d.color];
    const have = d.type === 'set' ? view.players.find((p) => p.id === d.pid).sets[d.index].cards.length % size : 0;
    return { text: `${set} ${have + 1}/${size}`, color: d.color };
  }
  if (card.kind === 'rent') return d.type === 'player' ? { text: `${name(d.pid)} pays` } : { text: `${COLORS[d.color].name}: charge ${money(rentAmount(view, d.color))}`, color: d.color };
  switch (card.action) {
    case 'house': case 'hotel': return { text: `Build ${ACTION_NAMES[card.action]}`, color: d.color };
    case 'debtCollector': return { text: `${name(d.pid)} pays ${money(5)}` };
    case 'dealBreaker': return { text: `Take the ${COLORS[d.color].name} set`, color: d.color };
    case 'forcedDeal': return { text: `Swap for ${cardById(d.cardId).name}` };
    default: return { text: `Take ${cardById(d.cardId).name}` };
  }
}

// Measured by rectangle rather than elementFromPoint: inside a 3D-transformed subtree Safari
// reports the wrong element, but getBoundingClientRect() is always the true projected box.
export function dropAt(cardId, x, y, view) {
  let best = null, refused = null;
  for (const el of document.querySelectorAll('[data-drop]')) {
    const r = el.getBoundingClientRect();
    const miss = Math.hypot(Math.max(r.left - x, 0, x - r.right), Math.max(r.top - y, 0, y - r.bottom));
    if (miss > REACH) continue;
    const size = r.width * r.height;
    const d = dropInfo(el, view);
    // Right on a set that says no: hear why, rather than build on its neighbour.
    if (miss === 0 && d && dropRefusal(cardId, d, view)) refused = el;
    // Cards in a set overlap, and the later one is the one you can see.
    const covers = best && el.dataset.drop === 'card' && best.el.parentElement === el.parentElement;
    if (best && (miss > best.miss + 0.5 || (Math.abs(miss - best.miss) <= 0.5 && size >= best.size && !covers))) continue;
    if (d && takesDrop(cardId, d, view)) best = { el, miss, size };
  }
  return best?.miss === 0 ? best.el : refused || best?.el || null;
}
