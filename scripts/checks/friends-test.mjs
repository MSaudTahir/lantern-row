// Getting friends in and keeping them playing: the invite link and its QR code, nudging and skipping
// someone who is slow, and sending faces. Takes a minute, because the waits are real ones.
import { chromium } from 'playwright-core';
import { chromePath } from '../lib/chrome.mjs';
import { enter } from '../lib/enter.mjs';

const URL = process.env.MD_URL || 'http://localhost:3400';
const OUT = process.env.OUT || '.check-output';
const browser = await chromium.launch({ executablePath: chromePath() });
const check = (what, ok, more = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}${ok ? '' : ` ${more}`}`); if (!ok) process.exitCode = 1; };

async function run(size, w, h) {
  const open = async (path = '') => {
    const c = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: w < 700, isMobile: w < 700, deviceScaleFactor: 2, permissions: ['clipboard-read', 'clipboard-write'] });
    c.setDefaultTimeout(9000);
    const p = await c.newPage();
    p.on('pageerror', (e) => check(`${size}: no page errors`, false, e.message));
    await p.goto(URL + path);
    return p;
  };
  const say = (what, ok, more) => check(`${size}: ${what}`, ok, more);
  const store = (p, fn) => p.evaluate(`(${fn})(window.__mdStore.getState())`);
  const shot = (p, name) => p.screenshot({ path: `${OUT}/friends-${size}-${name}.png` });
  const inside = (p, sel) => p.evaluate((q) => { const r = document.querySelector(q).getBoundingClientRect(); return r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight; }, sel);

  const ann = await open();
  await enter(ann, 'Ann');
  await ann.click('text=Code only'); await ann.click('text=Host a game');
  await ann.click('.invite-btn');
  await ann.waitForSelector('.invite .qr');
  await ann.waitForTimeout(400);
  await shot(ann, 'invite');
  say('the invite fits the screen', await inside(ann, '.invite'));
  const code = await store(ann, (s) => s.lobby.roomId);
  const png = (await ann.locator('.qr').screenshot()).toString('base64');
  const read = await ann.evaluate(async (b64) => {
    if (!('BarcodeDetector' in window)) return 'no reader';
    const img = new Image(); img.src = `data:image/png;base64,${b64}`; await img.decode();
    return (await new window.BarcodeDetector({ formats: ['qr_code'] }).detect(img))[0]?.rawValue || 'unreadable';
  }, png);
  if (read === 'no reader') console.log('--   this Chrome cannot read QR codes, so that part was skipped');
  else say('a camera reads the link', read === `${URL}/?join=${code}`, read);
  if (w > 700) {
    await ann.click('.invite .btn.block');
    await ann.waitForSelector('text=Link copied');
    say('or it can be copied', await ann.evaluate(() => navigator.clipboard.readText()) === `${URL}/?join=${code}`);
  }
  await ann.keyboard.press('Escape');

  const ben = await open(`/?join=${code.toLowerCase()}`);
  await enter(ben, 'Ben');
  await ben.waitForFunction(() => window.__mdStore.getState().lobby);
  say('the link asks a newcomer for a name, then seats them', await store(ben, (s) => s.lobby.roomId) === code && !ben.url().includes('join'));
  const cat = await open();
  await enter(cat, 'Cat');
  await cat.goto(`${URL}/?join=${code}`);
  await cat.waitForFunction(() => window.__mdStore.getState().lobby);
  say('and someone with a name goes straight in', true);
  const lost = await open('/?join=ZZZZ');
  await enter(lost, 'Dan');
  await lost.waitForSelector('.toast:has-text("No game found")');
  say('a dead link says so, and leaves you at home', await lost.inputValue('#code-input') === 'ZZZZ');

  await ann.click('button:not([disabled]):has-text("Start Game")');
  await Promise.all([ann, ben, cat].map((p) => p.waitForSelector('.scene3d')));
  await ann.waitForTimeout(3000);
  const started = Date.now();

  // Faces: to one player, seen by all, then to everyone.
  await ben.click('.react-btn');
  await ben.waitForSelector('.react-pop');
  await ben.waitForTimeout(250);
  await shot(ben, 'faces');
  say('the faces fit the screen', await inside(ben, '.react-pop'));
  await ben.click('.react-to button:has-text("Cat")');
  await ben.click('[aria-label="Laughing"]');
  await Promise.all([ann, cat].map((p) => p.waitForSelector('.sent-face')));
  await cat.waitForTimeout(900);
  await shot(ann, 'sent');
  await shot(cat, 'got');
  say('everyone sees a face, by the player it is for', await cat.evaluate(() => { const f = document.querySelector('.sent-face').getBoundingClientRect(), me = document.querySelector('.react-btn').getBoundingClientRect(); return Math.hypot(f.x + f.width / 2 - me.x - me.width / 2, f.y + f.height / 2 - me.y - me.height / 2) < 110; }));
  await ann.waitForSelector('.sent-face', { state: 'detached' });
  say('then it goes', true);

  // Ann holds up the game.
  say('nobody is hurried at first', await ben.locator('.away-bar').count() === 0);
  await ben.waitForSelector('.away-bar:has-text("Waiting for Ann") button', { timeout: 32000 });
  say('after a while the others may nudge', Date.now() - started > 18000);
  await ben.click('.away-bar button');
  await ann.waitForSelector('.away-bar.calling:has-text("Ben is waiting for you")');
  await ann.waitForTimeout(500);
  await shot(ann, 'nudged');
  await cat.waitForSelector('.away-bar button:has-text("Skip in")');
  await shot(cat, 'skip');
  say('she is told who is waiting, and the others count down', await cat.locator('.away-bar button').isDisabled());
  await cat.waitForSelector('.away-bar button:not([disabled]):has-text("Skip")', { timeout: 23000 });
  await cat.click('.away-bar button');
  await cat.click('.modal-sheet .btn:has-text("Skip")');
  await ann.waitForSelector('.toast:has-text("You were skipped")');
  const skipped = await cat.waitForFunction(() => { const { view } = window.__mdStore.getState(); return view.turn === view.players[1].id && view.players.length === 3; }, null, { timeout: 3000 }).catch(() => null);
  say('then she can be skipped, and stays at the table', !!skipped, JSON.stringify(await store(cat, (s) => [s.view.turn, s.view.players.map((p) => p.id)])));
  await ann.locator('.react-btn').click();
  await cat.waitForFunction(() => !window.__mdStore.getState().idle.dozing.length);
  say('one touch and she counts as back', true);
}

await Promise.all([run('desktop', 1200, 800), run('phone', 390, 780)]);
await browser.close();
console.log(process.exitCode ? 'SOMETHING IS WRONG BETWEEN FRIENDS' : 'FRIENDS ALL RIGHT');
process.exit();
