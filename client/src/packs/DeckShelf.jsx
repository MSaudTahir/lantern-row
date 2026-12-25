import { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { PACKS } from '@shared/cards.js';
import DeckBox from '../cards/solid/DeckBox.jsx';
import Turntable from '../cards/solid/Turntable.jsx';
import Spinner from '../ui/Spinner.jsx';
import { DeckMark } from './DeckMark.jsx';
import Icon from '../ui/Icon.jsx';

const REST = [-24, -14];

// Every deck's box on a shelf, and the one you picked up beside it, to turn round and open.
export default function DeckShelf({ value, onPick, onClose }) {
  const [id, setId] = useState(value);
  const [opened, setOpened] = useState(false);
  const [busy, setBusy] = useState(false);
  const box = useRef(null);
  const close = useRef(null);
  const pack = PACKS.find((p) => p.id === id);

  useEffect(() => {
    const before = document.activeElement;
    close.current?.focus();
    // This can sit on top of the card browser, which also closes on Escape.
    const onKey = (e) => { if (e.key === 'Escape') { e.stopImmediatePropagation(); onClose(); } };
    window.addEventListener('keydown', onKey, true);
    return () => { window.removeEventListener('keydown', onKey, true); before?.focus?.(); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  function pickUp(next) {
    if (next === id) { box.current.flip(); return; }
    setId(next); setOpened(false);
  }
  async function use() {
    setBusy(true);
    const here = await onPick(id); // false when it would not download: stay, so they can try again
    setBusy(false);
    if (here !== false) onClose();
  }

  return (
    <motion.div className="collection shelf" role="dialog" aria-modal="true" aria-label="Decks" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.16 }}>
      <motion.div className={`col-frame shelf-frame${onPick ? '' : ' single'}`} initial={{ y: 24 }} animate={{ y: 0 }} exit={{ y: 16 }} transition={{ duration: 0.22, ease: [0.2, 0.8, 0.3, 1] }}>
        <header className="col-head">
          <h2>{onPick ? 'Pick a deck' : 'This table’s deck'}</h2>
          <button ref={close} className="btn ghost icon" onClick={onClose} aria-label="Close"><Icon name="close" size={18} /></button>
        </header>

        {onPick && (
          <div className="shelf-boxes scroll-y">
            {PACKS.map((p) => (
              <button key={p.id} className={`shelf-box${p.id === id ? ' on' : ''}`} data-deck={p.id} aria-pressed={p.id === id} onClick={() => pickUp(p.id)}>
                <span className="box-thumb"><DeckBox id={p.id} still /><DeckMark id={p.id} /></span>
                <strong>{p.name}</strong>
              </button>
            ))}
          </div>
        )}

        <aside className="shelf-held">
          <Turntable key={id} ref={box} className="held-box" label={`${pack.name} box`} rest={REST} from={[-100, -14]}><DeckBox id={id} open={opened} /></Turntable>
          <div className="held-text">
            <strong>{pack.name}</strong>
            <div className="held-tools">
              <button className="btn ghost small" onClick={() => box.current.flip()}><Icon name="reset" size={14} /> Turn round</button>
              <button className="btn ghost small" onClick={() => { setOpened(!opened); box.current.turnTo(REST[0], opened ? REST[1] : -28); }}>{opened ? 'Close the box' : 'Open the box'}</button>
            </div>
            {onPick && <button className="btn block" disabled={busy || id === value} onClick={use}>{busy ? <><Spinner /> Downloading</> : id === value ? 'In use now' : 'Use this deck'}</button>}
          </div>
        </aside>
      </motion.div>
    </motion.div>
  );
}
