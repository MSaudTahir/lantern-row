// The host leaving a shared waiting room hands it over; leaving alone closes it.
import { chromePath } from '../lib/chrome.mjs';
import { enter } from '../lib/enter.mjs';
import { chromium } from 'playwright-core';
const URL = 'http://localhost:3400';
const OUT = '.check-output';
const b = await chromium.launch({ executablePath: chromePath(), headless: true });
const mk = async () => (await (await b.newContext({ viewport: { width: 900, height: 900 }, deviceScaleFactor: 2 })).newPage());
const a = await mk(); const c = await mk();
await a.goto(URL, { waitUntil: 'networkidle' });
await enter(a, 'Alice'); await a.click('text=Host a game'); await a.waitForTimeout(400);
const code = (await a.locator('.room-code-btn').first().innerText()).replace(/[^A-Z0-9]/g, '').slice(0, 4);

console.log('host alone  — buttons:', (await a.locator('.lobby-foot').innerText()).replace(/\n/g, ' | '));
await a.screenshot({ path: `${OUT}/lobby-host-alone.png` });

await c.goto(URL, { waitUntil: 'networkidle' });
await enter(c, 'Bob'); await c.fill('#code-input', code); await c.click('.join-row button');
await c.waitForTimeout(500);
console.log('host with Bob — buttons:', (await a.locator('.lobby-foot').innerText()).replace(/\n/g, ' | '));
await a.screenshot({ path: `${OUT}/lobby-host-with-guest.png` });

// host leaves: Bob should take over and still be able to close the room
await a.locator('.lobby-foot button', { hasText: 'Leave' }).click();
await a.locator('.modal-actions .btn.danger').click();
await a.waitForTimeout(700);
const bobSees = await c.evaluate(() => {
  const lob = window.__mdStore.getState().lobby;
  return { host: lob.hostId === window.__mdStore.getState().myPid, players: lob.players.length, buttons: document.querySelector('.lobby-foot')?.innerText.replace(/\n/g, ' | ') };
});
console.log('after the host left — Bob is host:', bobSees.host, '| players:', bobSees.players, '| buttons:', bobSees.buttons);
await c.locator('.lobby-foot button', { hasText: 'Close Game' }).click();
await c.locator('.modal-actions .btn.danger').click();
await c.waitForTimeout(700);
const closed = await c.evaluate(() => !window.__mdStore.getState().lobby);
console.log('new host could close it:', closed);
await b.close();
