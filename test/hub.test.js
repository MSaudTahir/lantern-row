import test from 'node:test';
import assert from 'node:assert/strict';
import { createHub } from '../server/hub.js';
import { ICONS } from '../shared/icons.js';

function setup() {
  const saved = new Map();
  let time = 1000;
  const make = () => createHub({ now: () => time, save: (r) => saved.set(r.id, structuredClone(r)), drop: (id) => saved.delete(id) });
  return { saved, make, hub: make(), tick: (ms) => { time += ms; } };
}
function join(hub, first) {
  const conn = { got: [], send(m) { this.got.push(m); } };
  conn.last = (type) => conn.got.findLast((m) => m.type === type);
  hub.open(conn);
  if (first) hub.message(conn, JSON.stringify(first));
  return conn;
}
const say = (hub, conn, msg) => hub.message(conn, JSON.stringify(msg));

function twoPlayers() {
  const t = setup();
  const ann = join(t.hub, { type: 'hostGame', name: 'Ann' });
  const roomId = ann.last('joined').roomId;
  const ben = join(t.hub, { type: 'joinRoom', name: 'Ben', roomId });
  return { ...t, ann, ben, roomId };
}

test('a game survives a restart, with hands, turn and seats intact', () => {
  const { hub, make, saved, ann, ben, roomId } = twoPlayers();
  say(hub, ann, { type: 'start' });
  const before = ann.last('view').view;
  const next = make();
  next.restore([...saved.values()]);
  const back = join(next, { type: 'reconnect', token: ann.last('joined').token });
  const after = back.last('view');
  assert.deepEqual(after.view.players, before.players);
  assert.equal(after.view.turn, before.turn);
  assert.deepEqual(after.view.events, [], 'old moves are not replayed');
  assert.deepEqual(Object.values(after.connected), [true, false]);
  say(next, back, { type: 'endTurn' });
  assert.equal(back.last('view').view.turn, ben.last('joined').pid);
  assert.equal(after.roomId, roomId);
});

test('waking up keeps everyone who is still connected', () => {
  const { hub, make, saved, ann, ben } = twoPlayers();
  say(hub, ann, { type: 'start' });
  const next = make();
  next.restore([...saved.values()]);
  next.adopt(ann); next.adopt(ben);
  say(next, ann, { type: 'endTurn' });
  assert.equal(ben.last('view').view.turn, ben.pid);
  assert.deepEqual(Object.values(ben.last('view').connected), [true, true]);
});

test('an old connection closing late does not unseat the new one', () => {
  const { hub, ann, ben } = twoPlayers();
  const again = join(hub, { type: 'reconnect', token: ben.last('joined').token });
  hub.close(ben);
  assert.ok(ann.last('lobby').players.every((p) => p.connected));
  say(hub, ann, { type: 'start' });
  assert.ok(again.last('view'));
});

test('closed and abandoned rooms are forgotten everywhere', () => {
  const a = twoPlayers();
  say(a.hub, a.ann, { type: 'closeRoom' });
  assert.equal(a.saved.size, 0);
  const b = twoPlayers();
  b.hub.close(b.ann); b.hub.close(b.ben);
  assert.ok(b.hub.hasEmptyRooms());
  assert.equal(b.hub.sweep(), true);
  b.tick(3 * 60 * 1000);
  assert.equal(b.hub.sweep(), false);
  assert.equal(b.saved.size, 0);
});

test('floods, oversized messages and code guessing are refused', () => {
  const { hub, ann, tick } = twoPlayers();
  hub.message(ann, JSON.stringify({ type: 'setRules', junk: 'x'.repeat(5000) }));
  assert.equal(ann.last('error').msg, 'Invalid message');
  for (const bad of ['null', '{', '3', '{"type":"constructor"}']) hub.message(ann, bad);
  for (let i = 0; i < 60; i++) say(hub, ann, { type: 'nope' });
  assert.equal(ann.last('error').msg, 'Slow down a little');
  tick(1000);
  say(hub, ann, { type: 'start' });
  assert.ok(ann.last('view'));
  const guess = join(hub);
  for (let i = 0; i < 11; i++) say(hub, guess, { type: 'joinRoom', roomId: '0000' });
  assert.match(guess.last('error').msg, /Too many wrong codes/);
});

test('nobody is sent another player\'s hand, or a private room in the list', () => {
  const { hub, ann, ben } = twoPlayers();
  say(hub, ann, { type: 'start' });
  const other = ben.last('view').view.players.find((p) => p.id === ann.pid);
  assert.equal(other.hand, undefined);
  join(hub, { type: 'hostGame', name: 'Cat', isPublic: false });
  assert.deepEqual(join(hub, { type: 'listRooms' }).last('roomList').rooms, []);
});

test('a player picture is kept, shown to the table, and never anything we do not draw', () => {
  const { hub } = setup();
  const ann = join(hub, { type: 'hostGame', name: 'Ann', icon: 'owl' });
  const { roomId } = ann.last('joined');
  const ben = join(hub, { type: 'joinRoom', name: 'Ben', roomId, icon: '<img onerror=1>' });
  const [a, b] = ben.last('lobby').players;
  assert.equal(a.icon, 'owl');
  assert.ok(ICONS.includes(b.icon));
  say(hub, ann, { type: 'start' });
  assert.deepEqual(Object.values(ben.last('view').icons), [a.icon, b.icon]);
});
