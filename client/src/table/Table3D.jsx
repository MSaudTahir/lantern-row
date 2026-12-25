import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { cardById, COLORS, money } from '../packs/active.js';
import { ringLayout } from './tableLayout.js';
import Board from './Board.jsx';
import { themeVars } from './tableThemes.js';
import { isGliding } from './flight.js';
import { bankTotal } from './bank.js';
import Felt from './Felt.jsx';
import FloatCards from './FloatCards.jsx';
import { clamp, geometry, placePlates } from './geometry.js';
import Goal from './Goal.jsx';
import { CW, CH, rowsLayout, zoneSize } from './rowsLayout.js';
import SeatCards, { FeltCard } from './SeatCards.jsx';
import CardFace from '../cards/CardFace.jsx';
import Avatar from '../ui/Avatar.jsx';
import Icon from '../ui/Icon.jsx';

// The table is a virtual plane, scaled to fit and tilted back. In the default isometric camera
// there is no perspective at all, so a card across the table is exactly as big as one in front of
// you. Name plates are plain 2D overlay elements, clamped to stay on screen, with an arrow
// pointing at their seat when the seat itself is out of view.
const TILT = { iso: 34, persp: 46 };
const PHONE_WIDTH = 560;         // a short phone's table is nearly square, but still wants rows
const PORTRAIT_TILT = 24;        // nearer to top-down on a phone, so the table is not a sliver
const PORTRAIT_BLEED = 1.5;      // a phone may let the felt run off the sides to fill the height
const ARROW_R = 52;    // how far the pointer arrow orbits from the middle of a name plate
const SEAT_COLORS = ['#f7c828', '#5ec8ff', '#ff7a7a', '#8dff9a', '#d79bff', '#ffb35c', '#7af0e2', '#ff9de2'];

export function seatColor(view, pid) {
  const i = view.order.indexOf(pid);
  return SEAT_COLORS[(i >= 0 ? i : 0) % SEAT_COLORS.length];
}



function useBox(ref) {
  const [box, setBox] = useState({ w: 0, h: 0 });
  useEffect(() => {
    if (!ref.current) return;
    const ro = new ResizeObserver(([e]) => setBox({ w: e.contentRect.width, h: e.contentRect.height }));
    ro.observe(ref.current);
    return () => ro.disconnect();
  }, [ref]);
  return box;
}

// The width one player's felt zone wants, in plane units. Every seat uses full-size cards, so the
// zones are measured together and share one scale — nobody's cards are smaller than anybody else's.
const neededWidth = (player, mine) => zoneSize(player, mine).width;

