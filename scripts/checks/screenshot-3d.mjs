// Dev tool: drives a real browser plus two WebSocket bots through a game and screenshots the
// interesting states (home, lobby, table, targeting, pay tray, card viewer, phone, seat styles, faces).
// Usage: node scripts/checks/screenshot-3d.mjs http://localhost:3400 <outDir>
import { chromePath } from '../lib/chrome.mjs';
import { enter } from '../lib/enter.mjs';
import { chromium } from 'playwright-core';
import WebSocket from 'ws';

const URL = process.argv[2] || process.env.MD_URL || 'http://localhost:3400';
const out = process.argv[3] || '.';
const WS = URL.replace(/^http/, 'ws') + '/ws';
const { cardById } = await import('../shared/cards.js');

function bot(name) {
  const ws = new WebSocket(WS);
  const b = { ws, name, pid: null, view: null };
  ws.on('message', (raw) => {
    const m = JSON.parse(raw.toString());
    if (m.type === 'joined') b.pid = m.pid;
    if (m.type === 'view') b.view = m.view;
    if (m.type === 'error') console.log(`[${name} error]`, m.msg);
  });
  // Resolve immediately if the socket is already open: Bun connects fast enough that a
  // listener attached a tick later can miss the event entirely.
  b.open = () => (ws.readyState === ws.OPEN ? Promise.resolve() : new Promise((r) => ws.on('open', r)));
  b.send = (m) => ws.send(JSON.stringify(m));
  b.until = (pred, ms = 4000) => new Promise((res, rej) => {
    const t0 = Date.now();
    const iv = setInterval(() => {
      if (pred(b)) { clearInterval(iv); res(); }
      else if (Date.now() - t0 > ms) { clearInterval(iv); rej(new Error(name + ' timeout')); }
    }, 25);
  });
  b.me = () => b.view.players.find((p) => p.id === b.pid);
  return b;
}

// Bots answer anything played at them so the game never stalls.
function autoRespond(b) {
  setInterval(() => {
    const v = b.view;
    if (!v || !v.pending) return;
    const t = v.pending.targets[b.pid];
    if (!t || t.status === 'done' || t.jsnCount % 2 !== 0) return;
    if (['rent', 'birthday', 'debtCollector'].includes(v.pending.type)) {
      const payable = [...b.me().bank, ...b.me().sets.flatMap((s) => s.cards)].filter((id) => cardById(id).value > 0);
      const picked = [];
      let total = 0;
      for (const id of payable) { if (total >= v.pending.amount) break; picked.push(id); total += cardById(id).value; }
      b.send({ type: 'respond', action: 'pay', cardIds: picked });
    } else {
      b.send({ type: 'respond', action: 'accept' });
    }
  }, 250);
}

async function botTurn(b, { prefer } = {}) {
  await b.until((x) => x.view && x.view.turn === x.pid && !x.view.pending);
  for (let i = 0; i < 3; i++) {
    const hand = b.me().hand;
    const before = b.view;
    const special = prefer && hand.find((id) => cardById(id).action === prefer);
    const prop = hand.find((id) => { const c = cardById(id); return c.kind === 'property' && Array.isArray(c.colors) && c.colors.length === 1; });
    const money = hand.find((id) => cardById(id).kind === 'money');
    if (special) b.send({ type: special === 'birthday' ? 'birthday' : special, cardId: special });
    else if (prop) b.send({ type: 'property', cardId: prop, color: cardById(prop).colors[0] });
    else if (money) b.send({ type: 'bank', cardId: money });
    else break;
    try { await b.until((x) => x.view !== before, 2500); } catch { break; }
    if (b.view.pending) return; // leave the pending action for the humans/bots to answer
  }
  while (b.me().hand.length > 7) {
    const before = b.view;
    b.send({ type: 'discard', cardIds: b.me().hand.slice(0, b.me().hand.length - 7) });
    await b.until((x) => x.view !== before);
  }
  const before = b.view;
  b.send({ type: 'endTurn' });
  await b.until((x) => x.view !== before);
}

const browser = await chromium.launch({ executablePath: chromePath(), headless: true });
const ctx = await browser.newContext({ viewport: { width: 1360, height: 900 } });
const page = await ctx.newPage();
page.on('pageerror', (e) => console.log('[pageerror]', e.message));
page.on('console', (m) => { if (m.type() === 'error') console.log('[console.error]', m.text().slice(0, 160)); });

