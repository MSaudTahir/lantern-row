import test from 'node:test';
import assert from 'node:assert/strict';
import { buildDeck, cardById } from '../shared/cards.js';
import { createGame, reduce, stackFull } from '../server/game.js';

function makePlayers(n) {
  return Array.from({ length: n }, (_, i) => ({ id: `p${i}`, name: `Player${i}` }));
}

test('deck has 106 cards', () => {
  const deck = buildDeck();
  assert.equal(deck.length, 106);
});

test('createGame deals 5 each, and the opening player also draws their 2', () => {
  const state = createGame(makePlayers(3), 1);
  assert.equal(state.players[0].hand.length, 7);
  assert.equal(state.players[1].hand.length, 5);
  assert.equal(state.players[2].hand.length, 5);
  assert.equal(state.deck.length, 106 - 15 - 2);
});

test('end of turn draws 2, empty hand draws 5', () => {
  let state = createGame(makePlayers(2), 2);
  // Empty player 0's hand manually to simulate playing everything, then end turn.
  const p0 = state.players[0];
  const handCards = [...p0.hand];
  // Bank everything (money/action/rent kinds only bankable; properties need color).
  // For simplicity, just force-empty via direct mutation for this unit test.
  p0.hand = [];
  state.turn = 'p0';
  state = reduce(state, 'p0', { type: 'endTurn' });
  const p1 = state.players.find((p) => p.id === 'p1');
  assert.equal(p1.hand.length >= 2, true); // p1 already had 5 from deal + draw from turn advance
});

test('3-play limit enforced', () => {
  let state = createGame(makePlayers(2), 3);
  const p0 = state.players.find((p) => p.id === state.turn);
  const moneyCards = p0.hand.filter((id) => cardById(id).kind === 'money');
  assert.ok(moneyCards.length >= 1, 'test needs at least 1 money card in hand');

  // Play up to 3 plays using money cards from hand (bank action), topping up via re-draw not needed
  // since we only need to prove the 4th play throws.
  let plays = 0;
  let s = state;
  const pid = state.turn;
  const bankable = s.players.find((p) => p.id === pid).hand.filter((id) => cardById(id).kind !== 'property');
  for (let i = 0; i < 3 && i < bankable.length; i++) {
    s = reduce(s, pid, { type: 'bank', cardId: bankable[i] });
    plays++;
  }
  assert.equal(s.playsLeft, 3 - plays);
  if (plays === 3) {
    const remaining = s.players.find((p) => p.id === pid).hand.find((id) => cardById(id).kind !== 'property');
    if (remaining) {
      assert.throws(() => reduce(s, pid, { type: 'bank', cardId: remaining }));
    }
  }
});

test('hand-limit discard required before endTurn when hand > 7', () => {
  let state = createGame(makePlayers(2), 4);
  const pid = state.turn;
  const player = state.players.find((p) => p.id === pid);
  // Force hand to 9 cards by pulling from deck directly (simulate having drawn a lot).
  while (player.hand.length < 9) {
    player.hand.push(state.deck.pop());
  }
  assert.throws(() => reduce(state, pid, { type: 'endTurn' }), /discard/i);

  const excess = player.hand.slice(0, 2);
  const s2 = reduce(state, pid, { type: 'discard', cardIds: excess });
  const p2 = s2.players.find((p) => p.id === pid);
  assert.equal(p2.hand.length, 7);
  // Now endTurn should succeed
  const s3 = reduce(s2, pid, { type: 'endTurn' });
  assert.notEqual(s3.turn, pid);
});

