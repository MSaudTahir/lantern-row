// The Cloudflare version of server/server.js. Cloudflare serves client/dist itself; only the page
// (to insist on https) and /ws get here. One Durable Object holds every room, so players share one list of games and one address.
// It sleeps whenever nobody is sending anything, while the connections stay open, so whatever it
// needs after waking is in its storage or attached to the sockets.
import { DurableObject } from 'cloudflare:workers';
import { createHub } from './hub.js';
import { createPlayers, deviceCookie, deviceFrom } from './players.js';

const SWEEP_MS = 60 * 1000;
const PER_ADDRESS = 40; // connections from one address: a full classroom, not a flood

export class Hub extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.conns = new Map(); // WebSocket -> the hub's connection
    this.hub = createHub({
      players: createPlayers((sql, ...values) => ctx.storage.sql.exec(sql, ...values).toArray()),
      save: (room) => ctx.storage.kv.put(`room:${room.id}`, room),
      drop: (id) => ctx.storage.kv.delete(`room:${id}`),
    });
    // Answered without waking up, so an open but idle game costs nothing.
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
    this.hub.restore([...ctx.storage.kv.list({ prefix: 'room:' })].map(([, room]) => room));
    for (const ws of ctx.getWebSockets()) this.hub.adopt(this.connFor(ws, ws.deserializeAttachment()));
    // A restart drops connections without a goodbye, so rooms nobody returns to are caught here.
    ctx.blockConcurrencyWhile(() => this.sweepLater());
  }

  async sweepLater() {
    if (this.hub.hasEmptyRooms() && !(await this.ctx.storage.getAlarm())) await this.ctx.storage.setAlarm(Date.now() + SWEEP_MS);
  }

  connFor(ws, seat) {
    let conn = this.conns.get(ws);
    if (!conn) {
      conn = {
        roomId: seat?.roomId ?? null,
        pid: seat?.pid ?? null,
        device: seat?.device ?? null,
        send(msg) { try { ws.send(typeof msg === 'string' ? msg : JSON.stringify(msg)); } catch { /* already gone */ } },
        remember() { try { ws.serializeAttachment({ roomId: conn.roomId, pid: conn.pid, device: conn.device }); } catch { /* already gone */ } },
      };
      this.conns.set(ws, conn);
    }
    return conn;
  }

  async fetch(request) {
    const address = request.headers.get('CF-Connecting-IP') || 'unknown';
    if (this.ctx.getWebSockets(address).length >= PER_ADDRESS) return new Response('Too many connections', { status: 429 });
    const { 0: client, 1: server } = new WebSocketPair();
    this.ctx.acceptWebSocket(server, [address]);
    this.hub.open(this.connFor(server, { device: deviceFrom(request.headers.get('Cookie')) }));
    return new Response(null, { status: 101, webSocket: client });
  }

  webSocketMessage(ws, raw) {
    this.hub.message(this.connFor(ws, ws.deserializeAttachment()), typeof raw === 'string' ? raw : '');
  }

  async webSocketClose(ws) {
    this.hub.close(this.connFor(ws, ws.deserializeAttachment()));
    this.conns.delete(ws);
    try { ws.close(); } catch { /* both sides are closed */ }
    await this.sweepLater();
  }

  webSocketError(ws) { return this.webSocketClose(ws); }

  async alarm() {
    if (this.hub.sweep()) await this.ctx.storage.setAlarm(Date.now() + SWEEP_MS);
  }
}

export default {
  fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname !== '/ws') {
      // Phones only offer to install the game from https.
      if (url.protocol === 'http:' && url.hostname !== 'localhost') {
        url.protocol = 'https:';
        return Response.redirect(url.href, 301);
      }
      if (url.pathname === '/device') {
        return new Response(null, { status: 204, headers: { 'Set-Cookie': deviceCookie(request.headers.get('Cookie'), url.protocol === 'https:'), 'Cache-Control': 'no-store' } });
      }
      return env.ASSETS.fetch(request);
    }
    if (request.headers.get('Upgrade') !== 'websocket') return new Response('Expected a WebSocket', { status: 426 });
    return env.HUB.getByName('main').fetch(request);
  },
};
