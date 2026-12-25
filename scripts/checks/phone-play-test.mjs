// Playing on a phone with a finger: every kind of card dropped where it belongs, sloppy diagonal
// drags, a drag the phone interrupts, paying from the tray, then a real game against a bot.
// The first half dresses the table and reads what would have been sent, so nothing is left to luck.
import { spawn } from 'node:child_process';
import { chromium } from 'playwright-core';
import { chromePath } from '../lib/chrome.mjs';
import { enter } from '../lib/enter.mjs';
const URL = process.env.MD_URL || 'http://localhost:3400';
const OUT = process.env.OUT || '.check-output';
const browser = await chromium.launch({ executablePath: chromePath(), headless: true });
let failed = 0;
const check = (name, ok, extra = '') => { if (!ok) failed++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}`, ok ? '' : extra); };

async function open(name) {
  const ctx = await browser.newContext({ viewport: { width: 393, height: 760 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
  ctx.setDefaultTimeout(8000);
  const page = await ctx.newPage();
  page.on('pageerror', (e) => check('no page errors', false, e.message));
  await page.goto(URL);
  await enter(page, name);
  const cdp = await ctx.newCDPSession(page);
  page.touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: x === undefined ? [] : [{ x, y }] });
  return page;
}
const centre = async (loc) => { const b = await loc.first().boundingBox(); return b && [b.x + b.width / 2, b.y + b.height / 2]; };

// A finger's path: off sideways first, then up to the target.
async function drag(page, id, to, end = 'touchEnd') {
  const from = await centre(page.locator(`.hand-slot [data-card-id="${id}"]`));
  if (!from || !to) return false;
  const side = to[0] > from[0] ? 1 : -1;
  await page.touch('touchStart', ...from);
  const path = [[from[0] + side * 14, from[1] - 6], [from[0] + side * 24, from[1] - 30]];
  for (let i = 1; i <= 8; i++) path.push([path[1][0] + ((to[0] - path[1][0]) * i) / 8, path[1][1] + ((to[1] - path[1][1]) * i) / 8]);
  for (const p of path) await page.touch('touchMove', ...p);
  await page.waitForTimeout(60);
  if (!end) return true; // still holding it
  await page.touch(end);
  await page.waitForTimeout(180);
  return true;
}

async function dressed() {
  const me = await open('Ann');
  await me.click('text=Host a game');
  await me.waitForFunction(() => window.__mdStore.getState().lobby);
  const code = await me.evaluate(() => window.__mdStore.getState().lobby.roomId);
  for (const n of ['Ben', 'Cat']) { const p = await open(n); await p.fill('#code-input', code); await p.click('.join-row button'); }
  await me.click('button:not([disabled]):has-text("Start Game")');
  await me.waitForSelector('.scene3d');
  await me.waitForTimeout(3000);
  await me.evaluate(() => { window.__sent = []; const real = WebSocket.prototype.send; WebSocket.prototype.send = function send(t) { if (t === 'ping') real.call(this, t); /* or the line looks dead */ else if (!t.includes('"reconnect"')) window.__sent.push(JSON.parse(t)); }; });

  // hand: a test on the card. sets: [colour, how many, house?] for me and for Ben.
  const dress = (want, { mine = [['brown', 1], ['red', 1]], ben = [['green', 1], ['orange', 3]], bank = 2, pending = null } = {}) => me.evaluate(([w, m, b, nBank, pend]) => {
    const all = Array.from({ length: 106 }, (_, i) => window.__mdCardById(`c${i}`));
    const match = (c) => Object.entries(w).every(([k, v]) => JSON.stringify(c[k]) === JSON.stringify(v));
    const card = all.find(match);
    const used = new Set([card.id]);
    const take = (test) => { const c = all.find((x) => !used.has(x.id) && test(x)); used.add(c.id); return c.id; };
    const sets = (list) => list.map(([color, n, house]) => ({ color, cards: Array.from({ length: n }, () => take((c) => c.kind === 'property' && c.colors !== 'any' && c.colors[0] === color)), house: house ? take((c) => c.action === 'house') : null, hotel: null }));
    const s = window.__mdStore.getState();
    const view = structuredClone(s.view);
    const [ann, two, three] = ['Ann', 'Ben', 'Cat'].map((n) => view.players.find((p) => p.name === n));
    const cash = () => take((c) => c.kind === 'money');
    ann.sets = sets(m); ann.bank = Array.from({ length: nBank }, cash);
    two.sets = sets(b); two.bank = [cash()]; three.sets = []; three.bank = [cash()];
    ann.hand = [cash(), cash(), card.id, cash(), cash()];
    Object.assign(view, { turn: pend ? two.id : ann.id, playsLeft: 3, events: [], turnNo: view.turnNo + 1, pending: pend && { type: 'debtCollector', actor: two.id, amount: pend, targets: { [ann.id]: { status: 'waiting', jsnCount: 0 } } } });
    window.__sent.length = 0;
    window.__mdStore.setState({ view, targeting: null, handOrder: ann.hand });
    return { id: card.id, ben: two.id, cat: three.id };
  }, [want, mine, ben, bank, pending]).then(async (r) => { await me.waitForTimeout(450); return r; });
  const sent = () => me.evaluate(() => window.__sent.at(-1) || null);
  const kind = () => me.evaluate(() => window.__mdStore.getState().targeting?.kind || null);
  const mySet = (color) => centre(me.locator(`.seat-zone.mine .felt-stack[data-color="${color}"]`));
  const plate = (pid) => centre(me.locator(`.fs-plate[data-pid="${pid}"]`));
  const same = (m, want) => !!m && Object.entries(want).every(([k, v]) => m[k] === v);
  const expect = async (name, want) => { const m = await sent(); check(name, same(m, want), JSON.stringify({ sent: m, asking: await kind() })); };

  let d = await dress({ kind: 'rent', colors: ['red', 'yellow'] });
  await drag(me, d.id, await mySet('red'));
  await expect('two-colour Rent dropped on a set charges that set', { type: 'rent', color: 'red' });

  d = await dress({ kind: 'rent', colors: 'any' });
  await drag(me, d.id, await mySet('brown'));
  check('wild Rent dropped on a set only asks who pays', await kind() === 'rentPlayer', await kind());
  await me.touchscreen.tap(...await plate(d.cat));
  await me.waitForTimeout(150);
  await expect('and charges them', { type: 'rent', color: 'brown', targetId: d.cat });

  d = await dress({ kind: 'rent', colors: 'any' }, { mine: [['red', 2]] });
  await drag(me, d.id, await plate(d.ben));
  await expect('wild Rent dropped on a player charges them', { type: 'rent', color: 'red', targetId: d.ben });

  d = await dress({ kind: 'rent', colors: ['red', 'yellow'] });
  await drag(me, d.id, await centre(me.locator('.center-piles')));
  await expect('Rent dropped on the board with one set to charge just charges it', { type: 'rent', color: 'red' });

  d = await dress({ kind: 'property', colors: 'any' });
  await drag(me, d.id, await mySet('brown'));
  await expect('a wild property dropped on a set joins it', { type: 'property', color: 'brown' });

  d = await dress({ kind: 'property', wild: false });
  await drag(me, d.id, await centre(me.locator('.center-piles')));
  await expect('a plain property can land anywhere on the board', { type: 'property' });

  d = await dress({ action: 'house' }, { mine: [['red', 3], ['brown', 2]] });
  await drag(me, d.id, await mySet('brown'));
  await expect('a building dropped on a full set goes there', { type: 'house', stackIndex: 1 });

  const full = { mine: [['red', 3], ['railroad', 4], ['green', 1]] };
  d = await dress({ action: 'house' }, full);
  await drag(me, d.id, await mySet('railroad'), null);
  const why = await me.evaluate(() => [document.querySelector('.drag-tag.on')?.textContent, [...document.querySelectorAll('.felt-no')].map((e) => `${e.parentElement.dataset.color}: ${e.textContent}`).join(', ')]);
  check('sets that take no building say why while it is held', /can’t have buildings/.test(why[0]) && why[1] === 'railroad: No buildings, green: Not finished', JSON.stringify(why));
  await me.screenshot({ path: `${OUT}/play-refused.png` });
  await me.touch('touchEnd');
  await me.waitForTimeout(150);
  check('and letting go there builds nowhere else', !(await sent()), JSON.stringify(await sent()));

  // The whole of a set catches a card, right down to its bottom edge.
  for (const [card, color, want] of [[{ action: 'house' }, 'red', { type: 'house', stackIndex: 0 }], [{ kind: 'property', colors: 'any' }, 'railroad', { type: 'property', color: 'railroad' }], [{ kind: 'rent', colors: 'any' }, 'red', null]]) {
    d = await dress(card, full);
    const box = await me.evaluate((c) => { const r = [...document.querySelectorAll(`.seat-zone.mine .felt-stack[data-color=${c}] .c3`)].map((e) => e.getBoundingClientRect()); return [r[0].left + r[0].width / 2, Math.max(...r.map((x) => x.bottom)) - 4]; }, color);
    await drag(me, d.id, box);
    if (want) await expect(`the bottom of the ${color} set catches a ${want.type}`, want);
    else check('the bottom of a set catches rent', await kind() === 'rentPlayer', await kind());
  }
  d = await dress({ action: 'dealBreaker' });
  await drag(me, d.id, await me.evaluate(() => { const r = [...document.querySelectorAll('.felt-stack[data-color=orange] .c3')].at(-1).getBoundingClientRect(); return [r.left + r.width / 2, r.bottom - 4]; }));
  await expect('the bottom of their set can be taken by', { type: 'dealBreaker', stackIndex: 1 });
  d = await dress({ action: 'slyDeal' }, { ben: [['yellow', 2]] });
  const [last, at] = await me.evaluate(() => { const e = [...document.querySelectorAll('.felt-stack[data-color=yellow] .c3')].at(-1), r = e.getBoundingClientRect(); return [e.dataset.cardId, [r.left + r.width / 2, r.top + r.height / 2]]; });
  await drag(me, d.id, at);
  await expect('a theft takes the card you can see, not the one under it', { type: 'slyDeal', targetCardId: last });

  d = await dress({ action: 'slyDeal' });
  await drag(me, d.id, await centre(me.locator(`.c3[data-drop=card][data-pid="${d.ben}"]`)));
  await expect('a theft dropped on a card takes it', { type: 'slyDeal', targetId: d.ben });

  d = await dress({ action: 'dealBreaker' });
  await drag(me, d.id, await centre(me.locator(`.felt-stack[data-pid="${d.ben}"][data-color=orange]`)));
  await expect('taking a set works by dropping on it', { type: 'dealBreaker', targetId: d.ben, stackIndex: 1 });

  d = await dress({ action: 'debtCollector' });
  await drag(me, d.id, await plate(d.cat));
  await expect('a debt dropped on a player lands on them', { type: 'debtCollector', targetId: d.cat });

  d = await dress({ action: 'forcedDeal' });
  await drag(me, d.id, await centre(me.locator(`.c3[data-drop=card][data-pid="${d.ben}"]`)));
  check('a trade dropped on their card asks for yours', await kind() === 'forcedMine', await kind());

  d = await dress({ action: 'passGo' });
  await drag(me, d.id, await centre(me.locator('.seat-zone.mine .bank-zone')));
  check('banking an action card asks first', await kind() === 'bankConfirm' && !(await sent()), JSON.stringify([await kind(), await sent()]));
  await me.click('.action-bar >> text=/^Bank/');
  await expect('and then banks it', { type: 'bank', cardId: d.id });

  d = await dress({ kind: 'money' });
  await drag(me, d.id, await centre(me.locator('.seat-zone.mine .bank-zone')));
  await expect('money goes straight in', { type: 'bank', cardId: d.id });

  // A two-colour card turns to the colour it is held over, and asks properly when let go elsewhere.
  const two = { mine: [['pink', 1], ['orange', 1]], ben: [['green', 1]] };
  d = await dress({ kind: 'property', colors: ['pink', 'orange'] }, two);
  await drag(me, d.id, await mySet('orange'), null);
  const held = await me.evaluate(() => [document.querySelector('.drag-clone svg')?.style.transform, document.querySelector('.drag-tag.on')?.textContent]);
  check('a two-colour card turns over its second colour and says so', held[0] === 'rotate(180deg)' && /2\/3/.test(held[1] || ''), JSON.stringify(held));
  await me.touch('touchEnd');
  await me.waitForTimeout(150);
  await expect('and joins that set', { type: 'property', color: 'orange' });
  d = await dress({ kind: 'property', colors: ['pink', 'orange'] }, two);
  await drag(me, d.id, await centre(me.locator('.center-piles')));
  check('let go elsewhere, it offers its two colours', await me.locator('.pick-tile').count() === 2);
  await me.touchscreen.tap(...await centre(me.locator('.pick-tile[data-color=orange]')));
  await me.waitForTimeout(500);
  await expect('one tap settles it', { type: 'property', color: 'orange' });
  d = await dress({ kind: 'property', colors: 'any' });
  await drag(me, d.id, await centre(me.locator('.center-piles')));
  const tiles = await me.locator('.pick-tile').evaluateAll((els) => els.map((e) => e.getBoundingClientRect()).filter((r) => r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.width > 44 && r.height > 44).length);
  check('all ten colours are on screen and big enough to tap', tiles === 10, tiles);
  const mine = await mySet('red'), panel = await me.locator('.pick-panel').boundingBox();
  check('your own sets stay in view under it', mine[1] > panel.y + panel.height, JSON.stringify([mine, panel]));

  d = await dress({ action: 'dealBreaker' }, { ben: [['green', 1]] });
  await me.touchscreen.tap(...await centre(me.locator(`.hand-slot [data-card-id="${d.id}"]`)));
  await me.waitForTimeout(250);
  await me.click('.action-bar >> text=/^Bank/');
  await me.waitForTimeout(250);
  await me.click('.action-bar >> text=/^Bank/');
  await expect('and can be banked with a tap', { type: 'bank', cardId: d.id });

  d = await dress({ action: 'dealBreaker' }, { ben: [['green', 1]] });
  await drag(me, d.id, await centre(me.locator('.center-piles')));
  check('a card with nothing to aim at says so', await kind() === 'blocked', await kind());
  await me.screenshot({ path: `${OUT}/play-blocked.png` });

  d = await dress({ action: 'passGo' });
  await drag(me, d.id, await centre(me.locator('.center-piles')), 'touchCancel');
  check('an interrupted drag plays nothing', !(await sent()) && await me.locator('.drag-clone').count() === 0, JSON.stringify(await sent()));

  // Every card on the table must be the thing a finger on it touches.
  await dress({ action: 'slyDeal' }, { mine: [['red', 3, true], ['brown', 2], ['green', 2]], ben: [['orange', 3], ['yellow', 2], ['pink', 1]] });
  const missed = await me.evaluate(() => [...document.querySelectorAll('.seat-zone .felt-stack')].flatMap((stack) => {
    const r = [...stack.querySelectorAll('.c3')].at(-1).getBoundingClientRect();
    return [[0.5, 0.5], [0.15, 0.2], [0.85, 0.8], [0.5, 0.92]].map(([fx, fy]) => document.elementFromPoint(r.left + r.width * fx, r.top + r.height * fy)).filter((e) => !stack.contains(e)).map((e) => `${stack.dataset.color}: ${e?.className}`);
  }));
  check('a finger on a card touches that card', !missed.length, missed.join(', '));

  // Held over a set, the table shows what the card can go on.
  d = await dress({ kind: 'rent', colors: 'any' });
  const from = await centre(me.locator(`.hand-slot [data-card-id="${d.id}"]`)), to = await mySet('red');
  await me.touch('touchStart', ...from); await me.touch('touchMove', from[0], from[1] - 40); await me.touch('touchMove', ...to);
  await me.waitForTimeout(150);
  check('sets light up while the card is held', await me.locator('.seat-zone.mine .felt-stack.targetable').count() === 2 && await me.locator('.felt-stack.drop-hot[data-color=red]').count() === 1);
  await me.screenshot({ path: `${OUT}/play-hold.png` });
  await me.touch('touchCancel');

  // Too many cards and no plays left: the prompt must come back however it was lost.
  await dress({ action: 'passGo' });
  await me.evaluate(() => {
    const s = window.__mdStore.getState(), view = structuredClone(s.view), ann = view.players.find((p) => p.id === view.you);
    const used = new Set(view.players.flatMap((p) => [...(p.hand || []), ...p.bank, ...p.sets.flatMap((x) => x.cards)]));
    for (let i = 0; ann.hand.length < 9; i++) if (!used.has(`c${i}`)) ann.hand.push(`c${i}`);
    view.playsLeft = 0;
    window.__mdStore.setState({ view });
  });
  await me.waitForTimeout(200);
  await me.evaluate(() => window.__mdStore.setState({ targeting: null }));
  await me.waitForTimeout(200);
  check('the discard prompt cannot be lost', await kind() === 'discard', await kind());

  await dress({ action: 'passGo' }, { mine: [['red', 3], ['brown', 2], ['green', 2]], bank: 5, pending: 5 });
  await me.waitForSelector('.pay-card');
  await me.waitForTimeout(500);
  const tray = await me.evaluate(() => {
    const row = document.querySelector('.pay-row');
    const cards = [...row.querySelectorAll('.pay-card .card')].map((c) => c.getBoundingClientRect());
    const last = [...row.children].at(-1).getBoundingClientRect();
    return { widths: [...new Set(cards.map((r) => Math.round(r.width)))], ratio: cards[0].height / cards[0].width, gaps: cards.slice(1).map((r, i) => Math.round(r.left - cards[i].right)), spare: Math.round(row.scrollWidth - (last.right - row.getBoundingClientRect().left + row.scrollLeft)), scrolls: row.scrollWidth > row.clientWidth };
  });
  check('the pay tray: every card its own width, no holes, nothing after the last', tray.widths.length === 1 && Math.abs(tray.ratio - 1.4) < 0.05 && Math.max(...tray.gaps) < 32 && tray.spare < 12 && tray.scrolls, JSON.stringify(tray));
  const picked = () => me.evaluate(() => window.__mdStore.getState().targeting.selected);
  const paid = async () => me.evaluate((ids) => ids.reduce((t, id) => t + window.__mdCardById(id).value, 0), await picked());
  check('the tray opens with enough already picked', await paid() >= 5, JSON.stringify(await picked()));
  const other = await me.evaluate(() => [...document.querySelectorAll('.pay-card')].findIndex((e) => !e.classList.contains('sel')));
  await me.locator('.pay-card').nth(other).scrollIntoViewIfNeeded();
  await me.touchscreen.tap(...await centre(me.locator('.pay-card').nth(other)));
  await me.waitForTimeout(150);
  check('tapping another card swaps it in', await me.locator('.pay-card').nth(other).evaluate((e) => e.classList.contains('sel')) && await paid() >= 5);
  await me.screenshot({ path: `${OUT}/play-pay.png` });
  await me.context().close();
}

// A real game, all by finger, answering whatever comes up. Fails if it ever gets stuck.
async function real() {
  const me = await open('Zoe');
  await me.click('text=Code only');
  await me.click('text=Host a game');
  await me.waitForFunction(() => window.__mdStore.getState().lobby);
  const code = await me.evaluate(() => window.__mdStore.getState().lobby.roomId);
  const bot = spawn(process.execPath, ['scripts/bot.mjs', code, '1'], { env: { ...process.env, BOT_PACE: '60', MD_WS: URL.replace('http', 'ws') + '/ws' }, stdio: 'ignore' });
  try {
    await me.click('button:not([disabled]):has-text("Start Game")');
    await me.waitForSelector('.scene3d');
    await me.waitForTimeout(2600);
    const seen = new Set();
    const state = () => me.evaluate(() => {
      const { view: v, targeting: t } = window.__mdStore.getState();
      const p = v.players.find((x) => x.id === v.you);
      return { key: JSON.stringify([v.turnNo, v.playsLeft, v.pending, p.hand, p.sets, v.phase]), over: v.phase === 'over', turnNo: v.turnNo, my: v.turn === v.you, plays: v.playsLeft, pending: !!v.pending, hand: p.hand, t: t?.kind || null };
    });
    const tap = async (sel) => { const l = me.locator(sel).first(); if (!(await l.count())) return false; await l.tap({ timeout: 700, force: true }).catch(() => {}); await me.waitForTimeout(110); return true; };
    const until = Date.now() + 42000;
    let turns = 0, last = null, still = 0, tried = 0;
    while (Date.now() < until) {
      const s = await state();
      if (s.over) break;
      if (s.key + s.t === last) { if (++still > 45) { check('a real game never gets stuck', false, JSON.stringify(s)); await me.screenshot({ path: `${OUT}/play-stuck.png` });
        console.log(JSON.stringify(await me.evaluate(() => { const t = document.querySelector('.targetable'); const r = t?.getBoundingClientRect(); const at = r && document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
          return { first: t?.className, on: at && `${at.tagName}.${at.className?.baseVal ?? at.className} in ${at.closest('[class]')?.parentElement?.className}`, loose: [...document.body.children].map((e) => e.className || e.tagName), anims: document.getAnimations().slice(0, 12).map((a) => [a.playState, a.effect?.target?.className?.baseVal ?? a.effect?.target?.className, Math.round(a.currentTime)]) }; })));
        return; } } else still = 0;
      last = s.key + s.t;
      if (s.t) seen.add(s.t);
      if (s.t === 'pay') { if (!(await tap('.action-bar button.fixed:not([disabled])'))) for (const el of await me.locator('.pay-card:not(.sel):not(.disabled) .card').all()) { await el.tap({ timeout: 700 }).catch(() => {}); break; } continue; }
      if (s.t === 'discard') { if (!(await tap('.action-bar button.fixed:not([disabled])'))) await tap('.hand-slot:not(.selected) .card'); continue; }
      if (s.t === 'propColor') { await tap('.chip-btn'); continue; }
      if (s.t === 'rentConfirm') { await tap('.action-bar >> text=Charge rent'); continue; }
      if (s.t === 'blocked' || s.t === 'bankConfirm') { await tap('.action-bar >> text=/^Bank/'); continue; }
      if (s.t) { if (!(await tap('.felt-stack.targetable .c3, .c3.targetable, .fs-plate.targetable'))) await tap('.action-bar >> text=Cancel'); continue; }
      if (s.pending && await tap('.action-bar >> text=/^(Allow it|Back down)/')) continue;
      if (!s.my || s.pending) { await me.waitForTimeout(150); continue; }
      if (s.turnNo !== turns) { turns = s.turnNo; tried = 0; }
      if (s.plays > 0 && tried < s.hand.length && tried < 5) {
        const id = s.hand[tried++];
        const to = await centre(me.locator('.center-piles'));
        await drag(me, id, to);
        await me.waitForTimeout(120);
        continue;
      }
      if (/Confirm|End/.test(await me.locator('.end-turn').innerText({ timeout: 500 }).catch(() => ''))) await tap('.end-turn:not([disabled])');
    }
    const end = await state();
    check(`a real game never gets stuck (turn ${end.turnNo}${end.over ? ', finished' : ''}; choices met: ${[...seen].join(', ')})`, end.turnNo > 6 || end.over, JSON.stringify(end));
  } finally { bot.kill(); }
}
await Promise.all([dressed(), real()]);
await browser.close();
console.log(failed ? `${failed} CHECK(S) FAILED` : 'PHONE PLAY CHECKS PASSED');
process.exit(failed ? 1 : 0);