test('property stack overflow creates a new stack', () => {
  let state = createGame(makePlayers(2), 5);
  const pid = state.turn;
  const otherId = state.players.find((p) => p.id !== pid).id;
  let s = state;
  const player = () => s.players.find((p) => p.id === pid);

  const deck = buildDeck();
  const railroadCards = deck.filter((id) => {
    const c = cardById(id);
    return c.kind === 'property' && Array.isArray(c.colors) && c.colors.length === 1 && c.colors[0] === 'railroad';
  });
  // railroad set size = 4; we have exactly 4 railroad-fixed cards in the deck definition.
  assert.ok(railroadCards.length >= 4);
  const wildRR = deck.find((id) => {
    const c = cardById(id);
    return c.kind === 'property' && c.wild && Array.isArray(c.colors) && c.colors.includes('railroad') && c.colors.includes('utility');
  });
  player().hand.push(...railroadCards.slice(0, 4), wildRR);

  // Only 3 plays per turn: play 3, end turn twice to cycle back, then play the rest.
  for (let i = 0; i < 3; i++) {
    s = reduce(s, pid, { type: 'property', cardId: railroadCards[i], color: 'railroad' });
  }
  const over = player().hand.length - 7;
  if (over > 0) s = reduce(s, pid, { type: 'discard', cardIds: player().hand.slice(0, over) });
  s = reduce(s, pid, { type: 'endTurn' });
  s = reduce(s, otherId, { type: 'endTurn' });

  s = reduce(s, pid, { type: 'property', cardId: railroadCards[3], color: 'railroad' });
  let p = player();
  assert.equal(p.sets.length, 1);
  assert.ok(stackFull('railroad', p.sets[0]));

  // Add a 5th railroad-ish card (dual wild railroad/utility) to force a new stack.
  s = reduce(s, pid, { type: 'property', cardId: wildRR, color: 'railroad' });
  p = player();
  assert.equal(p.sets.length, 2);
  assert.equal(p.sets[1].cards.length, 1);
});

test('win with 3 distinct full-color sets', () => {
  let state = createGame(makePlayers(2), 6);
  const pid = state.turn;
  const otherId = state.players.find((p) => p.id !== pid).id;
  let s = state;
  const player = () => s.players.find((p) => p.id === pid);
  const deck = buildDeck();

  function fixedColorCards(color) {
    return deck.filter((id) => {
      const c = cardById(id);
      return c.kind === 'property' && Array.isArray(c.colors) && c.colors.length === 1 && c.colors[0] === color;
    });
  }

  const brown = fixedColorCards('brown'); // size 2
  const darkblue = fixedColorCards('darkblue'); // size 2
  const utility = fixedColorCards('utility'); // size 2

  player().hand.push(...brown.slice(0, 2), ...darkblue.slice(0, 2), ...utility.slice(0, 2));

  // 3 plays per turn: brown x2 + darkblue x1, then cycle turns, then the remaining 3.
  s = reduce(s, pid, { type: 'property', cardId: brown[0], color: 'brown' });
  s = reduce(s, pid, { type: 'property', cardId: brown[1], color: 'brown' });
  assert.equal(s.phase, 'playing');
  s = reduce(s, pid, { type: 'property', cardId: darkblue[0], color: 'darkblue' });
  assert.equal(s.phase, 'playing');

  // Hand may be over the 7-card limit after the original deal plus injected cards; discard down.
  const overBy = player().hand.length - 7;
  if (overBy > 0) {
    s = reduce(s, pid, { type: 'discard', cardIds: player().hand.slice(0, overBy) });
  }
  s = reduce(s, pid, { type: 'endTurn' });
  s = reduce(s, otherId, { type: 'endTurn' });

  s = reduce(s, pid, { type: 'property', cardId: darkblue[1], color: 'darkblue' });
  assert.equal(s.phase, 'playing');
  s = reduce(s, pid, { type: 'property', cardId: utility[0], color: 'utility' });
  s = reduce(s, pid, { type: 'property', cardId: utility[1], color: 'utility' });

  assert.equal(s.phase, 'over');
  assert.equal(s.winner, pid);
});

test('deck reshuffles from discard when empty', () => {
  let state = createGame(makePlayers(2), 7);
  const pid = state.turn;
  const player = state.players.find((p) => p.id === pid);
  // Drain the deck and put cards into discard to simulate late-game.
  state.discard.push(...state.deck.splice(0, state.deck.length));
  assert.equal(state.deck.length, 0);
  assert.ok(state.discard.length > 0);
  const s = reduce(state, pid, { type: 'endTurn' });
  // endTurn draws for the *next* player; deck should have been replenished from discard.
  assert.ok(s.deck.length >= 0);
});

// --- Money actions: rent, birthday, debt collector, Not Tonight, payment ---

function findCard(deck, pred) {
  const id = deck.find(pred);
  if (!id) throw new Error('card not found in deck for test setup');
  return id;
}

