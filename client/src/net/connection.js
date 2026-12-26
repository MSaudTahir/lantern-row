import { ACTION_NAMES } from '../packs/active.js';
import { loadPack, packReady, wait } from '../packs/index.js';
import { addGame } from '../store/profile.js';
import { useAppStore, waitingOn } from '../store/useAppStore.js';
import { reducedMotion, snapshot } from '../table/flight.js';
import { onNudge, watchTouches } from './nudge.js';
import { getDevice, onProfile } from './device.js';

let ws = null;
let reconnectTimer = null;

// By default the game server is whatever served this page, which is how `bun start` works. When the
// client is hosted separately (a static host like Vercel cannot run a WebSocket server), point it
// at the real server with VITE_WS_URL at build time, e.g. wss://deal.example.com/ws
function wsUrl() {
  const configured = import.meta.env.VITE_WS_URL;
  if (configured) {
    const url = configured.replace(/^http/, 'ws');
    return /\/ws\/?$/.test(url) ? url.replace(/\/$/, '') : `${url.replace(/\/$/, '')}/ws`;
  }
  const proto = location.protocol === 'https:' ? 'wss' : 'ws';
  return `${proto}://${location.host}/ws`;
}

// Housekeeping: nobody is waiting for an answer to these.
const QUIET = new Set(['reconnect', 'listRooms', 'saveProfile', 'forgetMe', 'clearGames', 'setPack', 'setRules', 'kick', 'nudge', 'here', 'react']);

// Returns whether it went out. Anything a player asked for is remembered until it is answered, so
// the screen can show it is on its way and a second press of the same thing does nothing.
export function send(msg) {
  const open = !!ws && ws.readyState === WebSocket.OPEN;
  const quiet = QUIET.has(msg.type);
  const raw = JSON.stringify(msg);
  const store = useAppStore.getState();
  if (!open) {
    if (!quiet && msg.type !== 'leaveRoom') store.pushToast('Not connected. Try again in a moment.');
    return false;
  }
  if (!quiet) {
    const before = waitingOn(store);
    if (before?.raw === raw) return false;
    const cards = [...(before?.cards || []), msg.cardId, ...(msg.cardIds || []), ...(msg.doubleIds || [])].filter(Boolean);
    const sent = { raw, msg, cards, view: store.view, lobby: store.lobby };
    store.setSent(sent);
    // No answer for a while: make sure the line is alive, and in the end let them press again.
    setTimeout(() => { if (waitingOn(useAppStore.getState()) === sent) checkLine(); }, 4000);
    setTimeout(() => { if (useAppStore.getState().sent === sent) useAppStore.getState().setSent(null); }, 12000);
  }
  ws.send(raw);
  return true;
}

// Leaves the room, from the waiting room or in the middle of a game.
let leaving = false;
export function leaveRoom() {
  leaving = true;
  localStorage.removeItem('md-token');
  // With the line down there is nobody to tell: the others can play on without you after a minute.
  if (!send({ type: 'leaveRoom' }) && !useAppStore.getState().connected) useAppStore.getState().showHome([]);
}

function playerName(view, pid) {
  const p = view.players.find((x) => x.id === pid);
  return p ? p.name : '?';
}

function handleGameEvents(view, before) {
  const store = useAppStore.getState();
  const name = (pid) => before?.players.find((p) => p.id === pid)?.name || 'Someone';
  for (const ev of view.events || []) {
    if (ev.type === 'action') {
      if (!reducedMotion()) continue; // the card itself is shown centre stage with a caption
      const name = playerName(view, ev.pid);
      const label = ev.action === 'rent' ? 'charged Rent' : `played ${ACTION_NAMES[ev.action] || ev.action}`;
      store.pushToast(`${name} ${label}${ev.targetId ? ' on ' + playerName(view, ev.targetId) : ''}`);
    } else if (ev.type === 'jsn') {
      store.stampRefusal(ev.pid === view.you ? 'by you' : `by ${playerName(view, ev.pid)}`);
    } else if (ev.type === 'skipped') {
      store.pushToast(ev.pid === view.you ? 'You were skipped' : `${playerName(view, ev.pid)} was skipped`);
    } else if (ev.type === 'left') {
      store.pushToast(`${name(ev.pid)} left the game`);
    } else if (ev.type === 'win') {
      const winner = playerName(view, ev.pid);
      const others = view.players.filter((p) => p.id !== view.you).map((p) => p.name);
      store.setWinInfo({ name: winner });
      store.updateProfile((p) => addGame(p, { won: ev.pid === view.you, winner, others, at: Date.now() }));
    }
  }
}

// The server says how long ago, because no two clocks agree.
function hearIdle(idle) {
  if (!idle) return;
  const now = Date.now();
  const { idle: before, myPid, setIdle } = useAppStore.getState();
  const nudged = idle.nudged && { pid: idle.nudged.pid, by: idle.nudged.by, at: now - idle.nudged.ago };
  setIdle({ since: now - idle.ago, nudged, dozing: idle.dozing });
  if (nudged?.pid === myPid && before?.nudged?.pid !== myPid) onNudge();
}

let loading = null; // a deck being fetched, with the messages waiting behind it
const without = new Set(); // decks we stopped waiting for: the default deck stands in until they come
const DECK_WAIT = 8000;

