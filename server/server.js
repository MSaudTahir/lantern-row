import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';
import { createHub } from './hub.js';
import { createPlayers, deviceCookie, deviceFrom } from './players.js';
import { openDatabase } from './sqlite.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(__dirname, '..');
const PORT = process.env.PORT || 3000;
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

const CLIENT_DIST = process.env.CLIENT_DIST || path.join(ROOT, 'client', 'dist');

function safeJoin(base, reqPath) {
  const resolved = path.normalize(path.join(base, reqPath));
  if (!resolved.startsWith(base)) return null;
  return resolved;
}

// Text shrinks to about a third, which is most of the wait on a slow line. The few built files are
// compressed once and kept; a rebuild changes the file's time, so it is done again.
const squeezed = new Map(); // path -> { mtime, body }
function gzipped(filePath, data) {
  const mtime = fs.statSync(filePath).mtimeMs;
  const had = squeezed.get(filePath);
  if (had?.mtime === mtime) return had.body;
  const body = zlib.gzipSync(data, { level: 9 });
  squeezed.set(filePath, { mtime, body });
  return body;
}

const server = http.createServer((req, res) => {
  let urlPath;
  try {
    urlPath = decodeURIComponent(req.url.split('?')[0]);
    if (urlPath.includes('\0')) throw new Error('null byte'); // reading such a path throws
  } catch {
    // A malformed escape such as "/%" must not take down every game in the process.
    res.writeHead(400);
    res.end('Bad request');
    return;
  }
  if (urlPath === '/device') {
    const secure = /^https/.test(req.headers['x-forwarded-proto'] || ''); // behind a tunnel or proxy
    res.writeHead(204, { 'Set-Cookie': deviceCookie(req.headers.cookie, secure), 'Cache-Control': 'no-store' });
    res.end();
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
    const type = MIME[ext] || 'application/octet-stream';
    const headers = { 'Content-Type': type, 'Cache-Control': cache, Vary: 'Accept-Encoding' };
    let body = data;
    if (/text|json|svg/.test(type) && /\bgzip\b/.test(req.headers['accept-encoding'] || '')) {
      try { body = gzipped(filePath, data); headers['Content-Encoding'] = 'gzip'; } catch { /* rebuilt under us: send it plain */ }
    }
    res.writeHead(200, headers);
    res.end(body);
  });
});

// --- WebSocket wiring: everything about rooms is in server/hub.js ---

// A file for each port, so a test server never touches the real one.
const run = await openDatabase(process.env.PLAYERS_DB || path.join(ROOT, 'data', `players-${PORT}.db`));
const hub = createHub({ players: run && createPlayers(run) });
const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 16 * 1024 });

wss.on('connection', (ws, req) => {
  const conn = {
    device: deviceFrom(req.headers.cookie),
    send(msg) { if (ws.readyState === ws.OPEN) ws.send(typeof msg === 'string' ? msg : JSON.stringify(msg)); },
  };
  hub.open(conn);
  ws.on('message', (raw) => hub.message(conn, raw.toString()));
  ws.on('close', () => hub.close(conn));
  ws.on('error', () => {}); // a broken connection closes itself; it must not end the process
});

// Every 30 seconds, drop rooms nobody is connected to (see server/rooms.js for the timings).
setInterval(() => hub.sweep(), 30 * 1000).unref?.();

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
  console.log(`Third Set server running.`);
  console.log(`Open ${lanUrl()} on any device on this network.`);
});
