import test from 'node:test';
import assert from 'node:assert/strict';
import { addGame, clearHistory, readProfile, placeFave } from '../client/src/store/profile.js';

const game = (won, others, at) => ({ won, winner: won ? 'Me' : others[0], others, at });

test('a finished game updates totals, streak and people', () => {
  let p = readProfile(); // no localStorage here, so this is the empty profile
  p = addGame(p, game(true, ['Bo', 'Cy'], 1));
  p = addGame(p, game(true, ['Bo'], 2));
  assert.deepEqual([p.games, p.wins, p.streak], [2, 2, 2]);
  assert.deepEqual(p.people.Bo, { games: 2, at: 2 });
  p = addGame(p, game(false, ['Cy'], 3));
  assert.deepEqual([p.games, p.wins, p.streak], [3, 2, 0]);
  assert.deepEqual(Object.keys(p.people), ['Cy', 'Bo']);
  assert.equal(p.last.winner, 'Cy');
});

test('only recent people are kept, and forgetting history keeps favourites', () => {
  let p = { ...readProfile(), faves: ['c1'] };
  for (let i = 0; i < 20; i++) p = addGame(p, game(false, [`P${i}`], i));
  assert.equal(Object.keys(p.people).length, 12);
  assert.ok(p.people.P19 && !p.people.P0);
  assert.deepEqual(clearHistory(p), { ...readProfile(), faves: ['c1'] });
});

test('favourites fill three places, then swap one out', () => {
  assert.deepEqual(placeFave(['a', 'b'], 'c', 0), ['a', 'b', 'c']);
  assert.deepEqual(placeFave(['a', 'b', 'c'], 'd', 1), ['a', 'd', 'c']);
  assert.deepEqual(placeFave(['a', 'b', 'c'], 'c', 0), ['a', 'b', 'c']);
});
