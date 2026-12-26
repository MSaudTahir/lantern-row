import { useState } from 'react';
import { motion } from 'framer-motion';
import { cardById, COLORS, money } from '../packs/active.js';
import { payables } from '@shared/payment.js';
import InspectCard from '../cards/InspectCard.jsx';
import Icon from '../ui/Icon.jsx';

// When you owe money, your bank and property cards fly up into this tray so you can pick what to
// hand over at a readable size. It opens with a payment already picked (payment.js); tapping another
// card swaps it in.
export default function PayTray({ me, amount, selected, onToggle }) {
  const bank = me.bank.filter((id) => cardById(id).value > 0);
  const props = [];
  me.sets.forEach((s, si) => s.cards.forEach((id) => { if (cardById(id).value > 0) props.push({ id, color: s.color, si }); }));

  // What was picked for you comes first, so all of it is in sight. The order then stays put.
  const [first] = useState(() => new Set(selected));
  const early = (id) => (first.has(id) ? 0 : 1);
  bank.sort((a, b) => early(a) - early(b));
  props.sort((a, b) => early(a.id) - early(b.id));

  const broke = payables(me).reduce((t, c) => t + c.value, 0) < amount;
  const total = selected.reduce((t, id) => t + cardById(id).value, 0);

  function cardEl(id, sub) {
    const isSel = selected.includes(id);
    return (
      <motion.div
        key={id}
        initial={{ y: 60, opacity: 0 }}
        animate={{ y: 0, opacity: isSel ? 1 : 0.62 }}
        transition={{ type: 'spring', stiffness: 380, damping: 30 }}
        className={`pay-card${isSel ? ' sel' : ''}`}
      >
        <InspectCard id={id} className="card" onTap={() => onToggle(id)} />
        <span className="pay-sub">{sub}</span>
        {isSel && <span className="pay-check"><Icon name="check" size={13} strokeWidth={3} /></span>}
      </motion.div>
    );
  }

  return (
    <motion.div className="pay-tray" initial={{ y: 120, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 120, opacity: 0 }}>
      <div className="pay-head">
        <span>Pay <b>{money(amount)}</b> <small>{broke ? 'You don’t have enough, so it all goes' : 'Tap a card to swap it'}</small></span>
        <span className={`pay-total${total >= amount ? ' ok' : ''}`}>Selected {money(total)}</span>
      </div>
      <div className="pay-row scroll-x">
        {bank.map((id) => cardEl(id, 'Bank'))}
        {bank.length > 0 && props.length > 0 && <i className="pay-gap" />}
        {props.map((p) => cardEl(p.id, COLORS[p.color].name))}
      </div>
    </motion.div>
  );
}
