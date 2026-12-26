// Pure rules engine. No I/O, no sockets, no timers.
// createGame(playerIds, seed?) -> state
// reduce(state, pid, msg) -> new state (throws Error on illegal move)

import { suggestPayment } from '../shared/payment.js';
import { awaited } from '../shared/turn.js';
import { buildDeck, cardById, shuffle, makeRng, isProperty, canBeColor, canBuildOn, rentFor, COLORS, deckFor } from '../shared/cards.js';

const HAND_LIMIT = 7;
const PLAYS_PER_TURN = 3;

// Wording for the log and errors, from the pack this game is played with.
const actionName = (state, action) => deckFor(state.pack).ACTION_NAMES[action];
const setName = (state, color) => deckFor(state.pack).COLORS[color].name;
const cardName = (state, id) => deckFor(state.pack).cardById(id).name;
const money = (state, n) => deckFor(state.pack).money(n);

function clone(state) {
  return structuredClone(state);
}

function pushLog(state, text, pid = null, kind = 'info') {
  state.log.push({ t: Date.now(), text, turn: state.turnNo, pid, kind });
  if (state.log.length > 200) state.log.shift();
}

function discardEvent(state, pid, cardIds) {
  pushEvent(state, { type: 'cardsMoved', cardIds, from: { pid, zone: 'hand' }, to: { pid, zone: 'discard' } });
}

function pushEvent(state, ev) {
  state.events.push(ev);
}

function findPlayer(state, pid) {
  const p = state.players.find((p) => p.id === pid);
  if (!p) throw new Error('Unknown player');
  return p;
}

function removeFromHand(player, cardId) {
  const idx = player.hand.indexOf(cardId);
  if (idx === -1) throw new Error('Card not in hand');
  player.hand.splice(idx, 1);
}

function drawCards(state, player, n) {
  const drawn = [];
  for (let i = 0; i < n; i++) {
    if (state.deck.length === 0) {
      if (state.discard.length === 0) break; // no cards left anywhere
      state.deck = shuffle(state.discard, Math.random);
      state.discard = [];
      pushEvent(state, { type: 'shuffle', count: state.deck.length });
    }
    drawn.push(state.deck.pop());
  }
  player.hand.push(...drawn);
  return drawn;
}

function requirePlays(state, n = 1) {
  if (state.playsLeft < n) throw new Error('Not enough plays left');
}

function requireTurn(state, pid) {
  if (state.turn !== pid) throw new Error('Not your turn');
  if (state.pending) throw new Error('An action is pending');
}

function requireNoPending(state) {
  if (state.pending) throw new Error('An action is pending');
}

// --- Property stack helpers -------------------------------------------------

function stackFull(color, stack) {
  return stack.cards.length >= COLORS[color].size;
}

function addPropertyToPlayer(player, color, cardId) {
  let stack = player.sets.find((s) => s.color === color && !stackFull(color, s));
  if (!stack) {
    stack = { color, cards: [], house: null, hotel: null };
    player.sets.push(stack);
  }
  stack.cards.push(cardId);
  return stack;
}

// Removes a single property card from wherever it lives in a player's sets.
// If the stack becomes empty, it is removed. If the stack drops below full,
// any house/hotel on it fall to the player's bank.
function removePropertyFromPlayer(state, player, cardId) {
  for (const stack of player.sets) {
    const idx = stack.cards.indexOf(cardId);
    if (idx !== -1) {
      stack.cards.splice(idx, 1);
      const wasFull = stack.cards.length + 1 >= COLORS[stack.color].size;
      const isFullNow = stackFull(stack.color, stack);
      if (wasFull && !isFullNow) {
        if (stack.house) { player.bank.push(stack.house); stack.house = null; }
        if (stack.hotel) { player.bank.push(stack.hotel); stack.hotel = null; }
      }
      if (stack.cards.length === 0) {
        player.sets = player.sets.filter((s) => s !== stack);
      }
      return stack.color;
    }
  }
  throw new Error('Property card not found on player');
}

function findStackWithCard(player, cardId) {
  return player.sets.find((s) => s.cards.includes(cardId));
}

function checkWin(state) {
  const rules = state.rules || DEFAULT_RULES;
  for (const p of state.players) {
    const distinctFullColors = new Set(
      p.sets.filter((s) => stackFull(s.color, s)).map((s) => s.color)
    );
    // Winning needs the full sets and, if the host asked for it, the banked cash as well.
    if (distinctFullColors.size >= rules.setsToWin && bankValue(p) >= (rules.cashRequired || 0)) {
      state.phase = 'over';
      state.winner = p.id;
      pushEvent(state, { type: 'win', pid: p.id });
      pushLog(
        state,
        `${p.name} completed ${rules.setsToWin} full sets${rules.cashRequired ? ` with ${money(state, bankValue(p))} banked` : ''} and wins the game!`,
        p.id,
        'win'
      );
      return true;
    }
  }
  return false;
}

