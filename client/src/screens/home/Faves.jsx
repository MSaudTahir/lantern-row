import { useAppStore } from '../../store/useAppStore.js';
import CardFace from '../../cards/CardFace.jsx';
import { cardById } from '../../packs/active.js';
import { buildDeck } from '@shared/cards.js';

// Shown until you choose your own. Card ids mean the same card in every pack.
const DECK = buildDeck();
const firstCard = (test) => DECK.find((id) => test(cardById(id)));
export const STARTER_FAVES = [
  firstCard((c) => c.action === 'slyDeal'),
  DECK.findLast((id) => { const c = cardById(id); return !c.wild && c.colors?.[0] === 'darkblue'; }),
  firstCard((c) => c.action === 'birthday'),
];

// Your three cards, fanned. They grow and shrink with whatever room is left.
export default function Faves({ onOpen }) {
  const faves = useAppStore((s) => s.profile.faves) || STARTER_FAVES;
  useAppStore((s) => s.packId); // redraw in the new deck
  return (
    <div className="home-faves">
      <div>
        {faves.map((id, i) => {
          const off = i - (faves.length - 1) / 2;
          return (
            <button key={id} className="home-fave" style={{ '--turn': `${off * 9}deg`, '--drop': `${Math.abs(off) * 8}%` }} onClick={() => onOpen(i)} title={cardById(id).name}>
              <span className="card"><CardFace card={cardById(id)} /></span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
