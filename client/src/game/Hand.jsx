import { memo, useEffect, useRef, useState } from 'react';
import { cardById, COLORS } from '../packs/active.js';
import CardFace from '../cards/CardFace.jsx';
import { rememberDrop, turnFor } from '../table/flight.js';
import { play as sound } from '../ui/sound.js';
import Icon from '../ui/Icon.jsx';

// Your hand. On a wide screen every card is laid out flat, side by side, so you can always see the
// whole hand. On a narrow screen it becomes a spinnable wheel with counters showing how many cards
// sit off each edge. Either way: drag a card up to play it, drop it back in to rearrange it,
// long-press (or the eye button) to inspect it, and tap twice to play it.
const ROW_MIN_WIDTH = 820;

// Spinning moves the slots many times a second; the drawings inside them must not redraw with it.
const HandFace = memo(function HandFace({ id }) { return <CardFace card={cardById(id)} />; });

function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

export default function Hand({ ids, playable, armedId, selected = [], awayId, sendingIds, onTap, onReorder, findDrop, describe, onDropOnTable, onView, onDragStart, onDragEnd }) {
  const [rot, setRot] = useState(null);   // null = never spun, so the wheel sits centred
  const [cw, setCw] = useState(120);
  const [width, setWidth] = useState(0);
  const wrapRef = useRef(null);
  const drag = useRef(null);
  const hotRef = useRef(null);
  const spin = useRef({ raf: 0, to: 0 });
  const [spinning, setSpinning] = useState(false);
  const n = ids.length;

  useEffect(() => {
    const read = () => {
      const v = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--card-w'));
      if (v) setCw(v);
      // Re-measure here too: a phone rotating from landscape to portrait must not keep the wider
      // spacing, which would fan the hand off the screen.
      if (wrapRef.current) setWidth(wrapRef.current.clientWidth);
    };
    read();
    window.addEventListener('resize', read);
    return () => window.removeEventListener('resize', read);
  }, []);

  useEffect(() => {
    if (!wrapRef.current) return;
    const ro = new ResizeObserver(([e]) => setWidth(e.contentRect.width));
    ro.observe(wrapRef.current);
    return () => ro.disconnect();
  }, []);

  const rowMode = width >= ROW_MIN_WIDTH;
  // The wheel is a real arc: each card sits on a circle of radius R, so its tilt, its height and
  // its position all come from one angle. (The old version translated sideways *and* pivoted about
  // a point below the card, which made the row dip and rise like a W.)
  const R = clamp(width * 0.95, cw * 4.2, 1100);
  const maxDelta = Math.max(0.5, (n - 1) / 2);
  // The outermost card is tilted, so it needs more than half its flat width at the edge.
  const edge = (cw * Math.cos(0.36) + cw * 1.42 * Math.sin(0.36)) / 2;
  const wheelSpacing = clamp((width / 2 - edge) / maxDelta, cw * 0.18, cw * 0.55);
  // In row mode the cards share the available width, overlapping only when they have to.
  const rowSpacing = n > 1 ? Math.min(cw + 12, Math.max(cw * 0.42, (width - cw - 40) / (n - 1))) : 0;
  const spacing = rowMode ? rowSpacing : wheelSpacing;

  // Centred until the player spins it, so the fan is never bunched against one edge.
  const rotC = rot === null ? (n - 1) / 2 : clamp(rot, 0, Math.max(0, n - 1));
  // How far from the middle a card may sit before it is off the screen: the wheel shows as many
  // cards as actually fit and leaves the rest to the ◂ n / n ▸ counters.
  const maxAd = rowMode ? Infinity : Math.max(1.4, (width - cw * 0.95) / 2 / Math.max(spacing, 1));
  useEffect(() => { setRot(null); }, [n, rowMode]);

  // At most one move per screen refresh, however often the finger reports.
  function spinTo(value) {
    spin.current.to = value;
    if (!spin.current.raf) spin.current.raf = requestAnimationFrame(() => { spin.current.raf = 0; setRot(spin.current.to); });
  }
  function stopSpin() {
    cancelAnimationFrame(spin.current.raf);
    spin.current.raf = 0;
    setSpinning(false);
    setRot(clamp(Math.round(spin.current.to), 0, n - 1));
  }
  useEffect(() => () => cancelAnimationFrame(spin.current.raf), []);

  function setHot(el) {
    if (hotRef.current === el) return;
    hotRef.current?.classList.remove('drop-hot');
    el?.classList.add('drop-hot');
    hotRef.current = el;
  }

  function startCardDrag(d, e) {
    const stencil = document.querySelector(`#flight-stencils [data-card-id="${d.id}"]`);
    if (!stencil) return;
    const node = document.createElement('div');
    node.className = 'drag-clone';
    node.appendChild(stencil.cloneNode(true)); // the card clips what it holds, so its tag sits beside it
    node.style.cssText = `position:fixed;left:0;top:0;width:${cw}px;height:${cw * 1.42}px;pointer-events:none;z-index:900;`;
    const tag = document.createElement('div');
    tag.className = 'drag-tag';
    tag.appendChild(document.createElement('b'));
    node.appendChild(tag);
    document.body.appendChild(node);
    d.node = node;
    d.turn = 0;
    sound('lift');
    d.slot = wrapRef.current?.querySelector(`.hand-slot[data-idx="${d.index}"]`);
    if (d.slot) d.slot.style.opacity = '0.2';
    document.body.classList.add('dragging-card');
    onDragStart?.(d.id);
    moveCardDrag(d, e);
  }

  // The card says what letting go here would do, and a two-colour card turns to the colour it would be.
  function aim(d, el, inHand) {
    const key = inHand ? 'hand' : el || 'table';
    if (d.aimed === key) return;
    const first = d.aimed === undefined;
    d.aimed = key;
    const said = inHand ? null : describe?.(d.id, el);
    const tag = d.node.querySelector('.drag-tag');
    tag.classList.toggle('on', !!said);
    if (said) tag.firstChild.textContent = said.text;
    tag.style.setProperty('--c', said?.color ? COLORS[said.color].hex : '');
    const turn = said?.color ? turnFor(d.id, said.color) : inHand ? 0 : d.turn;
    if (turn !== d.turn) { d.turn = turn; d.node.querySelector('svg').style.transform = `rotate(${turn}deg)`; sound('turn'); }
    else if (el && !first) sound('tick');
  }

  function moveCardDrag(d, e) {
    if (!d.node) return;
    d.node.style.transform = `translate(${e.clientX - cw / 2}px, ${e.clientY - cw * 0.62}px) rotate(-3deg) scale(1.04)`;
    const handRect = wrapRef.current?.getBoundingClientRect();
    const inHand = handRect && e.clientY > handRect.top + 6;
    if (inHand) {
      setHot(null);
      d.over = null;
      aim(d, null, true);
      const centre = handRect.left + handRect.width / 2;
      const base = rowMode ? (n - 1) / 2 : rotC;
      d.insert = clamp(Math.round(base + (e.clientX - centre) / (spacing || cw)), 0, n - 1);
    } else {
      d.insert = null;
      d.over = findDrop?.(d.id, e.clientX, e.clientY) || null;
      setHot(d.over);
      aim(d, d.over, false);
    }
  }

  function endCardDrag(d, e, cancelled) {
    document.body.classList.remove('dragging-card');
    onDragEnd?.();
    setHot(null);
    if (d.slot) d.slot.style.opacity = '';
    d.node?.remove();
    if (cancelled) return;
    if (d.insert !== null && d.insert !== undefined) {
      if (d.insert !== d.index) {
        const next = ids.slice();
        next.splice(d.index, 1);
        next.splice(d.insert, 0, d.id);
        onReorder?.(next);
        if (!rowMode) setRot(d.insert);
        sound('land');
      }
    } else {
      rememberDrop(d.id, e.clientX, e.clientY + cw * 0.09, cw, d.turn);
      onDropOnTable?.(d.id, d.over, e.clientX, e.clientY);
    }
  }

  function onPointerDown(e, id, index) {
    if (e.button === 1 || e.button === 2) return;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    const d = { id, index, x0: e.clientX, y0: e.clientY, rot0: rotC, mode: null, insert: null };
    d.lp = setTimeout(() => { if (drag.current === d && !d.mode) { d.mode = 'view'; onView?.(id); } }, 480);
    drag.current = d;
  }

  function onPointerMove(e) {
    const d = drag.current;
    if (!d) return;
    const dx = e.clientX - d.x0;
    const dy = e.clientY - d.y0;
    if (!d.mode) {
      const moved = Math.abs(dx) > 10 || Math.abs(dy) > 10;
      if (!moved) return;
      clearTimeout(d.lp);
      // The wheel spins on a sideways drag; a flat row just picks the card up.
      if (!rowMode && Math.abs(dx) > Math.abs(dy)) { d.mode = 'spin'; d.x0 = e.clientX; setSpinning(true); }
      else { d.mode = 'card'; startCardDrag(d, e); }
    }
    // Pulled up out of the hand: it was a card you were after, not a spin.
    if (d.mode === 'spin' && d.y0 - e.clientY > cw * 0.45) { stopSpin(); d.mode = 'card'; startCardDrag(d, e); }
    if (d.mode === 'spin') spinTo(clamp(d.rot0 - (e.clientX - d.x0) / (spacing || cw), 0, n - 1));
    else if (d.mode === 'card') moveCardDrag(d, e);
  }

  // The phone took the touch away (a call, a swipe from the edge): put everything back, play nothing.
  function onPointerCancel(e) {
    const d = drag.current;
    drag.current = null;
    if (!d) return;
    clearTimeout(d.lp);
    if (d.mode === 'spin') stopSpin();
    else if (d.mode === 'card') endCardDrag(d, e, true);
  }

  function onPointerUp(e) {
    const d = drag.current;
    drag.current = null;
    if (!d) return;
    clearTimeout(d.lp);
    if (d.mode === 'spin') stopSpin();
    else if (d.mode === 'card') endCardDrag(d, e);
    else if (d.mode !== 'view') onTap?.(d.id);
  }

  function onWheel(e) {
    if (rowMode || n <= 1) return;
    setRot((r) => clamp(r + Math.sign(e.deltaY || e.deltaX), 0, n - 1));
  }

  const hiddenLeft = rowMode ? 0 : Math.max(0, Math.round(rotC - maxAd + 0.5));
  const hiddenRight = rowMode ? 0 : Math.max(0, Math.round(n - 1 - rotC - maxAd + 0.5));

  return (
    <div
      className={`hand-wheel${rowMode ? ' row-mode' : ''}${spinning ? ' spinning' : ''}`}
      ref={wrapRef}
      onWheel={onWheel}
      data-cw={Math.round(cw)}
      data-w={Math.round(width)}
      data-spacing={Math.round(spacing)}
    >
      {!rowMode && hiddenLeft > 0 && (
        <button className="hand-more left" onClick={() => setRot(clamp(rotC - 3, 0, n - 1))}><Icon name="left" size={13} /> {hiddenLeft}</button>
      )}
      {!rowMode && hiddenRight > 0 && (
        <button className="hand-more right" onClick={() => setRot(clamp(rotC + 3, 0, n - 1))}>{hiddenRight} <Icon name="right" size={13} /></button>
      )}

      {ids.map((id, i) => {
        const delta = rowMode ? i - (n - 1) / 2 : i - rotC;
        const ad = Math.abs(rowMode ? 0 : delta);
        // Removing the card under the finger would lose the touch with it.
        if (!rowMode && ad > maxAd + 0.8 && drag.current?.id !== id) return null;
        // Position on the arc, then the tilt that matches it.
        const x = delta * spacing;
        const xr = rowMode ? 0 : clamp(x, -R * 0.92, R * 0.92);
        const rad = rowMode ? 0 : Math.asin(xr / R);
        const angle = (rad * 180) / Math.PI;
        const lift = rowMode ? 0 : R - Math.sqrt(Math.max(R * R - xr * xr, 1));
        const scale = rowMode ? 1 : 1 - Math.min(ad, 5) * 0.03;
        const isSel = selected.includes(id);
        const isArmed = armedId === id;
        return (
          <div
            key={id}
            className={`hand-slot${isSel ? ' selected' : ''}${isArmed ? ' armed' : ''}${sendingIds?.includes(id) ? ' sending' : ''}${!rowMode && ad < 0.5 ? ' front' : ''}`}
            data-idx={i}
            style={{
              transform: `translate(-50%, 0) translate3d(${rowMode ? x : xr}px, ${lift}px, 0) rotate(${angle}deg) scale(${scale})`,
              zIndex: isArmed ? 200 : Math.round(100 - ad * 10) + (rowMode ? i : 0),
              opacity: awayId === id ? 0.12 : !rowMode && ad > maxAd ? 0 : 1,
            }}
            onPointerDown={(e) => onPointerDown(e, id, i)}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerCancel}
            onContextMenu={(e) => e.preventDefault()}
          >
            <div className="hand-lift">
              <div className={`card ${cardById(id).kind}${playable ? ' playable' : ''}`} data-card-id={id}>
                <HandFace id={id} />
              </div>
              <button
                className="eye-btn"
                title="View card"
                onPointerDown={(e) => e.stopPropagation()}
                onClick={(e) => { e.stopPropagation(); onView?.(id); }}
              >
                <Icon name="eye" size={13} />
              </button>
            </div>
          </div>
        );
      })}
      {n === 0 && <div className="hand-empty">No cards in hand</div>}
    </div>
  );
}
