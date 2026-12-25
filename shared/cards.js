// Single source of truth for card data. Served to both server and browser.

// Ten districts. The keys are internal ids the rules and tests use; players only see the names.
export const COLORS = {
  brown:     { name: 'Tannery', size: 2, rent: [1, 2], hex: '#8a5a44' },
  lightblue: { name: 'Millpond', size: 3, rent: [1, 2, 3], hex: '#8fc7d4' },
  pink:      { name: 'Theatre', size: 3, rent: [1, 2, 4], hex: '#c65b8e' },
  orange:    { name: 'Market', size: 3, rent: [1, 3, 5], hex: '#e58a3c' },
  red:       { name: 'Foundry', size: 3, rent: [2, 3, 6], hex: '#c9443f' },
  yellow:    { name: 'Guild', size: 3, rent: [2, 4, 6], hex: '#e9c04b' },
  green:     { name: 'Orchard', size: 3, rent: [2, 4, 7], hex: '#5b9a62' },
  darkblue:  { name: 'Harbour', size: 2, rent: [3, 8], hex: '#3d64a8' },
  railroad:  { name: 'Ferries', size: 4, rent: [1, 2, 3, 4], hex: '#5a5470' },
  utility:   { name: 'Works', size: 2, rent: [1, 2], hex: '#7fb8a4' },
};

export const PROPERTY_NAMES = {
  brown:     ['Hide Lane', 'Cooper Steps'],
  lightblue: ['Heron Walk', 'Sluice Street', 'Willow Weir'],
  pink:      ['Curtain Row', 'Mask Alley', 'Encore Court'],
  orange:    ['Saffron Stalls', 'Barrow Street', 'Fishers Quay'],
  red:       ['Anvil Yard', 'Bellows Lane', 'Crucible Street'],
  yellow:    ['Assay Court', 'Gilders Gate', 'Ledger Street'],
  green:     ['Quince Terrace', 'Damson Hill', 'Beekeepers Rise'],
  darkblue:  ['Admiralty Wharf', 'Lighthouse Point'],
  railroad:  ['North Ferry', 'South Ferry', 'Tide Ferry', 'Night Ferry'],
  utility:   ['Lamp Works', 'Ice Works'],
};

export const HOUSE_BONUS = 3;
export const HOTEL_BONUS = 4;

// Deterministic build order; ids are assigned here so tests can reference specific cards
// before shuffling. Total must be 106.
function buildRaw() {
  const cards = [];

  // Money
  const money = [[1, 6], [2, 5], [3, 3], [4, 3], [5, 2], [10, 1]];
  for (const [value, count] of money) {
    for (let i = 0; i < count; i++) cards.push({ kind: 'money', name: `${value} glims`, value });
  }

  // Actions
  const actions = [
    ['dealBreaker', 'Clean Sweep', 5, 2, 'Take a finished district from any player, extras and all.'],
    ['justSayNo', 'Not Tonight', 4, 3, 'Answer any card aimed at you and call it off.'],
    ['slyDeal', 'Light Fingers', 3, 3, 'Pocket one street from an unfinished district.'],
    ['forcedDeal', 'Swap Meet', 3, 3, 'Trade one of your streets for one of theirs.'],
    ['debtCollector', 'Last Call', 3, 3, 'Pick a player. They settle up: 5 glims.'],
    ['birthday', 'Street Party', 2, 3, 'Everyone else chips in 2 glims.'],
    ['doubleRent', 'Rush Hour', 1, 2, 'Add to a Rent card. It collects twice as much.'],
    ['house', 'Roof Garden', 3, 3, 'Top a finished district. Rent goes up by 3.'],
    ['hotel', 'Clock Tower', 4, 2, 'Needs a Roof Garden. Rent goes up by 4 more.'],
    ['passGo', 'Second Wind', 1, 10, 'Catch your breath and draw two cards.'],
  ];
  for (const [action, name, value, count, desc] of actions) {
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
      cards.push({ kind: 'rent', name: 'Rent', colors, value, desc: 'Every opponent pays rent on one of these districts.' });
    }
  }
  for (let i = 0; i < 3; i++) {
    cards.push({ kind: 'rent', name: 'Rent', colors: 'any', value: 3, desc: 'One opponent pays rent on any district you hold.' });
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
    cards.push({ kind: 'property', name: 'The Ferryman', colors: 'any', value: 0, wild: true });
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
