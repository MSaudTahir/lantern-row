import { useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useAppStore } from '../store/useAppStore.js';

// The one question box, opened with ask() from ui/ask.js.
export default function Modal() {
  const modal = useAppStore((s) => s.modal);
  useEffect(() => {
    if (!modal) return undefined;
    const onKey = (e) => { if (e.key === 'Escape') modal.resolve(false); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [modal]);

  return (
    <AnimatePresence>
      {modal && (
        <motion.div
          className="modal-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={(e) => { if (e.target === e.currentTarget) modal.resolve(false); }}
        >
          <motion.div
            className="modal-sheet"
            role="alertdialog"
            aria-modal="true"
            aria-label={modal.title}
            initial={{ y: 60, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 40, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 420, damping: 36 }}
          >
            <h2>{modal.title}</h2>
            {modal.body && <p className="hint">{modal.body}</p>}
            <div className="modal-actions">
              <button className="btn ghost" autoFocus onClick={() => modal.resolve(false)}>{modal.no}</button>
              <button className={`btn${modal.danger ? ' danger' : ''}`} onClick={() => modal.resolve(true)}>{modal.yes}</button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
