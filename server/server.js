import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';
import { deckFor, isPack, MAX_PLAYERS } from '../shared/cards.js';
import { createGame, reduce, DEFAULT_RULES } from './game.js';
import { viewFor } from './view.js';
import { sweepRooms } from './rooms.js';

// Names are letters and digits only, 16 characters at most. The client limits the field too, but
// the server never trusts that: a name goes on everyone's screen.
function cleanName(raw) {
  return String(raw || '').replace(/[^A-Za-z0-9]/g, '').slice(0, 16);
}

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(__dirname, '..');
const PORT = process.env.PORT || 3000;
const ROOM_CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // no 0/O/1/I, avoids look-alikes

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
};

// --- Static file server: serves the built client (client/dist) ---
// The client uses a hash-based router (HashRouter), so every real URL the browser ever requests
// is either "/" or an actual built asset — no server-side SPA-fallback routing is needed.

const CLIENT_DIST = path.join(ROOT, 'client', 'dist');

function safeJoin(base, reqPath) {
  const resolved = path.normalize(path.join(base, reqPath));
  if (!resolved.startsWith(base)) return null;
  return resolved;
}

const server = http.createServer((req, res) => {
  let urlPath;
  try {
    urlPath = decodeURIComponent(req.url.split('?')[0]);
  } catch {
    // A malformed escape such as "/%" must not take down every game in the process.
    res.writeHead(400);
    res.end('Bad request');
    return;
  }
  if (urlPath === '/') urlPath = '/index.html';

  const filePath = safeJoin(CLIENT_DIST, urlPath);
  if (!filePath) {
    res.writeHead(400);
    res.end('Bad request');
    return;
  }

  fs.readFile(filePath, (err, data) => {
    if (err) {
      if (!fs.existsSync(CLIENT_DIST)) {
        res.writeHead(500);
        res.end('Client is not built yet. Run "npm run build" first, or "npm run dev" for development.');
        return;
      }
      res.writeHead(404);
      res.end('Not found');
      return;
    }
    const ext = path.extname(filePath);
    // Built assets carry a hash in their name, so they never change. Everything else (the page, the
    // service worker, the manifest) must be checked each time or phones get stuck on an old version.
    const cache = urlPath.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache';
    res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream', 'Cache-Control': cache });
    res.end(data);
  });
});

// --- Multi-room state ---
// A ws that hasn't joined a room yet lives in `homeSockets` and receives room-list updates.
// A ws that has joined a room carries `ws.roomId` / `ws.pid` for the lifetime of that membership.

const rooms = new Map();          // roomId -> room
const globalTokens = new Map();   // token -> { roomId, pid }
const homeSockets = new Set();    // ws instances currently on the home screen

function newId() {
  return crypto.randomBytes(6).toString('hex');
}

function newToken() {
  return crypto.randomBytes(16).toString('hex');
}

function newRoomId() {
  let id;
  do {
    id = Array.from({ length: 4 }, () => ROOM_CODE_CHARS[Math.floor(Math.random() * ROOM_CODE_CHARS.length)]).join('');
  } while (rooms.has(id));
  return id;
}

function send(ws, msg) {
  if (ws && ws.readyState === ws.OPEN) {
    ws.send(JSON.stringify(msg));
  }
}

function makeRoom(isPublic, packId) {
  const room = {
    id: newRoomId(),
    players: [],           // [{id, name}] in join order
    connected: new Map(),  // pid -> bool
    sockets: new Map(),    // pid -> ws
    hostId: null,
    phase: 'lobby',        // 'lobby' | 'playing' | 'over'
    gameState: null,
    isPublic: isPublic !== false, // private rooms are still fully joinable by code, just hidden from the list
    rules: { ...DEFAULT_RULES },
    pack: deckFor(packId).id, // names and art only, never rules
    emptySince: null,      // when the last player disconnected, for the abandoned-room sweep
  };
  rooms.set(room.id, room);
  return room;
}

function connectedMapFor(room) {
  const m = {};
  for (const p of room.players) m[p.id] = !!room.connected.get(p.id);
  return m;
}

