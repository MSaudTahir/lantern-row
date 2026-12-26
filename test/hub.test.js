import test from 'node:test';
import assert from 'node:assert/strict';
import { createHub } from '../server/hub.js';
import { ICONS } from '../shared/icons.js';
import { cardById } from '../shared/cards.js';
import { createPlayers, deviceCookie, deviceFrom } from '../server/players.js';
import { openDatabase } from '../server/sqlite.js';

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

/* ---------- remembering devices ---------- */

const run = await openDatabase(':memory:');
const remembers = { skip: run ? false : 'this Node has no SQLite' };
const DEVICE = { ann: 'a'.repeat(32), ben: 'b'.repeat(32) };

function withPlayers(opts = {}) {
  run('DROP TABLE IF EXISTS players');
  let time = 1000;
  const players = createPlayers(run, { now: () => time, ...opts });
  const hub = createHub({ now: () => time, players });
  const visit = (device) => {
    const conn = { device, got: [], send(m) { this.got.push(m); } };
    conn.last = (type) => conn.got.findLast((m) => m.type === type);
    hub.open(conn);
    return conn;
  };
  return { hub, players, visit, tick: (ms) => { time += ms; } };
}

test('a device gets its name, picture and counts back on the next visit', remembers, () => {
  const { hub, visit } = withPlayers();
  const first = visit(DEVICE.ann);
  assert.equal(first.last('profile').player, null, 'nothing is kept until it is offered');
  say(hub, first, { type: 'saveProfile', name: 'Ann<b>', icon: ICONS[3], games: 5, wins: 9, streak: 2 });
  assert.deepEqual({ ...visit(DEVICE.ann).last('profile').player }, { name: 'Annb', icon: ICONS[3], games: 5, wins: 5, streak: 2 });
  say(hub, first, { type: 'saveProfile', name: 'Anna', icon: 'nonsense', games: 500, wins: 500 });
  assert.deepEqual({ ...visit(DEVICE.ann).last('profile').player }, { name: 'Anna', icon: ICONS[3], games: 5, wins: 5, streak: 2 }, 'a browser cannot raise its own counts later');
  assert.equal(visit(DEVICE.ben).last('profile').player, null, 'and nobody else gets it');
});

test('the server counts a finished game, once per device', remembers, () => {
  const { hub, players, visit } = withPlayers();
  const [ann, tab, ben, eve] = [visit(DEVICE.ann), visit(DEVICE.ann), visit(DEVICE.ben), visit(null)];
  say(hub, ann, { type: 'saveProfile', name: 'Ann', icon: ICONS[0] });
  say(hub, ben, { type: 'saveProfile', name: 'Ben', icon: ICONS[1], games: 3, wins: 3, streak: 3 });
  say(hub, ann, { type: 'hostGame', name: 'Ann' });
  const roomId = ann.last('joined').roomId;
  for (const c of [tab, ben, eve]) say(hub, c, { type: 'joinRoom', name: 'P', roomId });
  say(hub, ann, { type: 'start' });
  const g = hub.rooms.get(roomId).gameState;
  const me = g.players.find((p) => p.id === g.turn);
  const all = Array.from({ length: 106 }, (_, i) => cardById(`c${i}`));
  me.sets = ['red', 'brown', 'green'].map((color) => ({ color, cards: all.filter((c) => c.kind === 'property' && c.colors !== 'any' && c.colors.length === 1 && c.colors[0] === color).slice(0, 3).map((c) => c.id), house: null, hotel: null }));
  me.hand = [all.find((c) => c.kind === 'money').id];
  g.playsLeft = 3;
  const winner = [ann, tab, ben, eve].find((c) => c.pid === me.id);
  say(hub, winner, { type: 'bank', cardId: me.hand[0] });
  assert.equal(hub.rooms.get(roomId).phase, 'over', JSON.stringify(winner.got.at(-1)).slice(0, 200));
  const annWon = winner === ann || winner === tab;
  assert.deepEqual({ ...players.get(DEVICE.ann) }, { name: 'Ann', icon: ICONS[0], games: 1, wins: annWon ? 1 : 0, streak: annWon ? 1 : 0 });
  assert.equal(players.get(DEVICE.ben).games, 4);
  assert.equal(players.get(DEVICE.ben).streak, winner === ben ? 4 : 0);
  assert.equal(ben.last('profile').player.games, 4, 'and tells them');
  assert.ok(!eve.last('profile'), 'a browser without an id is left alone');
  const sent = JSON.stringify([ann, tab, ben, eve].map((c) => c.got));
  assert.ok(!sent.includes(DEVICE.ann) && !sent.includes(DEVICE.ben), 'a device id never leaves the server');
});

