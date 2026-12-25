import { createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';
import { buildDeck } from '@shared/cards.js';
import { activatePack, cardById, packId } from '../../packs/active.js';
import { loadPack, packArt } from '../../packs/index.js';

// The card at the front of a box: the deck's grandest street, drawn by that deck even while another
// one is in use. Faces read the names of whichever deck is active, so it is switched for the length
// of one drawing and straight back; nothing else runs in between.
const FRONT = buildDeck().findLast((id) => { const c = cardById(id); return !c.wild && c.colors?.[0] === 'darkblue'; });
const drawn = new Map();

export function coverCard(id) {
  if (!drawn.has(id)) drawn.set(id, draw(id).then((art) => { if (!art) drawn.delete(id); return art; }));
  return drawn.get(id);
}

async function draw(id) {
  if (!(await loadPack(id))) return null;
  const before = packId;
  const holder = document.createElement('div');
  const root = createRoot(holder);
  try {
    activatePack(id);
    const card = cardById(FRONT);
    flushSync(() => root.render(createElement(packArt().faces[card.kind], { card })));
    return holder.innerHTML;
  } finally {
    activatePack(before);
    root.unmount();
  }
}
