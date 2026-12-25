// What the scripted opponent does next: takes one player's view of a game and returns the message
// they would send, or null when there is nothing for them to do. It knows only what a player can
// see. It plays every kind of card, and plays well enough to finish a game.
import { canBeColor, cardById, COLORS, isProperty } from '../../shared/cards.js';

const size = (color) => COLORS[color].size;
const full = (s) => s.cards.length >= size(s.color);
const DEBTS = ['rent', 'birthday', 'debtCollector'];
const worth = (ids) => ids.reduce((t, id) => t + cardById(id).value, 0);

// The cheapest way to cover a debt: bank first, then loose streets, finished sets last.
function payment(me, amount) {
  const loose = me.sets.filter((s) => !full(s)).flatMap((s) => s.cards);
  const kept = me.sets.filter(full).flatMap((s) => s.cards);
  const byValue = (ids) => ids.filter((id) => cardById(id).value > 0).sort((a, b) => cardById(a).value - cardById(b).value);
  const picked = [];
  for (const id of [...byValue(me.bank), ...byValue(loose), ...byValue(kept)]) {
    if (worth(picked) >= amount) break;
    picked.push(id);
  }
  // hand back anything that turned out not to be needed
  for (const id of [...picked]) if (worth(picked) - cardById(id).value >= amount) picked.splice(picked.indexOf(id), 1);
  return picked;
}

function answer(v, me) {
  const { type, actor, amount, targets } = v.pending;
  const shield = me.hand.find((id) => cardById(id).action === 'justSayNo');
  if (actor === me.id) { // someone called it off: insist, or let it go
    const targetId = Object.keys(targets).find((id) => targets[id].status !== 'done' && targets[id].jsnCount % 2 === 1);
    if (!targetId) return null;
    return shield && type === 'dealBreaker' ? { type: 'respond', action: 'jsn', cardId: shield, targetId } : { type: 'respond', action: 'accept', targetId };
  }
  const mine = targets[me.id];
  if (!mine || mine.status === 'done' || mine.jsnCount % 2 === 1) return null;
  if (shield && (type === 'dealBreaker' || type === 'slyDeal' || amount >= 4)) return { type: 'respond', action: 'jsn', cardId: shield };
  if (DEBTS.includes(type)) return { type: 'respond', action: 'pay', cardIds: payment(me, amount) };
  return { type: 'respond', action: 'accept' };
}

function bestColor(me, card) {
  const options = Object.keys(COLORS).filter((c) => canBeColor(card, c));
  const missing = (c) => { const s = me.sets.find((x) => x.color === c && !full(x)); return size(c) - (s ? s.cards.length : 0); };
  return options.sort((a, b) => missing(a) - missing(b))[0];
}

export function decide(v) {
  const me = v.players.find((p) => p.id === v.you);
  if (!me || v.winner) return null;
  if (v.pending) return answer(v, me);
  if (v.turn !== v.you) return null;

  const others = v.players.filter((p) => p.id !== me.id);
  const richest = [...others].sort((a, b) => worth(b.bank) - worth(a.bank))[0];
  const held = (action) => me.hand.find((id) => cardById(id).action === action);
  const loose = (p) => p.sets.filter((s) => !full(s)).flatMap((s) => s.cards.map((id) => ({ pid: p.id, id, color: s.color, left: size(s.color) - s.cards.length })));
  const wanted = others.flatMap(loose).filter((c) => me.sets.some((s) => s.color === c.color && !full(s)))[0] || others.flatMap(loose)[0];

  if (v.playsLeft > 0) {
    const steal = held('dealBreaker');
    const prize = others.flatMap((p) => p.sets.map((s, stackIndex) => ({ p, s, stackIndex }))).find(({ s }) => full(s));
    if (steal && prize) return { type: 'dealBreaker', cardId: steal, targetId: prize.p.id, stackIndex: prize.stackIndex };

    if (held('passGo')) return { type: 'passGo', cardId: held('passGo') };
    const street = me.hand.find((id) => isProperty(cardById(id)));
    if (street) return { type: 'property', cardId: street, color: bestColor(me, cardById(street)) };
    if (held('slyDeal') && wanted) return { type: 'slyDeal', cardId: held('slyDeal'), targetId: wanted.pid, targetCardId: wanted.id };
    const spare = loose(me)[0];
    if (held('forcedDeal') && wanted && spare && wanted.color !== spare.color) return { type: 'forcedDeal', cardId: held('forcedDeal'), targetId: wanted.pid, targetCardId: wanted.id, myCardId: spare.id };

    const plot = me.sets.findIndex((s) => full(s) && !s.house && !['railroad', 'utility'].includes(s.color));
    if (held('house') && plot >= 0) return { type: 'house', cardId: held('house'), stackIndex: plot };
    const tower = me.sets.findIndex((s) => full(s) && s.house && !s.hotel);
    if (held('hotel') && tower >= 0) return { type: 'hotel', cardId: held('hotel'), stackIndex: tower };

    for (const id of me.hand) {
      const card = cardById(id);
      if (card.kind !== 'rent') continue;
      const color = me.sets.map((s) => s.color).find((c) => card.colors === 'any' || card.colors.includes(c));
      if (!color) continue;
      const twice = v.playsLeft > 1 && held('doubleRent');
      return { type: 'rent', cardId: id, color, doubleIds: twice ? [twice] : [], ...(card.colors === 'any' && { targetId: richest.id }) };
    }
    if (held('debtCollector')) return { type: 'debtCollector', cardId: held('debtCollector'), targetId: richest.id };
    if (held('birthday')) return { type: 'birthday', cardId: held('birthday') };

    // Money goes in the bank; other cards are worth keeping until the hand is crowded.
    const cash = me.hand.find((id) => cardById(id).kind === 'money') || (me.hand.length > 5 && me.hand.find((id) => cardById(id).value > 0 && cardById(id).action !== 'justSayNo'));
    if (cash) return { type: 'bank', cardId: cash };
  }
  if (me.hand.length > 7) return { type: 'discard', cardIds: [...me.hand].sort((a, b) => cardById(a).value - cardById(b).value).slice(0, me.hand.length - 7) };
  return { type: 'endTurn' };
}
