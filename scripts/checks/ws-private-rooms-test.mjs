import WebSocket from 'ws';
const URL = process.env.MD_WS || 'ws://localhost:3400/ws';

function client(name) {
  const ws = new WebSocket(URL);
  const state = { ws, name, pid: null, roomId: null, lastRoomList: null, lastLobby: null, msgs: [] };
  ws.on('message', (raw) => {
    const msg = JSON.parse(raw.toString());
    state.msgs.push(msg);
    if (msg.type === 'joined') { state.pid = msg.pid; state.roomId = msg.roomId; }
    if (msg.type === 'roomList') state.lastRoomList = msg.rooms;
    if (msg.type === 'lobby') state.lastLobby = msg;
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
  await Promise.all([open(alice), open(bob)]);
  send(alice, { type: 'listRooms' });
  send(bob, { type: 'listRooms' });
  await waitFor(alice, (s) => s.lastRoomList !== null);

  // Alice hosts a PRIVATE game.
  send(alice, { type: 'hostGame', name: 'Alice', isPublic: false });
  await waitFor(alice, (s) => s.roomId);
  console.log('Alice hosts a private room:', alice.roomId);
  await waitFor(alice, (s) => s.lastLobby && s.lastLobby.isPublic === false);
  console.log('Lobby payload confirms isPublic: false');

  // Bob (still on the home screen) should NOT see it in the list, even after a moment.
  await new Promise((r) => setTimeout(r, 300));
  if (bob.lastRoomList.some((r) => r.roomId === alice.roomId)) {
    throw new Error('Private room leaked into the public room list!');
  }
  console.log('Private room correctly absent from Bob\'s room list.');

  // But Bob CAN still join it directly by code.
  send(bob, { type: 'joinRoom', roomId: alice.roomId, name: 'Bob' });
  await waitFor(bob, (s) => s.roomId === alice.roomId);
  await waitFor(alice, (s) => s.lastLobby.players.length === 2);
  console.log('Bob joined the private room directly by code. Lobby now has 2 players.');

  // A separate PUBLIC room from Carol should show up for a fresh observer.
  const carol = client('Carol');
  await open(carol);
  send(carol, { type: 'hostGame', name: 'Carol', isPublic: true });
  await waitFor(carol, (s) => s.roomId);

  const dave = client('Dave');
  await open(dave);
  send(dave, { type: 'listRooms' });
  await waitFor(dave, (s) => s.lastRoomList && s.lastRoomList.some((r) => r.roomId === carol.roomId));
  if (dave.lastRoomList.some((r) => r.roomId === alice.roomId)) {
    throw new Error('Private room visible to a fresh observer!');
  }
  console.log('Dave sees Carol\'s public room but not Alice\'s private room.');

  console.log('\\nALL PRIVATE/PUBLIC ROOM CHECKS PASSED');
  process.exit(0);
}
main().catch((err) => { console.error('PRIVATE ROOM TEST FAILED:', err); process.exit(1); });
