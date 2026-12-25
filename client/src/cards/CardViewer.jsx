import { useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { cardById, COLORS, money } from '../packs/active.js';
import Icon from '../ui/Icon.jsx';
import SolidCard from './solid/SolidCard.jsx';
import Turntable from './solid/Turntable.jsx';

function about(card) {
  if (card.kind !== 'property') return `${card.kind === 'money' ? 'Money' : 'Action'} card · ${money(card.value)} in the bank`;
  if (card.colors === 'any') return 'Wild property · no cash value';
  return `${card.wild ? 'Wild property · ' : ''}${card.colors.map((c) => COLORS[c].name).join(' / ')}${card.wild ? '' : ' property'} · ${money(card.value)}`;
}

// One card, held up close and solid enough to turn round.
export default function CardViewer({ id, onClose }) {
  const card = id ? cardById(id) : null;
  const table = useRef(null);

  useEffect(() => {
    if (!id) return undefined;
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [id, onClose]);

  return (
    <AnimatePresence>
      {card && (
        <motion.div className="card-viewer" role="dialog" aria-modal="true" aria-label={card.name} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose}>
          <motion.div className="card-viewer-stage" initial={{ scale: 0.7, y: 30 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.8 }} transition={{ type: 'spring', stiffness: 260, damping: 24 }}>
            <Turntable ref={table} className="card-viewer-card" label={card.name} from={[-40, 8]}><SolidCard card={card} /></Turntable>
          </motion.div>
          <div className="card-viewer-meta">
            <strong>{card.name}</strong>
            <span>{about(card)}</span>
            {card.desc && <em>{card.desc}</em>}
          </div>
          <div className="card-viewer-tools">
            <button className="btn secondary" onClick={(e) => { e.stopPropagation(); table.current.flip(); }}><Icon name="reset" size={15} /> Turn over</button>
            <button className="btn ghost" onClick={onClose}>Close</button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
