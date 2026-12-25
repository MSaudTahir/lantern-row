// The server is the only referee: every one of these is refused even though a hacked client could
// send it. `reduce` throws and the server turns that into an error for that one player.
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildDeck, cardById, deckFor, PACKS } from '../shared/cards.js';
import { createGame, reduce } from '../server/game.js';

const players = (n) => Array.from({ length: n }, (_, i) => ({ id: `p${i}`, name: `Player${i}` }));
const ids = buildDeck();
const find = (pred, skip = new Set()) => ids.find((id) => !skip.has(id) && pred(cardById(id)));

// A game where player p0 is on turn and holds exactly the cards a test needs.
function setup(hand = [], sets = [], bank = []) {
  const state = createGame(players(2), 7);
  const me = state.players[0];
  me.hand = [...hand];
  me.sets = sets;
  me.bank = bank;
  state.turn = 'p0';
  state.playsLeft = 3;
  return state;
}

const money = find((c) => c.kind === 'money' && c.value === 1);
const brown1 = find((c) => c.kind === 'property' && !c.wild && c.colors !== 'any' && c.colors[0] === 'brown');
const brown2 = find((c) => c.kind === 'property' && !c.wild && c.colors !== 'any' && c.colors[0] === 'brown', new Set([brown1]));
const green1 = find((c) => c.kind === 'property' && !c.wild && c.colors !== 'any' && c.colors[0] === 'green');
const house = find((c) => c.action === 'house');
const hotel = find((c) => c.action === 'hotel');
const rentCard = find((c) => c.kind === 'rent' && c.colors !== 'any');
const slyDeal = find((c) => c.action === 'slyDeal');
const dealBreaker = find((c) => c.action === 'dealBreaker');
const anyWild = find((c) => c.kind === 'property' && c.colors === 'any');

test('playing out of turn is refused', () => {
  const state = setup([money]);
  assert.throws(() => reduce(state, 'p1', { type: 'bank', cardId: money }), /Not your turn/);
});

test('playing a card you do not hold is refused', () => {
  const state = setup([]);
  assert.throws(() => reduce(state, 'p0', { type: 'bank', cardId: money }), /Card not in hand/);
});

test('a fourth play in one turn is refused', () => {
  const state = setup([money]);
  state.playsLeft = 0;
  assert.throws(() => reduce(state, 'p0', { type: 'bank', cardId: money }), /plays left/);
});

test('a property cannot be played as a colour it is not', () => {
  const state = setup([brown1]);
  assert.throws(() => reduce(state, 'p0', { type: 'property', cardId: brown1, color: 'green' }), /cannot be that color/i);
});

test('a house needs a complete set, and a hotel needs the house first', () => {
  const partial = setup([house], [{ color: 'brown', cards: [brown1], house: null, hotel: null }]);
  assert.throws(() => reduce(partial, 'p0', { type: 'house', cardId: house, stackIndex: 0 }), /not full/i);

  const full = setup([hotel], [{ color: 'brown', cards: [brown1, brown2], house: null, hotel: null }]);
  assert.throws(() => reduce(full, 'p0', { type: 'hotel', cardId: hotel, stackIndex: 0 }), /Needs a Roof Garden/);
});

test('nothing can be built on railroads or utilities', () => {
  const rails = ids.filter((id) => { const c = cardById(id); return c.kind === 'property' && !c.wild && c.colors !== 'any' && c.colors[0] === 'railroad'; }).slice(0, 4);
  const state = setup([house], [{ color: 'railroad', cards: rails, house: null, hotel: null }]);
  assert.throws(() => reduce(state, 'p0', { type: 'house', cardId: house, stackIndex: 0 }), /railroad/i);
  const works = ids.filter((id) => { const c = cardById(id); return !c.wild && c.colors?.[0] === 'utility'; });
  const other = setup([house], [{ color: 'utility', cards: works, house: null, hotel: null }]);
  assert.throws(() => reduce(other, 'p0', { type: 'house', cardId: house, stackIndex: 0 }), /utility/i);
  for (const { id } of PACKS) for (const action of ['house', 'hotel']) {
    const { COLORS, cardById: card } = deckFor(id);
    const { desc } = card(ids.find((c) => cardById(c).action === action));
    assert.ok(desc.includes(COLORS.railroad.name) && desc.includes(COLORS.utility.name), `${id}: the card says where it cannot go`);
  }
});

test('rent cannot be charged for a colour you own nothing in', () => {
  const card = cardById(rentCard);
  const state = setup([rentCard], [{ color: 'green', cards: [green1], house: null, hotel: null }]);
  const wrong = card.colors.find((c) => c !== 'green');
  assert.throws(() => reduce(state, 'p0', { type: 'rent', cardId: rentCard, color: wrong, doubleIds: [] }), /no .*set|not own|own/i);
});

test('a turn cannot end while an action is pending, or with more than 7 cards', () => {
  const pending = setup([money]);
  pending.pending = { type: 'birthday', actor: 'p0', amount: 2, payload: {}, targets: { p1: { status: 'awaiting', jsnCount: 0 } } };
  assert.throws(() => reduce(pending, 'p0', { type: 'endTurn' }), /pending/i);

  const overfull = setup(ids.slice(0, 9));
  assert.throws(() => reduce(overfull, 'p0', { type: 'endTurn' }), /7|discard/i);
});

test('Light Fingers cannot take from a complete set, and Clean Sweep needs one', () => {
  const sly = setup([slyDeal]);
  sly.players[1].sets = [{ color: 'brown', cards: [brown1, brown2], house: null, hotel: null }];
  assert.throws(() => reduce(sly, 'p0', { type: 'slyDeal', cardId: slyDeal, targetId: 'p1', targetCardId: brown1 }), /full set/i);

  const db = setup([dealBreaker]);
  db.players[1].sets = [{ color: 'brown', cards: [brown1], house: null, hotel: null }];
  assert.throws(() => reduce(db, 'p0', { type: 'dealBreaker', cardId: dealBreaker, targetId: 'p1', stackIndex: 0 }), /full|complete/i);
});

test('the zero-value wild cannot be used as payment', () => {
  const state = setup([]);
  state.players[0].sets = [{ color: 'green', cards: [anyWild], house: null, hotel: null }];
  state.turn = 'p1';
  state.pending = { type: 'debtCollector', actor: 'p1', amount: 5, payload: {}, targets: { p0: { status: 'awaiting', jsnCount: 0 } } };
  assert.throws(() => reduce(state, 'p0', { type: 'respond', action: 'pay', cardIds: [anyWild] }), /./);
});

test('you cannot answer for someone else', () => {
  const state = setup([]);
  state.turn = 'p1';
  state.pending = { type: 'debtCollector', actor: 'p1', amount: 5, payload: {}, targets: { p0: { status: 'awaiting', jsnCount: 0 } } };
  assert.throws(() => reduce(state, 'p1', { type: 'respond', action: 'pay', cardIds: [] }), /./);
});

test('a pick-one Rent card cannot be aimed at yourself', () => {
  const anyRent = ids.find((id) => cardById(id).kind === 'rent' && cardById(id).colors === 'any');
  const state = setup([anyRent]);
  state.players[0].sets = [{ color: 'brown', cards: [brown1], house: null, hotel: null }];
  assert.throws(() => reduce(state, 'p0', { type: 'rent', cardId: anyRent, color: 'brown', targetId: 'p0' }), /target/i);
});
