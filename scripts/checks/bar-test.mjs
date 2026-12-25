// The bar at the bottom of the game, in every state and at every width: nothing overlaps or hangs off it.
import { chromium } from 'playwright-core';
import { chromePath } from '../lib/chrome.mjs';
import { enter } from '../lib/enter.mjs';
const URL = process.env.MD_URL || 'http://localhost:3400', S = process.env.OUT || '.check-output', b = await chromium.launch({ executablePath: chromePath() });
const run = async (label, w, h) => {
  const mk = async () => { const c = await b.newContext({ viewport: { width: w, height: h }, hasTouch: w < 900, isMobile: w < 900, deviceScaleFactor: 2, reducedMotion: 'reduce' }); const p = await c.newPage(); p.on('pageerror', (e) => { process.exitCode = 1; console.log('page error', e.message); }); return p; };
  const [a, z] = [await mk(), await mk()];
  await a.goto(URL); await enter(a, 'Ann');
  await a.click('text=Host a game'); await a.waitForFunction(() => window.__mdStore.getState().lobby);
  const code = await a.evaluate(() => window.__mdStore.getState().lobby.roomId);
  await z.goto(URL); await enter(z, 'Bartholomew'); await z.fill('#code-input', code); await z.click('.join-row button');
  await a.click('button:not([disabled]):has-text("Start Game")');
  await a.waitForSelector('.action-dock'); await a.waitForTimeout(2500);
  const states = {
    turn: (v) => { v.turn = v.you; v.playsLeft = 3; }, armed: (v) => { v.turn = v.you; v.playsLeft = 2; },
    count: (v) => { v.turn = v.you; v.playsLeft = 0; }, wait: (v) => { v.turn = v.order.find((x) => x !== v.you); v.playsLeft = 2; },
    pay: (v) => { v.turn = v.order.find((x) => x !== v.you); v.pending = { type: 'debtCollector', actor: v.turn, amount: 5, queue: [v.you], responses: {}, targets: [v.you] }; },
    colours: (v) => { v.turn = v.you; v.pending = null; v.playsLeft = 2; }, rent: () => {},
  };
  for (const [name, fn] of Object.entries(states)) {
    await a.evaluate(([src, name]) => {
      const st = window.__mdStore.getState(), v = structuredClone(st.view); v.pending = null; v.events = [];
      const me = v.players.find((p) => p.id === v.you);
      const all = Array.from({ length: 106 }, (_, i) => `c${i}`).map((id) => window.__mdCardById(id));
      const find = (f) => all.filter(f).map((c) => c.id);
      me.sets = [{ color: 'brown', cards: find((c) => !c.wild && c.colors?.[0] === 'brown').slice(0, 2), house: null, hotel: null }];
      me.bank = find((c) => c.kind === 'money').slice(0, 5);
      const dr = find((c) => c.action === 'doubleRent')[0], jsn = find((c) => c.action === 'justSayNo')[0], act = find((c) => c.action === 'passGo')[0];
      me.hand = [dr, jsn, act].filter(Boolean);
      eval(`(${src})`)(v); st.setTargeting(null); window.__mdStore.setState({ view: v });
      if (name === 'colours') st.setTargeting({ kind: 'propColor', cardId: act, colors: ['brown', 'lightblue', 'pink', 'orange', 'red', 'yellow', 'green', 'darkblue', 'railroad', 'utility'], prompt: 'Pick a colour' });
      if (name === 'pay') st.setTargeting({ kind: 'pay', amount: 5, selected: [] });
      if (name === 'rent') st.setTargeting({ kind: 'rentConfirm', cardId: act, color: 'brown', doubles: [dr], doubleIds: [] });
    }, [fn.toString(), name]);
    await a.waitForTimeout(350);
    if (name === 'armed') { const s = a.locator('.hand-slot').first(); await s.click(); if (!(await a.locator('.hand-slot.armed').count())) await a.locator('.hand-slot.front, .hand-slot').first().click(); }
    if (name === 'count') await a.waitForTimeout(2300);
    await a.waitForTimeout(400);
    const box = await a.locator('.action-dock').boundingBox();
    await a.screenshot({ path: `${S}/bar-${label}-${name}.png`, clip: { x: 0, y: box.y - 60, width: w, height: h - box.y + 60 } });
    if (name === 'turn') await a.screenshot({ path: `${S}/bar-${label}-full.png` });
    const bad = await a.evaluate(() => { const d = document.querySelector('.action-dock').getBoundingClientRect(); const els = [...document.querySelectorAll('.action-dock :is(button, .status, .status-row, .play-ring, .bank-chip)')].filter((e) => !e.closest('.ab-chips') && e.offsetParent && getComputedStyle(e).display !== 'none'); const r = els.map((e) => [e, e.getBoundingClientRect()]); const out = r.filter(([, x]) => x.left < d.left || x.right > d.right + 1 || x.top < d.top || x.bottom > d.bottom + 1).map(([e]) => 'out ' + e.className); for (const [e, x] of r) for (const [f, y] of r) if (e !== f && !e.contains(f) && !f.contains(e) && x.right > y.left + 1 && y.right > x.left + 1 && x.bottom > y.top + 1 && y.bottom > x.top + 1) out.push(`${e.className} x ${f.className}`); return [...new Set(out)]; });
    if (bad.length) { process.exitCode = 1; console.log('FAIL', label, name, bad.join(' | ')); }
  }
};
await Promise.all([run('phone', 390, 780), run('small', 320, 568), run('mid', 360, 640), run('desk', 1280, 800), run('side', 852, 393)].map((p) => p.catch((e) => { process.exitCode = 1; console.log(String(e).slice(0, 300)); })));
await b.close();
if (!process.exitCode) console.log('BAR FITS EVERYWHERE');
