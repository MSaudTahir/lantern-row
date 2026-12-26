// Every room and who is in it, with no idea what a socket or a disk is. server/server.js (Bun or
// Node) and server/worker.js (Cloudflare) are thin adapters over this, so both play the same game.
//
// A connection is `{ send(msg), remember?() , roomId, pid }`. The hub sets roomId and pid; `remember`
// is called when they change, for a host that must survive being put to sleep. `save(record)` and
// `drop(roomId)` are called after anything worth keeping changed. `players` (server/players.js) is
// optional; with it, a connection that has a `device` id is remembered between visits.
import { deckFor, isPack, MAX_PLAYERS } from '../shared/cards.js';
import { ICONS } from '../shared/icons.js';
import { REACTIONS } from '../shared/reactions.js';
import { awaited, DOZE_AFTER, NUDGE_AFTER, SKIP_AFTER } from '../shared/turn.js';
import { createGame, reduce, DEFAULT_RULES } from './game.js';
import { viewFor } from './view.js';
import { sweepRooms } from './rooms.js';

const ROOM_CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // no 0/O/1/I, avoids look-alikes. 32, so a byte maps evenly
const MAX_ROOMS = 1000;
const MAX_MESSAGE = 4096;      // the longest real move is a few hundred characters
const BURST = 40;              // messages a connection may send at once,
const PER_SECOND = 10;         // and how fast that allowance comes back
const AWAY_MS = 60 * 1000;     // how long someone must be gone before the table may play on without them
const REACT_EVERY = 1200;      // one face at a time
const WRONG_CODES = 10;        // guesses at a private room before a connection stops being heard

const bytes = (n) => crypto.getRandomValues(new Uint8Array(n));
const hex = (n) => Array.from(bytes(n), (b) => b.toString(16).padStart(2, '0')).join('');

// Names are letters and digits only, 16 characters at most. The client limits the field too, but
// the server never trusts that: a name goes on everyone's screen.
const cleanName = (raw) => String(raw || '').replace(/[^A-Za-z0-9]/g, '').slice(0, 16);

