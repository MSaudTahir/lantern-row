// The small things around a game: help, sorting your hand, whose turn it is, a dropped connection,
// leaving, coming back to a finished game, and going again. Three real players, on a computer and a phone.
import { chromium } from 'playwright-core';
import { chromePath } from '../lib/chrome.mjs';
import { decide } from '../lib/brain.mjs';
import { enter } from '../lib/enter.mjs';

const URL = process.env.MD_URL || 'http://localhost:3400';
const OUT = process.env.OUT || '.check-output';
const browser = await chromium.launch({ executablePath: chromePath() });
const check = (what, ok, more = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}${ok ? '' : ` ${more}`}`); if (!ok) process.exitCode = 1; };

async function run(size, w, h) {
  const open = async (name) => {
    const c = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: w < 700, isMobile: w < 700, deviceScaleFactor: 2 });
    const p = await c.newPage();
    p.on('pageerror', (e) => check(`${size}: no page errors`, false, e.message));
    await p.goto(URL); await enter(p, name);
    return p;
  };
  const store = (p, fn, arg) => p.evaluate(`(${fn})(window.__mdStore.getState(), ${JSON.stringify(arg ?? null)})`);
  const shot = (p, name) => p.screenshot({ path: `${OUT}/comfort-${size}-${name}.png` });
  const ann = await open('Ann');
  await ann.click('.how-btn');
  await ann.waitForSelector('.howto-sheet');
  await ann.waitForTimeout(400);
  await shot(ann, 'help');
  const cut = await ann.evaluate(() => { const r = document.querySelector('.howto-sheet').getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight && r.left >= 0 && r.right <= innerWidth; });
  check(`${size}: how to play fits the screen`, cut);
  await ann.keyboard.press('Escape');
  await ann.click('text=Code only');
  await ann.click('text=Host a game');
  await ann.waitForFunction(() => window.__mdStore.getState().lobby);
  const code = await store(ann, (s) => s.lobby.roomId);
  const ben = await open('Ben'), cat = await open('Cat');
  for (const p of [ben, cat]) { await p.fill('#code-input', code); await p.click('.join-row button'); await p.waitForFunction(() => window.__mdStore.getState().lobby); }
  await ann.click('button:not([disabled]):has-text("Start Game")');
  await ann.waitForSelector('.turn-banner', { state: 'attached', timeout: 4000 });
  check(`${size}: the table says it is your turn`, true);
  await ann.waitForTimeout(1950);
  await shot(ann, 'banner');
  await ann.waitForTimeout(1500);
  check(`${size}: no log on the table`, await ann.locator('[title="Game log"], .log-drawer').count() === 0);
  check(`${size}: the tab says so too`, (await ann.title()).startsWith('Your turn'));

  await ann.click('[title="Sort your hand"]');
  await ann.waitForTimeout(300);
  const kinds = await store(ann, (s) => s.handOrder.map((id) => window.__mdCardById(id).kind));
  const rank = kinds.map((k) => ['property', 'rent', 'action', 'money'].indexOf(k));
  check(`${size}: the hand sorts itself`, rank.every((r, i) => !i || rank[i - 1] <= r), kinds.join());

  // The turn passes to Ben, whose line then drops.
  await ann.click('.end-turn'); await ann.click('.end-turn');
  await ben.waitForSelector('.turn-token', { state: 'attached', timeout: 3000 });
  await ben.waitForTimeout(500);
  await shot(ben, 'turn');
  await ben.waitForTimeout(1500);
  const seat = await ben.evaluate(() => localStorage.getItem('md-token'));
  await ben.goto('about:blank');
  await ann.waitForSelector('.away-bar');
  check(`${size}: waiting for someone who dropped out is said`, /Ben lost connection.*Play on in \d+/s.test(await ann.locator('.away-bar').innerText()), await ann.locator('.away-bar').innerText());
  await shot(ann, 'away');
  await ann.evaluate(() => { const s = window.__mdStore.getState(); window.__mdStore.setState({ awaySince: Object.fromEntries(Object.keys(s.awaySince).map((k) => [k, Date.now() - 61000])) }); });
  await ann.click('.away-bar button:not([disabled])', { timeout: 3000 });
  await ann.waitForSelector('.modal-sheet');
  await ann.waitForTimeout(300);
  await shot(ann, 'ask');
  await ann.click('.modal-actions .ghost');
  await ben.goto(URL);
  await ben.waitForFunction(() => window.__mdStore?.getState().view);
  await ann.waitForSelector('.away-bar', { state: 'detached' });
  check(`${size}: they come back to the same seat`, seat === await ben.evaluate(() => localStorage.getItem('md-token')));

  // Ben leaves for good, then Cat does.
  const leave = async (p) => { await p.click('[title=Settings]'); await p.waitForTimeout(250); await shot(p, 'menu'); await p.click('.menu-pop >> text=Leave game'); await p.click('.modal-actions .danger'); await p.waitForSelector('.home-screen'); };
  await leave(ben);
  await cat.waitForFunction(() => window.__mdStore.getState().view.players.length === 2);
  check(`${size}: the rest play on`, await store(cat, (s) => s.view.turn === s.view.you && s.view.phase === 'playing'));
  await cat.waitForTimeout(900);
  await shot(cat, 'after-leaving');
  await ben.fill('#code-input', code); await ben.click('.join-row button');
  await ben.waitForTimeout(400);
  check(`${size}: leaving is final while it runs`, await ben.locator('.home-screen').count() === 1);
  await leave(cat);
  await ann.waitForSelector('.win-overlay', { timeout: 5000 });
  check(`${size}: the last one there wins`, /Ann wins/.test(await ann.locator('.win-overlay').innerText()));
  await ann.waitForTimeout(700);
  await shot(ann, 'win');
  await ann.reload();
  await ann.waitForSelector('.win-overlay', { timeout: 8000 });
  check(`${size}: coming back to a finished game still offers a way on`, await ann.locator('.win-next button').count() > 0);
  await ann.click('.win-next >> text=Back to the waiting room');
  await ann.waitForSelector('.lobby-screen');

  // Straight into another one with the same people.
  await ben.click('.join-row button');
  await ann.click('button:not([disabled]):has-text("Start Game")');
  await ben.waitForFunction(() => window.__mdStore.getState().view?.turnNo === 1);
  await ann.waitForTimeout(400);
  const first = await store(ann, (s) => s.view.turn);
  await ben.evaluate(() => { window.__mdStore.setState({ menuOpen: false }); });
  await leave(ben);
  await ann.waitForSelector('.win-overlay', { timeout: 5000 });
  check(`${size}: with nobody left there is no "Play again"`, await ann.locator('text=Play again').count() === 0 && !!first);
  await Promise.all([ann, ben, cat].map((p) => p.context().close()));
}
// A short game played to its end by two browsers, then another straight after it.
async function again() {
  const seat = async (name) => {
    const c = await browser.newContext({ viewport: { width: 1100, height: 760 } });
    await c.addInitScript(() => { const Real = WebSocket; window.WebSocket = class extends Real { constructor(...a) { super(...a); window.__ws = this; } }; });
    const p = await c.newPage();
    p.on('pageerror', (e) => check('again: no page errors', false, e.message));
    await p.goto(URL); await enter(p, name);
    return p;
  };
  const say = (p, msg) => p.evaluate((m) => window.__ws.send(JSON.stringify(m)), msg);
  const view = (p) => p.evaluate(() => window.__mdStore.getState().view);
  const [a, b] = [await seat('Ann'), await seat('Ben')];
  await a.click('text=Code only'); await a.click('text=Host a game');
  await a.waitForFunction(() => window.__mdStore.getState().lobby);
  await say(a, { type: 'setRules', setsToWin: 1 });
  await b.fill('#code-input', await a.evaluate(() => window.__mdStore.getState().lobby.roomId)); await b.click('.join-row button');
  await a.click('button:not([disabled]):has-text("Start Game")');
  for (const p of [a, b]) await p.waitForFunction(() => window.__mdStore.getState().view);
  for (let i = 0; i < 250 && (await view(a)).phase !== 'over'; i++) {
    for (const p of [a, b]) { const move = decide(await view(p)); if (move) { await say(p, move); break; } }
    await a.waitForTimeout(110);
  }
  check('again: a game reaches its end', (await view(a)).phase === 'over');
  await a.click('text=Play again', { timeout: 9000 });
  await b.waitForFunction(() => { const s = window.__mdStore.getState(); return s.view.phase === 'playing' && s.view.turnNo === 1; });
  await b.waitForTimeout(2600);
  const now = await b.evaluate(() => ({ over: !!document.querySelector('.win-overlay'), cards: document.querySelectorAll('.hand-slot').length, hand: window.__mdStore.getState().view.players.find((p) => p.id === window.__mdStore.getState().view.you).hand.length, turn: window.__mdStore.getState().view.turn === window.__mdStore.getState().view.you, stray: document.querySelectorAll('.flying-card').length }));
  check('again: a clean table, a new hand, and Ben starts this time', !now.over && now.cards === now.hand && now.turn && !now.stray, JSON.stringify(now));
  await Promise.all([a, b].map((p) => p.context().close()));
}

// `bun comforts-test.mjs again` runs just that part.
const only = process.argv[2];
await Promise.all([(!only || only === 'again') && again().catch((e) => check('again: finished', false, String(e).slice(0, 400))), ...[['desk', 1280, 800], ['phone', 390, 780]].filter(([n]) => !only || n === only).map((a) => run(...a).catch((e) => check(`${a[0]}: finished`, false, String(e).slice(0, 400))))]);
await browser.close();
if (!process.exitCode) console.log('THE COMFORTS WORK');
