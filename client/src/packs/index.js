// Each pack's drawings. Its words are in shared/packs/, because the server writes the game log.
// Only the default deck ships with the page. The rest are small files fetched quietly once the home
// screen is up, or at once when one is needed, and the service worker keeps them from then on.
import { useSyncExternalStore } from 'react';
import { PACKS } from '@shared/cards.js';
import { packId } from './active.js';
import './covers.js';
import './motion.css';
import './mainboard/mainboard.css';
import lanternRow from './lantern-row/index.js';

const ART = { 'lantern-row': lanternRow };
const decks = import.meta.glob('./decks/*.js');
const loaderFor = (id) => (id === 'mainboard' ? () => import('./mainboard/index.js') : decks[`./decks/${id}.js`]);
export const wait = (ms) => new Promise((done) => { setTimeout(done, ms); });

export const packReady = (id) => !!ART[id];
export const packArt = () => ART[packId];

// How each deck's download stands: 'ready', 'getting', 'failed', or nothing if nobody asked yet.
let status = { 'lantern-row': 'ready' };
const watchers = new Set();
const mark = (id, s) => { status = { ...status, [id]: s }; watchers.forEach((fn) => fn()); };
export const useDeckStatus = () => useSyncExternalStore((fn) => { watchers.add(fn); return () => watchers.delete(fn); }, () => status);

// True once the deck is here, false after three tries. Asking twice shares one download.
const under = {};
export function loadPack(id) {
  if (ART[id]) return Promise.resolve(true);
  return under[id] ||= get(id).finally(() => { delete under[id]; });
}
async function get(id) {
  mark(id, 'getting');
  for (const pause of [0, 700, 2000]) {
    if (pause) await wait(pause);
    try {
      ART[id] = (await loaderFor(id)()).default;
      mark(id, 'ready');
      return true;
    } catch (err) { console.warn(`Deck ${id} did not load`, err); }
  }
  mark(id, 'failed');
  return false;
}

// Every deck, one at a time, so that picking one never means waiting. Stops at the first that fails.
export async function loadAllPacks() {
  for (const { id } of PACKS) if (!(await loadPack(id))) return;
}
