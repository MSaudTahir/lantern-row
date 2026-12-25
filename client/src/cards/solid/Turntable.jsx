import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import { reducedMotion } from '../../table/flight.js';

const TILT = 70; // how far it can tip towards or away from you
const clamp = (v) => Math.max(-TILT, Math.min(TILT, v));

// Holds something solid and turns it: drag, flick, or the arrow keys. `turnTo(yaw, pitch)` moves it
// by code. Angles are written straight to the element, so a drag never re-renders the drawing.
// It rests at `rest`; `from` is where it starts, so it can swing into view.
export default forwardRef(function Turntable({ children, className = '', label, rest = [0, 0], from = rest }, ref) {
  const el = useRef(null);
  const m = useRef(null);
  m.current ||= { yaw: from[0], pitch: from[1], vy: 0, vp: 0, to: rest, drag: null, raf: 0 };

  function draw() {
    const { yaw, pitch } = m.current;
    el.current?.style.setProperty('--yaw', `${yaw.toFixed(2)}deg`);
    el.current?.style.setProperty('--pitch', `${pitch.toFixed(2)}deg`);
    el.current?.style.setProperty('--sheen', `${(50 + Math.sin((yaw * Math.PI) / 180) * 110).toFixed(1)}%`);
  }

  function step() {
    const s = m.current;
    s.raf = 0;
    if (s.drag) return;
    if (s.to) { // travelling to a set angle
      const [dy, dp] = [s.to[0] - s.yaw, s.to[1] - s.pitch];
      s.yaw += dy * 0.13; s.pitch += dp * 0.13;
      if (Math.abs(dy) + Math.abs(dp) < 0.1) { [s.yaw, s.pitch] = s.to; s.to = null; }
    } else { // still spinning from a flick
      s.yaw += s.vy; s.pitch = clamp(s.pitch + s.vp);
      s.vy *= 0.94; s.vp *= 0.9;
    }
    draw();
    if (s.to || Math.abs(s.vy) + Math.abs(s.vp) > 0.05) go();
  }
  function go() { if (!m.current.raf) m.current.raf = requestAnimationFrame(step); }

  function turnTo(yaw, pitch = 0) {
    const s = m.current;
    // the short way round
    const target = yaw + Math.round((s.yaw - yaw) / 360) * 360;
    s.vy = 0; s.vp = 0; s.to = [target, clamp(pitch)];
    if (reducedMotion()) { [s.yaw, s.pitch] = s.to; s.to = null; draw(); } else go();
  }
  // Whichever side is facing you, show the other one.
  function flip() {
    const s = m.current;
    const back = Math.cos((((s.to ? s.to[0] : s.yaw) - rest[0]) * Math.PI) / 180) < 0;
    turnTo(rest[0] + (back ? 0 : 180), rest[1]);
  }
  useImperativeHandle(ref, () => ({ turnTo, flip }));

  useEffect(() => {
    turnTo(...rest);
    return () => { cancelAnimationFrame(m.current.raf); m.current.raf = 0; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  function onPointerDown(e) {
    if (e.button) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    Object.assign(m.current, { to: null, vy: 0, vp: 0, drag: { id: e.pointerId, x: e.clientX, y: e.clientY, t: e.timeStamp } });
  }
  function onPointerMove(e) {
    const s = m.current;
    if (s.drag?.id !== e.pointerId) return;
    const [dx, dy] = [e.clientX - s.drag.x, e.clientY - s.drag.y];
    const frames = Math.max(1, (e.timeStamp - s.drag.t) / 16);
    s.yaw += dx * 0.6; s.pitch = clamp(s.pitch - dy * 0.45);
    s.vy = (dx * 0.6) / frames; s.vp = (-dy * 0.45) / frames;
    Object.assign(s.drag, { x: e.clientX, y: e.clientY, t: e.timeStamp });
    draw();
  }
  function onPointerUp(e) {
    const s = m.current;
    if (s.drag?.id !== e.pointerId) return;
    const held = e.timeStamp - s.drag.t > 80; // stopped before letting go
    s.drag = null;
    if (held || reducedMotion()) { s.vy = 0; s.vp = 0; } else go();
  }
  function onKeyDown(e) {
    const by = { ArrowLeft: [-30, 0], ArrowRight: [30, 0], ArrowUp: [0, 15], ArrowDown: [0, -15] }[e.key];
    if (!by) return;
    e.preventDefault();
    const s = m.current;
    const [y, p] = s.to || [s.yaw, s.pitch];
    s.to = [y + by[0], clamp(p + by[1])];
    if (reducedMotion()) { [s.yaw, s.pitch] = s.to; s.to = null; draw(); } else go();
  }

  return (
    <div
      ref={el}
      className={`turntable ${className}`}
      style={{ '--yaw': `${from[0]}deg`, '--pitch': `${from[1]}deg`, '--sheen': '50%' }}
      tabIndex={0}
      role="img"
      aria-label={`${label}. Drag, or use the arrow keys, to turn it.`}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      onKeyDown={onKeyDown}
      onClick={(e) => e.stopPropagation()}
    >
      <div className="turntable-body">{children}</div>
    </div>
  );
});