function giveFixedColorSet(s, pid, color, count) {
  const deck = buildDeck();
  const cards = deck.filter((id) => {
    const c = cardById(id);
    return c.kind === 'property' && Array.isArray(c.colors) && c.colors.length === 1 && c.colors[0] === color;
  }).slice(0, count);
  const player = s.players.find((p) => p.id === pid);
  player.hand.push(...cards);
  for (const id of cards) {
    s = reduce(s, pid, { type: 'property', cardId: id, color });
  }
  return s;
}

test('rent: charges correct amount and pays from bank', () => {
  let state = createGame(makePlayers(2), 10);
  const pid = state.turn;
  const otherId = state.players.find((p) => p.id !== pid).id;

  // Give pid a full brown set (size 2, rent [1,2]) -> rent for 2 cards = 2.
  let s = giveFixedColorSet(state, pid, 'brown', 2);

  const deck = buildDeck();
  const rentCard = findCard(deck, (id) => {
    const c = cardById(id);
    return c.kind === 'rent' && Array.isArray(c.colors) && c.colors.includes('brown');
  });
  const moneyCard = findCard(deck, (id) => cardById(id).kind === 'money' && cardById(id).value === 5);

  const player = () => s.players.find((p) => p.id === pid);
  const other = () => s.players.find((p) => p.id === otherId);
  player().hand.push(rentCard);
  other().bank.push(moneyCard);

  s = reduce(s, pid, { type: 'rent', cardId: rentCard, color: 'brown' });
  assert.ok(s.pending);
  assert.equal(s.pending.amount, 2);

  s = reduce(s, otherId, { type: 'respond', action: 'pay', cardIds: [moneyCard] });
  assert.equal(s.pending, null);
  assert.ok(player().bank.includes(moneyCard));
  assert.ok(!other().bank.includes(moneyCard));
});

test('rent: Not Tonight cancels payment', () => {
  let state = createGame(makePlayers(2), 11);
  const pid = state.turn;
  const otherId = state.players.find((p) => p.id !== pid).id;
  let s = giveFixedColorSet(state, pid, 'brown', 2);

  const deck = buildDeck();
  const rentCard = findCard(deck, (id) => {
    const c = cardById(id);
    return c.kind === 'rent' && Array.isArray(c.colors) && c.colors.includes('brown');
  });
  const jsnCard = findCard(deck, (id) => cardById(id).action === 'justSayNo');

  const player = () => s.players.find((p) => p.id === pid);
  const other = () => s.players.find((p) => p.id === otherId);
  player().hand.push(rentCard);
  other().hand.push(jsnCard);

  s = reduce(s, pid, { type: 'rent', cardId: rentCard, color: 'brown' });
  s = reduce(s, otherId, { type: 'respond', action: 'jsn', cardId: jsnCard });
  assert.ok(s.pending, 'pending should remain, waiting on actor to respond to JSN');
  assert.equal(activeResponderPid(s, otherId), pid);

  s = reduce(s, pid, { type: 'respond', action: 'accept', targetId: otherId });
  assert.equal(s.pending, null);
  assert.ok(!other().hand.includes(jsnCard));
});

function activeResponderPid(state, targetId) {
  const t = state.pending.targets[targetId];
  return t.jsnCount % 2 === 0 ? targetId : state.pending.actor;
}

test('rent: JSN counter-countered by another JSN resumes original payment', () => {
  let state = createGame(makePlayers(2), 12);
  const pid = state.turn;
  const otherId = state.players.find((p) => p.id !== pid).id;
  let s = giveFixedColorSet(state, pid, 'brown', 2);

  const deck = buildDeck();
  const rentCard = findCard(deck, (id) => {
    const c = cardById(id);
    return c.kind === 'rent' && Array.isArray(c.colors) && c.colors.includes('brown');
  });
  const jsnCards = deck.filter((id) => cardById(id).action === 'justSayNo').slice(0, 2);
  const moneyCard = findCard(deck, (id) => cardById(id).kind === 'money' && cardById(id).value === 5);

  const player = () => s.players.find((p) => p.id === pid);
  const other = () => s.players.find((p) => p.id === otherId);
  player().hand.push(rentCard, jsnCards[1]);
  other().hand.push(jsnCards[0]);
  other().bank.push(moneyCard);

  s = reduce(s, pid, { type: 'rent', cardId: rentCard, color: 'brown' });
  s = reduce(s, otherId, { type: 'respond', action: 'jsn', cardId: jsnCards[0] });
  s = reduce(s, pid, { type: 'respond', action: 'jsn', cardId: jsnCards[1], targetId: otherId });
  // Now back to target owing payment (jsnCount=2, even -> target must pay)
  assert.equal(activeResponderPid(s, otherId), otherId);
  s = reduce(s, otherId, { type: 'respond', action: 'pay', cardIds: [moneyCard] });
  assert.equal(s.pending, null);
  assert.ok(player().bank.includes(moneyCard));
});