export default function Table3D({
  view, connectedMap, icons = {}, theme, seatStyle: wantedSeats = 'flat', tableShape = 'auto', camera: wantedCamera = 'iso',
  targeting, dragCard, onTarget, valid, refuses, onView, pendingText,
}) {
  const sceneRef = useRef(null);
  const { w, h } = useBox(sceneRef);
  const portrait = h > w * 1.02;
  // On a phone the table is upright rows instead of a ring of seats, always flat and always whole.
  const rows = (portrait || w < PHONE_WIDTH) && tableShape === 'auto' && w > 0;
  const seatStyle = rows ? 'flat' : wantedSeats;
  const camera = rows ? 'iso' : wantedCamera;
  const shapeKey = tableShape === 'auto' ? (portrait ? 'round' : 'wide') : tableShape;
  const tilt = rows ? 0 : portrait ? PORTRAIT_TILT : (TILT[camera] ?? TILT.iso);

  const me = view.players.find((p) => p.id === view.you);
  const ordered = [me, ...view.order.filter((pid) => pid !== view.you).map((pid) => view.players.find((p) => p.id === pid))].filter(Boolean);
  const opponents = ordered.slice(1);
  // Cards are the same size for everybody, so the widest zone decides how far apart the seats go.
  const seatW = clamp(Math.max(...ordered.map((p, i) => neededWidth(p, i === 0))), 420, 820);
  const upright = rows ? rowsLayout(me, opponents, w, h) : null;
  const S = upright || geometry(shapeKey, seatStyle === 'flat' ? ordered.length : 1 + opponents.length * 0.55, seatW);

  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [proj, setProj] = useState({});
  const [gliding, setGliding] = useState(false);
  const plateRefs = useRef({});
  const [plateSize, setPlateSize] = useState({});
  const [cardBox, setCardBox] = useState({});
  const gesture = useRef({ pointers: new Map(), mode: null, startDist: 0, startZoom: 1, start: null, captured: false });
  const glideTimer = useRef(null);
  const measured = useRef(null);
  const settleTimer = useRef(null);
  const directTimer = useRef(null);
  const [, setSettled] = useState(0);
  const [focused, setFocused] = useState(null);
  // The card this one was played on top of, still visible while the new one is on its way.
  const [pile, setPile] = useState({ top: view.discardTop, under: null });
  if (pile.top !== view.discardTop) setPile({ top: view.discardTop, under: view.discardTop ? pile.top : null });

  // Fit from the actual projected size: rotateX squashes the height by cos(tilt). On a phone the
  // table may overflow the sides a little so it can fill the height instead of sitting in a band.
  const cos = Math.cos((tilt * Math.PI) / 180);
  // The isometric camera stretches the plane back out by 1/cos(tilt) before tilting it, so the
  // projection cancels and a card lying on the table keeps its true proportions instead of looking
  // wide and squat. The perspective camera keeps its foreshortening.
  const comp = camera === 'iso' ? 1 / cos : 1;
  const widthFit = w ? (w * 0.98) / S.PW : 0.4;
  const heightFit = h ? (h * 0.98) / (S.PH * cos * comp) : 0.4;
  const bleed = portrait ? PORTRAIT_BLEED : 1;
  const base = upright ? upright.scale : Math.max(0.12, Math.min(widthFit * bleed, heightFit, 1.6));
  const scale = base * zoom;

  const seats = upright ? upright.seats : ringLayout(ordered.length, { cx: S.PW / 2, cy: S.PH / 2, rx: S.rx, ry: S.ry });
  // Opponents in the floating style are plain screen-space elements, so their cards are sized to
  // the on-screen size of a card lying on the felt: every player's cards match.
  const floatCardScale = (CW * scale) / 66;

  useLayoutEffect(() => {
    const scene = sceneRef.current;
    if (!scene) return;
    // Zones sliding to a new place would be measured halfway there. The first pass after a view
    // sees them at rest; later passes wait for the slide to end.
    if (measured.current === view && isGliding()) {
      clearTimeout(settleTimer.current);
      settleTimer.current = setTimeout(() => setSettled((n) => n + 1), 440);
      return;
    }
    measured.current = view;
    const sr = scene.getBoundingClientRect();
    const next = {};
    scene.querySelectorAll('[data-seatanchor]').forEach((el) => {
      const r = el.getBoundingClientRect();
      next[el.dataset.seatanchor] = { x: Math.round(r.left + r.width / 2 - sr.left), y: Math.round(r.top + r.height / 2 - sr.top) };
    });
    const same = Object.keys(next).length === Object.keys(proj).length
      && Object.entries(next).every(([k, v]) => proj[k] && proj[k].x === v.x && proj[k].y === v.y);
    if (!same) setProj(next);

    // The screen area each player's cards cover on the felt, so flat-style plates can avoid them.
    const boxes = {};
    if (seatStyle === 'flat') {
      for (const p of ordered) {
        const zone = scene.querySelector(`.seat-zone[data-anchor="seat-${p.id}"]`);
        const rects = [...(zone?.querySelectorAll('.c3, .c3-back, .felt-tag, .empty-slot') || [])]
          .map((el) => el.getBoundingClientRect()).filter((r) => r.width > 0);
        if (!rects.length) continue;
        boxes[p.id] = {
          l: Math.round(Math.min(...rects.map((r) => r.left)) - sr.left),
          t: Math.round(Math.min(...rects.map((r) => r.top)) - sr.top),
          r: Math.round(Math.max(...rects.map((r) => r.right)) - sr.left),
          b: Math.round(Math.max(...rects.map((r) => r.bottom)) - sr.top),
        };
      }
    }
    if (JSON.stringify(boxes) !== JSON.stringify(cardBox)) setCardBox(boxes);

    // Each floating seat is measured, including where its name plate sits inside the group, so the
    // plate itself can be kept on screen (the cards below it are allowed to run off the edge).
    const sizes = {};
    for (const [pid, el] of Object.entries(plateRefs.current)) {
      if (!el) continue;
      const g = el.getBoundingClientRect();
      const plate = el.querySelector('.fs-plate')?.getBoundingClientRect();
      if (g.width > 0 && plate) {
        sizes[pid] = {
          w: Math.round(g.width), h: Math.round(g.height),
          pw: Math.round(plate.width), ph: Math.round(plate.height),
          pad: Math.round(plate.top - g.top),
        };
      }
    }
    const sameBox = (a, b) => a && b && a.w === b.w && a.h === b.h && a.pw === b.pw && a.ph === b.ph && a.pad === b.pad;
    const sameSize = Object.keys(sizes).length === Object.keys(plateSize).length
      && Object.entries(sizes).every(([k, v]) => sameBox(plateSize[k], v));
    if (!sameSize) setPlateSize(sizes);
  });

  function startGlide() {
    setGliding(true);
    clearTimeout(glideTimer.current);
    glideTimer.current = setTimeout(() => setGliding(false), 460);
  }
  function glideTo(point) {
    if (!point || !w || !h) return;
    startGlide();
    setPan((p) => ({ x: p.x + (w / 2 - point.x), y: p.y + (h * 0.42 - point.y) }));
  }
  // On a phone, tapping a name zooms in on that player's cards; tapping it again zooms back out.
  function focusOn(pid) {
    const box = cardBox[pid];
    if (!box) return;
    startGlide();
    if (focused === pid) { resetView(); return; }
    const ratio = Math.max(1, Math.min((w * 0.9) / (box.r - box.l), (h * 0.6) / (box.b - box.t), 4 / zoom));
    const slide = (size, a, b, p) => size / 2 - ((a + b) / 2 - size / 2 - p) * ratio - size / 2;
    setPan({ x: slide(w, box.l, box.r, pan.x), y: slide(h, box.t, box.b, pan.y) });
    setZoom(zoom * ratio);
    setFocused(pid);
  }
  // Name plates ease into place, except while a finger or wheel is moving the table directly.
  function moveDirectly() {
    sceneRef.current?.classList.add('direct');
    clearTimeout(directTimer.current);
    directTimer.current = setTimeout(() => sceneRef.current?.classList.remove('direct'), 200);
  }

  function onWheel(e) {
    e.preventDefault();
    moveDirectly();
    setZoom((z) => clamp(z * (1 - e.deltaY * 0.0016), 0.5, 4));
  }
  function onPointerDown(e) {
    // Anything clickable keeps its own taps; panning only claims the pointer once it really moves.
    if (e.target.closest('[data-card-id], .fs-plate, .felt-stack, .color-slot, .zoom-controls, button')) return;
    const g = gesture.current;
    g.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (g.pointers.size === 2) {
      const [a, b] = [...g.pointers.values()];
      g.mode = 'pinch';
      g.startDist = Math.hypot(a.x - b.x, a.y - b.y);
      g.startZoom = zoom;
    } else {
      g.mode = 'maybe-pan';
      g.start = { x: e.clientX, y: e.clientY, pan: { ...pan } };
    }
  }
  function onPointerMove(e) {
    const g = gesture.current;
    if (!g.pointers.has(e.pointerId) && g.mode !== 'maybe-pan' && g.mode !== 'pan') return;
    if (g.pointers.has(e.pointerId)) g.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (g.mode === 'pan' || g.mode === 'pinch') moveDirectly();
    if (g.mode === 'pinch' && g.pointers.size >= 2) {
      const [a, b] = [...g.pointers.values()];
      const dist = Math.hypot(a.x - b.x, a.y - b.y);
      setZoom(clamp(g.startZoom * (dist / (g.startDist || dist)), 0.5, 4));
      return;
    }
    if (!g.start) return;
    const dx = e.clientX - g.start.x;
    const dy = e.clientY - g.start.y;
    if (g.mode === 'maybe-pan') {
      if (Math.hypot(dx, dy) < 7) return;
      g.mode = 'pan';
      g.captured = true;
      sceneRef.current?.setPointerCapture?.(e.pointerId);
    }
    const lim = Math.max(w, h) * 1.3;
    setPan({ x: clamp(g.start.pan.x + dx, -lim, lim), y: clamp(g.start.pan.y + dy, -lim, lim) });
  }
  function onPointerUp(e) {
    const g = gesture.current;
    g.pointers.delete(e.pointerId);
    if (g.captured) { sceneRef.current?.releasePointerCapture?.(e.pointerId); g.captured = false; }
    if (g.pointers.size === 0) { g.mode = null; g.start = null; }
  }
  function resetView() { setZoom(1); setPan({ x: 0, y: 0 }); setFocused(null); }

  const deckLayers = Math.min(9, Math.max(1, Math.ceil(view.deckCount / 12)));

  const slotColors = (() => {
    if (dragCard && dragCard.kind === 'property' && (dragCard.wild || dragCard.colors === 'any')) {
      // only the colours you have nowhere to put yet: the others go on their set
      const open = new Set(view.players.find((p) => p.id === view.you).sets.filter((s) => s.cards.length < COLORS[s.color].size).map((s) => s.color));
      return (dragCard.colors === 'any' ? Object.keys(COLORS) : dragCard.colors).filter((c) => !open.has(c));
    }
    return [];
  })();

  const centre = upright ? upright.centre : { x: S.PW / 2, y: S.PH / 2 - 40 };
  const mySeat = upright ? seats[0] : { x: S.PW / 2, y: S.PH - CH / 2 - 130, rotate: 0 };
  const flatPlates = seatStyle === 'flat' ? placePlates(opponents.map((p) => p.id), cardBox, plateSize, w, h) : {};

  return (
    <div
      className={`scene3d${camera === 'iso' ? ' iso' : ''}${rows ? ' rows' : ''}${upright?.tight ? ' tight' : ''}${upright?.pair ? ' pair' : ''}`}
      ref={sceneRef}
      style={{ ...themeVars(theme), '--fc': floatCardScale }}
      onWheel={onWheel}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      onDoubleClick={resetView}
    >
      <div
        className={`plane3d${gliding ? ' gliding' : ''}`}
        data-scale={scale}
        style={{
          width: S.PW,
          height: S.PH,
          top: rows ? '50%' : undefined,
          transform: `translate(-50%, -50%) translate3d(${pan.x}px, ${pan.y}px, 0) scale(${scale}) rotateX(${tilt}deg) scaleY(${comp})`,
        }}
      >
        <Felt w={w} h={h} PW={S.PW} PH={S.PH} upright={!!upright} />
        <Board w={S.PW} h={S.PH} upright={!!upright} px={upright ? S.PW / w : 1} centre={centre} />

        {ordered.map((p, i) => {
          const seat = i === 0 ? mySeat : seats[i];
          return (
            <div
              key={`halo-${p.id}`}
              className={`seat-halo${p.id === view.turn ? ' on' : ''}`}
              style={{ left: seat.x, top: seat.y, '--hc': seatColor(view, p.id) }}
            />
          );
        })}

        <div className="center-piles" data-glide="piles" style={{ left: centre.x - CW - 17, top: centre.y - CH / 2 }}>
          <div className="pile" data-anchor="deck">
            {Array.from({ length: deckLayers }, (_, i) => (
              <div key={i} className="c3-back" style={{ transform: `translateZ(${i * 1.1}px)` }} />
            ))}
            <div className="pile-tag" style={{ transform: `translateZ(${deckLayers * 1.1 + 2}px)` }}>{view.deckCount}</div>
          </div>
          <div className="pile" data-anchor="discard" style={{ left: CW + 34 }}>
            <div className="discard-slot" />
            {pile.under && <div className="c3 card" style={{ transform: 'rotate(4deg)' }}><CardFace card={cardById(pile.under)} /></div>}
            {view.discardTop && <FeltCard key={view.discardTop} id={view.discardTop} turn={-5} style={{ transform: 'rotate(-5deg)' }} onView={() => onView(view.discardTop)} />}
          </div>
        </div>

        <SeatCards
          player={me}
          view={view}
          mine
          seat={mySeat}
          cols={upright?.myCols}
          upright={rows}
          slotColors={slotColors}
          movable={view.turn === view.you && !view.pending && !targeting && !dragCard}
          onTarget={onTarget}
          valid={valid}
          refuses={refuses}
          onView={onView}
        />

        {opponents.map((p, i) => (
          <div key={`a-${p.id}`} className="seat-anchor" data-seatanchor={p.id} style={{ left: seats[i + 1].x, top: seats[i + 1].y }} />
        ))}
        {seatStyle === 'flat' && opponents.map((p, i) => (
          <SeatCards
            key={`f-${p.id}`}
            player={p}
            view={view}
            seat={seats[i + 1]}
            cols={upright?.cols}
            upright={rows}
            onTarget={onTarget}
            valid={valid}
            onView={onView}
          />
        ))}
        <div className="seat-anchor" data-seatanchor="__centre" style={{ left: centre.x, top: upright ? centre.y : S.PH / 2 - CH }} />
      </div>

      <div className="overlay2d">
        {opponents.map((p) => {
          const at = proj[p.id];
          if (!at) return null;
          // Keep the name plate itself fully on screen. The group is centred on its seat, so the
          // limits are worked out from where the plate sits inside the group; the cards under it
          // may run off the bottom, which is what lets a plate reach the bottom edge.
          const sz = plateSize[p.id] || { w: 150, h: 96, pw: 150, ph: 30, pad: 0 };
          // Everything here is in plain pixels: where the plate's middle should be, then where the
          // group has to sit for the plate to land there. (Percentage transforms resolve against a
          // box that changes as cards come and go, which is how a plate ended up off the canvas.)
          // Clamp twice: once to see whether the seat is off screen at all, then again leaving room
          // for the pointer arrow that orbits the plate.
          const fit = (m) => ({
            x: clamp(at.x, sz.pw / 2 + m, Math.max(sz.pw / 2 + m, w - sz.pw / 2 - m)),
            y: clamp(at.y, sz.ph / 2 + m, Math.max(sz.ph / 2 + m, h - sz.ph / 2 - m)),
          });
          const first = fit(6);
          const flat = flatPlates[p.id];
          const off = flat
            ? at.x < 0 || at.x > w || at.y < 0 || at.y > h
            : Math.hypot(at.x - first.x, at.y - first.y) > 8;
          const plateAt = off ? fit(ARROW_R + 12) : flat || first;
          const cx = plateAt.x;
          const cy = plateAt.y;
          const groupLeft = cx - sz.w / 2;
          const groupTop = cy - sz.ph / 2 - sz.pad;
          const ang = Math.atan2(at.y - cy, at.x - cx) * 180 / Math.PI;
          const isTurn = p.id === view.turn;
          const colour = seatColor(view, p.id);
          const plateDesc = { type: 'player', pid: p.id };
          return (
            <div
              key={p.id}
              className={`float-seat${isTurn ? ' turn' : ''}${connectedMap[p.id] === false ? ' offline' : ''}${seatStyle === 'flat' ? ' plate-only' : ''}`}
              ref={(el) => { plateRefs.current[p.id] = el; }}
              style={{ left: groupLeft, top: groupTop }}
              data-anchor={seatStyle === 'flat' ? undefined : `seat-${p.id}`}
            >
              <div
                className={`fs-plate${valid(plateDesc) ? ' targetable' : ''}`}
                style={{ borderColor: colour }}
                data-drop="player"
                data-pid={p.id}
                data-anchor={rows ? `hand-${p.id}` : undefined}
                onClick={() => {
                  if (valid(plateDesc)) { onTarget([plateDesc]); return; }
                  if (rows) focusOn(p.id); else glideTo(at);
                }}
                title="Tap to look at this player"
              >
                <Avatar icon={icons[p.id]} size={rows ? 18 : 22} className="fs-face" />
                <strong>{p.name}</strong>
                <span className="fs-meta"><Icon name="cards" size={13} className="tag-ic" /> {p.handCount} · {money(bankTotal(p.bank))}</span>
                <Goal player={p} rules={view.rules} />
                {isTurn && <span className="fs-turn">TURN</span>}
                {off && (
                  <span className="fs-arrow" style={{ transform: `rotate(${ang}deg) translateX(66px)` }}>
                    <Icon name="arrowRight" size={16} strokeWidth={2.6} />
                  </span>
                )}
              </div>
              {seatStyle !== 'flat' && (
                <>
                  <FloatCards player={p} onTarget={onTarget} valid={valid} onView={onView} />
                  <div className="fs-hand" data-anchor={`hand-${p.id}`}>
                    {Array.from({ length: Math.min(p.handCount, 7) }, (_, i) => (
                      <span key={i} className="fs-back" style={{ marginLeft: i === 0 ? 0 : -14 }} />
                    ))}
                  </div>
                </>
              )}
            </div>
          );
        })}
        {pendingText && proj.__centre && (
          <div
            className="table-bubble"
            style={{ left: clamp(proj.__centre.x, 100, Math.max(100, w - 100)), top: clamp(proj.__centre.y, 26, Math.max(26, h - 40)) }}
          >
            {pendingText}
          </div>
        )}
      </div>

      <div className={`zoom-controls${zoom !== 1 || pan.x || pan.y ? ' moved' : ''}`}>
        <button className="zbtn" onClick={() => setZoom((z) => clamp(z + 0.3, 0.5, 4))} title="Zoom in"><Icon name="plus" size={17} /></button>
        <button className="zbtn" onClick={() => setZoom((z) => clamp(z - 0.3, 0.5, 4))} title="Zoom out"><Icon name="minus" size={17} /></button>
        <button className="zbtn" onClick={resetView} title="Reset view"><Icon name="reset" size={16} /></button>
      </div>
    </div>
  );
}
