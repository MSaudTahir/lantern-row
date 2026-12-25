import { useRef } from 'react';

// Long press (phones) with a small movement tolerance. Returns props to spread on an element.
export function useLongPress(cb, ms = 480) {
  const timer = useRef(null);
  const start = useRef({ x: 0, y: 0 });
  const fired = useRef(false);

  const clear = () => { clearTimeout(timer.current); timer.current = null; };

  return {
    onPointerDown: (e) => {
      if (!cb) return;
      fired.current = false;
      start.current = { x: e.clientX, y: e.clientY };
      clear();
      timer.current = setTimeout(() => { fired.current = true; cb(); }, ms);
    },
    onPointerMove: (e) => {
      if (!timer.current) return;
      if (Math.abs(e.clientX - start.current.x) > 8 || Math.abs(e.clientY - start.current.y) > 8) clear();
    },
    onPointerUp: clear,
    onPointerLeave: clear,
    onPointerCancel: clear,
    onContextMenu: (e) => { if (cb) e.preventDefault(); },
    didLongPress: () => fired.current,
  };
}