// --- Game creation -----------------------------------------------------------

export const DEFAULT_RULES = { setsToWin: 3, cashRequired: 0 };

function bankValue(player) {
  return player.bank.reduce((t, id) => t + cardById(id).value, 0);
}

export function createGame(playersIn, seed, rulesIn, packId) {
  const rules = { ...DEFAULT_RULES, ...(rulesIn || {}) };
  const rng = seed === undefined ? Math.random : makeRng(seed);
  const deckIds = buildDeck();
  const deck = shuffle(deckIds, rng);

  const players = playersIn.map((p) => ({
    id: p.id,
    name: p.name,
    hand: [],
    bank: [],
    sets: [],
  }));

  const state = {
    phase: 'playing',
    players,
    order: players.map((p) => p.id),
    turn: players[0].id,
    playsLeft: PLAYS_PER_TURN,
    drawn: true,
    deck,
    discard: [],
    pending: null,
    winner: null,
    rules,
    pack: deckFor(packId).id,
    turnNo: 1,
    log: [],
    events: [],
  };

  for (const p of players) {
    drawCards(state, p, 5);
  }
  // The opening player still takes the normal two-card draw for their turn.
  const opening = drawCards(state, players[0], 2);
  const goal = `First to ${rules.setsToWin} full sets wins${rules.cashRequired ? `, with at least ${money(state, rules.cashRequired)} banked` : ''}.`;
  pushLog(state, `Game started with ${players.length} players. ${goal}`, players[0].id, 'turn');
  pushLog(state, `${players[0].name} drew ${opening.length} cards.`, players[0].id, 'turn');
  pushEvent(state, { type: 'draw', pid: state.turn, count: opening.length });
  pushEvent(state, { type: 'turn', pid: state.turn });

  return state;
}

// --- Pending / Not Tonight machinery -----------------------------------------

function makePending(state, type, actor, amount, payload, targetIds) {
  const targets = {};
  for (const tid of targetIds) {
    targets[tid] = { status: 'awaiting', jsnCount: 0 };
  }
  state.pending = { type, actor, amount, payload, targets };
}

function activeResponder(pending, targetId) {
  const t = pending.targets[targetId];
  if (!t || t.status === 'done') return null;
  return t.jsnCount % 2 === 0 ? targetId : pending.actor;
}

function hasJustSayNo(player) {
  return player.hand.find((id) => cardById(id).action === 'justSayNo');
}

function resolvePendingForTarget(state, targetId) {
  const pending = state.pending;
  const t = pending.targets[targetId];
  const actor = findPlayer(state, pending.actor);
  const target = findPlayer(state, targetId);

  if (pending.type === 'rent' || pending.type === 'birthday' || pending.type === 'debtCollector') {
    // amount already validated by caller via payWith; this function only runs after a 'pay' response
  }
  t.status = 'done';
  const remaining = Object.values(pending.targets).some((x) => x.status !== 'done');
  if (!remaining) {
    state.pending = null;
  }
}

// --- Card play handlers -------------------------------------------------------

function handleBank(state, pid, msg) {
  requireTurn(state, pid);
  requirePlays(state, 1);
  const player = findPlayer(state, pid);
  const card = cardById(msg.cardId);
  removeFromHand(player, msg.cardId);
  player.bank.push(msg.cardId);
  state.playsLeft -= 1;
  pushEvent(state, { type: 'cardsMoved', cardIds: [msg.cardId], from: { pid, zone: 'hand' }, to: { pid, zone: 'bank' } });
  pushLog(state, `${player.name} banked ${cardName(state, msg.cardId)} (${money(state, card.value)}). Bank now ${money(state, bankValue(player))}.`, pid, 'money');
  checkWin(state);
}