function lobbyPayload(room, pid) {
  return {
    type: 'lobby',
    roomId: room.id,
    isPublic: room.isPublic,
    rules: room.rules,
    pack: room.pack,
    players: room.players.map((p) => ({ id: p.id, name: p.name, connected: !!room.connected.get(p.id) })),
    hostId: room.hostId,
    phase: room.phase,
    winner: room.gameState ? room.gameState.winner : null,
    you: pid,
  };
}

function broadcastLobby(room) {
  for (const p of room.players) {
    send(room.sockets.get(p.id), lobbyPayload(room, p.id));
  }
}

function broadcastViews(room) {
  for (const p of room.players) {
    const ws = room.sockets.get(p.id);
    if (!ws) continue;
    const view = viewFor(room.gameState, p.id);
    send(ws, { type: 'view', view, connected: connectedMapFor(room), hostId: room.hostId, roomId: room.id });
  }
}

function roomListPayload() {
  const list = [];
  for (const room of rooms.values()) {
    if (room.phase !== 'lobby' || !room.isPublic) continue;
    const host = room.players.find((p) => p.id === room.hostId);
    list.push({
      roomId: room.id,
      hostName: host ? host.name : '?',
      playerCount: room.players.length,
      connectedCount: room.players.filter((p) => room.connected.get(p.id)).length,
    });
  }
  return { type: 'roomList', rooms: list };
}

function broadcastRoomList() {
  const payload = roomListPayload();
  for (const ws of homeSockets) send(ws, payload);
}

function sendToHome(ws) {
  homeSockets.add(ws);
  ws.roomId = null;
  ws.pid = null;
  send(ws, roomListPayload());
}

function maybeDeleteRoom(room) {
  if (room.players.length === 0) rooms.delete(room.id);
}

// Every 30 seconds, drop rooms nobody is connected to (see server/rooms.js for the timings).
const sweepTimer = setInterval(() => {
  const removed = sweepRooms(rooms, Date.now(), (room) => { for (const p of room.players) deleteToken(p.id); });
  if (removed) broadcastRoomList();
}, 30 * 1000);
sweepTimer.unref?.();

// --- WebSocket wiring ---

const wss = new WebSocketServer({ server, path: '/ws' });

wss.on('connection', (ws) => {
  homeSockets.add(ws);

  ws.on('message', (raw) => {
    let msg;
    try {
      msg = JSON.parse(raw.toString());
    } catch {
      send(ws, { type: 'error', msg: 'Invalid message' });
      return;
    }

    try {
      if (msg.type === 'listRooms') { sendToHome(ws); return; }
      if (msg.type === 'reconnect') { handleReconnect(ws, msg); return; }
      if (msg.type === 'hostGame') { handleHostGame(ws, msg); return; }
      if (msg.type === 'joinRoom') { handleJoinRoom(ws, msg); return; }

      const room = ws.roomId ? rooms.get(ws.roomId) : null;
      if (!room) {
        send(ws, { type: 'error', msg: 'Not in a game. Host or join one first.' });
        return;
      }

      if (msg.type === 'leaveRoom') { handleLeaveRoom(ws, room); return; }
      if (msg.type === 'closeRoom') { handleCloseRoom(ws, room); return; }
      if (msg.type === 'start') { handleStart(ws, room); return; }
      if (msg.type === 'kick') { handleKick(ws, room, msg); return; }
      if (msg.type === 'restart') { handleRestart(ws, room); return; }
      if (msg.type === 'endGame') { handleEndGame(ws, room); return; }
      if (msg.type === 'setPack') { handleSetPack(ws, room, msg); return; }
      if (msg.type === 'setRules') { handleSetRules(ws, room, msg); return; }

      // Everything else is a game move.
      if (room.phase !== 'playing') {
        send(ws, { type: 'error', msg: 'Game is not in progress' });
        return;
      }
      room.gameState = reduce(room.gameState, ws.pid, msg);
      if (room.gameState.phase === 'over') room.phase = 'over';
      broadcastViews(room);
      room.gameState.events = []; // consumed — a later re-broadcast (e.g. reconnect) must not replay them
    } catch (err) {
      send(ws, { type: 'error', msg: err.message || 'Invalid move' });
    }
  });

  ws.on('close', () => {
    homeSockets.delete(ws);
    const room = ws.roomId ? rooms.get(ws.roomId) : null;
    if (!room) return;
    room.connected.set(ws.pid, false);
    room.sockets.delete(ws.pid);
    if (room.phase === 'lobby') broadcastLobby(room);
    else broadcastViews(room);
  });
});

