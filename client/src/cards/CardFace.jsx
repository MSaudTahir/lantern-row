import { pack } from '../packs/index.js';

// `color` is the district a wild property is currently being played as, when it is on a table.
export default function CardFace({ card, color }) {
  const Kind = pack.faces[card.kind];
  return <Kind card={card} color={color} />;
}
