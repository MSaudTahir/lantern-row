// Checks: single-press end turn when no plays are left, the draw-2 flight shape on a phone,
// and that the info line above the hand does not keep stale text after a play.
import { chromePath } from '../lib/chrome.mjs';
import { enter } from '../lib/enter.mjs';
import { chromium } from 'playwright-core';
const URL = process.env.MD_URL || 'http://localhost:3400';
const OUT = '.check-output';
const browser = await chromium.launch({ executablePath: chromePath(), headless: true });
const mk = async (vp, touch) => {
  const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: 2, hasTouch: touch });
  const p = await ctx.newPage();
  p.on('pageerror', (e) => console.log('[pageerror]', e.message));
  return p;
};
const view = (p) => p.evaluate(() => window.__mdStore?.getState().view || null);
const bar = (p) => p.evaluate(() => document.querySelector('.action-bar')?.innerText.replace(/\s+/g, ' ').trim() || '');

const desk = await mk({ width: 1440, height: 900 }, false);
const phone = await mk({ width: 390, height: 844 }, true);
await desk.goto(URL, { waitUntil: 'networkidle' });
await enter(desk, 'Alice');
await desk.click('text=Host a game');
await desk.waitForTimeout(500);
const code = (await desk.locator('.room-code-btn').first().innerText()).replace(/[^A-Z0-9]/g, '').slice(0, 4);
await phone.goto(URL, { waitUntil: 'networkidle' });
await enter(phone, 'Bob');
await phone.fill('#code-input', code);
await phone.click('.join-row button');
await phone.waitForTimeout(400);
await desk.click('text=Start Game');
await desk.waitForTimeout(1500);

// watch the phone's flight layer
await phone.evaluate(() => {
  window.__shapes = [];
  setInterval(() => {
    document.querySelectorAll('#flight-layer .flying-card').forEach((el) => {
      const b = el.getBoundingClientRect();
      if (b.width > 2) window.__shapes.push({ w: +b.width.toFixed(1), h: +b.height.toFixed(1), r: +(b.width / b.height).toFixed(3) });
    });
  }, 30);
});

// Alice plays until she has no plays left
const tried = [];
for (let i = 0; i < 8; i++) {
  const v = await view(desk);
  if (!v || v.turn !== v.you || v.playsLeft <= 0) break;
  const hand = v.players.find((p) => p.id === v.you).hand;
  const pick = await desk.evaluate(({ ids, tried }) => {
    const free = ids.filter((id) => !tried.includes(id));
    for (const id of free) {
      const c = window.__mdCardById(id);
      if (c.kind === 'money' || (c.kind === 'property' && !c.wild && c.colors !== 'any')) return id;
    }
    return free.find((id) => window.__mdCardById(id).action === 'passGo') || free[0] || null;
  }, { ids: hand, tried });
  if (!pick) break;
  tried.push(pick);
  const sel = `.hand-dock [data-card-id="${pick}"]`;
  await desk.locator(sel).first().click();
  await desk.waitForTimeout(200);
  await desk.locator(sel).first().click();
  await desk.waitForTimeout(800);
  // Anything that opened a prompt instead of playing gets dragged into the bank, so the turn can
  // always be driven down to zero plays.
  const t = await desk.evaluate(() => window.__mdStore.getState().targeting);
  if (t) {
    await desk.evaluate(() => window.__mdStore.getState().setTargeting(null));
    const from = await desk.locator(sel).first().boundingBox();
    const isProp = await desk.evaluate((id) => window.__mdCardById(id).kind === 'property', pick);
    const zoneSel = isProp ? '.seat-zone.mine .props-zone' : '.seat-zone.mine .bank-zone';
    const bank = await desk.locator(zoneSel).first().boundingBox();
    if (from && bank) {
      await desk.mouse.move(from.x + from.width / 2, from.y + 30);
      await desk.mouse.down();
      await desk.mouse.move(from.x + from.width / 2, from.y - 70, { steps: 5 });
      await desk.mouse.move(bank.x + bank.width / 2, bank.y + bank.height / 2, { steps: 10 });
      await desk.mouse.up();
      await desk.waitForTimeout(800);
    }
  }
  console.log(`  played ${pick} -> plays left ${(await view(desk)).playsLeft}; bar: "${await bar(desk)}"`);
}