function handleReconnect(ws, msg) {
  const entry = msg.token ? globalTokens.get(msg.token) : null;
  const room = entry ? rooms.get(entry.roomId) : null;
  const player = room ? room.players.find((p) => p.id === entry.pid) : null;

  if (!room || !player) {
    if (msg.token) globalTokens.delete(msg.token);
    sendToHome(ws);
    return;
  }

  homeSockets.delete(ws);
  ws.roomId = room.id;
  ws.pid = entry.pid;
  room.sockets.set(entry.pid, ws);
  room.connected.set(entry.pid, true);

  send(ws, { type: 'joined', token: msg.token, pid: entry.pid, roomId: room.id });
  if (room.phase === 'lobby') {
    broadcastLobby(room);
  } else {
    send(ws, { type: 'view', view: viewFor(room.gameState, entry.pid), connected: connectedMapFor(room), hostId: room.hostId, roomId: room.id });
    broadcastViews(room);
  }
}

function handleHostGame(ws, msg) {
  const name = cleanName(msg.name) || 'Player1';
  const room = makeRoom(msg.isPublic, msg.pack);
  const pid = newId();
  const token = newToken();

  room.players.push({ id: pid, name });
  room.hostId = pid;
  room.sockets.set(pid, ws);
  room.connected.set(pid, true);
  globalTokens.set(token, { roomId: room.id, pid });

  homeSockets.delete(ws);
  ws.roomId = room.id;
  ws.pid = pid;

  send(ws, { type: 'joined', token, pid, roomId: room.id });
  broadcastLobby(room);
  broadcastRoomList();
}

function handleJoinRoom(ws, msg) {
  const roomId = (msg.roomId || '').trim().toUpperCase();
  const room = rooms.get(roomId);
  if (!room) { send(ws, { type: 'error', msg: 'No game found with that code' }); return; }
  if (room.phase !== 'lobby') { send(ws, { type: 'error', msg: 'That game has already started' }); return; }
  if (room.players.length >= MAX_PLAYERS) { send(ws, { type: 'error', msg: 'That game is full' }); return; }

  const name = cleanName(msg.name) || `Player${room.players.length + 1}`;
  const pid = newId();
  const token = newToken();

  room.players.push({ id: pid, name });
  room.sockets.set(pid, ws);
  room.connected.set(pid, true);
  globalTokens.set(token, { roomId: room.id, pid });

  homeSockets.delete(ws);
  ws.roomId = room.id;
  ws.pid = pid;

  send(ws, { type: 'joined', token, pid, roomId: room.id });
  broadcastLobby(room);
  broadcastRoomList();
}

function deleteToken(pid) {
  for (const [tok, entry] of globalTokens) {
    if (entry.pid === pid) globalTokens.delete(tok);
  }
}

function handleLeaveRoom(ws, room) {
  if (room.phase !== 'lobby') throw new Error('Cannot leave once the game has started');
  const leavingId = ws.pid;
  room.players = room.players.filter((p) => p.id !== leavingId);
  room.sockets.delete(leavingId);
  room.connected.delete(leavingId);
  deleteToken(leavingId);

  if (room.hostId === leavingId) {
    room.hostId = room.players.length ? room.players[0].id : null;
  }

  sendToHome(ws);
  broadcastLobby(room);
  broadcastRoomList();
  maybeDeleteRoom(room);
}

