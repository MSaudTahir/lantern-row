import { useLayoutEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { COLORS, cardById, money } from '../packs/active.js';
import CardFace from '../cards/CardFace.jsx';
import { rememberDrop, reducedMotion, turnFor, whereIs } from '../table/flight.js';
import { inkOn } from '../cards/cardArt.js';
import { play as sound } from '../ui/sound.js';
import { me as mine, rentAmount } from './targeting.js';

export const PICKS = ['propColor', 'moveColor', 'rentColor'];

// Which colour is this card for? The card itself comes out of your hand and waits here, between its
// two colours or beside all ten. Each colour shows how far along you are and what it is worth, and
// one press settles it: the card turns to that colour and goes. Your sets below stay tappable too.
export default function ColorPicker({ targeting, view, onPick }) {
  const { cardId, kind } = targeting;
  const card = cardById(cardId);
  const holder = useRef(null);
  const busy = useRef(false);
  const [aim, setAim] = useState(null);
  const sets = mine(view).sets;
  const count = (c) => sets.filter((s) => s.color === c && !s.cards.includes(cardId)).reduce((m, s) => Math.max(m, s.cards.length % COLORS[c].size), 0);
  const owned = (c) => sets.some((s) => s.color === c && s.cards.length);
  const pair = targeting.colors.length === 2;
  const colors = pair ? targeting.colors : [...targeting.colors].sort((a, b) => owned(b) - owned(a));

  // It arrives from wherever it was let go, or from your hand.
  useLayoutEffect(() => {
    const from = whereIs(cardId);
    const to = holder.current?.getBoundingClientRect();
    if (!from || !to?.width || reducedMotion()) return;
    holder.current.animate(
      [{ transform: `translate(${from.x - to.left - to.width / 2}px, ${from.y - to.top - to.height / 2}px) rotate(${from.a}deg) scale(${from.w / to.width})` }, { transform: 'none' }],
      { duration: 320, easing: 'cubic-bezier(0.2, 0.85, 0.3, 1)' },
    );
  }, [cardId]);

  function pick(color) {
    if (busy.current) return;
    busy.current = true;
    setAim(color);
    const turn = turnFor(cardId, color);
    sound(turn ? 'turn' : 'tick');
    setTimeout(() => {
      const r = holder.current?.getBoundingClientRect();
      if (r) rememberDrop(cardId, r.left + r.width / 2, r.top + r.height / 2, r.width, turn, 0);
      onPick(color);
    }, reducedMotion() ? 0 : turn ? 300 : 140);
  }

  const tile = (c) => {
    const { size, rent, name, hex } = COLORS[c];
    const have = count(c);
    const worth = kind === 'rentColor' ? `Charge ${money(rentAmount(view, c))}` : have + 1 === size ? 'Finishes it' : `Rent ${money(rent[have])}`;
    const filled = kind === 'rentColor' ? Math.min(size, Math.max(...sets.filter((s) => s.color === c).map((s) => s.cards.length))) : have;
    return (
      <button
        key={c}
        data-color={c}
        className={`chip-btn pick-tile${owned(c) ? ' owned' : ''}${aim === c ? ' aimed' : ''}`}
        style={{ '--c': hex, '--on': inkOn(hex) }}
        onPointerEnter={(e) => e.pointerType === 'mouse' && setAim(c)}
        onPointerLeave={() => !busy.current && setAim(null)}
        onClick={() => pick(c)}
      >
        <b>{name}</b>
        <span className="pick-blocks">{Array.from({ length: size }, (_, i) => <i key={i} className={i < filled ? 'on' : i === filled && kind !== 'rentColor' ? 'next' : ''} />)}</span>
        <small>{worth}</small>
      </button>
    );
  };

  const held = (
    <div className="pick-card" ref={holder}>
      <div className="card" style={{ transform: `rotate(${turnFor(cardId, aim)}deg)` }}><CardFace card={card} color={card.colors === 'any' && card.kind === 'property' ? aim || undefined : undefined} /></div>
    </div>
  );

  return (
    <div className="pick-place">
      <motion.div
        className={`pick-panel${pair ? ' pair' : ' many'}`}
        role="group"
        aria-label={targeting.prompt}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.16 }}
      >
        {pair ? <>{tile(colors[0])}{held}{tile(colors[1])}</> : <>{held}<div className={`pick-grid n${Math.min(5, colors.length)}`}>{colors.map(tile)}</div></>}
      </motion.div>
    </div>
  );
}