export function createHub({ save = () => {}, drop = () => {}, now = Date.now, players = null } = {}) {
  const rooms = new Map();       // roomId -> room
  const tokens = new Map();      // token -> { roomId, pid }
  const home = new Set();        // connections not in a room, who get the list of open games
  const meters = new WeakMap();  // connection -> { left, at, misses }

  /* ---------- sending ---------- */

  function connectedMapFor(room) {
    return Object.fromEntries(room.players.map((p) => [p.id, !!room.connected.get(p.id)]));
  }

  function broadcastLobby(room) {
    for (const p of room.players) {
      room.sockets.get(p.id)?.send({
        type: 'lobby',
        roomId: room.id,
        isPublic: room.isPublic,
        rules: room.rules,
        pack: room.pack,
        players: room.players.map((q) => ({ id: q.id, name: q.name, icon: q.icon, connected: !!room.connected.get(q.id) })),
        hostId: room.hostId,
        phase: room.phase,
        winner: room.gameState ? room.gameState.winner : null,
        you: p.id,
      });
    }
  }

  function broadcastViews(room) {
    for (const p of room.players) {
      room.sockets.get(p.id)?.send({
        type: 'view', view: viewFor(room.gameState, p.id), connected: connectedMapFor(room), icons: Object.fromEntries(room.players.map((q) => [q.id, q.icon])), hostId: room.hostId, roomId: room.id, idle: idleFor(room),
      });
    }
    room.gameState.events = []; // consumed: a later re-broadcast (a reconnect, say) must not replay them
  }

  // How long the table has been waiting, as times ago: no two clocks agree.
  function idleFor({ quiet, players: seated }) {
    const { since, nudged } = quiet;
    return { ago: now() - since, nudged: nudged && { pid: nudged.pid, by: nudged.by, ago: now() - nudged.at }, dozing: seated.filter((p) => p.dozing).map((p) => p.id) };
  }
  const tellAll = (room, msg) => { for (const p of room.players) room.sockets.get(p.id)?.send(msg); };
  const tellIdle = (room) => tellAll(room, { type: 'idle', idle: idleFor(room) });

  const broadcast = (room) => (room.phase === 'lobby' ? broadcastLobby(room) : broadcastViews(room));

  function roomListPayload() {
    const list = [];
    for (const room of rooms.values()) {
      if (room.phase !== 'lobby' || !room.isPublic) continue;
      const host = room.players.find((p) => p.id === room.hostId);
      list.push({
        roomId: room.id,
        hostName: host ? host.name : '?',
        hostIcon: host?.icon,
        playerCount: room.players.length,
        connectedCount: room.players.filter((p) => room.connected.get(p.id)).length,
      });
    }
    return { type: 'roomList', rooms: list };
  }

  function broadcastRoomList() {
    const payload = roomListPayload();
    for (const conn of home) conn.send(payload);
  }

  /* ---------- who somebody is, from one visit to the next ---------- */

  // Only ever sent to the device itself.
  function sendProfile(conn) {
    if (players && conn.device) conn.send({ type: 'profile', player: players.get(conn.device) });
  }

  // A player with two tabs at one table has still played one game.
  function countGame(room) {
    if (!players) return;
    const won = new Map();
    for (const p of room.players) if (p.device) won.set(p.device, won.get(p.device) || p.id === room.gameState.winner);
    for (const [device, win] of won) players.addGame(device, win);
    for (const conn of room.sockets.values()) sendProfile(conn);
  }

  // Remembering people is an extra: if the disk fails, the game goes on without it.
  function quietly(fn) {
    try { fn(); } catch (err) { console.error('players:', err.message); }
  }

  /* ---------- who is where ---------- */

  function place(conn, roomId, pid) {
    conn.roomId = roomId;
    conn.pid = pid;
    if (roomId) home.delete(conn); else home.add(conn);
    conn.remember?.();
  }

  function sendHome(conn) {
    place(conn, null, null);
    conn.send(roomListPayload());
  }

  // A tab already in a room that hosts or joins another must not stay behind as a ghost player.
  function detach(conn) {
    const room = rooms.get(conn.roomId);
    if (!room || room.sockets.get(conn.pid) !== conn) return;
    room.sockets.delete(conn.pid);
    room.connected.set(conn.pid, false);
    playerIn(room, conn.pid).awaySince = now();
    broadcast(room);
  }

  const playerIn = (room, pid) => room.players.find((p) => p.id === pid);
  function backAgain(room, pid) {
    room.connected.set(pid, true);
    delete playerIn(room, pid).awaySince;
  }

  // Out of the room for good. Whoever is still there keeps it, and one of them hosts.
  function unseat(room, pid) {
    room.players = room.players.filter((p) => p.id !== pid);
    room.sockets.delete(pid);
    room.connected.delete(pid);
    forgetPlayer(pid);
    if (room.hostId === pid) room.hostId = (room.players.find((p) => room.connected.get(p.id)) || room.players[0])?.id ?? null;
    if (!room.players.length) rooms.delete(room.id);
  }

  // One move, by a player or on their behalf.
  function play(room, pid, msg) {
    room.gameState = reduce(room.gameState, pid, msg);
    room.quiet = { since: now(), nudged: null };
    if (msg.type !== 'skip' && msg.type !== 'leave') delete playerIn(room, pid).dozing;
    const over = room.gameState.phase === 'over';
    if (over) room.phase = 'over';
    return over;
  }

  // Someone walks away from the table, or is given up on. The others carry on.
  function leaveTable(room, pid) {
    const over = room.phase === 'playing' && play(room, pid, { type: 'leave' });
    unseat(room, pid);
    if (room.players.length) broadcast(room);
    if (over) quietly(() => countGame(room));
    broadcastRoomList();
  }

  function deal(room) {
    if (room.players.length < 2) throw new Error('Need at least 2 players');
    room.gameState = createGame(room.players.map((p) => ({ id: p.id, name: p.name })), undefined, room.rules, room.pack);
    room.phase = 'playing';
    room.quiet = { since: now(), nudged: null };
    for (const p of room.players) delete p.dozing;
    broadcastViews(room);
  }

  function seat(conn, room, name, icon) {
    detach(conn);
    const pid = hex(6);
    const token = hex(16);
    room.players.push({ id: pid, name, icon: ICONS.includes(icon) ? icon : ICONS[room.players.length], device: conn.device });
    room.sockets.set(pid, conn);
    room.connected.set(pid, true);
    tokens.set(token, { roomId: room.id, pid });
    place(conn, room.id, pid);
    conn.send({ type: 'joined', token, pid, roomId: room.id });
    return pid;
  }

  function forgetPlayer(pid) {
    for (const [token, entry] of tokens) if (entry.pid === pid) tokens.delete(token);
  }

  function newRoomId() {
    let id;
    do { id = Array.from(bytes(4), (b) => ROOM_CODE_CHARS[b % 32]).join(''); } while (rooms.has(id));
    return id;
  }

  const makeRoom = (id, extra) => ({
    id,
    players: [],           // [{ id, name, icon, device }] in join order; `device` is private, never send it
    connected: new Map(),  // pid -> bool
    sockets: new Map(),    // pid -> connection
    hostId: null,
    phase: 'lobby',        // 'lobby' | 'playing' | 'over'
    gameState: null,
    isPublic: true,        // private rooms are still joinable by code, just hidden from the list
    rules: { ...DEFAULT_RULES },
    pack: deckFor().id,    // names and art only, never rules
    quiet: { since: now(), nudged: null }, // since the last move, and who has been nudged: { pid, by, at }
    emptySince: null,      // when the last player left, for the abandoned-room sweep
    ...extra,
  });

  /* ---------- messages ---------- */

  function hostOnly(conn, room, what) {
    if (conn.pid !== room.hostId) throw new Error(`Only the host can ${what}`);
  }

  function waitedFor(conn, room, pid) {
    if (room.phase !== 'playing') throw new Error('Game is not in progress');
    const slow = playerIn(room, pid);
    if (!slow || pid === conn.pid || !awaited(room.gameState).includes(pid)) throw new Error('Nobody is waiting for them any more');
    if (!room.connected.get(pid)) throw new Error(`${slow.name} lost connection`);
    return slow;
  }

  // Before a room: these work from the home screen.
  const lobbyMoves = {
    listRooms: (conn) => { if (conn.roomId) detach(conn); sendHome(conn); },

    reconnect(conn, msg) {
      const entry = tokens.get(msg.token);
      const room = entry && rooms.get(entry.roomId);
      if (!room?.players.some((p) => p.id === entry.pid)) { sendHome(conn); return; }
      if (conn.roomId && conn.pid !== entry.pid) detach(conn);
      room.sockets.set(entry.pid, conn);
      backAgain(room, entry.pid);
      room.emptySince = null;
      place(conn, room.id, entry.pid);
      conn.send({ type: 'joined', token: msg.token, pid: entry.pid, roomId: room.id });
      broadcast(room);
    },

    hostGame(conn, msg) {
      if (rooms.size >= MAX_ROOMS) throw new Error('The server is full right now. Try again in a few minutes.');
      const room = makeRoom(newRoomId(), { isPublic: msg.isPublic !== false, pack: deckFor(msg.pack).id });
      rooms.set(room.id, room);
      room.hostId = seat(conn, room, cleanName(msg.name) || 'Player1', msg.icon);
      broadcastLobby(room);
      broadcastRoomList();
    },

    joinRoom(conn, msg) {
      const meter = meters.get(conn);
      if (meter.misses >= WRONG_CODES) throw new Error('Too many wrong codes. Reload the page to try again.');
      const room = rooms.get(String(msg.roomId || '').trim().toUpperCase());
      if (!room) { meter.misses += 1; throw new Error('No game found with that code'); }
      if (room.phase !== 'lobby') throw new Error('That game has already started');
      if (room.players.length >= MAX_PLAYERS) throw new Error('That game is full');
      seat(conn, room, cleanName(msg.name) || `Player${room.players.length + 1}`, msg.icon);
      broadcastLobby(room);
      broadcastRoomList();
    },
  };

  // Your own record, from any screen.
  const playerMoves = {
    saveProfile(conn, msg) {
      const name = cleanName(msg.name);
      if (name) players.save(conn.device, name, msg.icon, msg);
    },
    clearGames: (conn) => players.clearGames(conn.device),
    forgetMe: (conn) => players.forget(conn.device),
  };

  // Running a room. Anything not listed here is a game move.
  const roomMoves = {
    leaveRoom(conn, room) {
      const { pid } = conn;
      place(conn, null, null);
      leaveTable(room, pid);
      sendHome(conn);
    },

    // Nobody has to wait for someone who isn't coming back.
    playWithout(conn, room, msg) {
      if (room.phase !== 'playing') throw new Error('Game is not in progress');
      const gone = playerIn(room, msg.pid);
      if (!gone) return;
      if (room.connected.get(gone.id)) throw new Error(`${gone.name} is here`);
      const wait = Math.ceil((gone.awaySince + AWAY_MS - now()) / 1000);
      if (wait > 0) throw new Error(`Give ${gone.name} ${wait} more second${wait === 1 ? '' : 's'}`);
      leaveTable(room, gone.id);
    },

    // Someone who is here but not playing: first a nudge, then, without an answer, their go is skipped.
    nudge(conn, room, msg) {
      const slow = waitedFor(conn, room, msg.pid);
      if (room.quiet.nudged) return;
      if (now() - room.quiet.since < NUDGE_AFTER) throw new Error(`Give ${slow.name} a little longer`);
      room.quiet.nudged = { pid: slow.id, by: conn.pid, at: now() };
      tellIdle(room);
    },
    skip(conn, room, msg) {
      const slow = waitedFor(conn, room, msg.pid);
      const { since, nudged } = room.quiet;
      const ready = slow.dozing ? now() - since >= DOZE_AFTER : nudged?.pid === slow.id && now() - nudged.at >= SKIP_AFTER;
      if (!ready) throw new Error(`Give ${slow.name} a little longer`);
      const over = play(room, slow.id, { type: 'skip' });
      slow.dozing = true;
      broadcastViews(room);
      if (over) quietly(() => countGame(room));
    },
    here(conn, room) {
      const p = playerIn(room, conn.pid);
      if (room.phase !== 'playing' || (!p.dozing && room.quiet.nudged?.pid !== p.id)) return;
      delete p.dozing;
      if (awaited(room.gameState).includes(p.id)) room.quiet = { since: now(), nudged: null };
      tellIdle(room);
    },

    // A face for everyone, or for one player. Everyone sees it; nothing is kept.
    react(conn, room, msg) {
      if (!REACTIONS.includes(msg.face)) throw new Error('Unknown reaction');
      const meter = meters.get(conn);
      if (now() - (meter.reacted ?? -Infinity) < REACT_EVERY) return;
      meter.reacted = now();
      const to = msg.to !== conn.pid && playerIn(room, msg.to)?.id;
      tellAll(room, { type: 'reaction', pid: conn.pid, face: msg.face, to: to || null });
    },

    closeRoom(conn, room) {
      hostOnly(conn, room, 'close the game');
      if (room.phase !== 'lobby') throw new Error('Cannot close a game in progress');
      rooms.delete(room.id);
      for (const p of room.players) {
        forgetPlayer(p.id);
        const other = room.sockets.get(p.id);
        if (other) { other.send({ type: 'roomClosed' }); sendHome(other); }
      }
      broadcastRoomList();
    },

    start(conn, room) {
      hostOnly(conn, room, 'start the game');
      if (room.phase !== 'lobby') throw new Error('Game already started');
      deal(room);
      broadcastRoomList();
    },

    // Stops a game in progress and puts everyone back in the waiting room.
    endGame(conn, room) {
      hostOnly(conn, room, 'end the game');
      if (room.phase === 'lobby') throw new Error('No game is running');
      const host = room.players.find((p) => p.id === room.hostId);
      room.gameState = null;
      room.phase = 'lobby';
      for (const p of room.players) {
        if (p.id !== room.hostId) room.sockets.get(p.id)?.send({ type: 'notice', msg: `${host ? host.name : 'The host'} ended the game` });
      }
      broadcastLobby(room);
      broadcastRoomList();
    },

    // Straight into another game with the same people. The next one round the table starts.
    rematch(conn, room) {
      hostOnly(conn, room, 'start another game');
      if (room.phase !== 'over') throw new Error('Game is not over');
      room.players.push(room.players.shift());
      deal(room);
    },

    restart(conn, room) {
      hostOnly(conn, room, 'restart');
      if (room.phase !== 'over') throw new Error('Game is not over');
      room.gameState = null;
      room.phase = 'lobby';
      broadcastLobby(room);
      broadcastRoomList();
    },

    setPack(conn, room, msg) {
      hostOnly(conn, room, 'change the card pack');
      if (room.phase !== 'lobby') throw new Error('The card pack is locked once the game starts');
      if (!isPack(msg.pack)) throw new Error('Unknown card pack');
      room.pack = msg.pack;
      broadcastLobby(room);
    },

    setRules(conn, room, msg) {
      hostOnly(conn, room, 'change the rules');
      if (room.phase !== 'lobby') throw new Error('Rules are locked once the game starts');
      const setsToWin = Math.max(1, Math.min(5, Number(msg.setsToWin ?? room.rules.setsToWin) || DEFAULT_RULES.setsToWin));
      const cashRequired = Math.max(0, Math.min(200, Number(msg.cashRequired ?? room.rules.cashRequired) || 0));
      room.rules = { setsToWin, cashRequired };
      broadcastLobby(room);
    },

    kick(conn, room, msg) {
      hostOnly(conn, room, 'kick players');
      if (room.phase !== 'lobby') throw new Error('Cannot kick after the game has started');
      if (msg.pid === room.hostId) throw new Error('Cannot kick the host');
      if (!room.players.some((p) => p.id === msg.pid)) return;
      const target = room.sockets.get(msg.pid);
      unseat(room, msg.pid);
      if (target) { target.send({ type: 'roomClosed', msg: 'You were removed from the game' }); sendHome(target); }
      broadcastLobby(room);
      broadcastRoomList();
    },
  };

  function handle(conn, msg) {
    if (Object.hasOwn(lobbyMoves, msg.type)) { lobbyMoves[msg.type](conn, msg); return; }
    if (Object.hasOwn(playerMoves, msg.type)) {
      if (players && conn.device) quietly(() => { playerMoves[msg.type](conn, msg); sendProfile(conn); });
      return;
    }
    const room = rooms.get(conn.roomId);
    if (!room) throw new Error('Not in a game. Host or join one first.');
    if (Object.hasOwn(roomMoves, msg.type)) { roomMoves[msg.type](conn, room, msg); return; }
    if (room.phase !== 'playing') throw new Error('Game is not in progress');
    if (msg.type === 'leave') throw new Error('Unknown message type: leave'); // leaveRoom, which gives up the seat too
    const over = play(room, conn.pid, msg);
    broadcastViews(room);
    if (over) quietly(() => countGame(room));
  }

  function allowed(conn) {
    const m = meters.get(conn) || { left: BURST, at: now(), misses: 0 };
    meters.set(conn, m);
    m.left = Math.min(BURST, m.left + ((now() - m.at) / 1000) * PER_SECOND);
    m.at = now();
    if (m.left < 1) return false;
    m.left -= 1;
    return true;
  }

  /* ---------- keeping rooms ---------- */

  function record(room) {
    const { id, players, hostId, phase, gameState, isPublic, rules, pack, quiet, emptySince } = room;
    const own = [...tokens].filter(([, e]) => e.roomId === id).map(([token, e]) => [token, e.pid]);
    return { id, players, hostId, phase, gameState, isPublic, rules, pack, quiet, emptySince, tokens: own };
  }

  function keep(roomId) {
    if (!roomId) return;
    const room = rooms.get(roomId);
    if (room) save(record(room)); else drop(roomId);
  }

  return {
    rooms,

    open(conn) { place(conn, null, null); quietly(() => sendProfile(conn)); },

    // Takes the raw text, so every host gets the same limits.
    message(conn, raw) {
      if (raw === 'ping') { conn.send('pong'); return; }
      if (!allowed(conn)) { conn.send({ type: 'error', msg: 'Slow down a little' }); return; }
      let msg;
      try { msg = raw.length <= MAX_MESSAGE ? JSON.parse(raw) : null; } catch { msg = null; }
      if (!msg || typeof msg !== 'object') { conn.send({ type: 'error', msg: 'Invalid message' }); return; }
      const before = conn.roomId;
      try {
        handle(conn, msg);
      } catch (err) {
        conn.send({ type: 'error', msg: err.message || 'Invalid move' });
        return;
      }
      if (msg.type === 'react') return; // nothing changed
      keep(before);
      if (conn.roomId !== before) keep(conn.roomId);
    },

    close(conn) {
      home.delete(conn);
      // A phone that came back on a new connection keeps its seat when the old one finally dies.
      detach(conn);
      keep(conn.roomId);
    },

    // After waking or restarting: the saved rooms first, then whoever is still connected.
    restore(records) {
      for (const { tokens: own, ...rest } of records) {
        rooms.set(rest.id, makeRoom(rest.id, rest));
        for (const p of rest.players) p.awaySince ??= now();
        for (const [token, pid] of own) tokens.set(token, { roomId: rest.id, pid });
      }
    },
    adopt(conn) {
      const room = rooms.get(conn.roomId);
      if (!room?.players.some((p) => p.id === conn.pid)) { place(conn, null, null); return; }
      room.sockets.set(conn.pid, conn);
      backAgain(room, conn.pid);
    },

    // Drops rooms everybody left (see server/rooms.js). Returns whether any are still waiting to go.
    sweep() {
      const was = new Map([...rooms.values()].map((r) => [r, r.emptySince]));
      const removed = sweepRooms(rooms, now(), (room) => room.players.forEach((p) => forgetPlayer(p.id)));
      for (const [room, since] of was) if (!rooms.has(room.id) || room.emptySince !== since) keep(room.id);
      if (removed) broadcastRoomList();
      return [...rooms.values()].some((r) => r.emptySince != null);
    },
    hasEmptyRooms: () => [...rooms.values()].some((r) => ![...r.connected.values()].some(Boolean)),
  };
}
