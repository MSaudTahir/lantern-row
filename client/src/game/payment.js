// What to hand over when you owe money. The tray opens with this already picked, so paying is
// usually one press: your bank first, then loose cards, and a finished set only if nothing else will do.
import { cardById, COLORS } from '../../../shared/cards.js';

const worth = (ids) => ids.reduce((t, id) => t + cardById(id).value, 0);

export function payables(me) {
  const out = me.bank.map((id) => ({ id, harm: 0 }));
  for (const s of me.sets) {
    const full = s.cards.length >= COLORS[s.color].size;
    for (const id of s.cards) out.push({ id, harm: (full ? 1000 : 100) + s.cards.length * 10 + (cardById(id).wild ? 5 : 0) });
  }
  return out.filter(({ id }) => cardById(id).value > 0).map((c) => ({ ...c, value: cardById(c.id).value }));
}

// Nobody gives change, so the aim is: least harm to your sets, then least overpaid, then fewest cards.
export function suggestPayment(me, amount) {
  const cards = payables(me);
  if (worth(cards.map((c) => c.id)) <= amount) return cards.map((c) => c.id);
  const better = (a, b) => !b || a.harm - b.harm || a.ids.length - b.ids.length;
  const best = new Map([[0, { harm: 0, ids: [] }]]); // money covered -> the kindest way to do it
  for (const { id, harm, value } of cards) {
    for (const [sum, way] of [...best]) {
      if (sum >= amount) continue;
      const next = { harm: way.harm + harm, ids: [...way.ids, id] };
      const cmp = better(next, best.get(sum + value));
      if (cmp === true || cmp < 0) best.set(sum + value, next);
    }
  }
  return [...best].filter(([sum]) => sum >= amount).sort(([s1, a], [s2, b]) => a.harm - b.harm || s1 - s2 || a.ids.length - b.ids.length)[0][1].ids;
}

// Tapping a card swaps it in or out. One that comes in pushes out whatever is no longer needed.
export function togglePayment(selected, id, amount) {
  if (selected.includes(id)) return selected.filter((x) => x !== id);
  const next = [...selected, id];
  for (const old of [...selected].sort((a, b) => cardById(b).value - cardById(a).value)) {
    if (worth(next) - cardById(old).value >= amount) next.splice(next.indexOf(old), 1);
  }
  return next;
}
