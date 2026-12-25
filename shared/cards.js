// Single source of truth for card data. Served to both server and browser.

import lanternRow from './packs/lantern-row.js';
import mainboard from './packs/mainboard.js';
import cars from './packs/cars.js';
import corporate from './packs/corporate.js';
import music from './packs/music.js';
import movie from './packs/movie.js';
import gaming from './packs/gaming.js';
import sports from './packs/sports.js';
import family from './packs/family.js';
import space from './packs/space.js';
import food from './packs/food.js';
import haunted from './packs/haunted.js';
import ocean from './packs/ocean.js';
import myths from './packs/myths.js';
import trains from './packs/trains.js';
import dinos from './packs/dinos.js';
import city from './packs/city.js';

// The first pack is the default.
export const PACKS = [
  lanternRow, mainboard, city, cars, corporate, music, movie, gaming, sports, family,
  space, food, haunted, ocean, myths, trains, dinos,
];
export const DEFAULT_PACK = PACKS[0].id;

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

// One 106-card deck serves this many players before sets get too hard to finish.
export const MAX_PLAYERS = 5;

export const HOUSE_BONUS = 3;
export const HOTEL_BONUS = 4;

// Deterministic build order; ids are assigned here so tests can reference specific cards
// before shuffling. Total must be 106.
function buildRaw(PACK, COLORS) {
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
    const { name, text } = PACK.actions[action];
    // Said on every deck's own card, since the sets go by different names in each.
    const desc = action === 'house' || action === 'hotel' ? `${text} Not for ${COLORS.railroad.name} or ${COLORS.utility.name}.` : text;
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
      const name = PACK.districts[color].streets[i % PACK.districts[color].streets.length];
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

// One deck per pack. Ids, values and colours match card for card, so the rules can use any of them
// and only the wording differs.
function makeDeck(PACK) {
  const COLORS = byKey(DISTRICTS, (d, k) => ({ name: PACK.districts[k].name, ...d, hex: PACK.districts[k].hex }));
  const table = new Map(buildRaw(PACK, COLORS).map((c, i) => [`c${i}`, { ...c, id: `c${i}` }]));
  return {
    id: PACK.id,
    COLORS,
    PROPERTY_NAMES: byKey(DISTRICTS, (_, k) => PACK.districts[k].streets),
    ACTION_NAMES: { ...byKey(PACK.actions, (a) => a.name), rent: PACK.rent.name },
    money: (n) => `${n}${PACK.unit}`,
    moneyWords: PACK.money,
    ids: [...table.keys()],
    cardById(id) {
      const c = table.get(id);
      if (!c) throw new Error(`Unknown card id: ${id}`);
      return c;
    },
  };
}

const DECKS = new Map(PACKS.map((p) => [p.id, makeDeck(p)]));

export const isPack = (id) => DECKS.has(id);
export const deckFor = (packId) => DECKS.get(packId) || DECKS.get(DEFAULT_PACK);

// The rules never depend on the pack, so they use the default deck.
export const { COLORS, ACTION_NAMES, cardById } = deckFor(DEFAULT_PACK);

export const buildDeck = () => deckFor(DEFAULT_PACK).ids.slice();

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

// Houses and hotels go on streets only.
export const canBuildOn = (color) => color !== 'railroad' && color !== 'utility';

export function rentFor(color, count, house, hotel) {
  const table = COLORS[color].rent;
  let rent = table[Math.max(0, Math.min(count, table.length) - 1)] || 0;
  if (count <= 0) return 0;
  if (house) rent += HOUSE_BONUS;
  if (hotel) rent += HOTEL_BONUS;
  return rent;
}
