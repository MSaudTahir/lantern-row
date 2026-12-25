// The host picks the card pack; guests can't, and everyone's game uses it.
import assert from 'node:assert/strict';
import WebSocket from 'ws';

const URL = process.env.MD_WS || `ws://localhost:${process.env.PORT || 3400}/ws`;
function client() {
  const ws = new WebSocket(URL);
  const inbox = [];
  ws.on('message', (raw) => inbox.push(JSON.parse(raw)));
  return {
    ready: new Promise((ok, no) => { ws.on('open', ok); ws.on('error', no); }),
    send: (m) => ws.send(JSON.stringify(m)),
    close: () => ws.close(),
    async wait(test) {
      for (let i = 0; i < 100; i++) {
        const hit = inbox.findIndex(test);
        if (hit >= 0) return inbox.splice(0, hit + 1).at(-1);
        await new Promise((r) => setTimeout(r, 20));
      }
      throw new Error(`Timed out waiting for ${test}`);
    },
  };
}
const host = client(), guest = client();
await Promise.all([host.ready, guest.ready]);
host.send({ type: 'hostGame', name: 'Host', isPublic: false });
const { roomId, pack } = await host.wait((m) => m.type === 'lobby');
assert.equal(pack, 'lantern-row');
guest.send({ type: 'joinRoom', roomId, name: 'Guest' });
await guest.wait((m) => m.type === 'lobby');

guest.send({ type: 'setPack', pack: 'mainboard' });
assert.match((await guest.wait((m) => m.type === 'error')).msg, /Only the host/);
host.send({ type: 'setPack', pack: '__proto__' });
assert.match((await host.wait((m) => m.type === 'error')).msg, /Unknown/);
host.send({ type: 'setPack', pack: 'mainboard' });
await guest.wait((m) => m.type === 'lobby' && m.pack === 'mainboard');

host.send({ type: 'start' });
for (const c of [host, guest]) assert.equal((await c.wait((m) => m.type === 'view')).view.pack, 'mainboard');
host.send({ type: 'setPack', pack: 'lantern-row' });
assert.match((await host.wait((m) => m.type === 'error')).msg, /locked/);
host.send({ type: 'endGame' });
assert.equal((await guest.wait((m) => m.type === 'lobby')).pack, 'mainboard');
host.send({ type: 'closeRoom' });
await guest.wait((m) => m.type === 'roomClosed');
host.close(); guest.close();
console.log('ALL PACK CHECKS PASSED');
