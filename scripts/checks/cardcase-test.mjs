// Opens the lobby card case and screenshots every tab, so the whole deck's art can be reviewed.
import { chromePath } from '../lib/chrome.mjs';
import { chromium } from 'playwright-core';
const URL = process.env.MD_URL || 'http://localhost:3400';
const OUT = process.argv[2] || '.';
const browser = await chromium.launch({ executablePath: chromePath(), headless: true });
const ctx = await browser.newContext({ viewport: { width: 1280, height: 1000 }, deviceScaleFactor: 2 });
const page = await ctx.newPage();
page.on('pageerror', (e) => console.log('[pageerror]', e.message));
await page.goto(URL, { waitUntil: 'networkidle' });
await page.click('text=Card case');
await page.waitForTimeout(600);
for (const tab of ['Properties', 'Actions', 'Rent', 'Money']) {
  await page.locator('.case-tabs button', { hasText: tab }).first().click();
  await page.waitForTimeout(400);
  const n = await page.locator('.case-slot').count();
  console.log(`${tab}: ${n} cards`);
  await page.screenshot({ path: `${OUT}/case-${tab.toLowerCase()}.png` });
}
// and one card open full size
await page.locator('.case-slot').first().click();
await page.waitForTimeout(600);
await page.screenshot({ path: `${OUT}/case-viewer.png` });
await browser.close();