await page.goto(URL, { waitUntil: 'networkidle' });
await enter(page, 'Alice');
await page.waitForTimeout(250);
await page.screenshot({ path: `${out}/01-home.png` });
console.log('01-home');

await page.click('text=Host a game');
await page.waitForSelector('.code-tile');
const code = (await page.locator('.code-tile').allTextContents()).join('');
console.log('room', code);

const bob = bot('Bob'); const carol = bot('Carol');
await bob.open(); await carol.open();
bob.send({ type: 'joinRoom', roomId: code, name: 'Bob' });
carol.send({ type: 'joinRoom', roomId: code, name: 'Carol' });
await bob.until((b) => b.pid); await carol.until((b) => b.pid);
autoRespond(bob); autoRespond(carol);
await page.waitForTimeout(400);
await page.screenshot({ path: `${out}/02-lobby.png` });
console.log('02-lobby');

await page.click('text=Start Game');
await page.waitForTimeout(1200);
await page.screenshot({ path: `${out}/03-table-start.png` });
console.log('03-table-start');

// Alice plays: drag the first property card onto the table, then tap-play the rest.
async function handInfo() {
  return page.evaluate(() => [...document.querySelectorAll('.hand-slot')].map((el) => ({
    id: el.querySelector('[data-card-id]')?.dataset.cardId,
    cls: el.querySelector('[data-card-id]')?.className,
    box: el.getBoundingClientRect().toJSON(),
  })));
}

let hand = await handInfo();
const propSlot = hand.find((h) => /\bproperty\b/.test(h.cls || ''));
if (propSlot) {
  const zone = await page.locator('.seat-zone.mine .props-zone').boundingBox();
  await page.mouse.move(propSlot.box.x + propSlot.box.width / 2, propSlot.box.y + 40);
  await page.mouse.down();
  await page.mouse.move(propSlot.box.x + propSlot.box.width / 2, propSlot.box.y - 60, { steps: 6 });
  await page.mouse.move(zone.x + zone.width / 2, zone.y + zone.height / 2, { steps: 12 });
  await page.screenshot({ path: `${out}/04-dragging.png` });
  await page.mouse.up();
  await page.waitForTimeout(700);
  console.log('04-dragging (drag & drop onto the table)');
  // A dual-colour wild asks which colour, right there on the table.
  if (await page.locator('.ab-chips .chip-btn').first().isVisible().catch(() => false)) {
    await page.screenshot({ path: `${out}/04b-colour-choice.png` });
    await page.locator('.ab-chips .chip-btn').first().click();
    await page.waitForTimeout(800);
  }
}
await page.screenshot({ path: `${out}/05-after-drop.png` });

// A wild property should ask for a colour on the table.
hand = await handInfo();
const wild = hand.find((h) => h.id && (() => { const c = cardByIdSafe(h.id); return c && c.kind === 'property' && c.wild; })());
function cardByIdSafe(id) { try { return cardById(id); } catch { return null; } }
if (wild) {
  await page.mouse.click(wild.box.x + wild.box.width / 2, wild.box.y + wild.box.height * 0.55);
  await page.waitForTimeout(600);
  await page.screenshot({ path: `${out}/06-wild-targeting.png` });
  console.log('06-wild-targeting');
  await page.locator('.ab-chips .chip-btn').first().click().catch(() => {});
  await page.waitForTimeout(800);
}
// Tap-play one more card so the table has something of mine on it.
hand = await handInfo();
if (hand[0]) {
  await page.mouse.click(hand[0].box.x + hand[0].box.width / 2, hand[0].box.y + hand[0].box.height * 0.55);
  await page.waitForTimeout(700);
  if (await page.locator('.ab-chips .chip-btn').first().isVisible().catch(() => false)) {
    await page.locator('.ab-chips .chip-btn').first().click();
    await page.waitForTimeout(700);
  }
}

