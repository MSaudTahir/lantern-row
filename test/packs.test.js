import test from 'node:test';
import assert from 'node:assert/strict';
import { COLORS, buildDeck, cardById } from '../shared/cards.js';
import lanternRow from '../shared/packs/lantern-row.js';

for (const pack of [lanternRow]) {
  test(`${pack.name}: names every district, street and action once`, () => {
    assert.deepEqual(Object.keys(pack.districts), Object.keys(COLORS));
    for (const [key, d] of Object.entries(pack.districts)) {
      assert.equal(d.streets.length, COLORS[key].size, `${key} needs one street per card`);
      assert.match(d.hex, /^#[0-9a-f]{6}$/);
    }
    const used = new Set(buildDeck().map((id) => cardById(id).action).filter(Boolean));
    assert.deepEqual(new Set(Object.keys(pack.actions)), used);
    const names = [
      ...Object.values(pack.districts).flatMap((d) => [d.name, ...d.streets]),
      ...Object.values(pack.actions).map((a) => a.name),
    ];
    assert.equal(new Set(names).size, names.length, 'names must be unique');
  });
}
