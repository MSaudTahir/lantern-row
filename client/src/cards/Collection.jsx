import { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { buildDeck } from '@shared/cards.js';
import { ACTION_NAMES, cardById, COLORS, money } from '../packs/active.js';
import { FAVES_SHOWN, placeFave } from '../store/profile.js';
import { useAppStore } from '../store/useAppStore.js';
import Icon from '../ui/Icon.jsx';
import PackPicker from '../packs/PackPicker.jsx';
import CardFace from './CardFace.jsx';
import SolidCard from './solid/SolidCard.jsx';
import Turntable from './solid/Turntable.jsx';

// Every card in the deck, one of each, and the three on your home screen. Tapping a card opens it
// large, and from there it can take the place of one of your three. Card ids and what they are
// never change between packs, so the shelves are worked out once.
const SHELVES = (() => {
  const seen = new Map();
  for (const id of buildDeck()) {
    const c = cardById(id);
    const key = [c.kind, c.action, c.name, c.colors, c.value].join('|');
    if (seen.has(key)) seen.get(key).copies += 1; else seen.set(key, { id, copies: 1 });
  }
  const all = [...seen.values()].map((e) => ({ ...e, card: cardById(e.id) }));
  const of = (test) => all.filter((e) => test(e.card));
  const sets = Object.keys(COLORS).map((color) => ({ color, cards: of((c) => c.kind === 'property' && !c.wild && c.colors[0] === color) }));
  return [
    { key: 'sets', label: 'Sets', groups: [...sets, { title: 'Wild cards', cards: of((c) => c.kind === 'property' && c.wild) }] },
    { key: 'actions', label: 'Actions', groups: [{ title: 'Actions', cards: of((c) => c.kind === 'action') }] },
    { key: 'rent', label: 'Rent', groups: [{ title: 'Rent', cards: of((c) => c.kind === 'rent') }] },
    { key: 'money', label: 'Money', groups: [{ title: 'Money', cards: of((c) => c.kind === 'money').sort((a, b) => a.card.value - b.card.value) }] },
  ];
})();
const COPIES = new Map(SHELVES.flatMap((s) => s.groups.flatMap((g) => g.cards.map((c) => [c.id, c.copies]))));

const nameOf = (card) => (card.action ? ACTION_NAMES[card.action] : card.name);

function kindOf(card) {
  if (card.kind === 'money') return 'Money';
  if (card.kind !== 'property') return `${card.kind === 'rent' ? 'Rent' : 'Action'}, or ${money(card.value)} in the bank`;
  if (card.colors === 'any') return 'Fits any set, worth nothing as payment';
  return `${card.colors.map((c) => COLORS[c].name).join(' or ')}, worth ${money(card.value)}`;
}

export default function Collection({ faves, startSlot = null, onFaves, onClose }) {
  const packId = useAppStore((s) => s.packId);
  const choosePack = useAppStore((s) => s.choosePack);
  const [slot, setSlot] = useState(startSlot ?? 0);
  const [openId, setOpenId] = useState(startSlot === null ? null : faves[startSlot]);
  const shelf = useRef(null);
  const close = useRef(null);
  const big = useRef(null);
  const card = openId && cardById(openId);
  const mine = faves.includes(openId);
  const full = faves.length >= FAVES_SHOWN;

  useEffect(() => {
    const before = document.activeElement;
    close.current?.focus();
    return () => before?.focus?.();
  }, []);
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') { if (openId) setOpenId(null); else onClose(); } };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [openId, onClose]);

  function place() {
    if (mine) { onFaves(faves.filter((id) => id !== openId)); return; }
    onFaves(placeFave(faves, openId, slot));
    setSlot((full ? slot + 1 : faves.length + 1) % FAVES_SHOWN); // the next pick goes in the next place
  }

  const shelves = useMemo(() => SHELVES.map((s) => (
    <section key={s.key} data-shelf={s.key} className="col-shelf">
      {s.groups.map((g) => (
        <div key={g.color || g.title} className="col-group">
          <h3>{g.color && <i style={{ background: COLORS[g.color].hex }} />}{g.color ? COLORS[g.color].name : g.title}</h3>
          <div className="col-cards">
            {g.cards.map(({ id }) => (
              <button key={id} data-pick={id} className="col-card" title={nameOf(cardById(id))} onClick={() => setOpenId(id)}>
                <CardFace card={cardById(id)} />
              </button>
            ))}
          </div>
        </div>
      ))}
    </section>
  )), [packId]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <motion.div className="collection" role="dialog" aria-modal="true" aria-label="The deck" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.16 }}>
      <motion.div className="col-frame" initial={{ y: 24 }} animate={{ y: 0 }} exit={{ y: 16 }} transition={{ duration: 0.22, ease: [0.2, 0.8, 0.3, 1] }}>
        <header className="col-head">
          <h2>The deck</h2>
          <PackPicker compact value={packId} onPick={choosePack} />
          <button ref={close} className="btn ghost icon" onClick={onClose} aria-label="Close"><Icon name="close" size={18} /></button>
        </header>

        <div className="col-main">
          <nav className="col-jump" aria-label="Jump to">
            {SHELVES.map((s) => (
              <button key={s.key} onClick={() => shelf.current.querySelector(`[data-shelf="${s.key}"]`).scrollIntoView({ block: 'start', behavior: 'smooth' })}>{s.label}</button>
            ))}
          </nav>
          <div className="col-shelves scroll-y" ref={shelf}>
            <style>{[...faves.map((id) => `[data-pick="${id}"]{outline:3px solid var(--gold-2);outline-offset:2px}`)].join('')}</style>
            {shelves}
          </div>
        </div>

        <aside className={`col-side${card ? ' open' : ''}`}>
          {card ? (
            <motion.div key={openId} className="col-open" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.2 }}>
              <Turntable ref={big} className="col-big" label={nameOf(card)} from={[-35, 0]}><SolidCard card={card} /></Turntable>
              <div className="col-about">
                <strong>{nameOf(card)}</strong>
                <span>{kindOf(card)}</span>
                <span>{COPIES.get(openId) > 1 ? `${COPIES.get(openId)} in the deck` : 'Only one in the deck'}</span>
                <button className={`btn block${mine ? ' secondary' : ''}`} onClick={place}>
                  {mine ? 'Take off my home screen' : full ? `Swap with ${nameOf(cardById(faves[slot]))}` : 'Put on my home screen'}
                </button>
                <div className="col-tools">
                  <button className="btn ghost small" onClick={() => big.current.flip()}><Icon name="reset" size={14} /> Turn over</button>
                  <button className="btn ghost small col-back" onClick={() => setOpenId(null)}>All cards</button>
                </div>
              </div>
            </motion.div>
          ) : <p className="col-hint">Tap any card to see it up close.</p>}
          <div className="col-mine">
            <h3>On your home screen</h3>
            <div>
              {Array.from({ length: FAVES_SHOWN }, (_, i) => (
                <button
                  key={i}
                  className={`col-slot${i === slot && !mine && card && full ? ' next' : ''}`}
                  disabled={!faves[i]}
                  aria-label={faves[i] ? nameOf(cardById(faves[i])) : 'Empty place'}
                  onClick={() => { setSlot(i); if (!card || mine) setOpenId(faves[i]); }}
                >
                  {faves[i] && <CardFace card={cardById(faves[i])} />}
                </button>
              ))}
            </div>
          </div>
        </aside>
      </motion.div>
    </motion.div>
  );
}
