import { useRef } from 'react';
import { motion, useMotionValue, useSpring, useTransform } from 'framer-motion';
import { cardById } from '@shared/cards.js';
import CardFace from './CardFace.jsx';
import { useAppStore } from '../store/useAppStore.js';
import { useLongPress } from '../ui/useLongPress.js';
import Icon from '../ui/Icon.jsx';

export function CardBack({ small, className = '' }) {
  return (
    <div className={`card-back${small ? ' small' : ''} ${className}`}>
      <div className="card-back-emblem">LR</div>
    </div>
  );
}

// A plain, non-animated card face used on the 3D table and for flight stencils. Sized by CSS.
export function FlatCard({ id, className = '', style, onClick, playable, color }) {
  const card = cardById(id);
  return (
    <div className={`card flat ${playable ? 'playable' : ''} ${className}`} data-card-id={id} style={style} onClick={onClick}>
      <CardFace card={card} color={color} />
    </div>
  );
}

const SPRING = { stiffness: 300, damping: 22, mass: 0.6 };

export default function Card({ id, small, playable, onClick, tilt = true, inspect = true, color }) {
  const card = cardById(id);
  const ref = useRef(null);
  const view = useAppStore((s) => s.setViewCardId);
  const lp = useLongPress(inspect ? () => view(id) : null);

  const rx = useMotionValue(0);
  const ry = useMotionValue(0);
  const rotateX = useSpring(rx, SPRING);
  const rotateY = useSpring(ry, SPRING);
  const glossX = useMotionValue(50);
  const glossY = useMotionValue(0);
  const glossOpacity = useSpring(useMotionValue(0), { stiffness: 200, damping: 24 });
  const glossBg = useTransform([glossX, glossY], ([x, y]) => `radial-gradient(circle at ${x}% ${y}%, rgba(255,255,255,0.55), transparent 55%)`);

  function handlePointerMove(e) {
    lp.onPointerMove(e);
    if (!tilt || !ref.current || e.pointerType === 'touch') return;
    const rect = ref.current.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    ry.set((px - 0.5) * 22);
    rx.set((0.5 - py) * 16);
    glossX.set(px * 100);
    glossY.set(py * 100);
    glossOpacity.set(1);
  }
  function handlePointerLeave() {
    lp.onPointerLeave();
    rx.set(0); ry.set(0);
    glossOpacity.set(0);
  }

  const cls = ['card', card.kind, small ? 'small' : '', playable ? 'playable' : ''].filter(Boolean).join(' ');

  return (
    <motion.div
      ref={ref}
      className={cls}
      data-card-id={id}
      onClick={(e) => { if (lp.didLongPress()) return; onClick?.(e); }}
      onDoubleClick={inspect ? () => view(id) : undefined}
      onPointerDown={lp.onPointerDown}
      onPointerUp={lp.onPointerUp}
      onContextMenu={lp.onContextMenu}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      style={{ rotateX: tilt ? rotateX : 0, rotateY: tilt ? rotateY : 0, transformPerspective: 700 }}
      whileHover={playable ? { scale: 1.06, y: -6 } : { scale: 1.015 }}
      whileTap={playable ? { scale: 0.95 } : undefined}
    >
      <CardFace card={card} color={color} />
      {inspect && (
        <button
          className="eye-btn"
          title="View card"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => { e.stopPropagation(); view(id); }}
        >
          <Icon name="eye" size={13} />
        </button>
      )}
      {tilt && <motion.div className="card-gloss" style={{ background: glossBg, opacity: glossOpacity }} />}
    </motion.div>
  );
}
