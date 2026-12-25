// The Cloudflare server on this computer: start a game, stop the whole runtime, start it again, and
// carry on from the same cards. Uses its own port and a throwaway storage folder.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import WebSocket from 'ws';

const PORT = 3473;
const store = fs.mkdtempSync(path.join(os.tmpdir(), 'lantern-row-'));
let proc;
async function up() {
  proc = spawn('node_modules/.bin/wrangler', ['dev', '--port', String(PORT), '--persist-to', store], { stdio: 'ignore', detached: true });
  for (let i = 0; i < 100; i++) {
    try { if ((await fetch(`http://localhost:${PORT}/`)).ok) return; } catch { /* not yet */ }
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error('wrangler dev did not start');
}
async function down() {
  const gone = new Promise((r) => proc.once('exit', r));
  process.kill(-proc.pid, 'SIGTERM');
  await gone;
}
function join(first) {
  const c = { got: [], ws: new WebSocket(`ws://localhost:${PORT}/ws`) };
  c.say = (m) => c.ws.send(typeof m === 'string' ? m : JSON.stringify(m));
  c.ws.on('error', () => {});
  c.ws.on('open', () => c.say(first));
  c.ws.on('message', (raw) => { const s = raw.toString(); c.got.push(s === 'pong' ? { type: 'pong' } : JSON.parse(s)); });
  c.next = async (type, test = () => true) => {
    for (let i = 0; i < 150; i++) {
      const hit = c.got.findLast((m) => m.type === type && test(m));
      if (hit) return hit;
      await new Promise((r) => setTimeout(r, 40));
    }
    throw new Error(`no ${type}; last: ${JSON.stringify(c.got.at(-1))?.slice(0, 200)}`);
  };
  return c;
}
const check = (name, ok) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}`); if (!ok) process.exitCode = 1; };

try {
  await up();
  const ann = join({ type: 'hostGame', name: 'Ann' });
  const a = await ann.next('joined');
  const ben = join({ type: 'joinRoom', name: 'Ben', roomId: a.roomId });
  const b = await ben.next('joined');
  await ann.next('lobby', (m) => m.players.length === 2);
  ann.say('ping');
  check('answers a ping', !!(await ann.next('pong')));
  ann.say({ type: 'start' });
  const before = (await ann.next('view')).view;

  await down();
  await up();
  const ann2 = join({ type: 'reconnect', token: a.token });
  const ben2 = join({ type: 'reconnect', token: b.token });
  await ben2.next('view');
  const after = (await ann2.next('view')).view;
  check('same hands and turn after a restart', JSON.stringify(after.players) === JSON.stringify(before.players) && after.turn === before.turn);
  ann2.say({ type: 'endTurn' });
  check('and the game goes on', (await ben2.next('view', (m) => m.view.turn === b.pid)).view.turnNo === 2);
  ann2.say({ type: 'endGame' });
  await ann2.next('lobby');
  ann2.say({ type: 'closeRoom' });
  check('closing the room sends everyone home', !!(await ben2.next('roomClosed')));
  const late = join({ type: 'reconnect', token: a.token });
  check('and it is gone', (await late.next('roomList')).rooms.length === 0);
} finally {
  await down().catch(() => {});
  fs.rmSync(store, { recursive: true, force: true });
}
console.log(process.exitCode ? 'FAILED' : 'ALL CLOUDFLARE CHECKS PASSED');
process.exit();
