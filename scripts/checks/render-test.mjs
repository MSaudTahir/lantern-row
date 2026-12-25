// Renders a fabricated table state (the client draws whatever view it holds) so the House card on
// a stack, the orientation of a two-colour wild, and the stack glow can all be checked exactly.
import { chromePath } from '../lib/chrome.mjs';
import { enter } from '../lib/enter.mjs';
import { chromium } from 'playwright-core';
const URL = process.env.MD_URL || 'http://localhost:3400';
const OUT = '.check-output';
const browser = await chromium.launch({ executablePath: chromePath(), headless: true });
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
const desk = await ctx.newPage();
desk.on('pageerror', (e) => console.log('[pageerror]', e.message));
const ctx2 = await browser.newContext({ viewport: { width: 900, height: 700 } });
const bob = await ctx2.newPage();

await desk.goto(URL, { waitUntil: 'networkidle' });
await enter(desk, 'Alice');
await desk.click('text=Host a game');
await desk.waitForTimeout(450);
const code = (await desk.locator('.room-code-btn').first().innerText()).replace(/[^A-Z0-9]/g, '').slice(0, 4);
await bob.goto(URL, { waitUntil: 'networkidle' });
await enter(bob, 'Bob');
await bob.fill('#code-input', code);
await bob.click('.join-row button');
await bob.waitForTimeout(300);
await desk.click('text=Start Game');
await desk.waitForTimeout(1500);

const info = await desk.evaluate(() => {
  const all = [];
  for (let i = 0; i < 120; i++) { try { const c = window.__mdCardById('c' + i); if (c) all.push(c); } catch { break; } }
  const find = (f) => all.find(f);
  const brown = all.filter((c) => c.kind === 'property' && !c.wild && c.colors !== 'any' && c.colors[0] === 'brown').slice(0, 2);
  const house = find((c) => c.action === 'house');
  const hotel = find((c) => c.action === 'hotel');
  const dual = find((c) => c.kind === 'property' && c.wild && c.colors !== 'any');
  const anyWild = find((c) => c.kind === 'property' && c.colors === 'any');
  const money = all.filter((c) => c.kind === 'money').slice(0, 3);

  const st = window.__mdStore.getState();
  const view = JSON.parse(JSON.stringify(st.view));
  const me = view.players.find((p) => p.id === view.you);
  me.sets = [
    { color: 'brown', cards: brown.map((c) => c.id), house: house.id, hotel: hotel.id },
    { color: dual.colors[1], cards: [dual.id], house: null, hotel: null },
    { color: 'green', cards: [anyWild.id], house: null, hotel: null },
  ];
  me.bank = money.map((c) => c.id);
  const them = view.players.find((p) => p.id !== view.you);
  them.sets = [{ color: dual.colors[1], cards: [dual.id], house: null, hotel: null }];
  st.setView ? st.setView(view) : window.__mdStore.setState({ view });
  return { dual, anyWild, house: house.id, hotel: hotel.id };
});
await desk.waitForTimeout(700);

const checks = await desk.evaluate((info) => {
  const zone = document.querySelector('.seat-zone.mine');
  const b = (el) => { const r = el.getBoundingClientRect(); return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) }; };
  const stacks = [...zone.querySelectorAll('.felt-stack')];
  const houseEl = zone.querySelector(`[data-card-id="${info.house}"]`);
  const hotelEl = zone.querySelector(`[data-card-id="${info.hotel}"]`);
  const firstStackCards = stacks[0] ? [...stacks[0].querySelectorAll('[data-card-id]')].map((e) => e.dataset.cardId) : [];
  // the wild: which colour band sits in the top half of the rendered card?
  const wildEl = zone.querySelector(`[data-card-id="${info.dual.id}"] svg`);
  let topBand = null;
  if (wildEl) {
    const rects = [...wildEl.querySelectorAll('rect')].filter((r) => (r.getAttribute('fill') || '').startsWith('#') && +r.getAttribute('height') >= 40);
    const box = wildEl.getBoundingClientRect();
    const top = rects.map((r) => ({ fill: r.getAttribute('fill'), y: r.getBoundingClientRect().top - box.top }))
      .sort((a, b2) => a.y - b2.y)[0];
    topBand = top || null;
  }
  const glow = stacks[0] ? getComputedStyle(stacks[0], '::before') : null;
  return {
    stackCount: stacks.length,
    firstStackCards,
    houseRendered: !!houseEl && houseEl.getBoundingClientRect().width > 4,
    houseBox: houseEl ? b(houseEl) : null,
    hotelRendered: !!hotelEl && hotelEl.getBoundingClientRect().width > 4,
    stack0Box: stacks[0] ? b(stacks[0]) : null,
    topBand,
    glowShadow: glow ? glow.boxShadow : null,
    glowVar: stacks[0] ? stacks[0].style.getPropertyValue('--sc') : null,
    tagText: stacks[0]?.querySelector('.felt-tag')?.innerText.trim(),
    tagIcons: [...(stacks[0]?.querySelectorAll('.felt-tag .icon') || [])].length,
    anyWildBandText: [...(zone.querySelector(`[data-card-id="${info.anyWild.id}"] svg`)?.querySelectorAll('text') || [])].map((t) => t.textContent).slice(-2),
  };
}, info);

