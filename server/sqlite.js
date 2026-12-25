// A database file for the home server, using the SQLite that comes with Bun or Node. Returns the
// `run` that server/players.js wants, or null on a Node too old to have it (before 22.13).
import fs from 'node:fs';
import path from 'node:path';

export async function openDatabase(file) {
  let db;
  try {
    const { Database, DatabaseSync } = await (process.versions.bun ? import('bun:sqlite') : import('node:sqlite'));
    if (file !== ':memory:') fs.mkdirSync(path.dirname(file), { recursive: true, mode: 0o700 });
    db = new (Database || DatabaseSync)(file);
    db.exec('PRAGMA journal_mode = WAL; PRAGMA busy_timeout = 2000');
  } catch (err) {
    console.log(`Players will not be remembered on this server: ${err.message}`);
    return null;
  }
  const ready = new Map();
  return (sql, ...values) => {
    if (!ready.has(sql)) ready.set(sql, db.prepare(sql));
    return ready.get(sql).all(...values);
  };
}