test('counts can be cleared, and a deleted record stays deleted', remembers, () => {
  const { hub, players, visit } = withPlayers();
  const ann = visit(DEVICE.ann);
  say(hub, ann, { type: 'saveProfile', name: 'Ann', icon: ICONS[0], games: 4, wins: 1 });
  say(hub, ann, { type: 'clearGames' });
  assert.equal(ann.last('profile').player.games, 0);
  say(hub, ann, { type: 'forgetMe' });
  assert.equal(ann.last('profile').player, null);
  players.addGame(DEVICE.ann, true);
  assert.equal(players.get(DEVICE.ann), null);
});

test('old records go, and a full server says no without losing anyone', remembers, () => {
  const { players, tick } = withPlayers({ max: 2 });
  players.save('1', 'One', ICONS[0]);
  tick(300 * 864e5);
  players.save('2', 'Two', ICONS[0]);
  players.save('3', 'Three', ICONS[0]);
  assert.ok(players.get('2') && !players.get('3'));
  assert.ok(players.get('1'), 'and a visit renews it');
  tick(200 * 864e5);
  players.save('4', 'Four', ICONS[0]);
  assert.ok(players.get('1') && !players.get('4'));
  tick(401 * 864e5);
  players.save('4', 'Four', ICONS[0]);
  assert.ok(players.get('4') && !players.get('2'));
});

test('a failing disk does not stop a game', () => {
  const broken = () => { throw new Error('disk full'); };
  const hub = createHub({ players: { get: broken, save: broken, addGame: broken } });
  const conn = { device: DEVICE.ann, got: [], send(m) { this.got.push(m); } };
  const quiet = console.error;
  console.error = () => {};
  try {
    hub.open(conn);
    say(hub, conn, { type: 'saveProfile', name: 'Ann' });
    say(hub, conn, { type: 'hostGame', name: 'Ann' });
  } finally { console.error = quiet; }
  assert.ok(conn.got.some((m) => m.type === 'lobby') && !conn.got.some((m) => m.type === 'error'));
});

test('the cookie is private to the server, renewed as it is, and replaced when odd', () => {
  const made = deviceCookie('', true);
  assert.match(made, /^third-set=[0-9a-f]{32}; .*HttpOnly; SameSite=Lax; Secure$/);
  const id = deviceFrom(`a=1; ${made.split(';')[0]}`);
  assert.equal(deviceFrom(deviceCookie(`third-set=${id}`, false)), id);
  assert.ok(!deviceCookie('', false).includes('Secure'), 'plain http on a home network still works');
  for (const odd of [undefined, '', 'third-set=', "third-set=' OR 1=1", `third-set=${'g'.repeat(32)}`]) assert.equal(deviceFrom(odd), null);
});

function threePlaying() {
  const t = twoPlayers();
  const cat = join(t.hub, { type: 'joinRoom', name: 'Cat', roomId: t.roomId });
  say(t.hub, t.ann, { type: 'start' });
  return { ...t, cat };
}

test('someone can leave a game, and the rest play on', () => {
  const { hub, ann, ben, cat, roomId } = threePlaying();
  const { token, pid } = ann.last('joined');
  say(hub, ann, { type: 'leaveRoom' });
  assert.equal(ann.got.at(-1).type, 'roomList', 'they are back home');
  const { view, hostId } = ben.last('view');
  assert.equal(view.players.length, 2);
  assert.equal(view.turn, ben.pid);
  assert.equal(hostId, ben.pid, 'someone still there hosts');
  assert.ok(!('log' in view));
  const back = join(hub, { type: 'reconnect', token });
  assert.equal(back.roomId, null, 'the seat is gone');
  assert.ok(hub.rooms.get(roomId).players.every((p) => p.id !== pid));
  say(hub, ben, { type: 'leave' });
  assert.match(ben.last('error').msg, /Unknown/);
  say(hub, ben, { type: 'leaveRoom' });
  assert.equal(cat.last('view').view.winner, cat.pid);
  say(hub, cat, { type: 'leaveRoom' });
  assert.equal(hub.rooms.size, 0);
});

test('the table can play on without someone who has been gone a minute, not sooner', () => {
  const { hub, ann, ben, cat, tick } = threePlaying();
  say(hub, ben, { type: 'playWithout', pid: ann.pid });
  assert.match(ben.last('error').msg, /is here/);
  const gone = ann.pid;
  hub.close(ann);
  tick(20000);
  say(hub, ben, { type: 'playWithout', pid: gone });
  assert.match(ben.last('error').msg, /40 more seconds/);
  tick(41000);
  say(hub, ben, { type: 'playWithout', pid: gone });
  assert.equal(cat.last('view').view.players.length, 2);
  assert.equal(cat.last('view').view.turn, ben.pid);
});

