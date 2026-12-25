import { motion } from 'framer-motion';
import { cardById, COLORS, money } from '../packs/active.js';
import InspectCard from '../cards/InspectCard.jsx';
import Icon from '../ui/Icon.jsx';

// When you owe money, your bank and property cards fly up into this tray so you can pick what to
// hand over at a readable size. Once the selection covers the debt, nothing else can be added.
export default function PayTray({ me, amount, selected, onToggle, locked }) {
  const bank = me.bank.filter((id) => cardById(id).value > 0);
  const props = [];
  me.sets.forEach((s, si) => s.cards.forEach((id) => { if (cardById(id).value > 0) props.push({ id, color: s.color, si }); }));

  const total = selected.reduce((t, id) => t + cardById(id).value, 0);

  function cardEl(id, sub) {
    const isSel = selected.includes(id);
    const disabled = !isSel && locked;
    return (
      <motion.div
        key={id}
        layout
        initial={{ y: 60, opacity: 0 }}
        animate={{ y: isSel ? -14 : 0, opacity: disabled ? 0.38 : 1 }}
        transition={{ type: 'spring', stiffness: 380, damping: 30 }}
        className={`pay-card${isSel ? ' sel' : ''}${disabled ? ' disabled' : ''}`}
      >
        <InspectCard id={id} className="card" onClick={() => { if (!disabled) onToggle(id); }} />
        {sub && <span className="pay-sub">{sub}</span>}
        {isSel && <span className="pay-check"><Icon name="check" size={13} strokeWidth={3} /></span>}
      </motion.div>
    );
  }

  return (
    <motion.div className="pay-tray" initial={{ y: 120, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 120, opacity: 0 }}>
      <div className="pay-head">
        <span>Pay <b>{money(amount)}</b></span>
        <span className={`pay-total${total >= amount ? ' ok' : ''}`}>Selected {money(total)}</span>
      </div>
      <div className="pay-row scroll-x">
        {bank.length > 0 && (
          <div className="pay-group">
            <div className="section-label">Bank</div>
            <div className="pay-cards">{bank.map((id) => cardEl(id))}</div>
          </div>
        )}
        {props.length > 0 && (
          <div className="pay-group">
            <div className="section-label">Properties</div>
            <div className="pay-cards">{props.map((p) => cardEl(p.id, COLORS[p.color].name))}</div>
          </div>
        )}
      </div>
    </motion.div>
  );
}
