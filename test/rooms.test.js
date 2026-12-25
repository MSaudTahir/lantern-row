// A waiting room everybody closed their tab on must not sit in the list forever with nobody able
// to close it (only its host could, and its host is gone).
import test from 'node:test';
import assert from 'node:assert/strict';
import { sweepRooms } from '../server/rooms.js';

function room(id, { phase = 'lobby', connected = false } = {}) {
  return { id, phase, players: [{ id: `${id}-p1`, name: 'Tester' }], connected: new Map([[`${id}-p1`, connected]]), emptySince: null };
}
const mapOf = (...rs) => new Map(rs.map((r) => [r.id, r]));

test('an abandoned waiting room is swept, a busy one is kept', () => {
  const dead = room('a');
  const live = room('b', { connected: true });
  const rooms = mapOf(dead, live);
  const now = Date.now();

  assert.equal(sweepRooms(rooms, now), 0, 'the first pass only notes when it went empty');
  assert.ok(rooms.has('a'));

  assert.equal(sweepRooms(rooms, now + 3 * 60 * 1000), 1);
  assert.equal(rooms.has('a'), false, 'abandoned waiting room removed');
  assert.ok(rooms.has('b'), 'a room with someone connected is kept');
});

test('a game in progress is kept far longer, so players can come back', () => {
  const game = room('c', { phase: 'playing' });
  const rooms = mapOf(game);
  const now = Date.now();
  sweepRooms(rooms, now);
  sweepRooms(rooms, now + 5 * 60 * 1000);
  assert.ok(rooms.has('c'), 'still there five minutes in');
  sweepRooms(rooms, now + 31 * 60 * 1000);
  assert.equal(rooms.has('c'), false, 'gone after half an hour empty');
});

test('every player token is released when a room is swept', () => {
  const rooms = mapOf(room('d'));
  const freed = [];
  const now = Date.now();
  sweepRooms(rooms, now);
  sweepRooms(rooms, now + 3 * 60 * 1000, (r) => r.players.forEach((p) => freed.push(p.id)));
  assert.deepEqual(freed, ['d-p1']);
});
