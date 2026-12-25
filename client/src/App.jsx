import { useEffect } from 'react';
import { HashRouter, Routes, Route, useNavigate, useLocation } from 'react-router-dom';
import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import { useAppStore } from './store/useAppStore.js';
import { connect } from './net/connection.js';
import { packArt } from './packs/index.js';
import HomeScreen from './screens/HomeScreen.jsx';
import LobbyScreen from './screens/LobbyScreen.jsx';
import GameScreen from './screens/GameScreen.jsx';
import Modal from './ui/Modal.jsx';
import Splash from './ui/Splash.jsx';
import Busy from './ui/Busy.jsx';
import Toasts from './ui/Toasts.jsx';
import JsnStamp from './game/JsnStamp.jsx';
import WinOverlay from './game/WinOverlay.jsx';
import HowTo from './game/HowTo.jsx';
import FacesGallery from './screens/FacesGallery.jsx';

const ROUTE_FOR_SCREEN = { home: '/', lobby: '/lobby', game: '/game' };

function RouteSync() {
  const screen = useAppStore((s) => s.screen);
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    const target = ROUTE_FOR_SCREEN[screen] || '/';
    if (location.pathname === '/faces') return; // dev gallery, never redirected
    if (location.pathname !== target) navigate(target, { replace: true });
  }, [screen]); // eslint-disable-line react-hooks/exhaustive-deps

  return null;
}

const pageTransition = {
  initial: { opacity: 0, y: 14, scale: 0.985 },
  animate: { opacity: 1, y: 0, scale: 1, transition: { duration: 0.32, ease: [0.2, 0.8, 0.3, 1] } },
  exit: { opacity: 0, scale: 1.015, transition: { duration: 0.16 } },
};
// The table only fades: the opening deal is measured while it arrives, so it must not move.
const tableTransition = {
  initial: { opacity: 0 },
  animate: { opacity: 1, transition: { duration: 0.35 } },
  exit: { opacity: 0, transition: { duration: 0.2 } },
};

// The rules, over whichever screen asked for them.
function Help() {
  const open = useAppStore((s) => s.helpOpen);
  const showHelp = useAppStore((s) => s.showHelp);
  const rules = useAppStore((s) => s.view?.rules || (s.screen === 'lobby' && s.lobby?.rules) || null);
  return <AnimatePresence>{open && <HowTo rules={rules} onClose={() => showHelp(false)} />}</AnimatePresence>;
}

// The scenery stays put while the screens in front of it change, and dissolves between packs.
function Scenery() {
  const screen = useAppStore((s) => s.screen);
  const packId = useAppStore((s) => s.packId);
  const { Backdrop } = packArt();
  return (
    <AnimatePresence initial={false}>
      {screen !== 'game' && (
        <motion.div key={packId} className="scenery" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.5 }}>
          <Backdrop />
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function AnimatedRoutes() {
  const location = useLocation();
  return (
    <AnimatePresence mode="wait" initial={false}>
      <Routes location={location} key={location.pathname}>
        <Route path="/" element={<motion.div className="route-frame" {...pageTransition}><HomeScreen /></motion.div>} />
        <Route path="/lobby" element={<motion.div className="route-frame" {...pageTransition}><LobbyScreen /></motion.div>} />
        <Route path="/game" element={<motion.div className="route-frame" {...tableTransition}><GameScreen /></motion.div>} />
        <Route path="/faces" element={<FacesGallery />} />
      </Routes>
    </AnimatePresence>
  );
}

export default function App() {
  useEffect(() => { connect(); }, []);

  return (
    <MotionConfig reducedMotion="user">
    <HashRouter>
      <div className="app-shell">
        <Scenery />
        <RouteSync />
        <AnimatedRoutes />
        <Splash />
        <Busy />
        <Toasts />
        <JsnStamp />
        <WinOverlay />
        <Help />
        <Modal />
      </div>
    </HashRouter>
    </MotionConfig>
  );
}
