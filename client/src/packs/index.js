// Each pack's drawings. Its words are in shared/packs/, because the server writes the game log.
// Only the default deck ships with the page; the others are fetched the first time they are used.
import { packId } from './active.js';
import './covers.js';
import './motion.css';
import './mainboard/mainboard.css';
import lanternRow from './lantern-row/index.js';

const ART = { 'lantern-row': lanternRow };
const decks = import.meta.glob('./decks/*.js');
const loaderFor = (id) => (id === 'mainboard' ? () => import('./mainboard/index.js') : decks[`./decks/${id}.js`]);

export const packReady = (id) => !!ART[id];
export async function loadPack(id) {
  if (ART[id]) return true;
  try { ART[id] = (await loaderFor(id)()).default; } catch (err) { console.warn(`Deck ${id} did not load`, err); }
  return packReady(id);
}

export const packArt = () => ART[packId];