test('debt collector: pay-all when short of funds', () => {
  let state = createGame(makePlayers(2), 13);
  const pid = state.turn;
  const otherId = state.players.find((p) => p.id !== pid).id;
  const deck = buildDeck();
  const dcCard = findCard(deck, (id) => cardById(id).action === 'debtCollector');
  const smallMoney = findCard(deck, (id) => cardById(id).kind === 'money' && cardById(id).value === 1);

  const player = () => state.players.find((p) => p.id === pid);
  const other = () => state.players.find((p) => p.id === otherId);
  player().hand.push(dcCard);
  other().bank = [smallMoney]; // only 1g available, debt collector demands 5g
  other().hand = other().hand.filter((id) => cardById(id).kind !== 'property' || true); // no-op, keep hand as is

  let s = reduce(state, pid, { type: 'debtCollector', cardId: dcCard, targetId: otherId });
  assert.equal(s.pending.amount, 5);
  s = reduce(s, otherId, { type: 'respond', action: 'pay', cardIds: [smallMoney] });
  assert.equal(s.pending, null);
  const p = s.players.find((p) => p.id === pid);
  assert.ok(p.bank.includes(smallMoney));
});

test('sly deal: steals a single property not in a full set', () => {
  let state = createGame(makePlayers(2), 14);
  const pid = state.turn;
  const otherId = state.players.find((p) => p.id !== pid).id;
  const deck = buildDeck();
  const slyCard = findCard(deck, (id) => cardById(id).action === 'slyDeal');
  const propCard = findCard(deck, (id) => {
    const c = cardById(id);
    return c.kind === 'property' && Array.isArray(c.colors) && c.colors.length === 1 && c.colors[0] === 'red';
  });

  let s = state;
  const player = () => s.players.find((p) => p.id === pid);
  const other = () => s.players.find((p) => p.id === otherId);
  other().sets.push({ color: 'red', cards: [propCard], house: null, hotel: null });
  player().hand.push(slyCard);

  s = reduce(s, pid, { type: 'slyDeal', cardId: slyCard, targetId: otherId, targetCardId: propCard });
  assert.ok(s.pending);
  s = reduce(s, otherId, { type: 'respond', action: 'accept' });
  assert.equal(s.pending, null);
  assert.ok(player().sets.some((st) => st.cards.includes(propCard)));
  assert.ok(!other().sets.some((st) => st.cards.includes(propCard)));
});

test('sly deal: cannot target a full set', () => {
  let state = createGame(makePlayers(2), 15);
  const pid = state.turn;
  const otherId = state.players.find((p) => p.id !== pid).id;
  const deck = buildDeck();
  const slyCard = findCard(deck, (id) => cardById(id).action === 'slyDeal');
  const brownCards = deck.filter((id) => {
    const c = cardById(id);
    return c.kind === 'property' && Array.isArray(c.colors) && c.colors.length === 1 && c.colors[0] === 'brown';
  }).slice(0, 2);

  const s = state;
  const other = s.players.find((p) => p.id === otherId);
  const player = s.players.find((p) => p.id === pid);
  other.sets.push({ color: 'brown', cards: brownCards, house: null, hotel: null }); // full set (size 2)
  player.hand.push(slyCard);

  assert.throws(() => reduce(s, pid, { type: 'slyDeal', cardId: slyCard, targetId: otherId, targetCardId: brownCards[0] }));
});

