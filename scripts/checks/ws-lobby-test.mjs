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
      else if (Date.now() - start > timeoutMs) { clearInterval(iv); reject(new Error('timeout, msgs=' + JSON.stringify(state.msgs.slice(-3)))); }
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
  // 6 clients: 1 hosts, 4 more join (5 total), 6th should be rejected (room full).
  const clients = Array.from({ length: 6 }, (_, i) => client(`P${i}`));
  await Promise.all(clients.map(open));

  send(clients[0], { type: 'hostGame', name: clients[0].name });
  await waitFor(clients[0], (s) => s.pid);
  const roomId = clients[0].msgs.find((m) => m.type === 'joined').roomId;
  console.log('P0 hosts room', roomId);

  // One at a time: over a real network, separate connections don't arrive in the order they were sent.
  for (let i = 1; i < 6; i++) {
    send(clients[i], { type: 'joinRoom', roomId, name: clients[i].name });
    if (i < 5) await waitFor(clients[i], (s) => s.pid);
  }
  await waitFor(clients[0], (s) => s.lastLobby && s.lastLobby.players.length === 5);
  console.log('5 players joined successfully.');
  await waitFor(clients[5], (s) => s.msgs.some((m) => m.type === 'error'));
  console.log('6th player rejected:', clients[5].msgs.find((m) => m.type === 'error').msg);

  // Host kicks the last joined player (P4).
  const host = clients[0];
  const victim = clients[4];
  await waitFor(victim, (s) => s.pid);
  send(host, { type: 'kick', pid: victim.pid });
  await waitFor(host, (s) => s.lastLobby.players.length === 4);
  console.log('Kick succeeded, 4 players remain.');

  // Non-host cannot kick.
  send(clients[1], { type: 'kick', pid: clients[2].pid });
  await waitFor(clients[1], (s) => s.msgs.some((m) => m.type === 'error' && /host/i.test(m.msg)));
  console.log('Non-host kick correctly rejected.');

  // Start with 4 players, then restart back to lobby.
  send(host, { type: 'start' });
  await waitFor(host, (s) => s.lastView && s.lastView.view.phase === 'playing');
  console.log('Game started with 4 players.');

  send(host, { type: 'restart' });
  await waitFor(host, (s) => s.lastView === null || true); // restart sends lobby, not view
  await waitFor(host, (s) => s.lastLobby && s.lastLobby.phase === 'lobby' && s.lastLobby.players.length === 4);
  console.log('Restart returned to lobby with same 4 players.');

  console.log('\\nALL LOBBY CHECKS PASSED');
  process.exit(0);
}
main().catch((err) => { console.error('LOBBY TEST FAILED:', err); process.exit(1); });