function handleProperty(state, pid, msg) {
  requireTurn(state, pid);
  requirePlays(state, 1);
  const player = findPlayer(state, pid);
  const card = cardById(msg.cardId);
  if (!isProperty(card)) throw new Error('Not a property card');
  if (!canBeColor(card, msg.color)) throw new Error('Card cannot be that color');
  removeFromHand(player, msg.cardId);
  const stack = addPropertyToPlayer(player, msg.color, msg.cardId);
  state.playsLeft -= 1;
  pushEvent(state, { type: 'cardsMoved', cardIds: [msg.cardId], from: { pid, zone: 'hand' }, to: { pid, zone: 'property', color: msg.color } });
  const full = stack.cards.length >= COLORS[msg.color].size;
  pushLog(state, `${player.name} played ${cardName(state, msg.cardId)} to their ${setName(state, msg.color)} set (${stack.cards.length}/${COLORS[msg.color].size})${full ? ' — FULL SET!' : ''}.`, pid, 'property');
  checkWin(state);
}

function handleMove(state, pid, msg) {
  if (state.turn !== pid) throw new Error('Not your turn');
  requireNoPending(state);
  const player = findPlayer(state, pid);
  const card = cardById(msg.cardId);
  if (!isProperty(card) || !card.wild) throw new Error('Only wild properties can be moved');
  if (!canBeColor(card, msg.color)) throw new Error('Card cannot be that color');
  const stack = findStackWithCard(player, msg.cardId);
  if (!stack) throw new Error('Card not on your properties');
  removePropertyFromPlayer(state, player, msg.cardId);
  addPropertyToPlayer(player, msg.color, msg.cardId);
  pushEvent(state, { type: 'cardsMoved', cardIds: [msg.cardId], from: { pid, zone: 'property' }, to: { pid, zone: 'property', color: msg.color } });
  pushLog(state, `${player.name} moved wild card ${cardName(state, msg.cardId)} to their ${setName(state, msg.color)} set.`, pid, 'property');
  checkWin(state);
}

function handlePassGo(state, pid, msg) {
  requireTurn(state, pid);
  requirePlays(state, 1);
  const player = findPlayer(state, pid);
  const card = cardById(msg.cardId);
  if (card.action !== 'passGo') throw new Error(`That card is not ${actionName(state, 'passGo')}`);
  removeFromHand(player, msg.cardId);
  state.discard.push(msg.cardId);
  state.playsLeft -= 1;
  const drawn = drawCards(state, player, 2);
  pushEvent(state, { type: 'cardsMoved', cardIds: [msg.cardId], from: { pid, zone: 'hand' }, to: { pid, zone: 'discard' } });
  pushEvent(state, { type: 'draw', pid, count: drawn.length });
  pushLog(state, `${player.name} played ${actionName(state, 'passGo')} and drew ${drawn.length} cards.`, pid, 'action');
}

function handleHouse(state, pid, msg) {
  requireTurn(state, pid);
  requirePlays(state, 1);
  const player = findPlayer(state, pid);
  const card = cardById(msg.cardId);
  if (card.action !== 'house') throw new Error(`That card is not ${actionName(state, 'house')}`);
  const stack = player.sets[msg.stackIndex];
  if (!stack) throw new Error('Invalid stack');
  if (!stackFull(stack.color, stack)) throw new Error('Set is not full');
  if (!canBuildOn(stack.color)) throw new Error('Cannot build on railroad/utility');
  if (stack.house) throw new Error('Already has a house');
  removeFromHand(player, msg.cardId);
  stack.house = msg.cardId;
  state.playsLeft -= 1;
  pushEvent(state, { type: 'cardsMoved', cardIds: [msg.cardId], from: { pid, zone: 'hand' }, to: { pid, zone: 'property', color: stack.color } });
  pushLog(state, `${player.name} built a ${actionName(state, 'house')} on their ${setName(state, stack.color)} set (+${money(state, 3)} rent).`, pid, 'property');
}

function handleHotel(state, pid, msg) {
  requireTurn(state, pid);
  requirePlays(state, 1);
  const player = findPlayer(state, pid);
  const card = cardById(msg.cardId);
  if (card.action !== 'hotel') throw new Error(`That card is not ${actionName(state, 'hotel')}`);
  const stack = player.sets[msg.stackIndex];
  if (!stack) throw new Error('Invalid stack');
  if (!stackFull(stack.color, stack)) throw new Error('Set is not full');
  if (!canBuildOn(stack.color)) throw new Error('Cannot build on railroad/utility');
  if (!stack.house) throw new Error(`Needs a ${actionName(state, 'house')} first`);
  if (stack.hotel) throw new Error('Already has a hotel');
  removeFromHand(player, msg.cardId);
  stack.hotel = msg.cardId;
  state.playsLeft -= 1;
  pushEvent(state, { type: 'cardsMoved', cardIds: [msg.cardId], from: { pid, zone: 'hand' }, to: { pid, zone: 'property', color: stack.color } });
  pushLog(state, `${player.name} built a ${actionName(state, 'hotel')} on their ${setName(state, stack.color)} set (+${money(state, 4)} rent).`, pid, 'property');
}

