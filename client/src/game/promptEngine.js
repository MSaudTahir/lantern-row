import { useAppStore } from '../store/useAppStore.js';
import { cardById, COLORS, ACTION_NAMES, money } from '../packs/active.js';

function open(descriptor) {
  return new Promise((resolve) => {
    useAppStore.getState().openModal({ ...descriptor, resolve: (v) => { useAppStore.getState().closeModal(); resolve(v); } });
  });
}

export function chooseOne(title, options, hint) {
  return open({ kind: 'choice', title, hint, options });
}

export function info(title, body) {
  return open({ kind: 'info', title, body });
}

export function pickCards(title, cardIds, { min = 1, max = 1, allowCancel = true, hint } = {}) {
  return open({ kind: 'cardPicker', title, hint, cardIds, min, max, allowCancel });
}

export function pickPayment(amount, cardIds) {
  if (cardIds.length === 0) return Promise.resolve([]);
  return open({ kind: 'payment', amount, cardIds });
}

// --- Targeting helpers shared by the flows below ---

function opponents(view) {
  return view.players.filter((p) => p.id !== view.you);
}

async function chooseColorFor(card, allowedColors) {
  if (Array.isArray(card.colors) && card.colors.length === 1) return card.colors[0];
  const colors = allowedColors || (card.colors === 'any' ? Object.keys(COLORS) : card.colors);
  const opts = colors.map((c) => ({ value: c, label: COLORS[c].name, swatch: COLORS[c].hex }));
  opts.push({ value: '', label: 'Cancel' });
  const v = await chooseOne('Choose a color', opts);
  return v || null;
}

async function chooseTarget(view, title = 'Choose a target') {
  const opts = opponents(view).map((p) => ({ value: p.id, label: p.name }));
  opts.push({ value: '', label: 'Cancel' });
  const v = await chooseOne(title, opts);
  return v || null;
}

function nonFullPropertyCards(player) {
  const ids = [];
  for (const s of player.sets) if (s.cards.length < COLORS[s.color].size) ids.push(...s.cards);
  return ids;
}
function fullStacks(player) {
  return player.sets.map((s, i) => ({ ...s, index: i })).filter((s) => s.cards.length >= COLORS[s.color].size);
}

async function chooseTargetPropertyCard(view, targetId) {
  const target = view.players.find((p) => p.id === targetId);
  const ids = nonFullPropertyCards(target);
  if (ids.length === 0) { await info('No valid cards', `${target.name} has no properties outside a full set.`); return null; }
  const picked = await pickCards(`Choose a card from ${target.name}`, ids, { min: 1, max: 1 });
  return picked ? picked[0] : null;
}

async function chooseTargetFullStack(view, targetId) {
  const target = view.players.find((p) => p.id === targetId);
  const stacks = fullStacks(target);
  if (stacks.length === 0) { await info('No full sets', `${target.name} has no complete property sets.`); return null; }
  const opts = stacks.map((s) => ({ value: String(s.index), label: `${COLORS[s.color].name} (${s.cards.length} cards)`, swatch: COLORS[s.color].hex }));
  opts.push({ value: '', label: 'Cancel' });
  const v = await chooseOne(`Choose a set to take from ${target.name}`, opts);
  return v === '' ? null : Number(v);
}

async function chooseOwnPropertyCard(view) {
  const me = view.players.find((p) => p.id === view.you);
  const ids = nonFullPropertyCards(me);
  if (ids.length === 0) { await info('No valid cards', 'You have no properties outside a full set to give up.'); return null; }
  const picked = await pickCards('Choose one of your properties to give up', ids, { min: 1, max: 1 });
  return picked ? picked[0] : null;
}

async function chooseOwnFullStack(view, { needHouse = false, needNoHouse = false, needNoHotel = false } = {}) {
  const me = view.players.find((p) => p.id === view.you);
  let stacks = fullStacks(me).filter((s) => s.color !== 'railroad' && s.color !== 'utility');
  if (needHouse) stacks = stacks.filter((s) => s.house);
  if (needNoHouse) stacks = stacks.filter((s) => !s.house);
  if (needNoHotel) stacks = stacks.filter((s) => !s.hotel);
  if (stacks.length === 0) { await info('No eligible sets', 'No property set qualifies right now.'); return null; }
  const opts = stacks.map((s) => ({ value: String(s.index), label: COLORS[s.color].name, swatch: COLORS[s.color].hex }));
  opts.push({ value: '', label: 'Cancel' });
  const v = await chooseOne('Choose a property set', opts);
  return v === '' ? null : Number(v);
}

