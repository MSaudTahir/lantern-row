// What a server remembers about each device: a name, a picture and three counts. No login, address or
// list of who played whom. The SQL is the same everywhere; each host passes `run(sql, ...values)`,
// which returns rows. The home server keeps a file, Cloudflare the storage of its Durable Object.
//
// A device is known by a random id in a cookie that page scripts cannot read. The browser keeps that
// cookie when it tidies away a page's own storage, which is what lets a name come back.
import { ICONS } from '../shared/icons.js';

const COOKIE = 'third-set';
const DAY = 24 * 60 * 60 * 1000;
const KEPT_DAYS = 400; // the longest a browser will hold a cookie
const MAX_PLAYERS = 50000;

export function deviceFrom(cookies) {
  const id = String(cookies || '').split(/;\s*/).find((c) => c.startsWith(`${COOKIE}=`))?.slice(COOKIE.length + 1);
  return /^[0-9a-f]{32}$/.test(id || '') ? id : null;
}

// Handed out by GET /device, and renewed on every visit.
export function deviceCookie(cookies, secure) {
  const id = deviceFrom(cookies) || Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('');
  return `${COOKIE}=${id}; Path=/; Max-Age=${KEPT_DAYS * 24 * 60 * 60}; HttpOnly; SameSite=Lax${secure ? '; Secure' : ''}`;
}

const count = (n) => Math.max(0, Math.min(99999, Math.floor(Number(n)) || 0));

export function createPlayers(run, { now = Date.now, max = MAX_PLAYERS } = {}) {
  run(`CREATE TABLE IF NOT EXISTS players (
    id TEXT PRIMARY KEY, name TEXT NOT NULL, icon TEXT NOT NULL,
    games INTEGER NOT NULL, wins INTEGER NOT NULL, streak INTEGER NOT NULL, seen INTEGER NOT NULL)`);
  run('CREATE INDEX IF NOT EXISTS players_seen ON players (seen)');

  function get(id) {
    const row = run('SELECT name, icon, games, wins, streak, seen FROM players WHERE id = ?', id)[0];
    if (!row) return null;
    const { seen, ...player } = row;
    if (now() - seen > DAY) run('UPDATE players SET seen = ? WHERE id = ?', now(), id);
    return player;
  }

  return {
    get,

    // `had` is what the browser had counted by itself, taken once, when the record is made. Only the
    // player ever sees these numbers; from then on the server does the counting.
    save(id, name, icon, had = {}) {
      const old = get(id);
      const face = ICONS.includes(icon) ? icon : old?.icon || ICONS[0];
      if (old) {
        if (old.name !== name || old.icon !== face) run('UPDATE players SET name = ?, icon = ? WHERE id = ?', name, face, id);
        return;
      }
      run('DELETE FROM players WHERE seen < ?', now() - KEPT_DAYS * DAY);
      if (run('SELECT COUNT(*) AS n FROM players')[0].n >= max) return; // full: this one stays in the browser
      const games = count(had.games), wins = Math.min(games, count(had.wins));
      run('INSERT INTO players (id, name, icon, games, wins, streak, seen) VALUES (?, ?, ?, ?, ?, ?, ?)', id, name, face, games, wins, Math.min(wins, count(had.streak)), now());
    },

    // Does nothing for a device with no record, so a deleted one is not brought back by a game.
    addGame(id, won) {
      run('UPDATE players SET games = games + 1, wins = wins + ?, streak = CASE WHEN ? THEN streak + 1 ELSE 0 END, seen = ? WHERE id = ?', won ? 1 : 0, won ? 1 : 0, now(), id);
    },
    clearGames(id) { run('UPDATE players SET games = 0, wins = 0, streak = 0 WHERE id = ?', id); },
    forget(id) { run('DELETE FROM players WHERE id = ?', id); },
  };
}
