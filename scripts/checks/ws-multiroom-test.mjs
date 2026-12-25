import WebSocket from 'ws';
const URL = process.env.MD_WS || 'ws://localhost:3400/ws';

function client(name) {
  const ws = new WebSocket(URL);
  const state = { ws, name, pid: null, token: null, roomId: null, lastRoomList: null, lastLobby: null, lastView: null, msgs: [] };
  ws.on('message', (raw) => {
    const msg = JSON.parse(raw.toString());
    state.msgs.push(msg);
    if (msg.type === 'joined') { state.pid = msg.pid; state.token = msg.token; state.roomId = msg.roomId; }
    if (msg.type === 'roomList') state.lastRoomList = msg.rooms;
    if (msg.type === 'lobby') state.lastLobby = msg;
    if (msg.type === 'view') state.lastView = msg;
    if (msg.type === 'roomClosed') state.roomClosed = msg;
  });
  return state;
}
function waitFor(state, pred, timeoutMs = 2000) {
  return new Promise((resolve, reject) => {
    const start = Date.now();
    const iv = setInterval(() => {
      if (pred(state)) { clearInterval(iv); resolve(); }
      else if (Date.now() - start > timeoutMs) { clearInterval(iv); reject(new Error('timeout, msgs=' + JSON.stringify(state.msgs.slice(-4)))); }
    }, 20);
  });
}
function send(state, msg) { state.ws.send(JSON.stringify(msg)); }
// Resolve immediately if the socket is already open: Bun connects fast enough that a listener
// attached a tick later can miss the event entirely.
function open(state) {
  if (state.ws.readyState === state.ws.OPEN) return Promise.resolve();
  return new Promise((resolve) => state.ws.on('open', resolve));
}

async function main() {
  const alice = client('Alice');
  const bob = client('Bob');
  const carol = client('Carol');
  await Promise.all([open(alice), open(bob), open(carol)]);
  // A fresh browser client (no stored token) asks for the room list on connect; replicate that here.
  for (const c of [alice, bob, carol]) send(c, { type: 'listRooms' });

  // All three land on the home screen and get an empty room list.
  await waitFor(alice, (s) => s.lastRoomList !== null);
  await waitFor(bob, (s) => s.lastRoomList !== null);
  console.log('Home screen room lists received. Alice sees', alice.lastRoomList.length, 'rooms.');

  // Alice hosts a game.
  send(alice, { type: 'hostGame', name: 'Alice' });
  await waitFor(alice, (s) => s.roomId);
  console.log('Alice hosts room', alice.roomId);

  // Bob's room list should update to show Alice's room.
  await waitFor(bob, (s) => s.lastRoomList && s.lastRoomList.some((r) => r.roomId === alice.roomId));
  console.log('Bob sees Alice\'s room in the list:', bob.lastRoomList.find((r) => r.roomId === alice.roomId));

  // Carol hosts her own, independent game.
  send(carol, { type: 'hostGame', name: 'Carol' });
  await waitFor(carol, (s) => s.roomId);
  if (carol.roomId === alice.roomId) throw new Error('room codes collided');
  console.log('Carol hosts an independent room', carol.roomId);

  // Bob joins Alice's room by code (not Carol's).
  send(bob, { type: 'joinRoom', roomId: alice.roomId, name: 'Bob' });
  await waitFor(bob, (s) => s.roomId === alice.roomId);
  await waitFor(alice, (s) => s.lastLobby && s.lastLobby.players.length === 2);
  console.log('Bob joined Alice\'s room. Alice\'s lobby now has 2 players.');

  // Carol's room should be unaffected (still just her).
  await waitFor(carol, (s) => s.lastLobby && s.lastLobby.players.length === 1);
  console.log('Carol\'s room is independent, still 1 player.');

  // A 4th client joins Alice's game by picking it from the room list (not typing a code).
  const dave = client('Dave');
  await open(dave);
  send(dave, { type: 'listRooms' });
  await waitFor(dave, (s) => s.lastRoomList !== null);
  const aliceRoomEntry = dave.lastRoomList.find((r) => r.roomId === alice.roomId);
  if (!aliceRoomEntry) throw new Error('Dave cannot see Alice room in list');
  send(dave, { type: 'joinRoom', roomId: aliceRoomEntry.roomId, name: 'Dave' });
  await waitFor(dave, (s) => s.roomId === alice.roomId);
  await waitFor(alice, (s) => s.lastLobby.players.length === 3);
  console.log('Dave joined via the room list entry. Alice\'s room now has 3 players.');

  // A pure home-screen observer (never joins a room) should see the list update live.
  const observer = client('Observer');
  await open(observer);
  send(observer, { type: 'listRooms' });
  await waitFor(observer, (s) => s.lastRoomList && s.lastRoomList.some((r) => r.roomId === alice.roomId) && s.lastRoomList.some((r) => r.roomId === carol.roomId));
  console.log('Observer (still on home screen) sees both open rooms.');

  // Once Alice starts her game, it should disappear from the home room list — but Carol's stays.
  send(alice, { type: 'start' });
  await waitFor(alice, (s) => s.lastView && s.lastView.view.phase === 'playing');
  await waitFor(observer, (s) => s.lastRoomList && !s.lastRoomList.some((r) => r.roomId === alice.roomId) && s.lastRoomList.some((r) => r.roomId === carol.roomId));
  console.log('Alice\'s room disappeared from the list once started; Carol\'s is still listed.');

  // Bob leaves is not possible mid-game (only in lobby); test Carol's room leave instead.
  const erin = client('Erin');
  await open(erin);
  send(erin, { type: 'listRooms' });
  await waitFor(erin, (s) => s.lastRoomList !== null);
  send(erin, { type: 'joinRoom', roomId: carol.roomId, name: 'Erin' });
  await waitFor(erin, (s) => s.roomId === carol.roomId);
  await waitFor(carol, (s) => s.lastLobby.players.length === 2);
  console.log('Erin joined Carol\'s room.');

  send(erin, { type: 'leaveRoom' });
  await waitFor(erin, (s) => s.lastRoomList !== null && s.msgs[s.msgs.length - 1].type === 'roomList');
  await waitFor(carol, (s) => s.lastLobby.players.length === 1);
  console.log('Erin left Carol\'s room; Carol is back to 1 player, Erin is back on the home screen.');

  // Carol closes her own room; Erin (now home) should just see it vanish; if erin were still inside, she would be kicked to home.
  const frank = client('Frank');
  await open(frank);
  send(frank, { type: 'listRooms' });
  await waitFor(frank, (s) => s.lastRoomList !== null);
  send(frank, { type: 'joinRoom', roomId: carol.roomId, name: 'Frank' });
  await waitFor(frank, (s) => s.roomId === carol.roomId);
  send(carol, { type: 'closeRoom' });
  await waitFor(frank, (s) => s.roomClosed);
  console.log('Frank received roomClosed after Carol closed her game:', frank.roomClosed);
  await waitFor(frank, (s) => s.lastRoomList !== null && !s.lastRoomList.some((r) => r.roomId === carol.roomId));
  console.log('Closed room no longer appears in the list.');

  console.log('\\nALL MULTI-ROOM CHECKS PASSED');
  process.exit(0);
}
main().catch((err) => { console.error('MULTI-ROOM TEST FAILED:', err); process.exit(1); });
