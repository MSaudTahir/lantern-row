import test from 'node:test';
import assert from 'node:assert/strict';
import { COLORS, DEFAULT_PACK, PACKS, buildDeck, deckFor } from '../shared/cards.js';
import { createGame, reduce } from '../server/game.js';
import { viewFor } from '../server/view.js';

for (const pack of PACKS) {
  test(`${pack.name}: names every district, street and action once`, () => {
    assert.deepEqual(Object.keys(pack.districts), Object.keys(COLORS));
    for (const [key, d] of Object.entries(pack.districts)) {
      assert.equal(d.streets.length, COLORS[key].size, `${key} needs one street per card`);
      assert.match(d.hex, /^#[0-9a-f]{6}$/);
    }
    const { cardById } = deckFor(pack.id);
    const used = new Set(buildDeck().map((id) => cardById(id).action).filter(Boolean));
    assert.deepEqual(new Set(Object.keys(pack.actions)), used);
    const names = [
      ...Object.values(pack.districts).flatMap((d) => [d.name, ...d.streets]),
      ...Object.values(pack.actions).map((a) => a.name),
    ];
    assert.equal(new Set(names).size, names.length, 'names must be unique');
  });

  test(`${pack.name}: every card plays exactly like the default deck`, () => {
    const rules = ({ kind, action, value, colors, wild }) => ({ kind, action, value, colors, wild });
    for (const id of buildDeck()) {
      assert.deepEqual(rules(deckFor(pack.id).cardById(id)), rules(deckFor(DEFAULT_PACK).cardById(id)));
    }
  });
}

test('a game logs in the words of its own pack, side by side with another', () => {
  const players = [{ id: 'a', name: 'Ann' }, { id: 'b', name: 'Bo' }];
  for (const pack of PACKS) {
    const state = createGame(players, 1, undefined, pack.id);
    const { cardById, money } = deckFor(pack.id);
    const id = state.players[0].hand.find((c) => cardById(c).kind !== 'property');
    const next = reduce(state, 'a', { type: 'bank', cardId: id });
    assert.equal(viewFor(next, 'b').pack, pack.id);
    const { name, value } = cardById(id);
    assert.equal(next.log.at(-1).text, `Ann banked ${name} (${money(value)}). Bank now ${money(value)}.`);
  }
});

test('an unknown pack falls back to the default', () => {
  assert.equal(createGame([{ id: 'a', name: 'Ann' }, { id: 'b', name: 'Bo' }], 1, undefined, 'nope').pack, DEFAULT_PACK);
});
