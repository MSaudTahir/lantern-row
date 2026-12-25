// Every floating seat group must sit fully inside the scene, on a phone and on a desktop, with
// 6 players and with 2.
import { chromePath } from '../lib/chrome.mjs';
import { enter } from '../lib/enter.mjs';
import { chromium } from 'playwright-core';
const URL = process.env.MD_URL || 'http://localhost:3400';
const OUT = '.check-output';
const browser = await chromium.launch({ executablePath: chromePath(), headless: true });

async function run(count, vp, label, shot) {
  const pages = [];
  for (let i = 0; i < count; i++) {
    const ctx = await browser.newContext({ viewport: i === 0 ? vp : { width: 900, height: 700 }, deviceScaleFactor: i === 0 ? 2 : 1 });
    const p = await ctx.newPage();
    p.on('pageerror', (e) => console.log(`[${label} pageerror]`, e.message));
    pages.push(p);
  }
  const names = ['Ann', 'Ben', 'Cat', 'Dan', 'Eve', 'Fay', 'Gus', 'Hal'].slice(0, count);
  const [host, ...rest] = pages;
  await host.goto(URL, { waitUntil: 'networkidle' });
  await enter(host, names[0]);
  await host.click('text=Host a game');
  await host.waitForTimeout(450);
  const code = (await host.locator('.room-code-btn').first().innerText()).replace(/[^A-Z0-9]/g, '').slice(0, 4);
  for (let i = 0; i < rest.length; i++) {
    await rest[i].goto(URL, { waitUntil: 'networkidle' });
    await enter(rest[i], names[i + 1]);
    await rest[i].fill('#code-input', code);
    await rest[i].click('.join-row button');
    await rest[i].waitForTimeout(250);
  }
  await host.click('text=Start Game');
  await host.waitForTimeout(1600);

  const report = await host.evaluate(() => {
    const scene = document.querySelector('.scene3d').getBoundingClientRect();
    return [...document.querySelectorAll('.float-seat')].map((el) => {
      const r = el.getBoundingClientRect();
      const p0 = el.querySelector('.fs-plate').getBoundingClientRect();
      // the pointer arrow orbits outside the plate's own box, so it counts as part of the bubble
      const ar = el.querySelector('.fs-arrow')?.getBoundingClientRect();
      const plate = ar
        ? { left: Math.min(p0.left, ar.left), right: Math.max(p0.right, ar.right), top: Math.min(p0.top, ar.top), bottom: Math.max(p0.bottom, ar.bottom) }
        : p0;
      return {
        name: el.querySelector('strong').innerText,
        group: { l: Math.round(r.left - scene.left), t: Math.round(r.top - scene.top), r: Math.round(scene.right - r.right), b: Math.round(scene.bottom - r.bottom) },
        plate: { l: Math.round(plate.left - scene.left), t: Math.round(plate.top - scene.top), r: Math.round(scene.right - plate.right), b: Math.round(scene.bottom - plate.bottom) },
        plateInside: plate.left >= scene.left - 1 && plate.right <= scene.right + 1 && plate.top >= scene.top - 1 && plate.bottom <= scene.bottom + 1,
        arrow: !!el.querySelector('.fs-arrow'),
      };
    });
  });
  console.log(`\n[${label}] ${count} players`);
  let bad = 0;
  for (const s of report) {
    const o = s.plate;
    if (!s.plateInside) bad++;
    console.log(`  ${s.name.padEnd(5)} plate gaps l/t/r/b ${String(o.l).padStart(4)} ${String(o.t).padStart(4)} ${String(o.r).padStart(4)} ${String(o.b).padStart(4)}  inside: ${s.plateInside}  arrow: ${s.arrow}`);
  }
  console.log(`  ${bad === 0 ? 'ALL NAME PLATES INSIDE THE SCENE' : `${bad} NAME PLATE(S) OUT OF BOUNDS`}`);
  await host.screenshot({ path: `${OUT}/${shot}` });

  // and again after zooming in and dragging the table about, which is when seats leave the view
  const box = await host.locator('.scene3d').boundingBox();
  for (let i = 0; i < 3; i++) { await host.mouse.move(box.x + box.width / 2, box.y + box.height / 2); await host.mouse.wheel(0, -200); await host.waitForTimeout(120); }
  const drags = [[0.5, 0.8, 0.5, 0.2], [0.2, 0.5, 0.8, 0.5], [0.5, 0.2, 0.5, 0.85]];
  let worst = 0; let worstWho = '';
  for (const [x1, y1, x2, y2] of drags) {
    await host.mouse.move(box.x + box.width * x1, box.y + box.height * y1);
    await host.mouse.down();
    await host.mouse.move(box.x + box.width * x2, box.y + box.height * y2, { steps: 14 });
    await host.mouse.up();
    await host.waitForTimeout(350);
    const out = await host.evaluate(() => {
      const scene = document.querySelector('.scene3d').getBoundingClientRect();
      let worstPx = 0; let who = '';
      document.querySelectorAll('.float-seat').forEach((el) => {
        const p0 = el.querySelector('.fs-plate').getBoundingClientRect();
        const ar = el.querySelector('.fs-arrow')?.getBoundingClientRect();
        const b = ar ? { left: Math.min(p0.left, ar.left), right: Math.max(p0.right, ar.right), top: Math.min(p0.top, ar.top), bottom: Math.max(p0.bottom, ar.bottom) } : p0;
        const over = Math.max(scene.top - b.top, b.bottom - scene.bottom, scene.left - b.left, b.right - scene.right);
        if (over > worstPx) {
          worstPx = over;
          const side = [['top', scene.top - b.top], ['bottom', b.bottom - scene.bottom], ['left', scene.left - b.left], ['right', b.right - scene.right]].sort((x, y) => y[1] - x[1])[0][0];
          who = `${el.querySelector('strong').innerText} ${side}${ar ? ' (arrow)' : ''}`;
        }
      });
      return { px: Math.round(worstPx), who };
    });
    if (out.px > worst) { worst = out.px; worstWho = out.who; }
  }
  console.log(`  after zooming and panning: worst overflow ${worst}px ${worstWho} ${worst <= 1 ? '— still inside' : '— OUT OF BOUNDS'}`);
  await host.screenshot({ path: `${OUT}/panned-${shot}` });
  for (const p of pages) await p.context().close();
}

await run(5, { width: 390, height: 844 }, 'phone', 'ZA-phone-5p.png');
await run(5, { width: 1440, height: 900 }, 'desktop', 'ZB-desktop-5p.png');
await run(2, { width: 390, height: 844 }, 'phone', 'ZC-phone-2p.png');
await browser.close();
