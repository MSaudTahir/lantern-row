import { useRef } from 'react';

// Long press (phones) with a small movement tolerance. Returns props to spread on an element. With
// `onTap`, a short press calls it as the finger lifts: Safari drops a click when the next touch comes
// quickly, so choosing several cards in a row cannot wait for clicks.
export function useLongPress(cb, ms = 480, onTap) {
  const timer = useRef(null);
  const start = useRef({ x: 0, y: 0 });
  const fired = useRef(false);
  const down = useRef(false);

  const clear = () => { clearTimeout(timer.current); timer.current = null; };
  const drop = () => { down.current = false; clear(); };

  return {
    onPointerDown: (e) => {
      if (!cb) return;
      fired.current = false;
      down.current = e.button === 0;
      start.current = { x: e.clientX, y: e.clientY };
      clear();
      timer.current = setTimeout(() => { fired.current = true; cb(); }, ms);
    },
    onPointerMove: (e) => {
      if (!timer.current && !down.current) return;
      if (Math.abs(e.clientX - start.current.x) > 8 || Math.abs(e.clientY - start.current.y) > 8) drop();
    },
    onPointerUp: () => { const tapped = down.current && !fired.current; drop(); if (tapped) onTap?.(); },
    onPointerLeave: drop,
    onPointerCancel: drop,
    onContextMenu: (e) => { if (cb) e.preventDefault(); },
    didLongPress: () => fired.current,
  };
}

// Phones look at a card by holding it. A double tap there is just someone tapping quickly.
export const isTouch = () => matchMedia('(hover: none)').matches;