function bestStackAmount(player, color) {
  const stacks = player.sets.filter((s) => s.color === color);
  let best = null;
  for (const s of stacks) {
    const amt = rentFor(color, s.cards.length, !!s.house, !!s.hotel);
    if (best === null || amt > best) best = amt;
  }
  return best === null ? 0 : best;
}

function handleRent(state, pid, msg) {
  requireTurn(state, pid);
  const player = findPlayer(state, pid);
  const card = cardById(msg.cardId);
  if (card.kind !== 'rent') throw new Error('Not a Rent card');
  if (card.colors !== 'any' && !card.colors.includes(msg.color)) throw new Error('Invalid rent color for this card');
  if (card.colors === 'any' && !msg.targetId) throw new Error('Wild rent needs a target');
  if (card.colors === 'any' && msg.targetId === pid) throw new Error('Invalid target');

  const doubleIds = msg.doubleIds || [];
  const playsNeeded = 1 + doubleIds.length;
  requirePlays(state, playsNeeded);

  const ownedAmount = bestStackAmount(player, msg.color);
  if (ownedAmount <= 0) throw new Error('You do not own that color');

  for (const did of doubleIds) {
    const dc = cardById(did);
    if (dc.action !== 'doubleRent') throw new Error('Invalid double rent card');
    if (!player.hand.includes(did)) throw new Error('Double rent card not in hand');
  }

  let amount = ownedAmount * Math.pow(2, doubleIds.length);

  removeFromHand(player, msg.cardId);
  state.discard.push(msg.cardId);
  for (const did of doubleIds) {
    removeFromHand(player, did);
    state.discard.push(did);
  }
  state.playsLeft -= playsNeeded;

  let targetIds;
  if (card.colors === 'any') {
    if (!state.players.find((p) => p.id === msg.targetId)) throw new Error('Invalid target');
    targetIds = [msg.targetId];
  } else {
    targetIds = state.players.filter((p) => p.id !== pid).map((p) => p.id);
  }

  makePending(state, 'rent', pid, amount, { color: msg.color }, targetIds);
  discardEvent(state, pid, [msg.cardId, ...doubleIds]);
  pushEvent(state, { type: 'action', pid, action: 'rent', cardId: msg.cardId, targetId: card.colors === 'any' ? msg.targetId : null });
  const who = card.colors === 'any' ? findPlayer(state, msg.targetId).name : 'everyone';
  pushLog(state, `${player.name} charged ${who} ${money(state, amount)} rent for ${setName(state, msg.color)}${doubleIds.length ? ` (${actionName(state, 'doubleRent')} ×${doubleIds.length})` : ''}.`, pid, 'rent');
}

function handleBirthday(state, pid, msg) {
  requireTurn(state, pid);
  requirePlays(state, 1);
  const player = findPlayer(state, pid);
  const card = cardById(msg.cardId);
  if (card.action !== 'birthday') throw new Error(`That card is not ${actionName(state, 'birthday')}`);
  removeFromHand(player, msg.cardId);
  state.discard.push(msg.cardId);
  state.playsLeft -= 1;
  const targetIds = state.players.filter((p) => p.id !== pid).map((p) => p.id);
  makePending(state, 'birthday', pid, 2, {}, targetIds);
  discardEvent(state, pid, [msg.cardId]);
  pushEvent(state, { type: 'action', pid, action: 'birthday', cardId: msg.cardId, targetId: null });
  pushLog(state, `${player.name} played ${actionName(state, 'birthday')} — everyone owes them ${money(state, 2)}.`, pid, 'action');
}

function handleDebtCollector(state, pid, msg) {
  requireTurn(state, pid);
  requirePlays(state, 1);
  const player = findPlayer(state, pid);
  const card = cardById(msg.cardId);
  if (card.action !== 'debtCollector') throw new Error(`That card is not ${actionName(state, 'debtCollector')}`);
  if (!state.players.find((p) => p.id === msg.targetId) || msg.targetId === pid) throw new Error('Invalid target');
  removeFromHand(player, msg.cardId);
  state.discard.push(msg.cardId);
  state.playsLeft -= 1;
  makePending(state, 'debtCollector', pid, 5, {}, [msg.targetId]);
  discardEvent(state, pid, [msg.cardId]);
  pushEvent(state, { type: 'action', pid, action: 'debtCollector', cardId: msg.cardId, targetId: msg.targetId });
  pushLog(state, `${player.name} played ${actionName(state, 'debtCollector')} on ${findPlayer(state, msg.targetId).name} for ${money(state, 5)}.`, pid, 'action');
}

