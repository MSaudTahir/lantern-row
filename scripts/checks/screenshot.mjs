// Dev tool: launches the app in headless Chrome, hosts a game with N players, and saves
// screenshots so changes can be checked visually without a real browser.
//
// Usage:
//   node server/server.js &          # (or PORT=xxxx node server/server.js &)
//   node scripts/checks/screenshot.mjs [url] [playerCount] [outDir]
//
// Requires system Chrome at /usr/bin/google-chrome and the "playwright-core" package
// (npm install --no-save playwright-core).

import { chromePath } from '../lib/chrome.mjs';
import { enter } from '../lib/enter.mjs';
import { chromium } from 'playwright-core';

const URL = process.argv[2] || process.env.MD_URL || 'http://localhost:3400';
const PLAYERS = Number(process.argv[3] || 2);
const outDir = process.argv[4] || '.';

const NAMES = ['Alice', 'Bob', 'Carol', 'Dave', 'Erin', 'Frank', 'Grace', 'Hank'].slice(0, Math.max(2, Math.min(8, PLAYERS)));

const browser = await chromium.launch({ executablePath: chromePath(), headless: true });
const pages = [];

for (const name of NAMES) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => console.log(`[${name} pageerror]`, e.message));
  pages.push(page);
}

const [host, ...guests] = pages;

await host.goto(URL, { waitUntil: 'networkidle' });
await host.screenshot({ path: `${outDir}/home.png` });
console.log('saved home.png');

await enter(host, NAMES[0]);
await host.click('text=Host a game');
await host.waitForTimeout(400);
const codeText = await host.locator('.room-code-display strong').textContent();
console.log('Room code:', codeText);

await host.screenshot({ path: `${outDir}/lobby.png` });
console.log('saved lobby.png');

for (let i = 0; i < guests.length; i++) {
  const page = guests[i];
  await page.goto(URL, { waitUntil: 'networkidle' });
  await enter(page, NAMES[i + 1]);
  await page.fill('#code-input', codeText);
  await page.click('.join-row button');
  await page.waitForTimeout(250);
}

await host.click('text=Start Game');
await host.waitForTimeout(1200);

await host.screenshot({ path: `${outDir}/game.png` });
console.log('saved game.png');

const handBox = await host.locator('.hand-fan').boundingBox();
if (handBox) {
  await host.screenshot({ path: `${outDir}/hand-closeup.png`, clip: handBox });
  console.log('saved hand-closeup.png');
}

await browser.close();
