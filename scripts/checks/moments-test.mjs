// The moments that matter in a game are called out on the table: a payment, a theft, a refusal, a
// finished set, how close each player is, and a picked card that nothing covers.
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { chromePath } from '../lib/chrome.mjs';
import { enter } from '../lib/enter.mjs';
const URL = process.env.MD_URL || 'http://localhost:3400';
const OUT = process.env.OUT || '.check-output';
const browser = await chromium.launch({ executablePath: chromePath(), headless: true });

async function run(label, vp, touch, reducedMotion) {
  const open = async (name) => {
    const ctx = await browser.newContext({ viewport: vp, hasTouch: touch, isMobile: touch, reducedMotion });
    ctx.setDefaultTimeout(8000);
    const page = await ctx.newPage();
    page.on('pageerror', (e) => { process.exitCode = 1; console.log(label, 'page error', e.message); });
    await page.goto(URL);
    await enter(page, name);
    return page;
  };
  const host = await open('Ann');
  await host.click('text=Host a game');
  await host.waitForFunction(() => window.__mdStore.getState().lobby);
  const code = await host.evaluate(() => window.__mdStore.getState().lobby.roomId);
  for (const name of ['Ben', 'Cat']) { const p = await open(name); await p.fill('#code-input', code); await p.click('.join-row button'); }
  await host.click('button:not([disabled]):has-text("Start Game")');
  await host.waitForSelector('.scene3d');
  await host.waitForTimeout(3000);
  const shot = (n) => host.screenshot({ path: `${OUT}/moment-${label}-${n}.png` });

  // Dress the table: Ben is one set from winning. `next` then plays one change on it.
  await host.evaluate(() => {
    const all = Array.from({ length: 106 }, (_, i) => `c${i}`);
    const s = window.__mdStore.getState();
    const view = structuredClone(s.view);
    const mine = new Set(view.players.find((p) => p.id === view.you).hand);
    const pick = (test, n) => all.filter((id) => !mine.has(id) && !window.__used.has(id) && test(window.__mdCardById(id))).slice(0, n).map((id) => (window.__used.add(id), id));
    window.__used = new Set();
    const set = (color, n) => ({ color, cards: pick((c) => c.kind === 'property' && !c.wild && c.colors[0] === color, n), house: null, hotel: null });
    const [me, ben, cat] = [view.you, ...view.order.filter((x) => x !== view.you)].map((id) => view.players.find((p) => p.id === id));
    mine.forEach((id) => window.__used.add(id));
    me.sets = [set('railroad', 2)]; me.bank = pick((c) => c.kind === 'money', 2);
    ben.sets = [set('green', 2), set('red', 2)]; ben.bank = pick((c) => c.kind === 'money', 3);
    cat.sets = [set('orange', 1)]; cat.bank = pick((c) => c.kind === 'money', 2);
    view.rules = { setsToWin: 3, cashRequired: 0 };
    view.events = [];
    window.__mdStore.setState({ view });
    window.__next = (change) => {
      const v = structuredClone(window.__mdStore.getState().view);
      const p = (n) => v.players.find((x) => x.name === n);
      v.events = [];
      change(v, p);
      window.__mdStore.setState({ view: v });
    };
  });
  await host.waitForTimeout(500);

  const noted = async () => { await host.waitForSelector('.moment', { state: 'attached' }); await host.waitForTimeout(420); };
  const moments = () => host.locator('.moment').allInnerTexts();
  await host.evaluate(() => window.__next((v, p) => {
    const id = p('Ben').bank.pop(); p('Ann').bank.push(id);
    v.events.push({ type: 'cardsMoved', cardIds: [id], from: { pid: p('Ben').id, zone: 'mixed' }, to: { pid: p('Ann').id, zone: 'mixed' } });
  }));
  await noted();
  const paid = await moments();
  assert.equal(paid.length, 2, `payment notes: ${paid}`);
  assert.ok(paid[0].startsWith('\u2212') && paid[1].startsWith('+'));
  await shot('paid');
  await host.waitForFunction(() => !document.querySelector('.moment'));

  await host.evaluate(() => window.__next((v, p) => {
    const id = p('Ann').sets[0].cards.pop(); p('Cat').sets.push({ color: 'railroad', cards: [id], house: null, hotel: null });
    v.events.push({ type: 'cardsMoved', cardIds: [id], from: { pid: p('Ann').id, zone: 'property' }, to: { pid: p('Cat').id, zone: 'property', color: 'railroad' } });
  }));
  await noted();
  assert.match((await moments()).join(), /^Cat took .+/);
  await shot('theft');
  await host.waitForFunction(() => !document.querySelector('.moment'));

  await host.evaluate(() => window.__next((v, p) => {
    const free = Array.from({ length: 106 }, (_, i) => `c${i}`).find((id) => { const c = window.__mdCardById(id); return !window.__used.has(id) && c.wild && c.colors !== 'any' && c.colors.includes('green'); })
      || p('Cat').sets[0].cards[0];
    p('Ben').sets[0].cards.push(free);
    v.events.push({ type: 'cardsMoved', cardIds: [free], from: { pid: p('Ben').id, zone: 'hand' }, to: { pid: p('Ben').id, zone: 'property', color: 'green' } });
  }));
  await noted();
  assert.match((await moments()).join(), / finished$/);
  await shot('finished');
  assert.deepEqual(await host.locator('.goal').evaluateAll((els) => els.map((e) => e.getAttribute('aria-label').slice(0, 6))).then((a) => a.sort()), ['0 of 3', '0 of 3', '1 of 3']);
  await host.waitForFunction(() => !document.querySelector('.moment'));

  await host.evaluate(() => window.__mdStore.getState().stampRefusal('by Ben'));
  await host.waitForSelector('.jsn-stamp');
  await host.waitForTimeout(350);
  await shot('refused');
  await host.waitForTimeout(1500);

  // The picked card is not covered by anything.
  const slot = host.locator('.hand-slot.front, .hand-wheel.row-mode .hand-slot').first();
  await slot.click();
  if (!(await host.locator('.hand-slot.armed').count())) await slot.click();
  await host.waitForTimeout(400);
  const covered = await host.evaluate(() => {
    const card = document.querySelector('.hand-slot.armed .card');
    const r = card.getBoundingClientRect();
    const hits = [0.06, 0.2, 0.5, 0.8, 0.94].flatMap((y) => [0.3, 0.5, 0.7].map((x) => document.elementFromPoint(r.left + r.width * x, r.top + r.height * y)));
    const hint = document.querySelector('.hand-hint')?.getBoundingClientRect();
    return hits.filter((el) => el && !card.contains(el) && !el.closest('.eye-btn, .action-dock')).length + (hint && hint.bottom > r.top && hint.right > r.left && hint.left < r.right ? 1 : 0);
  });
  assert.equal(covered, 0, 'something covers the picked card');
  await shot('picked');
  console.log(`ok   ${label}`);
}
await Promise.all([
  run('desk', { width: 1280, height: 800 }, false, 'no-preference'),
  run('phone', { width: 390, height: 780 }, true, 'no-preference'),
  run('still', { width: 390, height: 780 }, true, 'reduce'),
]).then(() => console.log('MOMENTS CALLED OUT'), (e) => { process.exitCode = 1; console.log(String(e.message || e)); });
await browser.close();
