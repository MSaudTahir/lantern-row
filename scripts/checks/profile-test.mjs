// The server remembering a browser: name, picture and counts come back after the page's own storage is
// wiped, a finished game is counted by the server, and deleting really deletes. Its own server and a
// throwaway database; pass --cloudflare to run it against the Cloudflare version.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import WebSocket from 'ws';
import { chromium } from 'playwright-core';
import { chromePath } from '../lib/chrome.mjs';
import { decide } from '../lib/brain.mjs';
import { enter } from '../lib/enter.mjs';

const cloud = process.argv.includes('--cloudflare');
const PORT = cloud ? 3475 : 3474;
const URL = `http://localhost:${PORT}`;
const store = fs.mkdtempSync(path.join(os.tmpdir(), 'third-set-'));
let proc;
async function up() {
  proc = cloud
    ? spawn('node_modules/.bin/wrangler', ['dev', '--port', String(PORT), '--persist-to', store], { stdio: 'ignore', detached: true })
    : spawn(process.execPath, ['server/server.js'], { stdio: 'ignore', detached: true, env: { ...process.env, PORT: String(PORT), PLAYERS_DB: path.join(store, 'players.db') } });
  for (let i = 0; i < 100; i++) {
    try { if ((await fetch(URL)).ok) return; } catch { /* not yet */ }
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error('server did not start');
}
async function down() {
  const gone = new Promise((r) => proc.once('exit', r));
  process.kill(-proc.pid, 'SIGTERM');
  await gone;
}
let failed = 0;
const check = (name, ok, more = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}`, ok ? '' : more); if (!ok) failed++; };
const browser = await chromium.launch({ executablePath: chromePath() });

// Two scripted players, the first of them in this browser's shoes, play a short game to the end.
async function playGame(cookie) {
  const seat = (headers, first) => {
    const c = { ws: new WebSocket(`ws://localhost:${PORT}/ws`, { headers }), last: {}, n: 0 };
    c.say = (m) => c.ws.send(JSON.stringify(m));
    c.ws.on('open', () => first && c.say(first));
    c.ws.on('message', (raw) => { const m = JSON.parse(raw.toString()); c.last[m.type] = m; if (m.type === 'view') c.n++; });
    return c;
  };
  const until = async (test) => { for (let i = 0; i < 200; i++) { if (test()) return; await new Promise((r) => setTimeout(r, 30)); } throw new Error('timed out'); };
  const a = seat({ Cookie: cookie }, { type: 'hostGame', name: 'Ann', isPublic: false });
  await until(() => a.last.lobby);
  a.say({ type: 'setRules', setsToWin: 1, cashRequired: 0 });
  const b = seat({}, { type: 'joinRoom', name: 'Bot', roomId: a.last.joined.roomId });
  await until(() => b.last.lobby);
  a.say({ type: 'start' });
  await until(() => a.last.view && b.last.view);
  a.last.profile = null;
  for (let i = 0; i < 400 && !a.last.view.view.winner; i++) {
    const c = [a, b].find((x) => decide(x.last.view.view));
    if (!c) { await new Promise((r) => setTimeout(r, 30)); continue; }
    const n = [a.n, b.n];
    c.say(decide(c.last.view.view));
    await until(() => a.n > n[0] && b.n > n[1]);
    await new Promise((r) => setTimeout(r, 55)); // under the server's speed limit
  }
  const won = a.last.view.view.winner === a.last.joined.pid;
  await until(() => a.last.profile);
  a.ws.close(); b.ws.close();
  return won;
}

try {
  await up();
  const context = await browser.newContext({ viewport: { width: 390, height: 780 } });
  const page = await context.newPage();
  page.on('pageerror', (e) => check(`no page errors: ${e.message}`, false));
  const state = () => page.evaluate(() => { const s = window.__mdStore.getState(); return { name: s.name, icon: s.icon, saved: s.saved, games: s.profile.games, wins: s.profile.wins, people: Object.keys(s.profile.people) }; });
  const ready = (saved) => page.waitForFunction((want) => window.__mdStore?.getState().saved === want, saved);
  await page.goto(URL);
  await page.waitForSelector('.name-dialog');
  await ready(false);
  await page.click('[aria-label=owl]');
  await enter(page, 'Ann');
  await ready(true);
  const cookie = (await context.cookies()).find((c) => c.name === 'third-set');
  check('the id is out of reach of page scripts', cookie?.httpOnly && !(await page.evaluate(() => document.cookie)).includes('third-set'));

  await page.evaluate(() => localStorage.clear());
  await down(); await up();
  await page.reload();
  await ready(true);
  let s = await state();
  check('name and picture survive a wiped page and a restarted server', s.name === 'Ann' && s.icon === 'owl', JSON.stringify(s));

  const won = await playGame(`third-set=${cookie.value}`);
  await page.reload();
  await ready(true);
  s = await state();
  check('the server counted the game', s.games === 1 && s.wins === (won ? 1 : 0), JSON.stringify({ s, won }));

  await page.waitForSelector('.home-tabs');
  await page.evaluate(() => window.__mdStore.setState({ opened: true }));
  await page.click('[data-tab=you]');
  await page.fill('#name-input', 'Annabel');
  await page.waitForTimeout(1100);
  const other = await context.newPage();
  await other.goto(URL);
  await other.waitForFunction(() => window.__mdStore?.getState().saved === true);
  check('a new name reaches the server', (await page.evaluate(() => window.__mdStore.getState().saved)) && (await other.evaluate(() => window.__mdStore.getState().name)) === 'Annabel');
  await other.close();
  await page.screenshot({ path: path.join(process.env.OUT || '.check-output', `profile-${cloud ? 'cloud' : 'home'}.png`) });

  await context.setOffline(true); // the request is lost, and has to be made good later
  await page.evaluate(() => { const real = WebSocket.prototype.send; WebSocket.prototype.send = function (m) { if (!String(m).includes('forgetMe')) real.call(this, m); }; });
  await page.click('text=Delete them');
  await page.click('.modal-actions .btn.danger');
  await page.waitForTimeout(300);
  await context.setOffline(false);
  await page.reload();
  await ready(false);
  await page.evaluate(() => window.__mdStore.setState({ opened: true }));
  await page.click('[data-tab=you]');
  await page.fill('#name-input', 'Anna');
  await page.waitForTimeout(1100);
  await page.reload();
  await ready(false);
  await page.waitForTimeout(500);
  s = await state();
  check('deleted means deleted, and the browser keeps its own copy', s.saved === false && s.name === 'Anna' && s.games === 1, JSON.stringify(s));
  await page.evaluate(() => window.__mdStore.setState({ opened: true }));
  await page.click('[data-tab=you]');
  await page.click('text=Save on the server');
  await ready(true);
  s = await state();
  check('and it can be turned back on', s.name === 'Anna' && s.games === 1, JSON.stringify(s));
} catch (err) {
  check(`finished (${err.message.slice(0, 300)})`, false);
} finally {
  await browser.close();
  await down().catch(() => {});
  fs.rmSync(store, { recursive: true, force: true });
}
console.log(failed ? `${failed} CHECK(S) FAILED` : 'PROFILE CHECKS PASSED');
process.exit(failed ? 1 : 0);
