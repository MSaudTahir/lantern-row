import { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { useAppStore, useWaiting } from '../store/useAppStore.js';
import { leaveRoom, send } from '../net/connection.js';
import { reducedMotion } from '../table/flight.js';
import { play as sound } from '../ui/sound.js';
import { COLORS } from '../packs/active.js';
import { inkOn } from '../cards/cardArt.js';
import { doneSets } from '../table/Goal.jsx';
import { FaceRow } from './Reactions.jsx';
import Avatar from '../ui/Avatar.jsx';
import Spinner from '../ui/Spinner.jsx';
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
    const t = setTimeout(() => {
      setWinInfo(win);
      const { view } = useAppStore.getState();
      sound(view?.winner === view?.you ? 'win' : 'lose');
    }, reducedMotion() ? 0 : 1700);
    return () => clearTimeout(t);
  }, [win]);
  const hostId = useAppStore((s) => s.hostId);
  const myPid = useAppStore((s) => s.myPid);
  const here = useAppStore((s) => Object.values(s.connectedMap).length);
  const icons = useAppStore((s) => s.icons);
  const view = useAppStore((s) => s.view);
  const winner = view?.players.find((p) => p.id === view.winner);
  const connected = useAppStore((s) => s.connected);
  const again = useWaiting('rematch', 'restart');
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
          <div className="win-rays" />
          <motion.div className="win-face" initial={{ scale: 0, rotate: -40 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring', stiffness: 240, damping: 15 }}>
            <Avatar icon={icons?.[winner?.id]} size="100%" /><Icon name="trophy" size={34} />
          </motion.div>
          <motion.h1
            initial={{ scale: 0.6, y: 30, opacity: 0 }}
            animate={{ scale: 1, y: 0, opacity: 1 }}
            transition={{ type: 'spring', stiffness: 260, damping: 18 }}
          >
            {winInfo.name} wins!
          </motion.h1>
          {winner && <div className="win-sets">{doneSets(winner).map((s, i) => <span key={i} style={{ background: COLORS[s.color].hex, color: inkOn(COLORS[s.color].hex) }}>{COLORS[s.color].name}</span>)}</div>}
          {here > 1 && <FaceRow />}
          <div className="win-next">
            {myPid === hostId && here > 1 && <button className="btn big" disabled={!connected || again} onClick={() => send({ type: 'rematch' })}>{again && <Spinner />} Play again</button>}
            {myPid === hostId && <button className={here > 1 ? 'btn ghost' : 'btn big'} disabled={!connected || again} onClick={() => send({ type: 'restart' })}>Back to the waiting room</button>}
            {myPid !== hostId && <span className="hint">Waiting for the host to start another game…</span>}
            <button className="btn ghost" onClick={leaveRoom}>Leave</button>
          </div>
        </motion.div>
      )}
    </>
  );
}