function handleSlyDeal(state, pid, msg) {
  requireTurn(state, pid);
  requirePlays(state, 1);
  const player = findPlayer(state, pid);
  const card = cardById(msg.cardId);
  if (card.action !== 'slyDeal') throw new Error(`That card is not ${actionName(state, 'slyDeal')}`);
  const target = findPlayer(state, msg.targetId);
  if (target.id === pid) throw new Error('Invalid target');
  const stack = findStackWithCard(target, msg.targetCardId);
  if (!stack) throw new Error('Target does not have that card');
  if (stackFull(stack.color, stack)) throw new Error(`Cannot use ${actionName(state, 'slyDeal')} on a full set`);
  removeFromHand(player, msg.cardId);
  state.discard.push(msg.cardId);
  state.playsLeft -= 1;
  makePending(state, 'slyDeal', pid, null, { targetCardId: msg.targetCardId }, [msg.targetId]);
  discardEvent(state, pid, [msg.cardId]);
  pushEvent(state, { type: 'action', pid, action: 'slyDeal', cardId: msg.cardId, targetId: msg.targetId });
  pushLog(state, `${player.name} played ${actionName(state, 'slyDeal')} to steal ${cardName(state, msg.targetCardId)} from ${target.name}.`, pid, 'action');
}

function handleForcedDeal(state, pid, msg) {
  requireTurn(state, pid);
  requirePlays(state, 1);
  const player = findPlayer(state, pid);
  const card = cardById(msg.cardId);
  if (card.action !== 'forcedDeal') throw new Error(`That card is not ${actionName(state, 'forcedDeal')}`);
  const target = findPlayer(state, msg.targetId);
  if (target.id === pid) throw new Error('Invalid target');
  const targetStack = findStackWithCard(target, msg.targetCardId);
  if (!targetStack) throw new Error('Target does not have that card');
  if (stackFull(targetStack.color, targetStack)) throw new Error(`Cannot use ${actionName(state, 'forcedDeal')} on a full set`);
  const myStack = findStackWithCard(player, msg.myCardId);
  if (!myStack) throw new Error('You do not have that card');
  if (stackFull(myStack.color, myStack)) throw new Error('Cannot give away from a full set');
  removeFromHand(player, msg.cardId);
  state.discard.push(msg.cardId);
  state.playsLeft -= 1;
  makePending(state, 'forcedDeal', pid, null, { targetCardId: msg.targetCardId, myCardId: msg.myCardId }, [msg.targetId]);
  discardEvent(state, pid, [msg.cardId]);
  pushEvent(state, { type: 'action', pid, action: 'forcedDeal', cardId: msg.cardId, targetId: msg.targetId });
  pushLog(state, `${player.name} played ${actionName(state, 'forcedDeal')}: their ${cardName(state, msg.myCardId)} for ${target.name}'s ${cardName(state, msg.targetCardId)}.`, pid, 'action');
}

function handleDealBreaker(state, pid, msg) {
  requireTurn(state, pid);
  requirePlays(state, 1);
  const player = findPlayer(state, pid);
  const card = cardById(msg.cardId);
  if (card.action !== 'dealBreaker') throw new Error(`That card is not ${actionName(state, 'dealBreaker')}`);
  const target = findPlayer(state, msg.targetId);
  if (target.id === pid) throw new Error('Invalid target');
  const stack = target.sets[msg.stackIndex];
  if (!stack) throw new Error('Invalid stack');
  if (!stackFull(stack.color, stack)) throw new Error('Set is not full');
  removeFromHand(player, msg.cardId);
  state.discard.push(msg.cardId);
  state.playsLeft -= 1;
  makePending(state, 'dealBreaker', pid, null, { stackIndex: msg.stackIndex }, [msg.targetId]);
  discardEvent(state, pid, [msg.cardId]);
  pushEvent(state, { type: 'action', pid, action: 'dealBreaker', cardId: msg.cardId, targetId: msg.targetId });
  pushLog(state, `${player.name} played ${actionName(state, 'dealBreaker')} on ${target.name}'s full ${setName(state, stack.color)} set!`, pid, 'action');
}

// --- respond -------------------------------------------------------------