async function tableDeck(id) {
  if (packReady(id)) return;
  const store = useAppStore.getState();
  const coming = loadPack(id);
  if (!without.has(id)) {
    useAppStore.setState({ gettingDeck: id });
    const here = await Promise.race([coming, wait(DECK_WAIT)]);
    useAppStore.setState({ gettingDeck: null });
    if (here) return;
    without.add(id);
    store.pushToast('This table’s deck did not download, so you see another one for now');
  }
  // It may still arrive, and can then simply take its place.
  coming.then((here) => {
    if (!here) return;
    without.delete(id);
    const { view, lobby, setPack } = useAppStore.getState();
    if ((view || lobby)?.pack === id) setPack(id);
  });
}

function onMessage(raw) {
  lastHeard = Date.now();
  if (raw.data === 'pong') return;
  const msg = JSON.parse(raw.data);
  // Back in our seat only once the server has said where that is.
  if (msg.type !== 'profile' && msg.type !== 'joined' && !useAppStore.getState().connected) useAppStore.getState().setConnected(true);
  const pack = msg.pack || msg.view?.pack;
  if (!loading && (!pack || packReady(pack))) { handle(msg); return; }
  // The table's deck isn't here yet: fetch it, and keep everything that arrives meanwhile in order.
  const mine = (loading || Promise.resolve()).then(() => pack && tableDeck(pack)).then(() => handle(msg));
  loading = mine;
  mine.finally(() => { if (loading === mine) loading = null; });
}

function handle(msg) {
  const store = useAppStore.getState();
  if (store.rejoining && msg.type !== 'profile' && msg.type !== 'joined') useAppStore.setState({ rejoining: false });

  switch (msg.type) {
    case 'joined': {
      localStorage.setItem('md-token', msg.token);
      store.setIdentity(msg.pid, msg.roomId);
      break;
    }
    case 'profile': {
      onProfile(msg.player);
      break;
    }
    case 'error':
    case 'notice': {
      store.setSent(null);
      store.pushToast(msg.msg);
      break;
    }
    case 'roomList': {
      // Only someone who is in no room is sent this. If we thought we were, the room is gone.
      if ((store.screen === 'lobby' || store.screen === 'game') && !leaving) store.pushToast('That game has ended, or went on without you');
      if (store.screen !== 'home') localStorage.removeItem('md-token');
      if (leaving) store.setSent(null);
      leaving = false;
      store.setWinInfo(null);
      store.showHome(msg.rooms);
      break;
    }
    case 'roomClosed': {
      localStorage.removeItem('md-token');
      store.pushToast(msg.msg || 'The host closed this game');
      store.showHome();
      send({ type: 'listRooms' });
      break;
    }
    case 'idle': {
      hearIdle(msg.idle);
      break;
    }
    case 'reaction': {
      store.setReaction({ pid: msg.pid, face: msg.face, to: msg.to });
      break;
    }
    case 'lobby': {
      store.setIdentity(msg.you, msg.roomId);
      if (store.invited) { const other = store.invited !== msg.roomId; useAppStore.setState({ invited: '' }); if (other) store.pushToast('You are still in this game. Leave it to join another.'); }
      store.setPack(msg.pack);
      store.showLobby(msg);
      store.setWinInfo(null);
      break;
    }
    case 'view': {
      store.setIdentity(msg.view.you, msg.roomId || store.myRoomId);
      const before = store.view;
      snapshot();
      if (store.invited) { useAppStore.setState({ invited: '' }); store.pushToast('You are still in this game. Leave it to join another.'); }
      store.setPack(msg.view.pack);
      store.showGame(msg);
      if (msg.view.phase === 'playing') store.setWinInfo(null);
      hearIdle(msg.idle);
      handleGameEvents(msg.view, before);
      // Coming back to a game that finished meanwhile.
      if (msg.view.phase === 'over' && !useAppStore.getState().winInfo) store.setWinInfo({ name: playerName(msg.view, msg.view.winner) });
      break;
    }
    default:
      break;
  }
}

// Phones drop the connection while the app is in the background, often without telling the page. A
// ping that goes unanswered means the line is dead: drop it and dial again.
const PING_EVERY = 25 * 1000;
const PONG_WITHIN = 5 * 1000;
let lastHeard = 0;
let pongTimer = null;

function checkLine() {
  if (document.hidden) return;
  if (!ws || ws.readyState !== WebSocket.OPEN) { connect(); return; }
  const asked = Date.now();
  ws.send('ping');
  clearTimeout(pongTimer);
  pongTimer = setTimeout(() => {
    if (lastHeard >= asked || document.hidden) return;
    const dead = ws;
    ws = null; // its own close event is ignored from here on
    dead?.close();
    useAppStore.getState().setConnected(false);
    connect();
  }, PONG_WITHIN);
}

let watching = false;
function watchNetwork() {
  if (watching) return;
  watching = true;
  watchTouches();
  window.addEventListener('online', connect);
  document.addEventListener('visibilitychange', checkLine);
  setInterval(checkLine, PING_EVERY);
}

export async function connect() {
  watchNetwork();
  await getDevice(); // the socket carries the cookie, so it has to be there first
  if (ws && (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING)) return;
  ws = new WebSocket(wsUrl());

  ws.addEventListener('open', () => {
    const token = localStorage.getItem('md-token');
    if (token) { send({ type: 'reconnect', token }); return; }
    useAppStore.getState().setConnected(true);
    send({ type: 'listRooms' });
  });

  ws.addEventListener('message', onMessage);

  const mine = ws;
  ws.addEventListener('close', () => {
    if (ws !== mine) return;
    useAppStore.getState().setConnected(false);
    clearTimeout(reconnectTimer);
    reconnectTimer = setTimeout(connect, 1500);
  });
}