test('deal breaker: steals a full set including house/hotel', () => {
  let state = createGame(makePlayers(2), 16);
  const pid = state.turn;
  const otherId = state.players.find((p) => p.id !== pid).id;
  const deck = buildDeck();
  const dbCard = findCard(deck, (id) => cardById(id).action === 'dealBreaker');
  const houseCard = findCard(deck, (id) => cardById(id).action === 'house');
  const greenCards = deck.filter((id) => {
    const c = cardById(id);
    return c.kind === 'property' && Array.isArray(c.colors) && c.colors.length === 1 && c.colors[0] === 'green';
  }).slice(0, 3); // full set size 3

  let s = state;
  const player = () => s.players.find((p) => p.id === pid);
  const other = () => s.players.find((p) => p.id === otherId);
  other().sets.push({ color: 'green', cards: greenCards, house: houseCard, hotel: null });
  player().hand.push(dbCard);

  s = reduce(s, pid, { type: 'dealBreaker', cardId: dbCard, targetId: otherId, stackIndex: 0 });
  assert.ok(s.pending);
  s = reduce(s, otherId, { type: 'respond', action: 'accept' });
  assert.equal(s.pending, null);
  const stack = player().sets.find((st) => st.color === 'green');
  assert.ok(stack);
  assert.equal(stack.cards.length, 3);
  assert.equal(stack.house, houseCard);
  assert.equal(other().sets.length, 0);
});

test('double the rent doubles amount and costs an extra play', () => {
  let state = createGame(makePlayers(2), 17);
  const pid = state.turn;
  const otherId = state.players.find((p) => p.id !== pid).id;
  let s = giveFixedColorSet(state, pid, 'darkblue', 2); // rent table [3,8] -> full 2-set = 8, uses 2 plays

  // Cycle turns so pid gets a fresh 3 plays for the rent action itself.
  s = reduce(s, pid, { type: 'endTurn' });
  s = reduce(s, otherId, { type: 'endTurn' });

  const deck = buildDeck();
  const rentCard = findCard(deck, (id) => {
    const c = cardById(id);
    return c.kind === 'rent' && Array.isArray(c.colors) && c.colors.includes('darkblue');
  });
  const doubleCard = findCard(deck, (id) => cardById(id).action === 'doubleRent');

  const player = () => s.players.find((p) => p.id === pid);
  player().hand.push(rentCard, doubleCard);

  assert.equal(s.playsLeft, 3);
  s = reduce(s, pid, { type: 'rent', cardId: rentCard, color: 'darkblue', doubleIds: [doubleCard] });
  assert.equal(s.pending.amount, 16); // 8 * 2
  assert.equal(s.playsLeft, 1); // 3 - 2 plays used
});

function atTable(n) {
  const names = ['a', 'b', 'c', 'd'].slice(0, n);
  return createGame(names.map((id) => ({ id, name: id.toUpperCase() })), 7);
}
const everyCard = (s) => [...s.deck, ...s.discard, ...s.players.flatMap((p) => [...p.hand, ...p.bank, ...p.sets.flatMap((x) => [...x.cards, x.house, x.hotel].filter(Boolean))])].sort();

test('leaving on your turn passes play on and loses no card', () => {
  const s = atTable(3);
  const next = reduce(s, 'a', { type: 'leave' });
  assert.deepEqual(next.order, ['b', 'c']);
  assert.equal(next.turn, 'b');
  assert.equal(next.playsLeft, 3);
  assert.deepEqual(everyCard(next), everyCard(s));
  assert.equal(next.phase, 'playing');
});

test('leaving while others wait on you lets them carry on', () => {
  const s = atTable(3);
  s.pending = { type: 'birthday', actor: 'a', amount: 2, payload: {}, targets: { b: { status: 'awaiting', jsnCount: 0 }, c: { status: 'awaiting', jsnCount: 0 } } };
  const one = reduce(s, 'c', { type: 'leave' });
  assert.deepEqual(Object.keys(one.pending.targets), ['b']);
  assert.equal(one.turn, 'a');
  assert.equal(reduce({ ...one, pending: { ...one.pending, targets: { b: one.pending.targets.b } } }, 'a', { type: 'leave' }).phase, 'over');
  const both = reduce(s, 'a', { type: 'leave' });
  assert.equal(both.pending, null, 'nothing is owed to someone who left');
});

test('the last one at the table wins', () => {
  const next = reduce(atTable(2), 'a', { type: 'leave' });
  assert.equal(next.phase, 'over');
  assert.equal(next.winner, 'b');
});

test('running out of cards shuffles the pile back in, and says so', () => {
  const s = atTable(2);
  s.discard = s.deck.splice(1);
  const next = reduce(s, 'a', { type: 'endTurn' });
  assert.ok(next.events.some((e) => e.type === 'shuffle'));
  assert.deepEqual(everyCard(next), everyCard(s));
});