console.log('\n[fabricated table]');
console.log('  dual wild is', info.dual.colors.join('/'), '-> placed as', info.dual.colors[1]);
console.log('  stacks rendered      ', checks.stackCount);
console.log('  cards in brown stack ', JSON.stringify(checks.firstStackCards), '(2 properties + house + hotel)');
console.log('  house card rendered  ', checks.houseRendered, JSON.stringify(checks.houseBox));
console.log('  hotel card rendered  ', checks.hotelRendered);
console.log('  stack tag            ', JSON.stringify(checks.tagText), `+ ${checks.tagIcons} icons (full set, house, hotel)`);
console.log('  wild top-half band   ', JSON.stringify(checks.topBand));
console.log('  any-wild bottom text ', JSON.stringify(checks.anyWildBandText));
console.log('  stack glow colour    ', checks.glowVar, '| shadow:', checks.glowShadow);
await desk.screenshot({ path: `${OUT}/ZD-fabricated-table.png` });

// the same fabricated table on a phone
const ctx3 = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true });
const ph = await ctx3.newPage();
await ph.goto(URL, { waitUntil: 'networkidle' });
await enter(ph, 'Cara');
await ph.fill('#code-input', code);
await ph.click('.join-row button');
await ph.waitForTimeout(600);
const joined = await ph.evaluate(() => !!window.__mdStore.getState().view);
if (!joined) {
  // the game is running, so fabricate onto the host's own phone-sized window instead
  await ph.setViewportSize({ width: 390, height: 844 });
}
await desk.setViewportSize({ width: 390, height: 844 });
await desk.waitForTimeout(600);
await desk.screenshot({ path: `${OUT}/ZF-fabricated-phone.png` });
const handInfo = await desk.evaluate(() => {
  const wheel = document.querySelector('.hand-wheel');
  const slots = [...document.querySelectorAll('.hand-dock [data-card-id]')];
  const rects = slots.map((e) => e.getBoundingClientRect());
  return {
    wheelWidth: Math.round(wheel.getBoundingClientRect().width),
    cardW: getComputedStyle(document.documentElement).getPropertyValue('--card-w').trim(),
    count: slots.length,
    left: Math.round(Math.min(...rects.map((r) => r.left))),
    right: Math.round(Math.max(...rects.map((r) => r.right))),
    widest: Math.round(Math.max(...rects.map((r) => r.width))),
    vw: window.innerWidth,
  };
});
console.log('\n[phone hand]', JSON.stringify(handInfo), handInfo.left >= -1 && handInfo.right <= handInfo.vw + 1 ? 'FITS' : 'SPILLS');
const centres = await desk.evaluate(() => {
  const els = [...document.querySelectorAll('.hand-dock [data-card-id]')];
  const cs = els.map((e) => { const r = e.getBoundingClientRect(); return Math.round(r.left + r.width / 2); });
  const slots = [...document.querySelectorAll('.hand-slot')].length;
  const wheel = document.querySelector('.hand-wheel');
  return { cw: wheel.dataset.cw, w: wheel.dataset.w, spacing: wheel.dataset.spacing, cs, slots, handIds: window.__mdStore.getState().view.players.find((p) => p.id === window.__mdStore.getState().view.you).hand.length };
});
console.log('  card centres', JSON.stringify(centres.cs), 'slots in DOM', centres.slots, 'cards in hand', centres.handIds);
console.log('  wheel says cw', centres.cw, 'width', centres.w, 'spacing', centres.spacing);
const zb = await desk.locator('.seat-zone.mine').boundingBox();
if (zb) await desk.screenshot({ path: `${OUT}/ZE-my-zone.png`, clip: { x: Math.max(0, zb.x - 20), y: Math.max(0, zb.y - 20), width: Math.min(1440, zb.width + 40), height: Math.min(900, zb.height + 60) } });
await browser.close();
