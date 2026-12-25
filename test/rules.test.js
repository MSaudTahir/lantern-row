import test from 'node:test';
import assert from 'node:assert/strict';
import { buildDeck, cardById } from '../shared/cards.js';
import { createGame, reduce } from '../server/game.js';

function players(n) {
  return Array.from({ length: n }, (_, i) => ({ id: `p${i}`, name: `P${i}` }));
}
function fixed(color, count) {
  return buildDeck().filter((id) => {
    const c = cardById(id);
    return c.kind === 'property' && Array.isArray(c.colors) && c.colors.length === 1 && c.colors[0] === color;
  }).slice(0, count);
}
// Puts full sets straight onto a player's board, bypassing turn limits.
function giveSets(state, pid, colors) {
  const p = state.players.find((x) => x.id === pid);
  for (const [color, size] of colors) {
    p.sets.push({ color, cards: fixed(color, size), house: null, hotel: null });
  }
}

test('house rule: fewer sets can win', () => {
  const state = createGame(players(2), 1, { setsToWin: 2 });
  giveSets(state, 'p0', [['brown', 2], ['darkblue', 2]]);
  const money = buildDeck().find((id) => cardById(id).kind === 'money' && cardById(id).value === 1);
  state.players[0].hand.push(money);
  const s = reduce(state, 'p0', { type: 'bank', cardId: money });
  assert.equal(s.phase, 'over');
  assert.equal(s.winner, 'p0');
});

test('house rule: sets alone do not win when a bank is required', () => {
  const state = createGame(players(2), 2, { setsToWin: 2, cashRequired: 5 });
  giveSets(state, 'p0', [['brown', 2]]);
  const props = fixed('darkblue', 2);
  state.players[0].hand.push(...props);
  let s = reduce(state, 'p0', { type: 'property', cardId: props[0], color: 'darkblue' });
  s = reduce(s, 'p0', { type: 'property', cardId: props[1], color: 'darkblue' });
  // Two full sets, but an empty bank: still playing.
  assert.equal(s.phase, 'playing');

  // Banking enough money completes the win.
  const five = buildDeck().find((id) => cardById(id).kind === 'money' && cardById(id).value === 5);
  s.players.find((p) => p.id === 'p0').hand.push(five);
  s = reduce(s, 'p0', { type: 'bank', cardId: five });
  assert.equal(s.phase, 'over');
  assert.equal(s.winner, 'p0');
});

test('default rules are three sets and no bank requirement', () => {
  const state = createGame(players(2), 3);
  assert.deepEqual(state.rules, { setsToWin: 3, cashRequired: 0 });
  giveSets(state, 'p0', [['brown', 2], ['darkblue', 2]]);
  const money = buildDeck().find((id) => cardById(id).kind === 'money' && cardById(id).value === 1);
  state.players[0].hand.push(money);
  const s = reduce(state, 'p0', { type: 'bank', cardId: money });
  assert.equal(s.phase, 'playing'); // only two sets
});
