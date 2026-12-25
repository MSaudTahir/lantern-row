import { useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { cardById, COLORS } from '../packs/active.js';
import { buildDeck } from '@shared/cards.js';
import PackPicker from '../packs/PackPicker.jsx';
import CardFace from './CardFace.jsx';
import { useAppStore } from '../store/useAppStore.js';

// The collector's case: one of every card in the deck, laid out in a display cabinet you can
// browse before a game. Tap any card to see it full size through the usual card viewer.
const TABS = [
  { key: 'property', label: 'Properties' },
  { key: 'action', label: 'Actions' },
  { key: 'rent', label: 'Rent' },
  { key: 'money', label: 'Money' },
];

function signature(c) {
  return [c.kind, c.action || '', c.name || '', JSON.stringify(c.colors || ''), c.value].join('|');
}

function countOf(deckIds, sig) {
  let n = 0;
  for (const id of deckIds) if (signature(cardById(id)) === sig) n++;
  return n;
}

// With `faves` and `onFave` the case is for choosing: a tap picks a card instead of opening it.
export default function CardCase({ onClose, faves, onFave }) {
  const setViewCardId = useAppStore((s) => s.setViewCardId);
  const packId = useAppStore((s) => s.packId);
  const setPack = useAppStore((s) => s.choosePack);
  const [tab, setTab] = useState('property');

  const { groups, total } = useMemo(() => {
    const deckIds = buildDeck();
    const seen = new Map();
    for (const id of deckIds) {
      const c = cardById(id);
      const sig = signature(c);
      if (!seen.has(sig)) seen.set(sig, { card: c, sig, copies: 0 });
      seen.get(sig).copies++;
    }
    const all = [...seen.values()];
    const g = {
      property: all.filter((e) => e.card.kind === 'property'),
      action: all.filter((e) => e.card.kind === 'action'),
      rent: all.filter((e) => e.card.kind === 'rent'),
      money: all.filter((e) => e.card.kind === 'money'),
    };
    // Properties read best grouped by colour, wilds last.
    const order = Object.keys(COLORS);
    g.property.sort((a, b) => {
      const ka = a.card.colors === 'any' ? 99 : order.indexOf(a.card.colors[0]) + (a.card.wild ? 0.5 : 0);
      const kb = b.card.colors === 'any' ? 99 : order.indexOf(b.card.colors[0]) + (b.card.wild ? 0.5 : 0);
      return ka - kb;
    });
    g.money.sort((a, b) => a.card.value - b.card.value);
    return { groups: g, total: deckIds.length };
  }, [packId]);

  const shown = groups[tab] || [];

  return (
    <AnimatePresence>
      <motion.div className="case-overlay" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
        <motion.div
          className="case-frame"
          initial={{ scale: 0.94, y: 18, opacity: 0 }}
          animate={{ scale: 1, y: 0, opacity: 1 }}
          exit={{ scale: 0.96, opacity: 0 }}
          transition={{ type: 'spring', stiffness: 220, damping: 24 }}
        >
          <div className="case-head">
            <div>
              <h2 className="gold-text">{onFave ? 'Pick your cards' : 'The card case'}</h2>
              <p className="hint tight">{onFave ? 'Choose up to three for your home screen. A fourth replaces the first.' : `Every card in the ${total}-card deck, one of each. Tap one to read it.`}</p>
            </div>
            <button className="btn ghost small" onClick={onClose}>{onFave ? 'Done' : 'Close'}</button>
          </div>

          <PackPicker value={packId} onPick={setPack} />

          <div className="seg case-tabs">
            {TABS.map((t) => (
              <button key={t.key} className={tab === t.key ? 'on' : ''} onClick={() => setTab(t.key)}>
                {t.label} <span className="case-count">{groups[t.key].length}</span>
              </button>
            ))}
          </div>

          <div className="case-shelf scroll-y">
            {shown.map(({ card, copies }) => (
              <button key={card.id} className={`case-slot${faves?.includes(card.id) ? ' picked' : ''}`} aria-pressed={onFave ? faves.includes(card.id) : undefined} onClick={() => (onFave ? onFave(card.id) : setViewCardId(card.id))} title={card.name}>
                <span className="case-card"><CardFace card={card} /></span>
                <span className="case-tag">{faves?.includes(card.id) ? 'On your home screen' : `${copies} in deck`}</span>
              </button>
            ))}
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
