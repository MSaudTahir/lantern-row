import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useAppStore } from '../store/useAppStore.js';
import { reducedMotion } from '../table/flight.js';
import Logo from './Logo.jsx';

const SEEN = 'md-splash';
const LASTS = 1900;
const wanted = () => { try { return !sessionStorage.getItem(SEEN) && !reducedMotion(); } catch { return false; } };

// The opening, once each time the game is opened. A tap skips it, and so does going straight back
// into a game.
export default function Splash() {
  const [on, setOn] = useState(() => wanted() && !useAppStore.getState().invited);
  const screen = useAppStore((s) => s.screen);
  const showing = on && screen === 'home';
  useEffect(() => {
    if (!on) return undefined;
    const t = setTimeout(() => setOn(false), LASTS);
    return () => clearTimeout(t);
  }, [on]);
  useEffect(() => {
    if (showing) return;
    try { sessionStorage.setItem(SEEN, '1'); } catch { /* private window: it plays again, that's all */ }
    useAppStore.setState({ opened: true });
  }, [showing]);
  return (
    <AnimatePresence>
      {showing && (
        <motion.div className="splash" onPointerDown={() => setOn(false)} exit={{ opacity: 0 }} transition={{ duration: 0.35 }}>
          <Logo play />
        </motion.div>
      )}
    </AnimatePresence>
  );
}
