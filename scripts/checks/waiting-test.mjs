// What people see while something is on its way: slow and missing decks, moves on a slow line, a line
// that drops, and a page whose code never arrives. Parts by argument: boot, decks, line.
import { chromium } from 'playwright-core';
import { chromePath } from '../lib/chrome.mjs';
import { enter } from '../lib/enter.mjs';

const URL = process.env.MD_URL || 'http://localhost:3400';
const OUT = process.env.OUT || '.check-output';
const browser = await chromium.launch({ executablePath: chromePath() });
const check = (what, ok, more = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}${ok ? '' : ` ${more}`}`); if (!ok) process.exitCode = 1; };
const sleep = (ms) => new Promise((r) => { setTimeout(r, ms); });
// The service worker is kept out, so that every request can be held up here.
async function open(prepare, size = { width: 390, height: 780 }) {
  const c = await browser.newContext({ viewport: size, deviceScaleFactor: 2, serviceWorkers: 'block' });
  c.setDefaultTimeout(9000);
  const p = await c.newPage();
  p.on('pageerror', (e) => check('no page errors', false, e.message));
  await prepare?.(p);
  await p.goto(URL, { waitUntil: 'commit' });
  return p;
}
const store = (p, fn, arg) => p.evaluate(`(${fn})(window.__mdStore.getState(), ${JSON.stringify(arg ?? null)})`);
const shot = (p, name) => p.screenshot({ path: `${OUT}/wait-${name}.png` });

async function boot() {
  let let_go;
  const held = new Promise((r) => { let_go = r; });
  const p = await open((page) => page.route(/index-.*\.js/, async (r) => { await held; await r.continue(); }));
  await p.waitForSelector('#boot i');
  await sleep(700);
  await shot(p, 'boot');
  check('something is on screen while the game downloads', await p.locator('#boot').isVisible());
  let_go();
  await p.waitForSelector('#name-input');
  check('and makes way for it', await p.locator('#boot').count() === 0);
  const q = await open((page) => page.route(/index-.*\.js/, (r) => r.abort()));
  await q.waitForSelector('#boot.stuck button');
  check('a failed download offers another try', /did not download/.test(await q.innerText('#boot')));
}

async function decks() {
  const p = await open((page) => page.route(/assets\/deck-/, async (r) => { await sleep(1200); await r.continue(); }));
  await enter(p, 'Ann');
  await p.click('[data-tab=decks]');
  await p.waitForSelector('[data-deck=space] .deck-mark');
  await p.click('[data-deck=space]');
  await p.waitForSelector('[data-deck=space] .deck-mark .spinner');
  await shot(p, 'deck');
  check('a deck being fetched spins on its box', true);
  await p.waitForFunction(() => window.__mdStore.getState().packId === 'space');
  check('then it is yours, and the mark goes', await p.locator('[data-deck=space] .deck-mark').count() === 0);

  const all = await open();
  await enter(all, 'Bob');
  await all.click('[data-tab=decks]');
  await all.waitForFunction(() => !document.querySelector('.deck-mark') && !document.querySelector('.deck-progress'), null, { timeout: 15000 });
  check('left alone, every deck downloads by itself', true);

  let down = true;
  const bad = await open((page) => page.route(/assets\/deck-/, (r) => (down ? r.abort() : r.continue())));
  await enter(bad, 'Cat');
  await bad.click('.pack-now');
  await bad.click('.shelf [data-deck=ocean]');
  await bad.click('text=Use this deck');
  await bad.waitForSelector('[data-deck=ocean] .deck-mark.failed', { timeout: 8000 });
  await bad.waitForSelector('.shelf .btn.block:not([disabled])');
  await shot(bad, 'deck-failed');
  check('a deck that will not download says so and stays on offer', await bad.locator('.shelf').count() === 1 && await store(bad, (s) => s.packId) === 'lantern-row');
  down = false;
  await bad.click('text=Use this deck');
  await bad.waitForSelector('.shelf', { state: 'detached' });
  check('and trying again works', await store(bad, (s) => s.packId) === 'ocean');

  // A guest whose line can't fetch the table's deck still gets to play.
  await bad.click('text=Code only'); await bad.click('text=Host a game');
  await bad.waitForFunction(() => window.__mdStore.getState().lobby);
  let missing = true;
  const guest = await open((page) => page.route(/assets\/deck-ocean/, async (r) => { if (missing) { await sleep(500); await r.abort(); } else await r.continue(); }));
  await enter(guest, 'Dan');
  await guest.fill('#code-input', await store(bad, (s) => s.lobby.roomId));
  await guest.click('.join-row button');
  await guest.waitForSelector('.busy-pill');
  await sleep(600);
  await shot(guest, 'table-deck');
  check('the table’s deck is named while it downloads', /Blue Deep/.test(await guest.innerText('.busy-pill')));
  await guest.waitForFunction(() => window.__mdStore.getState().lobby, null, { timeout: 12000 });
  check('without it you are let in with another deck', await store(guest, (s) => s.packId) === 'lantern-row');
  missing = false;
  await bad.click('button:not([disabled]):has-text("Start Game")');
  await guest.waitForSelector('.scene3d');
  await guest.waitForFunction(() => window.__mdStore.getState().packId === 'ocean', null, { timeout: 8000 });
  check('and it takes its place when it does arrive', true);
}

async function line() {
  let lag = 0, cut = false, sockets = [], lost = 0;
  const slow = (page) => page.routeWebSocket(/\/ws/, (ws) => {
    if (cut) { ws.close(); return; }
    const server = ws.connectToServer();
    sockets.push(ws);
    ws.onMessage((m) => { if (cut) { lost++; return; } setTimeout(() => server.send(m), lag); });
    server.onMessage((m) => { if (!cut) ws.send(m); });
  });
  const ann = await open(slow, { width: 1200, height: 800 }), ben = await open();
  await enter(ann, 'Ann'); await enter(ben, 'Ben');
  await ann.click('text=Code only');
  lag = 900;
  await ann.click('text=Host a game');
  await ann.waitForSelector('.play-side .btn.big[disabled] .spinner');
  await shot(ann, 'host');
  check('Host a game spins until there is a room', true);
  await ann.waitForFunction(() => window.__mdStore.getState().lobby);
  lag = 0;
  await ben.fill('#code-input', await store(ann, (s) => s.lobby.roomId));
  await ben.click('.join-row button');
  await ann.click('button:not([disabled]):has-text("Start Game")');
  await ann.waitForSelector('.scene3d');
  await sleep(3200);

  lag = 3600;
  // Money, or a property of one colour: both play with two taps. Put last, where nothing covers it.
  const id = await store(ann, (s) => {
    const hand = s.view.players.find((p) => p.id === s.view.you).hand;
    const pick = hand.find((c) => { const k = window.__mdCardById(c); return k.kind === 'money' || (k.kind === 'property' && k.colors?.length === 1); });
    if (pick) s.setHandOrder([...hand.filter((c) => c !== pick), pick]);
    return pick || null;
  });
  const plays = await store(ann, (s) => s.view.playsLeft);
  const tapTwice = async () => { await ann.click(`.hand-slot [data-card-id="${id}"]`); await ann.click(`.hand-slot [data-card-id="${id}"]`); };
  check('there is a card to play (if not, run it again)', !!id);
  if (id) {
    await sleep(400);
    await tapTwice();
    await ann.waitForSelector(`.hand-slot.sending [data-card-id="${id}"]`);
    check('a move on its way shows round your picture and on the card', await ann.locator('.dock-me .play-ring.sending').count() === 1);
    await ann.waitForSelector('.away-bar:has-text("Sending your move")', { timeout: 2500 });
    await shot(ann, 'move');
    check('one that takes long says so', true);
    await tapTwice();
    await ann.waitForFunction((n) => window.__mdStore.getState().view.playsLeft === n - 1, plays);
    await sleep(3900);
    check('pressing again in the meantime plays it once', await store(ann, (s) => s.view.playsLeft) === plays - 1 && await ann.locator('.toast').count() === 0, await ann.locator('.toast').allInnerTexts());
    check('and the sign goes when it lands', await ann.locator('.sending').count() === 0);
  }

  lag = 0; cut = true; for (const s of sockets) s.close(); sockets = [];
  await ann.waitForSelector('.away-bar:has-text("Reconnecting")');
  await shot(ann, 'cut');
  check('nothing can be ended while the line is down', await ann.locator('.end-turn').isDisabled());
  cut = false;
  await ann.waitForSelector('.away-bar', { state: 'detached', timeout: 6000 });
  check('and the game goes on once it is back', await ann.locator('.end-turn').isEnabled());

  // Reloading in the middle of a game says where you are going.
  lag = 1500;
  await ann.reload({ waitUntil: 'commit' });
  await ann.waitForSelector('.busy-pill:has-text("back to your game")', { timeout: 6000 });
  await sleep(500);
  await shot(ann, 'rejoin');
  await ann.waitForSelector('.scene3d', { timeout: 8000 });
  check('a reload says it is taking you back', await ann.locator('.busy-pill').count() === 0);
}

const parts = { boot, decks, line };
await Promise.all((process.argv.length > 2 ? process.argv.slice(2) : Object.keys(parts)).map((n) => parts[n]()));
await browser.close();
console.log(process.exitCode ? 'SOMETHING WAITS IN SILENCE' : 'EVERY WAIT IS SHOWN');
process.exit();