function applyPropertyResolution(state) {
  const pending = state.pending;
  const actor = findPlayer(state, pending.actor);
  const targetId = Object.keys(pending.targets)[0];
  const target = findPlayer(state, targetId);

  if (pending.type === 'slyDeal') {
    const { targetCardId } = pending.payload;
    const stack = findStackWithCard(target, targetCardId);
    if (stack) {
      const color = removePropertyFromPlayer(state, target, targetCardId);
      addPropertyToPlayer(actor, color, targetCardId);
      pushEvent(state, { type: 'cardsMoved', cardIds: [targetCardId], from: { pid: target.id, zone: 'property' }, to: { pid: actor.id, zone: 'property', color } });
    }
  } else if (pending.type === 'forcedDeal') {
    const { targetCardId, myCardId } = pending.payload;
    const targetStack = findStackWithCard(target, targetCardId);
    const myStack = findStackWithCard(actor, myCardId);
    if (targetStack && myStack) {
      const colorFromTarget = removePropertyFromPlayer(state, target, targetCardId);
      const colorFromActor = removePropertyFromPlayer(state, actor, myCardId);
      addPropertyToPlayer(actor, colorFromTarget, targetCardId);
      addPropertyToPlayer(target, colorFromActor, myCardId);
      pushEvent(state, { type: 'cardsMoved', cardIds: [targetCardId], from: { pid: target.id, zone: 'property' }, to: { pid: actor.id, zone: 'property', color: colorFromTarget } });
      pushEvent(state, { type: 'cardsMoved', cardIds: [myCardId], from: { pid: actor.id, zone: 'property' }, to: { pid: target.id, zone: 'property', color: colorFromActor } });
    }
  } else if (pending.type === 'dealBreaker') {
    const { stackIndex } = pending.payload;
    const stack = target.sets[stackIndex];
    if (stack) {
      target.sets = target.sets.filter((s) => s !== stack);
      actor.sets.push(stack);
      pushEvent(state, { type: 'cardsMoved', cardIds: stack.cards.slice(), from: { pid: target.id, zone: 'property' }, to: { pid: actor.id, zone: 'property', color: stack.color } });
    }
  }
  pushLog(state, `${target.name} accepted — ${actor.name}'s ${actionName(state, pending.type)} goes through.`, target.id, 'accept');
  checkWin(state);
}

function moneyValue(state, ownerId, cardId) {
  const card = cardById(cardId);
  return card.value || 0;
}

function collectPayableCards(player) {
  // bank cards + all property cards (value > 0), excluding 0-value wilds
  const cards = [];
  for (const id of player.bank) {
    if (cardById(id).value > 0) cards.push(id);
  }
  for (const stack of player.sets) {
    for (const id of stack.cards) {
      if (cardById(id).value > 0) cards.push(id);
    }
  }
  return cards;
}

function totalPayable(player) {
  return collectPayableCards(player).reduce((sum, id) => sum + cardById(id).value, 0);
}

function applyPayment(state, targetId, cardIds) {
  const pending = state.pending;
  const actor = findPlayer(state, pending.actor);
  const target = findPlayer(state, targetId);
  const amount = pending.amount;

  const payable = new Set(collectPayableCards(target));
  for (const id of cardIds) {
    if (!payable.has(id)) throw new Error('Invalid payment card');
  }
  const dedup = new Set(cardIds);
  if (dedup.size !== cardIds.length) throw new Error('Duplicate payment card');

  const sum = cardIds.reduce((s, id) => s + cardById(id).value, 0);
  const fullAmount = totalPayable(target);
  if (sum < amount && cardIds.length !== payable.size) {
    throw new Error('Payment insufficient and does not use all available cards');
  }

  const moved = [];
  for (const id of cardIds) {
    const bankIdx = target.bank.indexOf(id);
    if (bankIdx !== -1) {
      target.bank.splice(bankIdx, 1);
      actor.bank.push(id);
      moved.push({ id, zone: 'bank' });
      continue;
    }
    // must be a property card
    const stack = findStackWithCard(target, id);
    if (!stack) throw new Error('Payment card not found');
    const color = removePropertyFromPlayer(state, target, id);
    addPropertyToPlayer(actor, color, id);
    moved.push({ id, zone: 'property', color });
  }

  pushEvent(state, {
    type: 'cardsMoved',
    cardIds: moved.map((m) => m.id),
    from: { pid: target.id, zone: 'mixed' },
    to: { pid: actor.id, zone: 'mixed' },
  });
  pushLog(state, cardIds.length ? `${target.name} paid ${actor.name} ${money(state, sum)} with ${cardIds.map((id) => cardName(state, id)).join(', ')}.` : `${target.name} had nothing to pay ${actor.name} with.`, target.id, 'pay');
  checkWin(state);
}

