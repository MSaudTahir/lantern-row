// Checks that the things that open on top really are on top: the wild colour slots over the deck,
// the log drawer and the settings menu over the hand.
import { chromePath } from '../lib/chrome.mjs';
import { enter } from '../lib/enter.mjs';
import { chromium } from 'playwright-core';
const URL = process.env.MD_URL || 'http://localhost:3400';
const OUT = '.check-output';
const browser = await chromium.launch({ executablePath: chromePath(), headless: true });
const mk = async (vp) => { const p = await (await browser.newContext({ viewport: vp, deviceScaleFactor: 2 })).newPage(); p.on('pageerror', (e) => console.log('[pageerror]', e.message)); return p; };
const a = await mk({ width: 1440, height: 900 });
const b = await mk({ width: 900, height: 700 });
await a.goto(URL, { waitUntil: 'networkidle' });
await enter(a, 'Alice'); await a.click('text=Host a game'); await a.waitForTimeout(450);
const code = (await a.locator('.room-code-btn').first().innerText()).replace(/[^A-Z0-9]/g, '').slice(0, 4);
await b.goto(URL, { waitUntil: 'networkidle' });
await enter(b, 'Bob'); await b.fill('#code-input', code); await b.click('.join-row button'); await b.waitForTimeout(300);
await a.click('text=Start Game'); await a.waitForTimeout(1500);

// 1. colour slots, forced on so the check does not depend on the deal
const slots = await a.evaluate(() => {
  const st = window.__mdStore.getState();
  const id = st.view.players.find((p) => p.id === st.view.you).hand[0];
  st.setTargeting({ kind: 'propColor', cardId: id, colors: ['red', 'yellow'], prompt: 'test' });
  return true;
});
await a.waitForTimeout(600);
const slotCheck = await a.evaluate(() => {
  const out = [];
  document.querySelectorAll('.color-slot').forEach((el) => {
    const r = el.getBoundingClientRect();
    const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    out.push({ color: el.dataset.color, w: Math.round(r.width), onTop: !!(top && (top === el || el.contains(top))), topEl: top?.className?.toString().slice(0, 40) });
  });
  return out;
});
console.log('\n[wild colour slots]');
for (const s of slotCheck) console.log(`  ${String(s.color).padEnd(8)} ${s.onTop ? 'on top' : `COVERED by ${s.topEl}`}`);
await a.screenshot({ path: `${OUT}/z-colour-slots.png` });
await a.evaluate(() => window.__mdStore.getState().setTargeting(null));

// 2. log drawer over the hand
await a.locator('.ab-tools button').first().click();
await a.waitForTimeout(500);
const logCheck = await a.evaluate(() => {
  const d = document.querySelector('.log-drawer');
  const r = d.getBoundingClientRect();
  const pts = [[r.left + 30, r.bottom - 30], [r.left + r.width / 2, r.bottom - 60]];
  return pts.map(([x, y]) => { const t = document.elementFromPoint(x, y); return { inside: !!(t && d.contains(t)), topEl: t?.className?.toString().slice(0, 40) }; });
});
console.log('[log drawer]  ', logCheck.every((c) => c.inside) ? 'on top of the hand' : `COVERED: ${JSON.stringify(logCheck)}`);
await a.screenshot({ path: `${OUT}/z-log.png` });
await a.locator('.log-head button').click();
await a.waitForTimeout(300);

// 3. settings menu over the hand
await a.locator('.ab-tools .menu-wrap button').click();
await a.waitForTimeout(500);
const menuCheck = await a.evaluate(() => {
  const m = document.querySelector('.menu-pop');
  const r = m.getBoundingClientRect();
  const pts = [[r.left + 30, r.bottom - 25], [r.left + r.width / 2, r.top + r.height / 2]];
  return pts.map(([x, y]) => { const t = document.elementFromPoint(x, y); return { inside: !!(t && m.contains(t)), topEl: t?.className?.toString().slice(0, 40) }; });
});
console.log('[settings menu]', menuCheck.every((c) => c.inside) ? 'on top of the hand' : `COVERED: ${JSON.stringify(menuCheck)}`);
await a.screenshot({ path: `${OUT}/z-menu.png` });
await browser.close();
