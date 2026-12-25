import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useAppStore } from '../store/useAppStore.js';
import { reducedMotion } from '../table/flight.js';

// Stamped across the table when someone refuses a card, once that card has reached the middle.
export default function JsnStamp() {
  const stamp = useAppStore((s) => s.jsnStamp);
  const [shown, setShown] = useState(null);

  useEffect(() => {
    if (!stamp) return undefined;
    const wait = reducedMotion() ? 0 : 520;
    const on = setTimeout(() => setShown(stamp), wait);
    const off = setTimeout(() => setShown(null), wait + 1200);
    return () => { clearTimeout(on); clearTimeout(off); };
  }, [stamp]);

  return (
    <div className="jsn-place">
      <AnimatePresence>
        {shown && (
          <motion.div
            key={shown.key}
            className="jsn-stamp"
            initial={{ opacity: 0, scale: 2.2, rotate: -10 }}
            animate={{ opacity: 1, scale: 1, rotate: -10 }}
            exit={{ opacity: 0 }}
            transition={{ type: 'spring', stiffness: 500, damping: 22 }}
          >
            Refused!<small>{shown.who}</small>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
