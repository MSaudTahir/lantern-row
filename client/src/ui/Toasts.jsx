import { AnimatePresence, motion } from 'framer-motion';
import { useAppStore } from '../store/useAppStore.js';

export default function Toasts() {
  const toasts = useAppStore((s) => s.toasts);
  return (
    <div className="toast-layer">
      <AnimatePresence>
        {toasts.map((t) => (
          <motion.div
            key={t.id}
            className="toast"
            initial={{ opacity: 0, y: -14, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ type: 'spring', stiffness: 400, damping: 30 }}
          >
            {t.text}
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
