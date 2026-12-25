import { canBuildOn } from '@shared/cards.js';
import { cardById, COLORS, ACTION_NAMES, money } from '../packs/active.js';

// Every action that needs a choice is resolved by tapping things on the table. This module owns
// that little state machine: beginPlay() turns a card into a targeting state (or plays it
// straight away), isValidTarget() says whether a rendered thing can be tapped right now, and
// pickTarget() consumes a tap and returns the next state (or null when the move has been sent).

export const MONEY_PENDING = new Set(['rent', 'birthday', 'debtCollector']);

export function me(view) {
  return view.players.find((p) => p.id === view.you);
}

export function ownedColors(view) {
  return [...new Set(me(view).sets.filter((s) => s.cards.length > 0).map((s) => s.color))];
}

export function rentAmount(view, color, nDoubles = 0) {
  const stacks = me(view).sets.filter((s) => s.color === color);
  let best = 0;
  for (const s of stacks) {
    if (s.cards.length === 0) continue;
    const table = COLORS[color].rent;
    let r = table[Math.max(0, Math.min(s.cards.length, table.length) - 1)] || 0;
    if (s.house) r += 3;
    if (s.hotel) r += 4;
    best = Math.max(best, r);
  }
  return best * Math.pow(2, nDoubles);
}

export function payableCards(player) {
  const out = [];
  for (const id of player.bank) if (cardById(id).value > 0) out.push(id);
  for (const s of player.sets) for (const id of s.cards) if (cardById(id).value > 0) out.push(id);
  return out;
}

const NOBODY = 'Nothing on the table to use this on yet';
const blocked = (cardId, prompt) => ({ kind: 'blocked', cardId, prompt });
// Banked for good: anything that could have done more than be money asks once first.
export const beginBank = (cardId) => ({ kind: 'bankConfirm', cardId, prompt: `Bank ${cardById(cardId).name}? From then on it is only money` });
const opponents = (view) => view.players.filter((p) => p.id !== view.you);

// Everything on the table a targeting state could be pointed at.
function choices(t, view) {
  const all = view.players.flatMap((p) => [{ type: 'player', pid: p.id }, ...p.sets.flatMap((s, index) => {
    const full = s.cards.length >= COLORS[s.color].size;
    return [{ type: 'set', pid: p.id, index, color: s.color, full, house: !!s.house, hotel: !!s.hotel },
      ...s.cards.map((cardId) => ({ type: 'card', pid: p.id, cardId, zone: 'props', inFullSet: full }))];
  })]);
  return all.filter((d) => isValidTarget(t, d, view));
}

// Why a house or hotel can't go on this set: a few words to lay on it, and a sentence. Null if it can.
export function whyNotBuild(build, d) {
  const { name } = COLORS[d.color];
  if (!canBuildOn(d.color)) return ['No buildings', `${name} can’t have buildings`];
  if (!d.full) return ['Not finished', `Finish ${name} first`];
  if (d[build]) return ['Already built', `${name} already has a ${ACTION_NAMES[build]}`];
  if (build === 'hotel' && !d.house) return [`Needs a ${ACTION_NAMES.house}`, `${name} needs a ${ACTION_NAMES.house} first`];
  return null;
}

const orBlocked = (t, view, why = NOBODY) => (choices(t, view).length ? t : blocked(t.cardId, why));

