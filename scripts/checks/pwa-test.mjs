// Installing the game as an app: Chrome's own installability check, opening it offline, the install
// card, and an update that waits for the home screen. Briefly edits client/dist/sw.js to stand in
// for a new version, then puts it back.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import { chromium } from 'playwright-core';
import { chromePath } from '../lib/chrome.mjs';
import { enter } from '../lib/enter.mjs';

// Its own server, because the offline check switches it off and on again.
const PORT = 3471;
const URL = `http://localhost:${PORT}`;
let server;
async function startServer() {
  server = spawn(process.execPath, ['server/server.js'], { env: { ...process.env, PORT: String(PORT) }, stdio: 'ignore' });
  for (let i = 0; i < 50; i++) {
    try { await fetch(URL); return; } catch { await new Promise((r) => setTimeout(r, 100)); }
  }
  throw new Error('server did not start');
}
process.on('exit', () => server?.kill());
await startServer();
const SW = 'client/dist/sw.js';
const browser = await chromium.launch({ executablePath: chromePath(), headless: true });
let failed = 0;
const check = (name, ok, extra = '') => { if (!ok) failed++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}`, extra); };
const phone = { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true };

const head = async (p) => (await fetch(URL + p)).headers.get('cache-control');
const asset = (await (await fetch(URL)).text()).match(/\/assets\/[^"]+\.js/)[0];
check('page and service worker are always rechecked', await head('/') === 'no-cache' && await head('/sw.js') === 'no-cache');
check('built assets are kept', /immutable/.test(await head(asset)));

const ctx = await browser.newContext(phone);
ctx.setDefaultTimeout(8000);
const page = await ctx.newPage();
page.on('pageerror', (e) => check('no page errors', false, e.message));
await page.goto(URL);
await page.evaluate(() => navigator.serviceWorker.ready);
const cdp = await ctx.newCDPSession(page);
const { installabilityErrors } = await cdp.send('Page.getInstallabilityErrors');
const real = installabilityErrors.filter((e) => e.errorId !== 'in-incognito'); // test windows are private ones
check('Chrome says it can be installed', real.length === 0, JSON.stringify(real));

await enter(page, 'Ann');
await page.evaluate(() => {
  const e = new Event('beforeinstallprompt');
  e.prompt = async () => { window.__prompted = true; };
  window.dispatchEvent(e);
});
await page.click('[data-tab=you]');
await page.click('.install-card >> text=Install');
check('install button opens the prompt, then goes away', await page.evaluate(() => window.__prompted) && await page.locator('.install-card').count() === 0);

await page.reload();
await page.evaluate(() => navigator.serviceWorker.ready);
server.kill();
await page.waitForSelector('button[disabled]:has-text("Connecting…")');
await page.reload();
await page.waitForSelector('.home-screen');
check('opens with the server unreachable, and will not host', await page.locator('button[disabled]:has-text("Connecting…")').count() === 1);
await page.evaluate(() => {
  Object.defineProperty(navigator, 'onLine', { configurable: true, get: () => false });
  window.dispatchEvent(new Event('offline'));
});
await page.waitForSelector('button[disabled]:has-text("You are offline")');
check('says when the phone itself is offline', true);
await page.evaluate(() => { delete navigator.onLine; window.dispatchEvent(new Event('online')); });
await startServer();
await page.waitForSelector('button:not([disabled]):has-text("Host a game")');
check('comes back by itself', true);

// An update while playing.
await page.click('text=Host a game');
await page.waitForSelector('.room-code-display strong, .room-code-btn');
const code = await page.evaluate(() => window.__mdStore.getState().lobby.roomId);
const ben = await (await browser.newContext()).newPage();
await ben.goto(URL);
await enter(ben, 'Ben');
await ben.fill('#code-input', code);
await ben.click('.join-row button');
await page.click('text=Start Game');
await page.waitForSelector('.scene3d');
await page.evaluate(() => { window.__same = true; });
const original = fs.readFileSync(SW);
try {
  fs.appendFileSync(SW, '\n// a newer version');
  await page.evaluate(async () => (await navigator.serviceWorker.getRegistration()).update());
  await page.waitForTimeout(2500);
  check('update waits while a game is on', await page.evaluate(() => window.__same === true && !!document.querySelector('.scene3d')));
  await page.evaluate(() => localStorage.removeItem('md-token'));
  await page.evaluate(() => window.__mdStore.getState().showHome([]));
  await page.waitForFunction(() => !window.__same, null, { timeout: 15000 });
  check('and loads on the home screen', true);
} finally { fs.writeFileSync(SW, original); }

const ios = await (await browser.newContext({ ...phone, userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1' })).newPage();
await ios.goto(URL);
await enter(ios, 'Ann');
await ios.click('[data-tab=you]');
check('iPhone gets the Add to Home Screen steps', /Add to Home Screen/.test(await ios.innerText('.install-card')));
await browser.close();
console.log(failed ? `${failed} CHECK(S) FAILED` : 'ALL APP CHECKS PASSED');
process.exit(failed ? 1 : 0);