function collectPayable(player) {
  const ids = [];
  for (const id of player.bank) if (cardById(id).value > 0) ids.push(id);
  for (const s of player.sets) for (const id of s.cards) if (cardById(id).value > 0) ids.push(id);
  return ids;
}

async function chooseDoubleRentCards(view) {
  const me = view.players.find((p) => p.id === view.you);
  const owned = me.hand.filter((id) => cardById(id).action === 'doubleRent');
  if (owned.length === 0) return [];
  const picked = await pickCards(`Play ${ACTION_NAMES.doubleRent}? (optional, costs an extra play each)`, owned, { min: 0, max: owned.length, allowCancel: false });
  return picked || [];
}

// --- Main entry points, called from GameScreen ---

export async function playCard(card, view, send) {
  if (card.kind === 'money') { send({ type: 'bank', cardId: card.id }); return; }

  if (card.kind === 'property') {
    const color = await chooseColorFor(card);
    if (color) send({ type: 'property', cardId: card.id, color });
    return;
  }

  if (card.kind === 'rent') {
    const choice = await chooseOne(card.name, [
      { value: 'play', label: 'Charge Rent' },
      { value: 'bank', label: 'Bank as money' },
      { value: '', label: 'Cancel' },
    ]);
    if (choice === 'bank') { send({ type: 'bank', cardId: card.id }); return; }
    if (choice !== 'play') return;

    let color, targetId = null;
    if (card.colors === 'any') {
      const me = view.players.find((p) => p.id === view.you);
      const owned = [...new Set(me.sets.filter((s) => s.cards.length > 0).map((s) => s.color))];
      if (owned.length === 0) return;
      color = await chooseColorFor(card, owned);
      if (!color) return;
      targetId = await chooseTarget(view, 'Who pays this rent?');
      if (!targetId) return;
    } else {
      color = await chooseColorFor(card);
      if (!color) return;
    }

    const doubleIds = await chooseDoubleRentCards(view);
    send({ type: 'rent', cardId: card.id, color, targetId: targetId || undefined, doubleIds });
    return;
  }

  const playLabel = {
    passGo: `Play ${ACTION_NAMES.passGo}`, house: `Build ${ACTION_NAMES.house}`, hotel: `Build ${ACTION_NAMES.hotel}`, birthday: `Play ${ACTION_NAMES.birthday}`,
    debtCollector: `Play ${ACTION_NAMES.debtCollector}`, slyDeal: `Play ${ACTION_NAMES.slyDeal}`, forcedDeal: `Play ${ACTION_NAMES.forcedDeal}`, dealBreaker: `Play ${ACTION_NAMES.dealBreaker}`,
  }[card.action];

  if (card.action === 'justSayNo' || card.action === 'doubleRent') {
    const choice = await chooseOne(card.name, [{ value: 'bank', label: 'Bank as money' }, { value: '', label: 'Cancel' }]);
    if (choice === 'bank') send({ type: 'bank', cardId: card.id });
    return;
  }

  const choice = await chooseOne(card.name, [
    { value: 'play', label: playLabel },
    { value: 'bank', label: 'Bank as money' },
    { value: '', label: 'Cancel' },
  ]);
  if (choice === 'bank') { send({ type: 'bank', cardId: card.id }); return; }
  if (choice !== 'play') return;

  if (card.action === 'passGo') { send({ type: 'passGo', cardId: card.id }); return; }
  if (card.action === 'birthday') { send({ type: 'birthday', cardId: card.id }); return; }

  if (card.action === 'house') {
    const idx = await chooseOwnFullStack(view, { needNoHouse: true });
    if (idx !== null) send({ type: 'house', cardId: card.id, stackIndex: idx });
    return;
  }
  if (card.action === 'hotel') {
    const idx = await chooseOwnFullStack(view, { needHouse: true, needNoHotel: true });
    if (idx !== null) send({ type: 'hotel', cardId: card.id, stackIndex: idx });
    return;
  }
  if (card.action === 'debtCollector') {
    const targetId = await chooseTarget(view);
    if (targetId) send({ type: 'debtCollector', cardId: card.id, targetId });
    return;
  }
  if (card.action === 'slyDeal') {
    const targetId = await chooseTarget(view);
    if (!targetId) return;
    const targetCardId = await chooseTargetPropertyCard(view, targetId);
    if (targetCardId) send({ type: 'slyDeal', cardId: card.id, targetId, targetCardId });
    return;
  }
  if (card.action === 'forcedDeal') {
    const targetId = await chooseTarget(view);
    if (!targetId) return;
    const targetCardId = await chooseTargetPropertyCard(view, targetId);
    if (!targetCardId) return;
    const myCardId = await chooseOwnPropertyCard(view);
    if (myCardId) send({ type: 'forcedDeal', cardId: card.id, targetId, targetCardId, myCardId });
    return;
  }
  if (card.action === 'dealBreaker') {
    const targetId = await chooseTarget(view);
    if (!targetId) return;
    const stackIndex = await chooseTargetFullStack(view, targetId);
    if (stackIndex !== null) send({ type: 'dealBreaker', cardId: card.id, targetId, stackIndex });
    return;
  }
}