function handleCloseRoom(ws, room) {
  if (ws.pid !== room.hostId) throw new Error('Only the host can close the game');
  if (room.phase !== 'lobby') throw new Error('Cannot close a game in progress');

  for (const p of room.players) {
    const sock = room.sockets.get(p.id);
    deleteToken(p.id);
    if (sock) {
      send(sock, { type: 'roomClosed' });
      sendToHome(sock);
    }
  }
  rooms.delete(room.id);
  broadcastRoomList();
}

function handleStart(ws, room) {
  if (ws.pid !== room.hostId) throw new Error('Only the host can start the game');
  if (room.phase !== 'lobby') throw new Error('Game already started');
  if (room.players.length < 2) throw new Error('Need at least 2 players');
  room.gameState = createGame(room.players.map((p) => ({ id: p.id, name: p.name })), undefined, room.rules, room.pack);
  room.phase = 'playing';
  broadcastViews(room);
  room.gameState.events = [];
  broadcastRoomList();
}

// Ends a game that is still in progress and puts everyone back in the lobby.
function handleEndGame(ws, room) {
  if (ws.pid !== room.hostId) throw new Error('Only the host can end the game');
  if (room.phase === 'lobby') throw new Error('No game is running');
  const host = room.players.find((p) => p.id === room.hostId);
  room.gameState = null;
  room.phase = 'lobby';
  for (const p of room.players) {
    if (p.id === room.hostId) continue;
    send(room.sockets.get(p.id), { type: 'notice', msg: `${host ? host.name : 'The host'} ended the game` });
  }
  broadcastLobby(room);
  broadcastRoomList();
}

function handleSetPack(ws, room, msg) {
  if (ws.pid !== room.hostId) throw new Error('Only the host can change the card pack');
  if (room.phase !== 'lobby') throw new Error('The card pack is locked once the game starts');
  if (!isPack(msg.pack)) throw new Error('Unknown card pack');
  room.pack = msg.pack;
  broadcastLobby(room);
}

function handleSetRules(ws, room, msg) {
  if (ws.pid !== room.hostId) throw new Error('Only the host can change the rules');
  if (room.phase !== 'lobby') throw new Error('Rules are locked once the game starts');
  const setsToWin = Math.max(1, Math.min(5, Number(msg.setsToWin ?? room.rules.setsToWin) || DEFAULT_RULES.setsToWin));
  const cashRequired = Math.max(0, Math.min(200, Number(msg.cashRequired ?? room.rules.cashRequired) || 0));
  room.rules = { setsToWin, cashRequired };
  broadcastLobby(room);
}

function handleKick(ws, room, msg) {
  if (ws.pid !== room.hostId) throw new Error('Only the host can kick players');
  if (room.phase !== 'lobby') throw new Error('Cannot kick after the game has started');
  const target = msg.pid;
  if (target === room.hostId) throw new Error('Cannot kick the host');
  const idx = room.players.findIndex((p) => p.id === target);
  if (idx === -1) return;
  room.players.splice(idx, 1);
  const targetWs = room.sockets.get(target);
  deleteToken(target);
  room.sockets.delete(target);
  room.connected.delete(target);
  if (targetWs) { send(targetWs, { type: 'roomClosed', msg: 'You were removed from the game' }); sendToHome(targetWs); }
  broadcastLobby(room);
  broadcastRoomList();
}

function handleRestart(ws, room) {
  if (ws.pid !== room.hostId) throw new Error('Only the host can restart');
  if (room.phase !== 'over') throw new Error('Game is not over');
  room.gameState = null;
  room.phase = 'lobby';
  broadcastLobby(room);
  broadcastRoomList();
}

function lanUrl() {
  const nets = os.networkInterfaces();
  for (const name of Object.keys(nets)) {
    for (const net of nets[name]) {
      if (net.family === 'IPv4' && !net.internal) {
        return `http://${net.address}:${PORT}`;
      }
    }
  }
  return `http://localhost:${PORT}`;
}

server.listen(PORT, () => {
  console.log(`Lantern Row server running.`);
  console.log(`Open ${lanUrl()} on any device on this network.`);
});
