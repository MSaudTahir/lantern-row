// Turns the short way of writing a deck's words into the full shape lantern-row.js spells out.
// `sets` has one line per set, `actions` one line per card, both in the fixed orders below.
const SETS = ['brown', 'lightblue', 'pink', 'orange', 'red', 'yellow', 'green', 'darkblue', 'railroad', 'utility'];
const ACTIONS = ['dealBreaker', 'justSayNo', 'slyDeal', 'forcedDeal', 'debtCollector', 'birthday', 'doubleRent', 'house', 'hotel', 'passGo'];

const lines = (text) => text.trim().split('\n').map((l) => l.trim());
const cut = (line, mark) => { const i = line.indexOf(mark); return [line.slice(0, i).trim(), line.slice(i + mark.length).trim()]; };

export function words({ id, name, tagline, unit, coin, coins = `${coin}s`, sets, actions, rent, wildAny }) {
  return {
    id, name, tagline, unit, wildAny,
    money: (n) => `${n} ${n === 1 ? coin : coins}`,
    // "Set name #colour: Card, Card, Card"
    districts: Object.fromEntries(lines(sets).map((line, i) => {
      const [head, cards] = cut(line, ':');
      const [set, hex] = cut(head, '#');
      return [SETS[i], { name: set, hex: `#${hex}`, streets: cards.split(',').map((c) => c.trim()) }];
    })),
    actions: Object.fromEntries(lines(actions).map((line, i) => {
      const [title, text] = cut(line, ':');
      return [ACTIONS[i], { name: title, text }];
    })),
    rent: { name: 'Rent', pair: rent[0], any: rent[1] },
  };
}
