import { useEffect } from 'react';
import { HashRouter, Routes, Route, useNavigate, useLocation } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { useAppStore } from './store/useAppStore.js';
import { connect } from './net/connection.js';
import HomeScreen from './screens/HomeScreen.jsx';
import LobbyScreen from './screens/LobbyScreen.jsx';
import GameScreen from './screens/GameScreen.jsx';
import Modal from './ui/Modal.jsx';
import Toasts from './ui/Toasts.jsx';
import JsnStamp from './game/JsnStamp.jsx';
import WinOverlay from './game/WinOverlay.jsx';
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
  initial: { opacity: 0, x: 24 },
  animate: { opacity: 1, x: 0 },
  exit: { opacity: 0, x: -24 },
  transition: { type: 'spring', stiffness: 300, damping: 32 },
};

function AnimatedRoutes() {
  const location = useLocation();
  return (
    <AnimatePresence mode="wait" initial={false}>
      <Routes location={location} key={location.pathname}>
        <Route path="/" element={<motion.div className="route-frame" {...pageTransition}><HomeScreen /></motion.div>} />
        <Route path="/lobby" element={<motion.div className="route-frame" {...pageTransition}><LobbyScreen /></motion.div>} />
        <Route path="/game" element={<motion.div className="route-frame" {...pageTransition}><GameScreen /></motion.div>} />
        <Route path="/faces" element={<FacesGallery />} />
      </Routes>
    </AnimatePresence>
  );
}

export default function App() {
  useEffect(() => { connect(); }, []);

  return (
    <HashRouter>
      <div className="app-shell">
        <RouteSync />
        <AnimatedRoutes />
        <Toasts />
        <JsnStamp />
        <WinOverlay />
        <Modal />
      </div>
    </HashRouter>
  );
}
