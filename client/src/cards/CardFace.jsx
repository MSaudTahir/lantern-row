import { cardById } from '../packs/active.js';
import { packArt } from '../packs/index.js';
import { useAppStore } from '../store/useAppStore.js';

// `color` is the set a wild property is currently being played as, when it is on a table.
export default function CardFace({ card: { id }, color }) {
  // Redraw when the pack changes. The card handed in may still carry the old pack's name, so it is
  // looked up again: a pack can only draw its own cards.
  useAppStore((s) => s.packId);
  const card = cardById(id);
  const Kind = packArt().faces[card.kind];
  return <Kind card={card} color={color} />;
}
