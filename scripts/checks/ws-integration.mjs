// Scripted multi-client integration test against the running server on ws://localhost:3131
import WebSocket from 'ws';

const URL = process.env.MD_WS || 'ws://localhost:3400/ws';

function client(name) {
  const ws = new WebSocket(URL);
  const state = { ws, name, pid: null, token: null, lastLobby: null, lastView: null, msgs: [] };
  ws.on('message', (raw) => {
    const msg = JSON.parse(raw.toString());
    state.msgs.push(msg);
    if (msg.type === 'joined') { state.pid = msg.pid; state.token = msg.token; }
    if (msg.type === 'lobby') state.lastLobby = msg;
    if (msg.type === 'view') state.lastView = msg;
  });
  return state;
}

function waitFor(state, pred, timeoutMs = 2000) {
  return new Promise((resolve, reject) => {
    const start = Date.now();
    const iv = setInterval(() => {
      if (pred(state)) { clearInterval(iv); resolve(); }
      else if (Date.now() - start > timeoutMs) { clearInterval(iv); reject(new Error('timeout waiting for condition, msgs=' + JSON.stringify(state.msgs.slice(-5)))); }
    }, 20);
  });
}

function send(state, msg) {
  state.ws.send(JSON.stringify(msg));
}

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

  send(alice, { type: 'hostGame', name: 'Alice' });
  await waitFor(alice, (s) => s.pid);
  console.log('Alice hosts room', alice.msgs.find((m) => m.type === 'joined').roomId, 'as', alice.pid);
  const roomId = alice.msgs.find((m) => m.type === 'joined').roomId;

  send(bob, { type: 'joinRoom', roomId, name: 'Bob' });
  await waitFor(bob, (s) => s.pid);
  console.log('Bob joined as', bob.pid);

  await waitFor(alice, (s) => s.lastLobby && s.lastLobby.players.length === 2);
  console.log('Lobby has 2 players, host =', alice.lastLobby.hostId, '(should be alice.pid:', alice.pid, ')');
  if (alice.lastLobby.hostId !== alice.pid) throw new Error('Alice should be host');

  // Non-host cannot start
  send(bob, { type: 'start' });
  await waitFor(bob, (s) => s.msgs.some((m) => m.type === 'error'));
  console.log('Bob correctly rejected from starting:', bob.msgs.find((m) => m.type === 'error').msg);

  send(alice, { type: 'start' });
  await waitFor(alice, (s) => s.lastView && s.lastView.view.phase === 'playing');
  await waitFor(bob, (s) => s.lastView && s.lastView.view.phase === 'playing');
  console.log('Game started. Turn:', alice.lastView.view.turn);

  const turnState = alice.lastView.view.turn === alice.pid ? alice : bob;
  const otherState = turnState === alice ? bob : alice;
  console.log('Player to move:', turnState.name);

  const myHand = turnState.lastView.view.players.find((p) => p.id === turnState.pid).hand;
  console.log('Hand size:', myHand.length, 'plays left:', turnState.lastView.view.playsLeft);

  // Bank a money card if we have one, else just verify hand exists
  send(turnState, { type: 'bank', cardId: myHand[0] });
  await waitFor(turnState, (s) => s.lastView.view.playsLeft === 2);
  console.log('Banked a card, playsLeft now 2. OK.');

  // Test illegal move: other player tries to act out of turn
  send(otherState, { type: 'bank', cardId: otherState.lastView.view.players.find(p => p.id === otherState.pid).hand[0] });
  await waitFor(otherState, (s) => s.msgs.some((m) => m.type === 'error' && /turn/i.test(m.msg)));
  console.log('Out-of-turn move correctly rejected.');

  // Reconnect test: close alice's socket and rejoin with token
  const aliceToken = alice.token;
  alice.ws.close();
  await new Promise((r) => setTimeout(r, 300));

  const alice2 = client('Alice-reconnect');
  await open(alice2);
  send(alice2, { type: 'reconnect', token: aliceToken });
  await waitFor(alice2, (s) => s.pid === alice.pid);
  console.log('Reconnected with same pid:', alice2.pid === alice.pid);

  send(alice2, { type: 'endTurn' });
  await waitFor(alice2, (s) => s.msgs.some((m) => m.type === 'view' || m.type === 'error'));
  const last = alice2.msgs[alice2.msgs.length - 1];
  console.log('endTurn as reconnected player result type:', last.type, last.type === 'error' ? last.msg : '');

  console.log('\\nALL INTEGRATION CHECKS PASSED');
  process.exit(0);
}

main().catch((err) => {
  console.error('INTEGRATION TEST FAILED:', err);
  process.exit(1);
});
