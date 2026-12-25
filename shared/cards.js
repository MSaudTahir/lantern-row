// Single source of truth for card data. Served to both server and browser.

import PACK from './packs/lantern-row.js';

// Ten districts. The keys are internal ids the rules and tests use; players only see the names,
// which come from the pack.
const DISTRICTS = {
  brown:     { size: 2, rent: [1, 2] },
  lightblue: { size: 3, rent: [1, 2, 3] },
  pink:      { size: 3, rent: [1, 2, 4] },
  orange:    { size: 3, rent: [1, 3, 5] },
  red:       { size: 3, rent: [2, 3, 6] },
  yellow:    { size: 3, rent: [2, 4, 6] },
  green:     { size: 3, rent: [2, 4, 7] },
  darkblue:  { size: 2, rent: [3, 8] },
  railroad:  { size: 4, rent: [1, 2, 3, 4] },
  utility:   { size: 2, rent: [1, 2] },
};

const byKey = (obj, fn) => Object.fromEntries(Object.entries(obj).map(([k, v]) => [k, fn(v, k)]));

export const COLORS = byKey(DISTRICTS, (d, k) => ({ name: PACK.districts[k].name, ...d, hex: PACK.districts[k].hex }));
export const PROPERTY_NAMES = byKey(DISTRICTS, (_, k) => PACK.districts[k].streets);
export const ACTION_NAMES = { ...byKey(PACK.actions, (a) => a.name), rent: PACK.rent.name };

export const HOUSE_BONUS = 3;
export const HOTEL_BONUS = 4;

// Deterministic build order; ids are assigned here so tests can reference specific cards
// before shuffling. Total must be 106.
function buildRaw() {
  const cards = [];

  // Money
  const money = [[1, 6], [2, 5], [3, 3], [4, 3], [5, 2], [10, 1]];
  for (const [value, count] of money) {
    for (let i = 0; i < count; i++) cards.push({ kind: 'money', name: PACK.money(value), value });
  }

  // Actions
  const actions = [
    ['dealBreaker', 5, 2],
    ['justSayNo', 4, 3],
    ['slyDeal', 3, 3],
    ['forcedDeal', 3, 3],
    ['debtCollector', 3, 3],
    ['birthday', 2, 3],
    ['doubleRent', 1, 2],
    ['house', 3, 3],
    ['hotel', 4, 2],
    ['passGo', 1, 10],
  ];
  for (const [action, value, count] of actions) {
    const { name, text: desc } = PACK.actions[action];
    for (let i = 0; i < count; i++) cards.push({ kind: 'action', action, name, value, desc });
  }

  // Rent cards
  const rentPairs = [
    [['darkblue', 'green'], 1, 2],
    [['lightblue', 'brown'], 1, 2],
    [['pink', 'orange'], 1, 2],
    [['red', 'yellow'], 1, 2],
    [['railroad', 'utility'], 1, 2],
  ];
  for (const [colors, value, count] of rentPairs) {
    for (let i = 0; i < count; i++) {
      cards.push({ kind: 'rent', name: PACK.rent.name, colors, value, desc: PACK.rent.pair });
    }
  }
  for (let i = 0; i < 3; i++) {
    cards.push({ kind: 'rent', name: PACK.rent.name, colors: 'any', value: 3, desc: PACK.rent.any });
  }

  // Fixed-color properties, cycling through the street names for each color.
  const propCounts = [
    ['brown', 1, 2],
    ['lightblue', 1, 3],
    ['pink', 2, 3],
    ['orange', 2, 3],
    ['red', 3, 3],
    ['yellow', 3, 3],
    ['green', 4, 3],
    ['darkblue', 4, 2],
    ['railroad', 2, 4],
    ['utility', 2, 2],
  ];
  for (const [color, value, count] of propCounts) {
    for (let i = 0; i < count; i++) {
      const name = PROPERTY_NAMES[color][i % PROPERTY_NAMES[color].length];
      cards.push({ kind: 'property', name, colors: [color], value, wild: false });
    }
  }

  // Wild (dual-color) properties
  const wildPairs = [
    [['darkblue', 'green'], 4, 1],
    [['lightblue', 'brown'], 1, 1],
    [['pink', 'orange'], 2, 2],
    [['red', 'yellow'], 3, 2],
    [['railroad', 'green'], 4, 1],
    [['railroad', 'lightblue'], 4, 1],
    [['railroad', 'utility'], 2, 1],
  ];
  for (const [colors, value, count] of wildPairs) {
    for (let i = 0; i < count; i++) {
      cards.push({ kind: 'property', name: `${COLORS[colors[0]].name} / ${COLORS[colors[1]].name}`, colors, value, wild: true });
    }
  }

  // Any-color wild
  for (let i = 0; i < 2; i++) {
    cards.push({ kind: 'property', name: PACK.wildAny, colors: 'any', value: 0, wild: true });
  }

  return cards;
}

let _table = null;

export function buildDeck() {
  const raw = buildRaw();
  const deck = raw.map((c, i) => ({ ...c, id: `c${i}` }));
  if (!_table) {
    _table = new Map(deck.map((c) => [c.id, c]));
  }
  return deck.map((c) => c.id);
}

export function cardById(id) {
  if (!_table) buildDeck();
  const c = _table.get(id);
  if (!c) throw new Error(`Unknown card id: ${id}`);
  return c;
}

// Deterministic seeded shuffle (mulberry32) so tests can be reproducible.
export function makeRng(seed) {
  let a = seed >>> 0;
  return function rng() {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function shuffle(arr, rng = Math.random) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function isProperty(card) {
  return card.kind === 'property';
}

export function canBeColor(card, color) {
  if (!isProperty(card)) return false;
  if (card.colors === 'any') return true;
  return card.colors.includes(color);
}

export function rentFor(color, count, house, hotel) {
  const table = COLORS[color].rent;
  let rent = table[Math.max(0, Math.min(count, table.length) - 1)] || 0;
  if (count <= 0) return 0;
  if (house) rent += HOUSE_BONUS;
  if (hotel) rent += HOTEL_BONUS;
  return rent;
}