export function beginPlay(cardId, view, send) {
  const card = cardById(cardId);

  if (card.kind === 'money') { send({ type: 'bank', cardId }); return null; }

  if (card.kind === 'property') {
    if (Array.isArray(card.colors) && card.colors.length === 1) {
      send({ type: 'property', cardId, color: card.colors[0] });
      return null;
    }
    const colors = card.colors === 'any' ? Object.keys(COLORS) : card.colors;
    // A two-colour wild with only one of those colours on your table needs no question.
    if (card.colors !== 'any') {
      const owned = colors.filter((c) => me(view).sets.some((s) => s.color === c && s.cards.length > 0));
      if (owned.length === 1) { send({ type: 'property', cardId, color: owned[0] }); return null; }
    }
    return { kind: 'propColor', cardId, colors, prompt: 'Tap a set on the table, or pick a colour' };
  }

  if (card.kind === 'rent') {
    const owned = ownedColors(view);
    const allowed = (card.colors === 'any' ? owned : card.colors).filter((c) => owned.includes(c));
    if (!allowed.length) return blocked(cardId, 'You have no set in that colour to charge rent for');
    if (allowed.length === 1) return beginRentFor(cardId, allowed[0], view, send);
    return {
      kind: 'rentColor', cardId, colors: allowed, wild: card.colors === 'any',
      prompt: 'Tap one of your sets to charge rent for',
    };
  }

  switch (card.action) {
    case 'passGo': send({ type: 'passGo', cardId }); return null;
    case 'birthday': send({ type: 'birthday', cardId }); return null;
    case 'house':
    case 'hotel': {
      const house = card.action === 'house';
      const t = { kind: 'buildSet', cardId, build: card.action, prompt: house ? `Tap one of your complete sets to build a ${ACTION_NAMES.house}` : `Tap a complete set that already has a ${ACTION_NAMES.house}` };
      const where = choices(t, view);
      if (!where.length) return blocked(cardId, `You need a complete set${house ? '' : ` with a ${ACTION_NAMES.house}`}. ${COLORS.railroad.name} and ${COLORS.utility.name} can’t have buildings`);
      return where.length === 1 ? pickTarget(t, where[0], view, send) : t;
    }
    case 'debtCollector':
      if (opponents(view).length === 1) { send({ type: 'debtCollector', cardId, targetId: opponents(view)[0].id }); return null; }
      return { kind: 'playerTarget', cardId, prompt: `Tap the player who owes you ${money(5)}` };
    case 'slyDeal': return orBlocked({ kind: 'stealCard', cardId, prompt: 'Tap a property to steal (not from a complete set)' }, view);
    case 'forcedDeal':
      if (!choices({ kind: 'forcedMine' }, view).length) return blocked(cardId, 'You have no loose property to trade');
      return orBlocked({ kind: 'forcedTheirs', cardId, prompt: "Tap the opponent's property you want" }, view);
    case 'dealBreaker': return orBlocked({ kind: 'stealSet', cardId, prompt: 'Tap a complete set to steal' }, view, 'Nobody else has a complete set yet');
    default: return beginBank(cardId); // Not Tonight / Rush Hour: all they can do on your turn is be banked
  }
}

// Tapping one of your own wild properties starts a move between sets.
export function beginMove(cardId, view) {
  const card = cardById(cardId);
  const colors = card.colors === 'any' ? Object.keys(COLORS) : card.colors;
  return { kind: 'moveColor', cardId, colors, prompt: `Move ${card.name} — tap a set, or pick a colour` };
}

export function isValidTarget(t, d, view) {
  if (!t || !d) return false;
  const you = view.you;
  switch (t.kind) {
    case 'moveColor':
    case 'propColor':
      return (d.type === 'colorChip' && t.colors.includes(d.color))
        || (d.type === 'set' && d.pid === you && t.colors.includes(d.color));
    case 'rentColor':
      return d.type === 'set' && d.pid === you && t.colors.includes(d.color);
    case 'rentPlayer':
    case 'playerTarget':
      return d.type === 'player' && d.pid !== you;
    case 'buildSet': {
      return d.type === 'set' && d.pid === you && !whyNotBuild(t.build, d);
    }
    case 'stealCard':
    case 'forcedTheirs':
      return d.type === 'card' && d.pid !== you && d.zone === 'props' && !d.inFullSet;
    case 'forcedMine':
      return d.type === 'card' && d.pid === you && d.zone === 'props' && !d.inFullSet;
    case 'stealSet':
      return d.type === 'set' && d.pid !== you && d.full;
    case 'pay':
      return d.type === 'card' && d.pid === you && d.value > 0;
    case 'discard':
      return d.type === 'hand' && d.pid === you;
    default:
      return false;
  }
}

