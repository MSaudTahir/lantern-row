import { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { useAppStore } from '../store/useAppStore.js';
import { send } from '../net/connection.js';
import { reducedMotion } from '../table/flight.js';
import Icon from '../ui/Icon.jsx';

function useConfetti(active) {
  const canvasRef = useRef(null);
  useEffect(() => {
    if (!active) return;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    const colors = ['#F2D33C', '#D7262E', '#1E8B3A', '#1F3A93', '#E75CA6', '#F28C28'];
    const pieces = Array.from({ length: 160 }, () => ({
      x: Math.random() * canvas.width,
      y: -20 - Math.random() * canvas.height,
      r: 4 + Math.random() * 5,
      c: colors[Math.floor(Math.random() * colors.length)],
      vy: 2 + Math.random() * 3,
      vx: -1 + Math.random() * 2,
      rot: Math.random() * Math.PI,
      vr: -0.1 + Math.random() * 0.2,
    }));
    let frame = 0;
    let raf;
    function tick() {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      for (const p of pieces) {
        p.x += p.vx; p.y += p.vy; p.rot += p.vr;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.c;
        ctx.fillRect(-p.r / 2, -p.r / 2, p.r, p.r * 0.6);
        ctx.restore();
      }
      frame++;
      if (frame < 280) raf = requestAnimationFrame(tick);
      else ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
    tick();
    return () => cancelAnimationFrame(raf);
  }, [active]);
  return canvasRef;
}

export default function WinOverlay() {
  const win = useAppStore((s) => s.winInfo);
  const [winInfo, setWinInfo] = useState(null);
  // Let the winning card reach the table first.
  useEffect(() => {
    if (!win) { setWinInfo(null); return undefined; }
    const t = setTimeout(() => setWinInfo(win), reducedMotion() ? 0 : 1700);
    return () => clearTimeout(t);
  }, [win]);
  const hostId = useAppStore((s) => s.hostId);
  const myPid = useAppStore((s) => s.myPid);
  const canvasRef = useConfetti(!!winInfo);

  return (
    <>
      <canvas id="confetti-canvas" ref={canvasRef} style={{ display: winInfo ? 'block' : 'none' }} />
      {winInfo && (
        <motion.div
          className="win-overlay"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
        >
          <motion.h1
            initial={{ scale: 0.6, y: 30, opacity: 0 }}
            animate={{ scale: 1, y: 0, opacity: 1 }}
            transition={{ type: 'spring', stiffness: 260, damping: 18 }}
          >
            <Icon name="trophy" size={34} /> {winInfo.name} wins!
          </motion.h1>
          {myPid === hostId
            ? <button className="btn pill" onClick={() => send({ type: 'restart' })}>Back to the waiting room</button>
            : <span className="hint">Waiting for the host to start another game…</span>}
        </motion.div>
      )}
    </>
  );
}
