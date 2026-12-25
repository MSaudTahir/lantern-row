import test from 'node:test';
import assert from 'node:assert/strict';
import { buildDeck, cardById } from '../shared/cards.js';
import { suggestPayment, togglePayment } from '../client/src/game/payment.js';

const deck = buildDeck();
const cash = (value, nth = 0) => deck.filter((id) => cardById(id).kind === 'money' && cardById(id).value === value)[nth];
const street = (color, n) => deck.filter((id) => { const c = cardById(id); return c.kind === 'property' && !c.wild && c.colors[0] === color; }).slice(0, n);
const total = (ids) => ids.reduce((t, id) => t + cardById(id).value, 0);

test('pays from the bank, as near to the amount as it can', () => {
  const me = { bank: [cash(1), cash(2), cash(5), cash(10)], sets: [{ color: 'red', cards: street('red', 1) }] };
  assert.deepEqual(suggestPayment(me, 2), [cash(2)]);
  assert.equal(total(suggestPayment(me, 3)), 3);
  assert.deepEqual(suggestPayment(me, 9), [cash(10)]);
});

test('gives up a loose card before a finished set', () => {
  const me = { bank: [cash(1)], sets: [{ color: 'brown', cards: street('brown', 2) }, { color: 'red', cards: street('red', 2) }] };
  const paid = suggestPayment(me, 3);
  assert.ok(total(paid) >= 3);
  assert.ok(street('brown', 2).every((id) => !paid.includes(id)));
});

test('hands over everything when it is not enough', () => {
  const me = { bank: [cash(1)], sets: [{ color: 'red', cards: street('red', 1) }] };
  assert.equal(suggestPayment(me, 8).length, 2);
});

test('a card tapped in replaces one that is no longer needed', () => {
  assert.deepEqual(togglePayment([cash(2)], cash(5), 2), [cash(5)]);
  assert.deepEqual(togglePayment([cash(2)], cash(2), 2), []);
  assert.deepEqual(togglePayment([cash(1)], cash(1, 1), 2), [cash(1), cash(1, 1)]);
});