export async function moveCard(card, view, send) {
  if (!card.wild) return;
  const targets = card.colors === 'any' ? Object.keys(COLORS) : card.colors;
  const color = await chooseColorFor(card, targets);
  if (color) send({ type: 'move', cardId: card.id, color });
}

export async function pickDiscard(view, send) {
  const me = view.players.find((p) => p.id === view.you);
  const excess = me.hand.length - 7;
  const picked = await pickCards(`Discard ${excess} card(s) (hand limit is 7)`, me.hand, { min: excess, max: excess, allowCancel: false });
  if (picked) send({ type: 'discard', cardIds: picked });
}

// --- Responding to a pending action ---

let openKey = null;

export async function maybeRespond(view, send) {
  const pending = view.pending;
  if (!pending) { openKey = null; return; }

  for (const [targetId, t] of Object.entries(pending.targets)) {
    if (t.status === 'done') continue;
    const responderIsTarget = t.jsnCount % 2 === 0;
    const responder = responderIsTarget ? targetId : pending.actor;
    if (responder !== view.you) continue;

    const key = `${pending.actor}:${targetId}:${t.jsnCount}`;
    if (openKey === key) return;
    openKey = key;

    const me = view.players.find((p) => p.id === view.you);
    const haveJSN = me.hand.find((id) => cardById(id).action === 'justSayNo');
    const actorName = (view.players.find((p) => p.id === pending.actor) || {}).name || '?';
    const isMoneyAction = pending.type === 'rent' || pending.type === 'birthday' || pending.type === 'debtCollector';

    if (responderIsTarget) {
      const opts = [];
      if (haveJSN) opts.push({ value: 'jsn', label: `${ACTION_NAMES.justSayNo}!` });
      opts.push({ value: 'accept', label: isMoneyAction ? 'Pay' : 'Accept' });
      const label = isMoneyAction ? `${actorName} wants ${money(pending.amount)} from you` : `${actorName} played an action against you`;
      const v = await chooseOne(label, opts);
      if (v === 'jsn') {
        send({ type: 'respond', action: 'jsn', cardId: haveJSN });
      } else if (v === 'accept') {
        if (isMoneyAction) {
          const cardIds = await pickPayment(pending.amount, collectPayable(me));
          send({ type: 'respond', action: 'pay', cardIds });
        } else {
          send({ type: 'respond', action: 'accept' });
        }
      }
    } else {
      const targetName = (view.players.find((p) => p.id === targetId) || {}).name || '?';
      const opts = [];
      if (haveJSN) opts.push({ value: 'jsn', label: `${ACTION_NAMES.justSayNo} back!` });
      opts.push({ value: 'accept', label: 'Back down' });
      const v = await chooseOne(`${targetName} said ${ACTION_NAMES.justSayNo}!`, opts);
      if (v === 'jsn') send({ type: 'respond', action: 'jsn', cardId: haveJSN, targetId });
      else send({ type: 'respond', action: 'accept', targetId });
    }
    return;
  }
  openKey = null;
}
