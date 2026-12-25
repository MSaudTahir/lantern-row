import { buildDeck } from '@shared/cards.js';
import { FlatCard } from '../cards/Card.jsx';

// Dev-only page (#/faces) that lays out every card in the deck at full size for design review.
export default function FacesGallery() {
  const ids = buildDeck();
  return (
    <div className="scroll-y" style={{ padding: 20, display: 'flex', flexWrap: 'wrap', gap: 14, '--card-w': '190px', '--card-h': '266px' }}>
      {ids.map((id) => <FlatCard key={id} id={id} />)}
    </div>
  );
}
