import { cardById, COLORS } from '../packs/active.js';

const KINDS = ['property', 'rent', 'action', 'money'];

// Sets together, then rent, then actions, then money with the big notes first.
export function sortHand(ids) {
  const colours = Object.keys(COLORS);
  const place = (id) => {
    const c = cardById(id);
    const kind = KINDS.indexOf(c.kind);
    if (c.kind === 'money') return [kind, -c.value, 0];
    if (c.kind === 'action') return [kind, c.action, 0];
    return [kind, c.colors === 'any' ? colours.length : colours.indexOf(c.colors[0]), c.wild ? 1 : 0];
  };
  return ids.map((id) => ({ id, at: place(id) }))
    .sort((a, b) => a.at[0] - b.at[0] || (a.at[1] < b.at[1] ? -1 : a.at[1] > b.at[1] ? 1 : 0) || a.at[2] - b.at[2])
    .map(({ id }) => id);
}