function handleRespond(state, pid, msg) {
  const pending = state.pending;
  if (!pending) throw new Error('Nothing pending');

  if (msg.action === 'jsn') {
    // Determine which target this response applies to.
    // If responder is the actor, targetId must be specified (which target's exchange).
    let targetId = msg.targetId;
    if (pid === pending.actor) {
      if (!targetId || !pending.targets[targetId]) throw new Error('Must specify which target to counter');
    } else {
      targetId = pid;
      if (!pending.targets[targetId]) throw new Error('You are not a target of this action');
    }
    const responder = activeResponder(pending, targetId);
    if (responder !== pid) throw new Error('Not your turn to respond');

    const player = findPlayer(state, pid);
    const card = cardById(msg.cardId);
    if (card.action !== 'justSayNo') throw new Error(`That card is not ${actionName(state, 'justSayNo')}`);
    if (!player.hand.includes(msg.cardId)) throw new Error('Card not in hand');
    removeFromHand(player, msg.cardId);
    state.discard.push(msg.cardId);
    pending.targets[targetId].jsnCount += 1;
    discardEvent(state, pid, [msg.cardId]);
    pushEvent(state, { type: 'jsn', pid, cardId: msg.cardId });
    pushLog(state, `${player.name} played ${actionName(state, 'justSayNo')}!`, pid, 'jsn');
    return;
  }

  if (msg.action === 'accept') {
    // Used by: (a) actor giving up on a target's JSN, (b) target accepting a property action
    let targetId = msg.targetId;
    if (pid === pending.actor) {
      if (!targetId || !pending.targets[targetId]) throw new Error('Must specify which target');
      const responder = activeResponder(pending, targetId);
      if (responder !== pid) throw new Error('Not your turn to respond');
      pending.targets[targetId].status = 'done';
      pushLog(state, `${findPlayer(state, pending.actor).name} backed down against ${findPlayer(state, targetId).name}.`, pending.actor, 'accept');
      const remaining = Object.values(pending.targets).some((x) => x.status !== 'done');
      if (!remaining) state.pending = null;
      return;
    } else {
      targetId = pid;
      if (!pending.targets[targetId]) throw new Error('You are not a target of this action');
      const responder = activeResponder(pending, targetId);
      if (responder !== pid) throw new Error('Not your turn to respond');
      if (pending.type === 'slyDeal' || pending.type === 'forcedDeal' || pending.type === 'dealBreaker') {
        applyPropertyResolution(state);
      }
      resolvePendingForTarget(state, targetId);
      return;
    }
  }

  if (msg.action === 'pay') {
    const targetId = pid;
    if (!pending.targets[targetId]) throw new Error('You are not a target of this action');
    const responder = activeResponder(pending, targetId);
    if (responder !== pid) throw new Error('Not your turn to respond');
    if (pending.type !== 'rent' && pending.type !== 'birthday' && pending.type !== 'debtCollector') {
      throw new Error('This action does not require payment');
    }
    applyPayment(state, targetId, msg.cardIds || []);
    resolvePendingForTarget(state, targetId);
    return;
  }

  throw new Error('Unknown response action');
}

// --- discard / endTurn ------------------------------------------------------

function handleDiscard(state, pid, msg) {
  requireTurn(state, pid);
  const player = findPlayer(state, pid);
  if (player.hand.length <= HAND_LIMIT) throw new Error('Hand is not over the limit');
  const ids = msg.cardIds || [];
  const remaining = player.hand.length - ids.length;
  if (remaining !== HAND_LIMIT) throw new Error('Must discard down to exactly 7');
  for (const id of ids) {
    if (!player.hand.includes(id)) throw new Error('Card not in hand');
  }
  for (const id of ids) {
    removeFromHand(player, id);
    state.discard.push(id);
  }
  pushEvent(state, { type: 'cardsMoved', cardIds: ids, from: { pid, zone: 'hand' }, to: { pid, zone: 'discard' } });
  pushLog(state, `${player.name} discarded ${ids.map((id) => cardName(state, id)).join(', ')} (hand limit).`, pid, 'discard');
}

function handleEndTurn(state, pid) {
  if (state.turn !== pid) throw new Error('Not your turn');
  requireNoPending(state);
  const player = findPlayer(state, pid);
  if (player.hand.length > HAND_LIMIT) throw new Error('Must discard down to 7 first');

  startTurn(state, playerAfter(state, pid));
}

