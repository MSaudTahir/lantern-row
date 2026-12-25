// Five players on phones: every card on screen, no seats or name plates on top of each other, no
// card left hidden after its flight. The table is dressed with a made-up mid-game view.
import { chromium } from 'playwright-core';
import { chromePath } from '../lib/chrome.mjs';
import { enter } from '../lib/enter.mjs';
const URL = process.env.MD_URL || 'http://localhost:3400';
const OUT = process.env.OUT || '.check-output';
const browser = await chromium.launch({ executablePath: chromePath(), headless: true });
let failed = 0;

async function open(name, vp) {
  const ctx = await browser.newContext({ viewport: vp, hasTouch: true, isMobile: true });
  ctx.setDefaultTimeout(8000);
  const page = await ctx.newPage();
  page.on('pageerror', (e) => { failed++; console.log('page error', e.message); });
  await page.goto(URL);
  await enter(page, name);
  return page;
}

async function run(vp) {
  const host = await open('Ann', vp);
  await host.click('text=Host a game');
  await host.waitForFunction(() => window.__mdStore.getState().lobby);
  const code = await host.evaluate(() => window.__mdStore.getState().lobby.roomId);
  await Promise.all(['Benedict', 'Cat', 'Dan', 'Evangeline'].map(async (name) => {
    const p = await open(name, vp);
    await p.fill('#code-input', code);
    await p.click('.join-row button');
  }));
  await host.click('button:not([disabled]):has-text("Start Game")');
  await host.waitForSelector('.scene3d');
  await host.waitForTimeout(3200);
  await host.evaluate(() => {
    const s = window.__mdStore.getState();
    const view = structuredClone(s.view);
    const mine = new Set(view.players.find((p) => p.id === view.you).hand);
    const free = Array.from({ length: 106 }, (_, i) => `c${i}`).filter((id) => !mine.has(id));
    const props = free.filter((id) => { const c = window.__mdCardById(id); return c.kind === 'property' && c.colors !== 'any'; });
    const cash = free.filter((id) => window.__mdCardById(id).kind === 'money');
    view.players.forEach((p, i) => {
      p.sets = [];
      for (const id of props.splice(0, 5 + (i % 2))) {
        const color = window.__mdCardById(id).colors[0];
        const set = p.sets.find((x) => x.color === color);
        if (set) set.cards.push(id); else p.sets.push({ color, cards: [id], house: null, hotel: null });
      }
      p.bank = cash.splice(0, 3);
    });
    view.events = [];
    window.__mdStore.setState({ view });
  });
  await host.waitForTimeout(700);
  const r = await host.evaluate(() => {
    const box = (e) => e.getBoundingClientRect();
    const sc = box(document.querySelector('.scene3d'));
    const hit = (a, b) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > 2 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 2;
    const plates = [...document.querySelectorAll('.fs-plate')].map(box);
    const seats = [...document.querySelectorAll('.seat-zone')].map((z) => [...z.querySelectorAll('.c3')].map(box));
    const cards = seats.flat();
    const pairs = (list, test) => list.reduce((n, a, i) => n + list.slice(i + 1).filter((b) => test(a, b)).length, 0);
    return {
      cardWidth: Math.round(cards[0].width),
      offScreen: [...cards, ...plates].filter((c) => c.left < sc.left - 1 || c.right > sc.right + 1 || c.top < sc.top - 1 || c.bottom > sc.bottom + 1).length,
      seatsTouching: pairs(seats, (a, b) => a.some((x) => b.some((y) => hit(x, y)))),
      platesTouching: pairs(plates, hit),
      platesOnCards: plates.filter((p) => cards.some((c) => hit(p, c))).length,
      leftHidden: [...document.querySelectorAll('.c3, .felt-stack, .hand-slot .card')].filter((e) => e.style.visibility === 'hidden').length,
    };
  });
  const { cardWidth, ...faults } = r;
  const ok = Object.values(faults).every((n) => n === 0);
  if (!ok) failed++;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${vp.width}x${vp.height}`, JSON.stringify(r));
  await host.screenshot({ path: `${OUT}/phone-${vp.width}x${vp.height}.png` });
}

await Promise.all([{ width: 375, height: 667 }, { width: 393, height: 852 }].map(run));
await browser.close();
console.log(failed ? `${failed} PROBLEM(S)` : 'PHONE TABLES FIT');
process.exit(failed ? 1 : 0);
