import { motion, AnimatePresence } from 'framer-motion';
import { cardById, COLORS, money } from '../packs/active.js';
import CardFace from './CardFace.jsx';

export default function CardViewer({ id, onClose }) {
  const card = id ? cardById(id) : null;
  return (
    <AnimatePresence>
      {card && (
        <motion.div
          className="card-viewer"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
        >
          <motion.div
            className="card-viewer-card"
            initial={{ scale: 0.7, y: 30, rotateY: -18 }}
            animate={{ scale: 1, y: 0, rotateY: 0 }}
            exit={{ scale: 0.8, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 260, damping: 24 }}
            onClick={(e) => e.stopPropagation()}
          >
            <CardFace card={card} />
          </motion.div>
          <div className="card-viewer-meta">
            <strong>{card.name}</strong>
            <span>
              {card.kind === 'property'
                ? (card.colors === 'any' ? 'Wild property · no cash value'
                  : card.wild ? `Wild property · ${card.colors.map((c) => COLORS[c].name).join(' / ')} · ${money(card.value)}`
                  : `${COLORS[card.colors[0]].name} property · ${money(card.value)}`)
                : `${card.kind === 'money' ? 'Money' : 'Action'} card · ${money(card.value)} in the bank`}
            </span>
            {card.desc && <em>{card.desc}</em>}
          </div>
          <button className="btn ghost" onClick={onClose}>Close</button>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