// Long-press style inspect via the eye button.
hand = await handInfo();
if (hand[0]) {
  await page.mouse.move(hand[0].box.x + hand[0].box.width / 2, hand[0].box.y + 60);
  await page.waitForTimeout(300);
  await page.locator('.hand-slot .eye-btn').first().click({ force: true });
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${out}/07-card-viewer.png` });
  console.log('07-card-viewer');
  await page.locator('.card-viewer').click({ position: { x: 10, y: 10 } });
  await page.waitForTimeout(300);
}

// Finish Alice's turn (double press) and let the bots play.
console.log('state before end turn:', JSON.stringify({
  bar: (await page.locator('.action-bar').textContent()).trim().slice(0, 90),
  pending: bob.view?.pending ? { type: bob.view.pending.type, targets: bob.view.pending.targets } : null,
  aliceHand: bob.view?.players.find((p) => p.name === 'Alice')?.handCount,
  turn: bob.view?.players.find((p) => p.id === bob.view.turn)?.name,
  plays: bob.view?.playsLeft,
}));
if (await page.locator('button:has-text("End turn")').isEnabled().catch(() => false)) {
  await page.locator('button:has-text("End turn")').click();
  await page.waitForTimeout(200);
  await page.screenshot({ path: `${out}/08-end-armed.png` });
  if (await page.locator('.action-bar .end-turn.armed').isVisible().catch(() => false)) {
    await page.locator('.action-bar .end-turn').click();
    console.log('08-end-armed (double-press confirm)');
  }
  await page.waitForTimeout(600);
} else {
  console.log('08 skipped — the turn auto-ended after the last play');
}

await botTurn(bob, { prefer: 'birthday' });
await page.waitForTimeout(1400);
await page.screenshot({ path: `${out}/09-pay-tray.png` });
console.log('09-pay-tray');
// Pay if the tray is open.
if (await page.locator('.pay-tray').isVisible().catch(() => false)) {
  await page.locator('.pay-card').first().click();
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${out}/10-pay-selected.png` });
  await page.locator('button:has-text("Pay $")').click().catch(() => {});
  await page.waitForTimeout(900);
  console.log('10-pay-selected');
}

try { await botTurn(carol); } catch (e) { console.log('carol turn skipped:', e.message); }
await page.waitForTimeout(1200);
await page.screenshot({ path: `${out}/11-table-full.png`, fullPage: false });
console.log('11-table-full');

// Log drawer + theme menu.
await page.locator('.ab-tools button').first().click();
await page.waitForTimeout(500);
await page.screenshot({ path: `${out}/12-log.png` });
await page.locator('.log-head button').click();
await page.locator('.menu-wrap > button').click();
await page.waitForTimeout(400);
await page.screenshot({ path: `${out}/13-menu.png` });
console.log('12-log, 13-menu');
await page.locator('.theme-grid .theme-swatch').nth(1).click();
await page.waitForTimeout(600);
await page.screenshot({ path: `${out}/14-theme.png` });
console.log('14-theme');
await page.locator('.seg button:has-text("Floating")').click();
await page.waitForTimeout(700);
await page.screenshot({ path: `${out}/15-floating-seats.png` });
console.log('15-floating-seats');
await page.locator('.seg button:has-text("Flat on table")').click();
await page.waitForTimeout(600);
await page.locator('.menu-wrap > button').click();
await page.waitForTimeout(300);

// Phone.
const mctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
const m = await mctx.newPage();
m.on('pageerror', (e) => console.log('[mobile pageerror]', e.message));
const token = await page.evaluate(() => localStorage.getItem('md-token'));
await m.goto(URL, { waitUntil: 'networkidle' });
await m.evaluate((t) => localStorage.setItem('md-token', t), token);
await m.reload({ waitUntil: 'networkidle' });
await m.waitForTimeout(1400);
await m.screenshot({ path: `${out}/16-mobile.png` });
console.log('16-mobile');
await m.goto(URL + '/#/faces', { waitUntil: 'networkidle' });

await page.goto(URL + '/#/faces', { waitUntil: 'networkidle' });
await page.waitForTimeout(700);
await page.evaluate(() => document.querySelector('[data-card-id="c95"]')?.scrollIntoView({ block: 'start' }));
await page.waitForTimeout(400);
await page.screenshot({ path: `${out}/17-wildcards.png` });
console.log('17-wildcards');

await browser.close();
bob.ws.close(); carol.ws.close();
process.exit(0);
