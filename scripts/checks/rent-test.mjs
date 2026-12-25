// Plays properties until a rent card in hand matches a set on the table, then drags the rent card
// onto that set and checks the rent actually went out — no extra confirmation taps.
import { chromePath } from '../lib/chrome.mjs';
import { enter } from '../lib/enter.mjs';
import { chromium } from 'playwright-core';
const URL = process.env.MD_URL || 'http://localhost:3400';
const OUT = '.check-output';
const browser = await chromium.launch({ executablePath: chromePath(), headless: true });
const mk = async (vp) => {
  const p = await (await browser.newContext({ viewport: vp, deviceScaleFactor: 2 })).newPage();
  p.on('pageerror', (e) => console.log('[pageerror]', e.message));
  p.setDefaultTimeout(4000);
  return p;
};
const view = (p) => p.evaluate(() => window.__mdStore?.getState().view || null);
const cards = (p, ids) => p.evaluate((xs) => xs.map((id) => {
  const c = window.__mdCardById(id);
  return { id, kind: c.kind, action: c.action, colors: c.colors, wild: !!c.wild };
}), ids);

async function clearDiscard(p) {
  for (let i = 0; i < 10; i++) {
    const t = await p.evaluate(() => window.__mdStore?.getState().targeting || null);
    if (!t || t.kind !== 'discard') return;
    const v = await view(p);
    for (const id of v.players.find((x) => x.id === v.you).hand.slice(0, t.need)) {
      await p.locator(`.hand-dock [data-card-id="${id}"]`).first().click().catch(() => {});
      await p.waitForTimeout(140);
    }
    await p.locator('.action-bar button', { hasText: 'Discard' }).first().click().catch(() => {});
    await p.waitForTimeout(600);
  }
}
async function endTurn(p) {
  await clearDiscard(p);
  const b = p.locator('.action-bar button.end-turn').first();
  await b.click().catch(() => {});
  await p.waitForTimeout(240);
  if (/Confirm/i.test(await b.innerText().catch(() => ''))) await b.click().catch(() => {});
  await p.waitForTimeout(900);
  await clearDiscard(p);
}
async function twoTap(p, id) {
  const sel = `.hand-dock [data-card-id="${id}"]`;
  await p.locator(sel).first().click().catch(() => {});
  await p.waitForTimeout(200);
  await p.locator(sel).first().click().catch(() => {});
  await p.waitForTimeout(700);
}

const a = await mk({ width: 1440, height: 900 });
const b2 = await mk({ width: 900, height: 700 });
await a.goto(URL, { waitUntil: 'networkidle' });
await enter(a, 'Alice');
await a.click('text=Host a game');
await a.waitForTimeout(450);
const code = (await a.locator('.room-code-btn').first().innerText()).replace(/[^A-Z0-9]/g, '').slice(0, 4);
await b2.goto(URL, { waitUntil: 'networkidle' });
await enter(b2, 'Bob');
await b2.fill('#code-input', code);
await b2.click('.join-row button');
await b2.waitForTimeout(300);
await a.click('text=Start Game');
await a.waitForTimeout(1500);

let charged = null;
for (let turn = 0; turn < 60 && !charged; turn++) {
  if (turn % 5 === 0) console.log(`  …turn ${turn}`);
  let actor = null;
  for (const p of [a, b2]) { const v = await view(p); if (v && v.phase === 'playing' && v.turn === v.you) actor = p; }
  if (!actor) { await a.waitForTimeout(300); continue; }

  for (let play = 0; play < 3; play++) {
    const v = await view(actor);
    if (!v || v.turn !== v.you || v.playsLeft <= 0 || v.winner) break;
    const me = v.players.find((x) => x.id === v.you);
    const hand = await cards(actor, me.hand);

    // A rent card we can actually charge with, on the page we can watch
    const rent = hand.find((c) => c.kind === 'rent' && (c.colors === 'any'
      ? me.sets.some((s) => s.cards.length)
      : c.colors.some((col) => me.sets.some((s) => s.color === col && s.cards.length))));
    if (rent) {
      const color = rent.colors === 'any'
        ? me.sets.find((s) => s.cards.length).color
        : rent.colors.find((col) => me.sets.some((s) => s.color === col && s.cards.length));
      const from = await actor.locator(`.hand-dock [data-card-id="${rent.id}"]`).first().boundingBox();
      const to = await actor.locator(`.seat-zone.mine .felt-stack[data-color="${color}"]`).first().boundingBox();
      if (from && to) {
        const before = await view(actor);
        await actor.mouse.move(from.x + from.width / 2, from.y + 30);
        await actor.mouse.down();
        await actor.mouse.move(from.x + from.width / 2, from.y - 70, { steps: 5 });
        await actor.mouse.move(to.x + to.width / 2, to.y + to.height / 2, { steps: 12 });
        await actor.mouse.up();
        await actor.waitForTimeout(900);
        const t = await actor.evaluate(() => window.__mdStore.getState().targeting);
        const bar = await actor.locator('.action-bar').innerText();
        const after = await view(actor);
        charged = {
          wild: rent.colors === 'any',
          color,
          targetingAfterDrop: t ? t.kind : null,
          bar: bar.replace(/\s+/g, ' ').trim(),
          pending: after.pending?.type || null,
          log: after.log.slice(-2).map((e) => e.text),
          playsBefore: before.playsLeft,
          playsAfter: after.playsLeft,
        };
        break;
      }
    }

    // otherwise keep building: play any property, else bank money
    const prop = hand.find((c) => c.kind === 'property' && !c.wild && c.colors !== 'any');
    const money = hand.find((c) => c.kind === 'money');
    const pick = prop || money || hand.find((c) => c.action === 'passGo'); // anything else would ask for a target
    if (!pick) break;
    await twoTap(actor, pick.id);
  }
  if (charged) break;
  await endTurn(actor);
}

if (!charged) console.log('no chargeable rent came up');
else {
  console.log('\n[rent by drag & drop]');
  console.log('  colour charged      ', charged.color, charged.wild ? '(wild rent)' : '(two-colour rent)');
  console.log('  plays used          ', charged.playsBefore, '->', charged.playsAfter);
  console.log('  targeting after drop', charged.targetingAfterDrop, '(null = sent straight away)');
  console.log('  pending on server   ', charged.pending);
  console.log('  action bar          ', JSON.stringify(charged.bar.slice(0, 90)));
  console.log('  log                 ', JSON.stringify(charged.log));
  await a.screenshot({ path: `${OUT}/rent-after-drop.png` });
}
await browser.close();