function rentStep(t, view, send) {
  const hand = me(view).hand || [];
  const doubles = hand.filter((id) => cardById(id).action === 'doubleRent');
  if (!doubles.length || view.playsLeft < 2) {
    send({ type: 'rent', cardId: t.cardId, color: t.color, targetId: t.targetId, doubleIds: [] });
    return null;
  }
  return { ...t, kind: 'rentConfirm', doubles, doubleIds: [], prompt: 'Charge rent' };
}

// A wild rent needs someone to pay it, unless that is settled already or there is only one other.
function rentPayer(t, view, send) {
  if (!t.wild) return rentStep(t, view, send);
  const others = opponents(view);
  const targetId = t.targetId || (others.length === 1 ? others[0].id : null);
  if (!targetId) return { ...t, kind: 'rentPlayer', prompt: 'Tap the player who pays the rent' };
  return rentStep({ ...t, targetId }, view, send);
}

// Charging rent for a colour you already picked (by dropping the card on that set). Sends at once
// unless a player is still to be chosen, or a Rush Hour could be added.
export function beginRentFor(cardId, color, view, send, targetId) {
  const card = cardById(cardId);
  const wild = card.colors === 'any';
  const t = { kind: 'rentColor', cardId, color, wild, colors: wild ? ownedColors(view) : card.colors };
  return rentPayer({ ...t, targetId }, view, send);
}

// Returns the next targeting state, or null when the move has been sent / cancelled.
export function pickTarget(t, d, view, send) {
  switch (t.kind) {
    case 'propColor':
      send({ type: 'property', cardId: t.cardId, color: d.color });
      return null;
    case 'moveColor':
      send({ type: 'move', cardId: t.cardId, color: d.color });
      return null;
    case 'rentColor': {
      return rentPayer({ ...t, color: d.color }, view, send);
    }
    case 'rentPlayer':
      return rentStep({ ...t, targetId: d.pid }, view, send);
    case 'buildSet':
      send({ type: t.build, cardId: t.cardId, stackIndex: d.index });
      return null;
    case 'playerTarget':
      send({ type: 'debtCollector', cardId: t.cardId, targetId: d.pid });
      return null;
    case 'stealCard':
      send({ type: 'slyDeal', cardId: t.cardId, targetId: d.pid, targetCardId: d.cardId });
      return null;
    case 'forcedTheirs':
      return { ...t, kind: 'forcedMine', targetId: d.pid, targetCardId: d.cardId, prompt: 'Now tap one of your own properties to give away' };
    case 'forcedMine':
      send({ type: 'forcedDeal', cardId: t.cardId, targetId: t.targetId, targetCardId: t.targetCardId, myCardId: d.cardId });
      return null;
    case 'stealSet':
      send({ type: 'dealBreaker', cardId: t.cardId, targetId: d.pid, stackIndex: d.index });
      return null;
    case 'pay':
    case 'discard': {
      const sel = new Set(t.selected || []);
      sel.has(d.cardId) ? sel.delete(d.cardId) : sel.add(d.cardId);
      return { ...t, selected: [...sel] };
    }
    default:
      return t;
  }
}

// Which player is expected to act on the pending action right now, from my point of view.
export function myResponse(view) {
  const p = view.pending;
  if (!p) return null;
  for (const [targetId, t] of Object.entries(p.targets)) {
    if (t.status === 'done') continue;
    const responderIsTarget = t.jsnCount % 2 === 0;
    const responder = responderIsTarget ? targetId : p.actor;
    if (responder !== view.you) continue;
    return { targetId, isTarget: responderIsTarget, pending: p, sig: `${p.actor}:${targetId}:${t.jsnCount}` };
  }
  return null;
}
