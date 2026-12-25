// Layout + animation verification. Desktop and phone.
import { chromePath } from '../lib/chrome.mjs';
import { enter } from '../lib/enter.mjs';
import { chromium } from 'playwright-core';
const URL = process.env.MD_URL || 'http://localhost:3400';
const OUT = process.env.OUT || '.check-output';
const browser = await chromium.launch({ executablePath: chromePath(), headless: true });

async function mk(vp, name) {
  const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: 2, hasTouch: vp.width < 600 });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => console.log(`[${name} pageerror]`, e.message));
  return page;
}

async function hostGame(page, name) {
  await page.goto(URL, { waitUntil: 'networkidle' });
  await enter(page, name);
  await page.click('text=Host a game');
  await page.waitForTimeout(500);
  return (await page.locator('.room-code-display strong, .room-code-btn').first().innerText()).replace(/[^A-Z0-9]/g, '').slice(0, 4);
}
async function joinGame(page, name, code) {
  await page.goto(URL, { waitUntil: 'networkidle' });
  await enter(page, name);
  await page.fill('#code-input', code);
  await page.click('.join-row button');
  await page.waitForTimeout(400);
}

async function metrics(page, label) {
  const m = await page.evaluate(() => {
    const scene = document.querySelector('.scene3d');
    const plane = document.querySelector('.plane3d');
    const sr = scene.getBoundingClientRect();
    const pr = plane.getBoundingClientRect();
    const mine = document.querySelector('.seat-zone.mine .c3.card');
    const theirs = document.querySelector('.fs-card, .seat-zone:not(.mine) .c3.card');
    const dock = document.querySelector('.hand-dock');
    const r = (e) => { const b = e?.getBoundingClientRect(); return b ? { w: +b.width.toFixed(1), h: +b.height.toFixed(1), bottom: +b.bottom.toFixed(1) } : null; };
    const slots = [...document.querySelectorAll('.hand-dock [data-card-id]')].map((e) => e.getBoundingClientRect());
    // The wheel should be one smooth arc: heights fall away from the middle, never up and down.
    const centres = [...document.querySelectorAll('.hand-slot')].map((e) => { const b = e.getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height / 2 }; }).sort((a, b) => a.x - b.x);
    const mid = Math.floor(centres.length / 2);
    let bumps = 0;
    for (let i = 1; i < centres.length; i++) {
      const goingRight = i > mid;
      const d = centres[i].y - centres[i - 1].y;
      if (Math.abs(d) < 0.5) continue;
      if (goingRight ? d < 0 : d > 0) bumps++;   // a dip on the way out is the old W shape
    }
    const visible = slots.filter((b) => b.width > 2);
    return {
      scene: r(scene), planeFill: { w: +(pr.width / sr.width).toFixed(2), h: +(pr.height / sr.height).toFixed(2) },
      myCard: r(mine), theirCard: r(theirs), dockBottom: r(dock)?.bottom, viewportH: window.innerHeight,
      hand: {
        arcBumps: bumps,
        arcYs: centres.map((c) => Math.round(c.y)),
        count: slots.length,
        leftMost: Math.round(Math.min(...visible.map((b) => b.left))),
        rightMost: Math.round(Math.max(...visible.map((b) => b.right))),
        vw: window.innerWidth,
      },
    };
  });
  console.log(`\n[${label}]`);
  console.log('  scene            ', JSON.stringify(m.scene));
  console.log('  plane fills scene', JSON.stringify(m.planeFill));
  console.log('  my card          ', JSON.stringify(m.myCard));
  console.log('  opponent card    ', JSON.stringify(m.theirCard));
  console.log('  hand bottom vs vp', m.dockBottom, 'vs', m.viewportH);
  console.log('  hand spans       ', `${m.hand.leftMost} .. ${m.hand.rightMost} of 0 .. ${m.hand.vw}`,
    m.hand.leftMost >= -1 && m.hand.rightMost <= m.hand.vw + 1 ? 'FITS' : 'SPILLS OFF SCREEN');
  console.log('  fan curve        ', JSON.stringify(m.hand.arcYs), m.hand.arcBumps === 0 ? 'smooth arc' : `${m.hand.arcBumps} KINK(S)`);
  return m;
}

// ---------- desktop + phone, same game ----------
const desk = await mk({ width: 1440, height: 900 }, 'desk');
const phone = await mk({ width: 390, height: 844 }, 'phone');
const code = await hostGame(desk, 'Alice');
await joinGame(phone, 'Bob', code);
await desk.click('text=Start Game');
await desk.waitForTimeout(1400);

const d = await metrics(desk, 'desktop 1440x900');
await desk.screenshot({ path: `${OUT}/Z1-desktop.png` });
const p = await metrics(phone, 'phone 390x844');
await phone.screenshot({ path: `${OUT}/Z2-phone.png` });

for (const [lbl, m] of [['desktop', d], ['phone', p]]) {
  if (m.myCard && m.theirCard) {
    const diff = Math.abs(m.myCard.w - m.theirCard.w) / m.myCard.w;
    console.log(`  ${lbl}: card width mine=${m.myCard.w} theirs=${m.theirCard.w} -> ${(diff * 100).toFixed(1)}% apart ${diff < 0.06 ? 'OK' : 'MISMATCH'}`);
  }
  if (m.dockBottom > m.viewportH + 1) console.log(`  ${lbl}: HAND OVERFLOWS the viewport by ${(m.dockBottom - m.viewportH).toFixed(1)}px`);
}

await browser.close();
