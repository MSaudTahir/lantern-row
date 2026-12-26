import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { REACTIONS } from '@shared/reactions.js';
import { useAppStore } from '../store/useAppStore.js';
import { send } from '../net/connection.js';
import { reducedMotion } from '../table/flight.js';
import { shake } from '../table/effects.js';
import { play as sound } from '../ui/sound.js';
import Avatar from '../ui/Avatar.jsx';
import Face, { faceName } from '../ui/Face.jsx';

const SIZE = 54;
const LASTS = 2300;

export function FaceRow({ to = null, onSent }) {
  const [resting, setResting] = useState(false); // the server takes one at a time
  function pick(face) {
    send({ type: 'react', face, to });
    setResting(true);
    setTimeout(() => setResting(false), 1250);
    onSent?.();
  }
  return <div className="face-row">{REACTIONS.map((id) => <button key={id} title={faceName(id)} aria-label={faceName(id)} disabled={resting} onClick={() => pick(id)}><Face id={id} size={38} /></button>)}</div>;
}

// Your own picture in the bar opens this: who it is for, then which face.
export function ReactButton({ view, icons, children }) {
  const [open, setOpen] = useState(false);
  const [to, setTo] = useState(null);
  const box = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    const away = (e) => { if (e.key === 'Escape' || (e.type === 'pointerdown' && !box.current?.contains(e.target))) setOpen(false); };
    window.addEventListener('pointerdown', away, true);
    window.addEventListener('keydown', away);
    return () => { window.removeEventListener('pointerdown', away, true); window.removeEventListener('keydown', away); };
  }, [open]);
  const others = view.players.filter((p) => p.id !== view.you);
  const for_ = others.some((p) => p.id === to) ? to : null; // they may have left since
  return (
    <div className="dock-me" ref={box}>
      <button className="react-btn" aria-label="Send a face" title="Send a face" aria-expanded={open} onClick={() => setOpen(!open)}>
        {children}
        <span className="react-hint"><Face id="laugh" size={18} /></span>
      </button>
      <AnimatePresence>
        {open && (
          <motion.div className="react-pop" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 8 }} transition={{ duration: 0.14 }}>
            {others.length > 1 && (
              <div className="react-to" role="radiogroup" aria-label="Who for">
                <button role="radio" aria-checked={!for_} className={for_ ? '' : 'on'} onClick={() => setTo(null)}>Everyone</button>
                {others.map((p) => <button key={p.id} role="radio" aria-checked={for_ === p.id} className={for_ === p.id ? 'on' : ''} onClick={() => setTo(p.id)}><Avatar icon={icons[p.id]} size={18} /><span>{p.name}</span></button>)}
              </div>
            )}
            <FaceRow to={for_ || (others.length === 1 ? others[0].id : null)} onSent={() => setOpen(false)} />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

const middle = (el) => { const r = el?.getBoundingClientRect(); return r?.width ? { x: r.left + r.width / 2, y: r.top + r.height / 2, h: r.height, el } : null; };

// The faces themselves, above everything, from whoever sent them to whoever they are for.
export default function Reactions({ view }) {
  const last = useAppStore((s) => s.reaction);
  const [shown, setShown] = useState([]);
  const seen = useRef(last?.key);
  useEffect(() => {
    if (!last || last.key === seen.current) return;
    seen.current = last.key;
    const over = view.phase === 'over';
    const seat = (pid) => (pid === view.you ? middle(document.querySelector('.react-btn')) || middle(document.querySelector('.action-dock')) : middle(document.querySelector(`.fs-plate[data-pid="${pid}"]`)));
    const from = over ? { x: innerWidth * (0.15 + Math.random() * 0.7), y: innerHeight - 40, h: 0 } : seat(last.pid);
    if (!from) return;
    const target = !over && last.to ? seat(last.to) : null;
    // Just off the seat it belongs to: above it, or below when it sits at the top of the screen.
    const beside = (s) => ({ x: Math.min(innerWidth - 40, Math.max(40, s.x)), y: s.y + (s.y > 120 ? -1 : 1) * (s.h / 2 + SIZE / 2 + 6) });
    const at = over ? { x: from.x, y: innerHeight * (0.12 + Math.random() * 0.18) } : beside(target || from);
    const item = { ...last, from, at, name: over || (target && last.pid !== view.you) ? view.players.find((p) => p.id === last.pid)?.name : null };
    setShown((s) => [...s.slice(-5), item]);
    sound('face', target ? 420 : 0);
    if (target && !reducedMotion()) shake(target.el, { delay: 480, by: 5 });
    setTimeout(() => setShown((s) => s.filter((x) => x.key !== item.key)), LASTS);
  }, [last]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="face-layer" aria-live="polite">
      <AnimatePresence>
        {shown.map(({ key, face, from, at, name }) => (
          <motion.div
            key={key}
            className="sent-face"
            style={{ left: -SIZE / 2, top: -SIZE / 2 }}
            initial={{ x: reducedMotion() ? at.x : from.x, y: reducedMotion() ? at.y : from.y, scale: 0.4, opacity: 0 }}
            animate={{ x: at.x, y: at.y, scale: 1, opacity: 1, rotate: [0, -10, 10, -6, 0], transition: { type: 'spring', stiffness: 130, damping: 15, rotate: { delay: 0.5, duration: 0.7, type: 'tween' }, opacity: { duration: 0.12 } } }}
            exit={{ opacity: 0, scale: 0.7, transition: { duration: 0.25 } }}
          >
            <Face id={face} size={SIZE} />{name && <b>{name}</b>}
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
