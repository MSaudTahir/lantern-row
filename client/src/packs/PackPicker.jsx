import { useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence } from 'framer-motion';
import { PACKS } from '@shared/cards.js';
import DeckBox from '../cards/solid/DeckBox.jsx';
import DeckShelf from './DeckShelf.jsx';

// The deck in use, as its box. Tapping it opens the shelf. Without `onPick` the shelf only shows
// this one box, for players who aren't hosting. `onPick` may return a promise.
export default function PackPicker({ value, onPick, compact }) {
  const [open, setOpen] = useState(false);
  const pack = PACKS.find((p) => p.id === value) || PACKS[0];
  return (
    <>
      <button className={`pack-now${compact ? ' compact' : ''}`} onClick={() => setOpen(true)}>
        <span className="box-thumb"><DeckBox id={pack.id} still /></span>
        <span className="pack-text"><strong>{pack.name}</strong>{!compact && <small>{pack.tagline}</small>}</span>
        <span className="pack-change">{onPick ? 'Change' : 'Look'}</span>
      </button>
      {createPortal(
        <AnimatePresence>{open && <DeckShelf value={pack.id} onPick={onPick} onClose={() => setOpen(false)} />}</AnimatePresence>,
        document.body,
      )}
    </>
  );
}
