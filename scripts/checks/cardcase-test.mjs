// Opens the deck from the home screen, screenshots every shelf so the art can be reviewed, and swaps
// a favourite. Usage: bun scripts/checks/cardcase-test.mjs [output folder]
import { chromePath } from '../lib/chrome.mjs';
import { enter } from '../lib/enter.mjs';
import { chromium } from 'playwright-core';
const URL = process.env.MD_URL || 'http://localhost:3400';
const OUT = process.argv[2] || process.env.OUT || '.check-output';
const browser = await chromium.launch({ executablePath: chromePath(), headless: true });
let failed = 0;
const check = (name, ok, extra = '') => { if (!ok) failed++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}`, extra); };

await Promise.all([['desktop', { width: 1280, height: 860 }], ['phone', { width: 375, height: 740 }]].map(async ([name, viewport]) => {
  const page = await (await browser.newContext({ viewport, deviceScaleFactor: 2 })).newPage();
  page.setDefaultTimeout(8000);
  page.on('pageerror', (e) => check(`${name}: no page errors`, false, e.message));
  await page.goto(URL);
  await enter(page, 'Ann');
  await page.click('[data-tab=decks]');
  await page.waitForSelector('.home-deck');
  const ms = await page.evaluate(async () => {
    const t = performance.now();
    document.querySelector('.home-deck').click();
    await new Promise((r) => { requestAnimationFrame(() => requestAnimationFrame(r)); });
    return Math.round(performance.now() - t);
  });
  check(`${name}: opens quickly`, ms < 150, `${ms} ms`);
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${OUT}/deck-${name}-sets.png` });
  await page.click('.col-jump >> text=Actions');
  await page.waitForTimeout(700);
  await page.screenshot({ path: `${OUT}/deck-${name}-actions.png` });
  await page.locator('.col-shelf[data-shelf="actions"] .col-card').first().click();
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${OUT}/deck-${name}-open.png` });
  const picked = await page.innerText('.col-about strong');
  await page.click('.col-about .btn.block');
  await page.waitForTimeout(200);
  const fit = await page.evaluate(() => {
    const f = document.querySelector('.col-frame').getBoundingClientRect();
    return [...document.querySelectorAll('.col-side *, .col-head *')].every((e) => {
      const r = e.getBoundingClientRect();
      return !r.width || e.closest('svg') || (r.right <= f.right + 1 && r.bottom <= f.bottom + 1 && r.left >= f.left - 1);
    });
  });
  check(`${name}: nothing runs off the popup`, fit);
  await page.click('[aria-label="Close"]');
  await page.waitForTimeout(400);
  await page.click('[data-tab=play]');
  const home = await page.locator('.home-fave').evaluateAll((els) => els.map((e) => e.title));
  check(`${name}: the swapped card is on the home screen`, home.length === 3 && home.includes(picked), home.join(', '));
  check(`${name}: the popup is gone`, await page.locator('.collection').count() === 0);
}));
await browser.close();
console.log(failed ? `${failed} CHECK(S) FAILED` : 'DECK CHECKS PASSED');
process.exit(failed ? 1 : 0);
