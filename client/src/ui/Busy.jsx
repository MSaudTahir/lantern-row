import { PACKS } from '@shared/cards.js';
import { useAppStore } from '../store/useAppStore.js';
import Spinner from './Spinner.jsx';

// What the whole app is waiting for, if anything. The styles hold it back for a moment, so a quick
// wait shows nothing at all.
export default function Busy() {
  const getting = useAppStore((s) => s.gettingDeck);
  const rejoining = useAppStore((s) => s.rejoining);
  const updating = useAppStore((s) => s.updating);
  const words = updating ? 'Updating the game…'
    : getting ? `Getting the ${PACKS.find((p) => p.id === getting)?.name} cards…`
      : rejoining ? 'Getting you back to your game…' : null;
  return words && <div className="busy-pill" role="status"><Spinner />{words}</div>;
}
