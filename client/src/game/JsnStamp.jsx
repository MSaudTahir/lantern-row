import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useAppStore } from '../store/useAppStore.js';

export default function JsnStamp() {
  const key = useAppStore((s) => s.jsnStampKey);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (key === 0) return;
    setVisible(true);
    const t = setTimeout(() => setVisible(false), 850);
    return () => clearTimeout(t);
  }, [key]);

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          className="jsn-stamp"
          initial={{ opacity: 0, scale: 2.2, rotate: -12, x: '-50%', y: '-50%' }}
          animate={{ opacity: 1, scale: 1, rotate: -12, x: '-50%', y: '-50%' }}
          exit={{ opacity: 0 }}
          transition={{ type: 'spring', stiffness: 500, damping: 18 }}
        >
          NO!
        </motion.div>
      )}
    </AnimatePresence>
  );
}
