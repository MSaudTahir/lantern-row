import { PACKS } from '@shared/cards.js';
import Icon from '../ui/Icon.jsx';
import Spinner from '../ui/Spinner.jsx';
import { loadAllPacks, useDeckStatus } from './index.js';

// On a deck's box: whether its cards are still to come. Nothing once they are here.
export function DeckMark({ id }) {
  const now = useDeckStatus()[id];
  if (now === 'ready') return null;
  const says = now === 'getting' ? 'Downloading' : now === 'failed' ? 'Did not download' : 'Not downloaded yet';
  return <span className={`deck-mark${now === 'failed' ? ' failed' : ''}`} title={says} aria-label={says} role="img">{now === 'getting' ? <Spinner size="14px" /> : <Icon name={now === 'failed' ? 'reset' : 'download'} size={13} strokeWidth={3} />}</span>;
}

// The spare place at the end of the shelf: how many decks are in, until they all are.
export function DeckProgress() {
  const all = useDeckStatus();
  const ready = PACKS.filter((p) => all[p.id] === 'ready').length;
  if (ready === PACKS.length) return null;
  const busy = Object.values(all).includes('getting');
  return (
    <button className="deck-progress" disabled={busy} onClick={loadAllPacks} aria-live="polite">
      <span className="deck-dial" style={{ '--done': ready / PACKS.length }}><b>{ready}/{PACKS.length}</b></span>
      <strong>{busy ? 'Downloading' : 'Download all'}</strong>
    </button>
  );
}
