import { ACTION_NAMES } from '../packs/active.js';
import { loadPack, packReady } from '../packs/index.js';
import { addGame } from '../store/profile.js';
import { useAppStore } from '../store/useAppStore.js';
import { reducedMotion, snapshot } from '../table/flight.js';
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

export function send(msg) {
  if (ws && ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(msg));
}

// Leaves the room, from the waiting room or in the middle of a game.
let leaving = false;
export function leaveRoom() {
  leaving = true;
  localStorage.removeItem('md-token');
  send({ type: 'leaveRoom' });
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

let loading = null; // a deck being fetched, with the messages waiting behind it

function onMessage(raw) {
  lastHeard = Date.now();
  if (raw.data === 'pong') return;
  const msg = JSON.parse(raw.data);
  const pack = msg.pack || msg.view?.pack;
  if (!loading && (!pack || packReady(pack))) { handle(msg); return; }
  // The table's deck isn't here yet: fetch it, and keep everything that arrives meanwhile in order.
  const mine = (loading || Promise.resolve()).then(() => pack && loadPack(pack)).then(() => handle(msg));
  loading = mine;
  mine.finally(() => { if (loading === mine) loading = null; });
}

function handle(msg) {
  const store = useAppStore.getState();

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
      store.pushToast(msg.msg);
      break;
    }
    case 'roomList': {
      // Only someone who is in no room is sent this. If we thought we were, the room is gone.
      if ((store.screen === 'lobby' || store.screen === 'game') && !leaving) store.pushToast('That game has ended, or went on without you');
      if (store.screen !== 'home') localStorage.removeItem('md-token');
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
    case 'lobby': {
      store.setIdentity(msg.you, msg.roomId);
      store.setPack(msg.pack);
      store.showLobby(msg);
      store.setWinInfo(null);
      break;
    }
    case 'view': {
      store.setIdentity(msg.view.you, msg.roomId || store.myRoomId);
      const before = store.view;
      snapshot();
      store.setPack(msg.view.pack);
      store.showGame(msg);
      if (msg.view.phase === 'playing') store.setWinInfo(null);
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
    useAppStore.getState().setConnected(true);
    const token = localStorage.getItem('md-token');
    if (token) send({ type: 'reconnect', token });
    else send({ type: 'listRooms' });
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
