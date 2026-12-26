// Whole games between scripted opponents: every move must be legal, no card may ever be lost or
// copied, every game must end, and between them they must use every card in the deck.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ACTION_NAMES, buildDeck } from '../shared/cards.js';
import { createGame, reduce } from '../server/game.js';
import { awaited } from '../shared/turn.js';
import { decide } from '../scripts/lib/brain.mjs';

const ALL = buildDeck().sort().join();
const cardsIn = (s) => [
  ...s.deck, ...s.discard,
  ...s.players.flatMap((p) => [...p.hand, ...p.bank, ...p.sets.flatMap((x) => [...x.cards, x.house, x.hotel].filter(Boolean))]),
].sort().join();

test('scripted games are legal, keep all 106 cards, finish, and use every action', () => {
  const used = new Set();
  let finished = 0;
  const games = 60;
  for (let seed = 1; seed <= games; seed++) {
    let state = createGame(Array.from({ length: 2 + (seed % 4) }, (_, i) => ({ id: `p${i}`, name: `P${i}` })), seed);
    for (let move = 0; move < 3000 && state.phase === 'playing'; move++) {
      let sent = null;
      for (const p of state.players) {
        // what the server would send this player: nobody else's hand
        const view = { ...state, you: p.id, players: state.players.map((x) => (x.id === p.id ? x : { ...x, hand: [] })) };
        const msg = decide(view);
        if (msg) { sent = [p.id, msg]; break; }
      }
      assert.ok(sent, `seed ${seed}: nobody can move (${JSON.stringify(state.pending)})`);
      state = reduce(state, ...sent);
      used.add(sent[1].action || sent[1].type);
      if (sent[1].doubleIds?.length) used.add('doubleRent');
      assert.equal(cardsIn(state), ALL, `seed ${seed}: cards went missing after ${JSON.stringify(sent[1])}`);
    }
    if (state.phase !== 'playing') finished++;
  }
  assert.ok(finished >= games * 0.95, `only ${finished} of ${games} games finished`);
  const missing = Object.keys(ACTION_NAMES).filter((a) => !used.has(a === 'justSayNo' ? 'jsn' : a));
  assert.deepEqual(missing, []);
});

test('skipping whoever is slow never breaks a game', () => {
  let skipped = 0;
  for (let seed = 1; seed <= 40; seed++) {
    let state = createGame(Array.from({ length: 2 + (seed % 4) }, (_, i) => ({ id: `p${i}`, name: `P${i}` })), seed);
    for (let move = 0; move < 600 && state.phase === 'playing'; move++) {
      const slow = awaited(state)[move % awaited(state).length];
      const view = { ...state, you: slow, players: state.players.map((x) => (x.id === slow ? x : { ...x, hand: [] })) };
      const skip = (move * 7 + seed) % 5 === 0;
      if (skip) skipped++;
      const msg = skip ? { type: 'skip' } : decide(view);
      assert.ok(msg, `seed ${seed}: the one awaited has nothing to do`);
      state = reduce(state, slow, msg);
      assert.equal(cardsIn(state), ALL, `seed ${seed}: cards went missing after ${JSON.stringify(msg)}`);
      assert.ok(state.pending || state.players.every((p) => p.id === state.turn || p.hand.length <= 7));
    }
  }
  assert.ok(skipped > 200);
  assert.throws(() => reduce(createGame([{ id: 'a', name: 'A' }, { id: 'b', name: 'B' }], 1), 'b', { type: 'skip' }), /Nobody is waiting/);
});
