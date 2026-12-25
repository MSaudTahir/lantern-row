// The words of the pack this browser is showing. These are live bindings: import them from here,
// never from @shared, and read them while rendering, not at module level. Drawings are in
// index.js, kept apart so the card art can use these without an import cycle.
import { DEFAULT_PACK, deckFor } from '@shared/cards.js';

export let packId;
export let COLORS;
export let PROPERTY_NAMES;
export let ACTION_NAMES;
export let cardById;
export let money;      // 5 -> "5g"
export let moneyWords; // 5 -> "5 glims"

// Only the store calls this, so that everything on screen redraws with it.
export function activatePack(id) {
  ({ id: packId, COLORS, PROPERTY_NAMES, ACTION_NAMES, cardById, money, moneyWords } = deckFor(id));
  document.documentElement.dataset.pack = packId;
  return packId;
}

activatePack(DEFAULT_PACK);
