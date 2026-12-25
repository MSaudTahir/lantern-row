// The home screen: every tab fits every window without scrolling, a first visit asks for a name, and
// playing without one asks again. Also spins the hand and checks the cards stay under the finger.
import { chromePath } from '../lib/chrome.mjs';
import { enter } from '../lib/enter.mjs';
import { chromium } from 'playwright-core';
const URL = process.env.MD_URL || 'http://localhost:3400';
const OUT = process.env.OUT || '.check-output';
const browser = await chromium.launch({ executablePath: chromePath(), headless: true });
let failed = 0;
const check = (name, ok, extra = '') => { if (!ok) failed++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}`, extra); };
const open = async (viewport, extra = {}) => {
  const page = await (await browser.newContext({ viewport, deviceScaleFactor: 2, ...extra })).newPage();
  page.setDefaultTimeout(8000);
  page.on('pageerror', (e) => check('no page errors', false, e.message));
  await page.goto(URL);
  return page;
};

const SIZES = { small: [375, 667], phone: [393, 852], app: [402, 874], sideways: [852, 393], tablet: [820, 1180], laptop: [1280, 720], desktop: [1600, 1000] };
await Promise.all(Object.entries(SIZES).map(async ([name, [width, height]]) => {
  const page = await open({ width, height }, width < 500 ? { isMobile: true, hasTouch: true } : {});
  await page.waitForSelector('#name-input');
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${OUT}/home-${name}-name.png` });
  await enter(page, 'Marguerite');
  for (const tab of ['play', 'decks', 'you']) {
    await page.click(`[data-tab=${tab}]`);
    await page.waitForTimeout(450);
    // Other checks may have games open here, and a long list is allowed to scroll.
    await page.evaluate(() => window.__mdStore.setState({ roomList: [], setRoomList() {}, showHome() {} }));
    await page.waitForTimeout(300);
    await page.screenshot({ path: `${OUT}/home-${name}-${tab}.png` });
    const bad = await page.evaluate(() => {
      const main = document.querySelector('.home-main').getBoundingClientRect();
      const out = [];
      const tabs = document.querySelector('.home-tabs').getBoundingClientRect();
      if (main.top < -1 || main.bottom > innerHeight + 1 || (main.top < tabs.bottom - 1 && main.bottom > tabs.top + 1)) out.push(`the page (${Math.round(main.top)}-${Math.round(main.bottom)}) runs under the tabs or off the window`);
      for (const el of document.querySelectorAll('.home-tabs span')) if (el.scrollWidth > el.clientWidth + 1) out.push(`${el.innerText} is cut short`);
      for (const el of document.querySelectorAll('.home-main button, .home-main input, .home-main h2, .home-main .logo, .home-main .home-line')) {
        const r = el.getBoundingClientRect();
        if (r.width && (r.left < -1 || r.right > innerWidth + 1 || r.top < main.top - 6 || r.bottom > main.bottom + 6)) out.push((el.title || el.innerText || el.id || el.className.baseVal || '?').slice(0, 24));
      }
      for (const el of document.querySelectorAll('.scroll-y')) if (el.scrollHeight > el.clientHeight + 1) out.push(`${el.className} scrolls ${el.scrollHeight - el.clientHeight}px`);
      if (document.documentElement.scrollHeight > innerHeight) out.push('page scrolls');
      return out;
    });
    check(`${name}: ${tab} fits`, !bad.length, bad.join(', '));
  }
  await page.context().close();
}));

const host = await open({ width: 393, height: 852 }, { isMobile: true, hasTouch: true });
await host.waitForSelector('#name-input');
await host.click('.name-close');
await host.click('text=Host a game');
await host.fill('#name-input', 'Ann');
await host.click('[aria-label=owl]');
await host.click('text=Play as Ann');
await host.waitForSelector('.room-code-btn');
check('hosting without a name asks, then hosts', true);
const code = await host.evaluate(() => window.__mdStore.getState().lobby.roomId);
const guest = await open({ width: 1280, height: 720 });
await enter(guest, 'Ben');
await guest.click('.join-row button');
check('Join with no code points at the box', await guest.evaluate(() => document.activeElement.id === 'code-input'));
await guest.waitForSelector('.room-rows .room-row');
await guest.screenshot({ path: `${OUT}/home-open-game.png` });
await guest.fill('#code-input', code.toLowerCase());
await guest.click('.join-row button');
await guest.waitForSelector('.lobby-screen .avatar');
await host.screenshot({ path: `${OUT}/home-lobby.png` });
await host.click('text=Start Game');
await guest.waitForSelector('.fs-plate .avatar');
await host.waitForSelector('.hand-slot');
await host.waitForTimeout(3500);
check('the table shows the picture you chose', await guest.evaluate(() => Object.values(window.__mdStore.getState().icons).includes('owl')));
await guest.screenshot({ path: `${OUT}/home-game.png` });

// A sideways drag in uneven little steps, as a finger makes them.
const box = await host.locator('.hand-wheel').boundingBox();
const y = box.y + box.height / 2;
let x = 240;
const read = () => host.evaluate(() => new Promise((r) => { requestAnimationFrame(() => requestAnimationFrame(() => r(document.querySelector('.hand-slot').getBoundingClientRect().left))); }));
await host.mouse.move(x, y); await host.mouse.down();
x -= 14; await host.mouse.move(x, y);
let at = await read(), worst = 0, back = 0, last = at;
const from = [x, at];
for (const step of [3, 7, 2, 9, 5, 1, 8, 6, 4]) { x -= step; await host.mouse.move(x, y); at = await read(); if (at > last + 0.5) back++; worst = Math.max(worst, Math.abs((at - from[1]) - (x - from[0]))); last = at; }
await host.mouse.up();
check('cards never run backwards in a spin', back === 0, `${back} times`);
check('cards stay under the finger', worst < 6, `off by ${worst.toFixed(1)}px at most`);
await browser.close();
console.log(failed ? `${failed} CHECK(S) FAILED` : 'HOME CHECKS PASSED');
process.exit(failed ? 1 : 0);