test('a phone that wakes up in time keeps its seat, and restarts count from the restart', () => {
  const { hub, make, saved, ann, ben, tick } = threePlaying();
  const { token, pid } = ann.last('joined');
  hub.close(ann);
  tick(61000);
  join(hub, { type: 'reconnect', token });
  say(hub, ben, { type: 'playWithout', pid });
  assert.match(ben.last('error').msg, /is here/);
  const next = make();
  next.restore([...saved.values()]);
  const again = join(next, { type: 'reconnect', token: ben.last('joined').token });
  say(next, again, { type: 'playWithout', pid });
  assert.match(again.last('error').msg, /60 more seconds/);
});

test('another game starts at once, with the next player going first', () => {
  const { hub, ann, ben } = twoPlayers();
  say(hub, ann, { type: 'start' });
  say(hub, ann, { type: 'rematch' });
  assert.match(ann.last('error').msg, /not over/);
  hub.rooms.values().next().value.phase = 'over';
  say(hub, ben, { type: 'rematch' });
  assert.match(ben.last('error').msg, /Only the host/);
  say(hub, ann, { type: 'rematch' });
  assert.equal(ann.last('view').view.turn, ben.pid);
  assert.equal(ann.last('view').view.turnNo, 1);
});

test('someone who is here but not playing is nudged, then skipped, and keeps their seat', () => {
  const { hub, ann, ben, cat, tick } = threePlaying();
  const try_ = (conn, type, pid) => { conn.got.length = 0; say(hub, conn, { type, pid }); return conn.last('error')?.msg; };
  assert.match(try_(ben, 'nudge', ann.pid), /longer/);
  assert.match(try_(ben, 'nudge', cat.pid), /Nobody is waiting/);
  assert.match(try_(ann, 'nudge', ann.pid), /Nobody is waiting/);
  tick(26000);
  assert.match(try_(ben, 'skip', ann.pid), /longer/, 'never without a nudge');
  assert.equal(try_(ben, 'nudge', ann.pid), undefined);
  assert.deepEqual(ann.last('idle').idle.nudged, { pid: ann.pid, by: ben.pid, ago: 0 });
  tick(15000);
  assert.match(try_(cat, 'skip', ann.pid), /longer/);

  // A touch is enough to say you are there, and the wait starts over.
  say(hub, ann, { type: 'here' });
  tick(6000);
  assert.match(try_(cat, 'skip', ann.pid), /longer/);
  tick(20000); try_(cat, 'nudge', ann.pid); tick(21000);
  assert.equal(try_(cat, 'skip', ann.pid), undefined);
  const { view, idle } = cat.last('view');
  assert.equal(view.turn, ben.pid);
  assert.equal(view.players.length, 3);
  assert.deepEqual(idle.dozing, [ann.pid]);

  // Next time round there is no need to nudge first, until they show up.
  say(hub, ben, { type: 'endTurn' }); say(hub, cat, { type: 'endTurn' });
  assert.match(try_(ben, 'skip', ann.pid), /longer/);
  tick(10000);
  assert.equal(try_(ben, 'skip', ann.pid), undefined);
  say(hub, ann, { type: 'here' });
  assert.deepEqual(ann.last('idle').idle.dozing, []);
});

test('nudges survive a restart, and someone who is gone is not skipped', () => {
  const { hub, make, saved, ann, ben, tick } = threePlaying();
  tick(26000);
  say(hub, ben, { type: 'nudge', pid: ann.pid });
  tick(21000);
  const next = make();
  next.restore([...saved.values()]);
  next.adopt(ann); next.adopt(ben);
  next.close(ann);
  const pid = ann.last('joined').pid;
  say(next, ben, { type: 'skip', pid });
  assert.match(ben.last('error').msg, /lost connection/);
  join(next, { type: 'reconnect', token: ann.last('joined').token });
  say(next, ben, { type: 'skip', pid });
  assert.equal(ben.last('view').view.turn, ben.pid);
});

test('faces reach the table, one at a time, and only ones we draw', () => {
  const { hub, ann, ben, cat, tick } = threePlaying();
  say(hub, ann, { type: 'react', face: 'laugh', to: ben.pid });
  assert.deepEqual(cat.last('reaction'), { type: 'reaction', pid: ann.pid, face: 'laugh', to: ben.pid });
  say(hub, ann, { type: 'react', face: 'cry' });
  assert.equal(cat.last('reaction').face, 'laugh');
  tick(1300);
  say(hub, ann, { type: 'react', face: 'cry', to: 'nobody' });
  assert.equal(cat.last('reaction').to, null);
  say(hub, ann, { type: 'react', face: '<b>' });
  assert.match(ann.last('error').msg, /Unknown reaction/);
});