const before = await view(desk);
console.log(`\nplays left now: ${before.playsLeft}`);
console.log(`action bar: "${await bar(desk)}"`);
const stale = /Tap again to play|Tap a set|Tap one of your|Tap the player/i.test(await bar(desk));
console.log(`stale prompt left over: ${stale ? 'YES (bug)' : 'no'}`);

// the countdown is forced: no Stay button, and the turn ends on its own
const idle = await desk.evaluate(() => ({
  bar: document.querySelector('.action-bar').innerText.replace(/\s+/g, ' ').trim(),
  stay: !!document.querySelector('.action-bar button:not(.end-turn)'),
}));
console.log(`countdown bar: ${JSON.stringify(idle.bar)} — stay button present: ${idle.stay ? 'YES (bug)' : 'no'}`);

// one press should end the turn when nothing is left to play
const btn = desk.locator('.action-bar button.end-turn').first();
const label = await btn.innerText();
await btn.click();
await desk.waitForTimeout(1200);
const after = await view(desk);
console.log(`end-turn button said "${label}"; one press ended the turn: ${after.turn !== before.turn ? 'YES' : 'NO'}${before.playsLeft === 0 ? '' : ' (plays remained, double press expected)'}`);

await phone.waitForTimeout(700);
await phone.screenshot({ path: `${OUT}/Z8-phone-draw.png` });

// the hint tooltip lives above the hand, not in the control strip
const hint = await phone.evaluate(() => {
  const st = window.__mdStore.getState();
  const v = st.view;
  const id = v.players.find((p) => p.id === v.you).hand[0];
  st.setTargeting({ kind: 'propColor', cardId: id, colors: ['red', 'yellow'], prompt: 'Tap a set on the table, or pick a colour' });
  return true;
});
await phone.waitForTimeout(400);
const hintBox = await phone.evaluate(() => {
  const h = document.querySelector('.hand-hint');
  const dock = document.querySelector('.hand-dock');
  const bar = document.querySelector('.action-bar');
  if (!h) return null;
  const hr = h.getBoundingClientRect(), dr = dock.getBoundingClientRect();
  return {
    text: h.innerText.trim().slice(0, 40),
    aboveHand: hr.bottom <= dr.top + 8,
    inBar: bar.innerText.includes('Tap a set'),
    onScreen: hr.left >= 0 && hr.right <= window.innerWidth && hr.top >= 0,
  };
});
console.log('hint tooltip:', JSON.stringify(hintBox));
await phone.screenshot({ path: `${OUT}/Z9-hint.png` });
await phone.evaluate(() => window.__mdStore.getState().setTargeting(null));
await phone.waitForTimeout(700);
const shapes = await phone.evaluate(() => window.__shapes);
console.log(`\ndraw-2 flight on the phone: ${shapes.length} samples`);
if (shapes.length) {
  const rs = shapes.map((s) => s.r);
  const bad = rs.filter((r) => Math.abs(r - 0.712) > 0.05);
  console.log(`  aspect ${Math.min(...rs)} .. ${Math.max(...rs)} (card is 0.712); distorted ${bad.length}/${rs.length}`);
  console.log(`  width   ${Math.min(...shapes.map((s) => s.w)).toFixed(1)} .. ${Math.max(...shapes.map((s) => s.w)).toFixed(1)} px`);
}

// double press still required mid-turn
const v2 = await view(phone);
if (v2.turn === v2.you && v2.playsLeft > 0) {
  const b2 = phone.locator('.action-bar button.end-turn').first();
  await b2.click(); await phone.waitForTimeout(250);
  const armed = await b2.innerText();
  console.log(`mid-turn first press shows: "${armed}" ${/confirm/i.test(armed) ? 'OK' : 'NOT ARMED'}`);
}
await browser.close();
