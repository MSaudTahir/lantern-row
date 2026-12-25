import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { cardById, money } from '../packs/active.js';
import { useAppStore } from '../store/useAppStore.js';
import Card from '../cards/Card.jsx';

function ChoiceBody({ modal }) {
  return (
    <div className="modal-options">
      {modal.options.map((o) => (
        <button
          key={o.value}
          className={`btn ${o.danger ? 'danger' : o.value === '' ? 'ghost' : ''}`}
          onClick={() => modal.resolve(o.value)}
        >
          {o.swatch && <span style={{ display: 'inline-block', width: 10, height: 10, borderRadius: '50%', background: o.swatch, marginRight: 8, verticalAlign: 'middle' }} />}
          {o.label}
        </button>
      ))}
    </div>
  );
}

function InfoBody({ modal }) {
  return (
    <>
      <p className="hint">{modal.body}</p>
      <div className="modal-actions"><button className="btn" onClick={() => modal.resolve()}>OK</button></div>
    </>
  );
}

function CardPickerBody({ modal }) {
  const [selected, setSelected] = useState(() => new Set());

  function toggle(id) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else {
        if (next.size >= modal.max) {
          if (modal.max === 1) next.clear();
          else return prev;
        }
        next.add(id);
      }
      return next;
    });
  }

  const canConfirm = selected.size >= modal.min && selected.size <= modal.max;

  return (
    <>
      <div className="modal-cardlist">
        {modal.cardIds.map((id) => (
          <div key={id} className={`pickable${selected.has(id) ? ' selected' : ''}`} onClick={() => toggle(id)}>
            <Card id={id} layout={false} />
          </div>
        ))}
      </div>
      <div className="modal-actions">
        {modal.allowCancel && <button className="btn ghost" onClick={() => modal.resolve(null)}>Cancel</button>}
        <button className="btn" disabled={!canConfirm} onClick={() => modal.resolve([...selected])}>Confirm</button>
      </div>
    </>
  );
}

function PaymentBody({ modal }) {
  const [selected, setSelected] = useState(() => new Set());
  const total = [...selected].reduce((s, id) => s + cardById(id).value, 0);
  const canConfirm = total >= modal.amount || selected.size === modal.cardIds.length;

  function toggle(id) {
    setSelected((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  }

  return (
    <>
      <p className="hint">Select bank and/or property cards. You may select less than the full amount only if you select everything you have.</p>
      <div className="modal-cardlist">
        {modal.cardIds.map((id) => (
          <div key={id} className={`pickable${selected.has(id) ? ' selected' : ''}`} onClick={() => toggle(id)}>
            <Card id={id} layout={false} />
          </div>
        ))}
      </div>
      <div className="pay-total">Selected: {money(total)}</div>
      <div className="modal-actions">
        <button className="btn ghost" onClick={() => setSelected(new Set(modal.cardIds))}>Pay Everything</button>
        <button className="btn" disabled={!canConfirm} onClick={() => modal.resolve([...selected])}>Confirm</button>
      </div>
    </>
  );
}

export default function Modal() {
  const modal = useAppStore((s) => s.modal);

  return (
    <AnimatePresence>
      {modal && (
        <motion.div
          className="modal-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={(e) => { if (e.target === e.currentTarget && modal.kind !== 'info') modal.resolve(modal.kind === 'payment' ? [] : null); }}
        >
          <motion.div
            className="modal-sheet"
            initial={{ y: 60, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 40, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 420, damping: 36 }}
          >
            <h2>{modal.title}</h2>
            {modal.hint && <p className="hint">{modal.hint}</p>}
            {modal.kind === 'choice' && <ChoiceBody modal={modal} />}
            {modal.kind === 'info' && <InfoBody modal={modal} />}
            {modal.kind === 'cardPicker' && <CardPickerBody modal={modal} />}
            {modal.kind === 'payment' && <PaymentBody modal={modal} />}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