const playerAfter = (state, pid) => state.order[(state.order.indexOf(pid) + 1) % state.order.length];

function startTurn(state, nextId) {
  state.turn = nextId;
  state.turnNo += 1;
  state.playsLeft = PLAYS_PER_TURN;
  const nextPlayer = findPlayer(state, nextId);
  const toDraw = nextPlayer.hand.length === 0 ? 5 : 2;
  const drawn = drawCards(state, nextPlayer, toDraw);
  pushEvent(state, { type: 'draw', pid: nextId, count: drawn.length });
  pushEvent(state, { type: 'turn', pid: nextId });
  pushLog(state, `${nextPlayer.name}'s turn — drew ${drawn.length} cards.`, nextId, 'turn');
}

// Somebody goes home in the middle of a game. Their cards go under the discard pile, anything they
// were owed or asked for is dropped, and play passes on. The last one left at the table wins.
function handleLeave(state, pid) {
  const player = findPlayer(state, pid);
  const nextId = playerAfter(state, pid);
  state.players = state.players.filter((p) => p !== player);
  state.order = state.order.filter((id) => id !== pid);
  const laid = player.sets.flatMap((s) => [...s.cards, s.house, s.hotel].filter(Boolean));
  state.discard.unshift(...player.hand, ...player.bank, ...laid);
  if (state.pending?.actor === pid) state.pending = null;
  else if (state.pending?.targets[pid]) {
    delete state.pending.targets[pid];
    if (Object.values(state.pending.targets).every((t) => t.status === 'done')) state.pending = null;
  }
  pushEvent(state, { type: 'left', pid });
  pushLog(state, `${player.name} left the game.`, pid, 'info');
  if (state.players.length === 1) {
    state.phase = 'over';
    state.winner = state.players[0].id;
    pushEvent(state, { type: 'win', pid: state.winner });
    pushLog(state, `${state.players[0].name} is the last one at the table and wins the game!`, state.winner, 'win');
  } else if (state.turn === pid) startTurn(state, nextId);
}

// The others stop waiting for someone: whatever they were being asked is settled the plain way, or
// their turn ends. They keep their seat. Only the hub sends this, once they have had fair warning.
function handleSkip(state, pid) {
  if (!awaited(state).includes(pid)) throw new Error('Nobody is waiting for them');
  const player = findPlayer(state, pid);
  pushEvent(state, { type: 'skipped', pid });
  if (state.pending) {
    const { type, amount, targets } = state.pending;
    const owes = ['rent', 'birthday', 'debtCollector'].includes(type);
    for (const targetId of Object.keys(targets)) {
      if (!state.pending || activeResponder(state.pending, targetId) !== pid) continue;
      if (targetId === pid && owes) handleRespond(state, pid, { action: 'pay', cardIds: suggestPayment(player, amount) });
      else handleRespond(state, pid, { action: 'accept', targetId });
    }
    return;
  }
  const over = player.hand.length - HAND_LIMIT;
  if (over > 0) {
    // Money goes first, then actions, then property, the cheapest of each.
    const keep = (id) => ({ money: 0, property: 200 }[cardById(id).kind] ?? 100) + cardById(id).value;
    handleDiscard(state, pid, { cardIds: [...player.hand].sort((a, b) => keep(a) - keep(b)).slice(0, over) });
  }
  handleEndTurn(state, pid);
}

// --- main reducer -------------------------------------------------------------

const HANDLERS = {
  bank: handleBank,
  property: handleProperty,
  move: handleMove,
  passGo: handlePassGo,
  house: handleHouse,
  hotel: handleHotel,
  rent: handleRent,
  birthday: handleBirthday,
  debtCollector: handleDebtCollector,
  slyDeal: handleSlyDeal,
  forcedDeal: handleForcedDeal,
  dealBreaker: handleDealBreaker,
  respond: handleRespond,
  discard: handleDiscard,
  leave: handleLeave,
  skip: handleSkip,
};

export function reduce(stateIn, pid, msg) {
  if (stateIn.phase !== 'playing') throw new Error('Game is not in progress');
  const state = clone(stateIn);
  state.events = [];

  if (msg.type === 'endTurn') {
    handleEndTurn(state, pid);
    return state;
  }

  const handler = HANDLERS[msg.type];
  if (!handler) throw new Error(`Unknown message type: ${msg.type}`);
  handler(state, pid, msg);
  return state;
}

export { HAND_LIMIT, PLAYS_PER_TURN, stackFull };
