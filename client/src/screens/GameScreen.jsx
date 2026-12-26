import { useState, useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { cardById, ACTION_NAMES, money } from '../packs/active.js';
import { useAppStore, waitingOn } from '../store/useAppStore.js';
import { leaveRoom, send } from '../net/connection.js';
import { ask } from '../ui/ask.js';
import { useAttention, useScreenOn } from '../ui/attention.js';
import Reactions from '../game/Reactions.jsx';
import AwayBar from '../game/AwayBar.jsx';
import { sortHand } from '../game/sortHand.js';
import { suggestPayment, togglePayment } from '@shared/payment.js';
import { showTurn } from '../table/turns.js';
import { clearFlights, dealHands, eventCardIds, isOpening, reducedMotion, runFlights } from '../table/flight.js';
import { runMoments } from '../table/moments.js';
import { beginBank, beginPlay, beginMove, beginRentFor, isValidTarget, pickTarget, myResponse, MONEY_PENDING, payableCards, rentAmount } from '../game/targeting.js';
import { dropAt, dropInfo, dropRefusal, dropWords, takesDrop } from '../game/drops.js';
import ColorPicker, { PICKS } from '../game/ColorPicker.jsx';
import SoundSwitch from '../ui/SoundSwitch.jsx';
import { play as sound } from '../ui/sound.js';
import { tableThemes } from '../table/tableThemes.js';
import Card, { CardBack, FlatCard } from '../cards/Card.jsx';
import Table3D from '../table/Table3D.jsx';
import Hand from '../game/Hand.jsx';
import ActionBar from '../game/ActionBar.jsx';
import CardViewer from '../cards/CardViewer.jsx';
import PayTray from '../game/PayTray.jsx';
import Icon from '../ui/Icon.jsx';

function statusFor(view) {
  if (view.pending) {
    const actor = view.players.find((p) => p.id === view.pending.actor);
    const waiting = Object.entries(view.pending.targets)
      .filter(([, t]) => t.status !== 'done')
      .map(([pid]) => (view.players.find((p) => p.id === pid) || {}).name)
      .join(', ');
    return `${actor?.name} played ${ACTION_NAMES[view.pending.type] || view.pending.type}${view.pending.amount ? ` for ${money(view.pending.amount)}` : ''} — waiting on ${waiting}`;
  }
  if (view.turn === view.you) return `Your turn — ${view.playsLeft} play${view.playsLeft === 1 ? '' : 's'} left`;
  return `${(view.players.find((p) => p.id === view.turn) || {}).name}'s turn`;
}

// A new game is a new table: nothing of the last one may linger.
export default function GameScreen() {
  return <Table key={useAppStore((s) => s.gameNo)} />;
}

function Table() {
  const view = useAppStore((s) => s.view);
  const connectedMap = useAppStore((s) => s.connectedMap);
  const icons = useAppStore((s) => s.icons);
  const tableTheme = useAppStore((s) => s.tableTheme);
  const setTableTheme = useAppStore((s) => s.setTableTheme);
  const seatStyle = useAppStore((s) => s.seatStyle);
  const setSeatStyle = useAppStore((s) => s.setSeatStyle);
  const tableShape = useAppStore((s) => s.tableShape);
  const setTableShape = useAppStore((s) => s.setTableShape);
  const camera = useAppStore((s) => s.camera);
  const setCamera = useAppStore((s) => s.setCamera);
  const showHelp = useAppStore((s) => s.showHelp);
  const menuOpen = useAppStore((s) => s.menuOpen);
  const toggleMenu = useAppStore((s) => s.toggleMenu);
  const targeting = useAppStore((s) => s.targeting);
  const setTargeting = useAppStore((s) => s.setTargeting);
  const handOrder = useAppStore((s) => s.handOrder);
  const setHandOrder = useAppStore((s) => s.setHandOrder);
  const viewCardId = useAppStore((s) => s.viewCardId);
  const setViewCardId = useAppStore((s) => s.setViewCardId);
  const pushToast = useAppStore((s) => s.pushToast);
  const hostId = useAppStore((s) => s.hostId);
  const myPid = useAppStore((s) => s.myPid);

  const connected = useAppStore((s) => s.connected);
  const sent = useAppStore(waitingOn);

  const [armedId, setArmedId] = useState(null);
  const [draggingId, setDraggingId] = useState(null);
  const [autoEnd, setAutoEnd] = useState(null);
  const [endArmed, setEndArmed] = useState(false);
  const armRef = useRef(null);

  // Fly the cards the server says moved, once React has committed the new view.
  const seenView = useRef(null);
  const [dealing, setDealing] = useState(() => isOpening(view) && !reducedMotion());
  useLayoutEffect(() => {
    if (view && seenView.current) {
      const before = seenView.current;
      const landed = runFlights(view);
      runMoments(before, view, landed);
      showTurn(before, view, landed);
    }
    seenView.current = view;
    setArmedId(null);
    // A prompt must never outlive its card: once the play has landed (or the turn moved on) the
    // info line above the hand goes back to normal instead of showing stale text.
    const t = useAppStore.getState().targeting;
    if (t && t.kind !== 'pay' && t.kind !== 'discard') {
      const myHand = view?.players.find((p) => p.id === view.you)?.hand || [];
      if (t.kind === 'blocked' || (t.cardId && !myHand.includes(t.cardId)) || view?.turn !== view?.you) {
        setTargeting(null);
      }
    }
  }, [view]);

  // A new game opens with the deal, once the table and the hand have settled into their sizes.
  useEffect(() => {
    const t = dealing && setTimeout(() => { const now = useAppStore.getState().view; dealHands(now); showTurn(null, now, 1500); setDealing(false); }, 380);
    return () => { clearTimeout(t); clearFlights(); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { if (view && view.turn === view.you) sound('myturn', dealing ? 1400 : 0); }, [view?.turnNo]); // eslint-disable-line react-hooks/exhaustive-deps

  useAttention(!!view && view.phase === 'playing' && (view.turn === view.you && !view.pending || !!myResponse(view)));
  useScreenOn(view?.phase === 'playing');

  // A fresh turn always starts with the end-turn button unarmed.
  useEffect(() => { setEndArmed(false); clearTimeout(armRef.current); }, [view?.turnNo]);

  const me = view?.players.find((p) => p.id === view.you);
  const handIds = me?.hand || [];
  const handKey = handIds.join(',');

  // Keep the player's own hand ordering, appending freshly drawn cards at the end.
  useEffect(() => {
    if (!me) return;
    const present = new Set(handIds);
    const kept = handOrder.filter((id) => present.has(id));
    const added = handIds.filter((id) => !kept.includes(id));
    const next = [...kept, ...added];
    if (next.length !== handOrder.length || next.some((id, i) => handOrder[i] !== id)) setHandOrder(next);
  }, [handKey]); // eslint-disable-line react-hooks/exhaustive-deps

  const resp = view ? myResponse(view) : null;
  const haveJSN = me?.hand.find((id) => cardById(id).action === 'justSayNo');
  const myTurn = view && view.turn === view.you;
  const playsLeft = view?.playsLeft ?? 0;
  const mustDiscard = !!(myTurn && !view.pending && me && me.hand.length > 7);
  const canEndTurn = !!(connected && myTurn && !view.pending && me && me.hand.length <= 7);

  // With no Not Tonight in hand there is nothing to decide — let it happen and say what happened. An
  // answer lost with the line is given again once it is back.
  useEffect(() => {
    if (!view || !resp || haveJSN || !connected) return;
    const p = resp.pending;
    const actor = view.players.find((x) => x.id === p.actor);
    const label = ACTION_NAMES[p.type] || p.type;
    if (!resp.isTarget) {
      const t = view.players.find((x) => x.id === resp.targetId);
      send({ type: 'respond', action: 'accept', targetId: resp.targetId });
      pushToast(`${t?.name} said ${ACTION_NAMES.justSayNo} — your ${label} was cancelled`);
      return;
    }
    if (MONEY_PENDING.has(p.type)) {
      if (payableCards(me).length === 0) {
        send({ type: 'respond', action: 'pay', cardIds: [] });
        pushToast(`${actor?.name}'s ${label}: you had nothing to pay with`);
      }
      return; // otherwise the pay tray opens
    }
    send({ type: 'respond', action: 'accept' });
    pushToast(`${actor?.name} played ${label} on you — no ${ACTION_NAMES.justSayNo} in hand`);
  }, [resp?.sig, haveJSN, connected]); // eslint-disable-line react-hooks/exhaustive-deps

  // Owing money opens the pay tray.
  useEffect(() => {
    if (!view) return;
    const owing = resp && resp.isTarget && MONEY_PENDING.has(resp.pending.type) && payableCards(me).length > 0;
    if (owing && targeting?.sig !== resp.sig) {
      setTargeting({ kind: 'pay', amount: resp.pending.amount, selected: suggestPayment(me, resp.pending.amount), sig: resp.sig, prompt: `Pay ${money(resp.pending.amount)}` });
    } else if (!owing && targeting?.kind === 'pay') {
      setTargeting(null);
    }
  }, [resp?.sig, view]); // eslint-disable-line react-hooks/exhaustive-deps

  // Over the hand limit with no plays left: pick what to throw away. This has to hold for as long as
  // it is true, not only when it starts: without the prompt there is no way to end the turn.
  useEffect(() => {
    if (!view) return;
    const need = me ? me.hand.length - 7 : 0;
    if (mustDiscard && playsLeft === 0 && (targeting?.kind !== 'discard' || targeting.need !== need)) {
      setTargeting({ kind: 'discard', need, selected: [], prompt: 'Discard down to 7' });
    } else if (!mustDiscard && targeting?.kind === 'discard') {
      setTargeting(null);
    }
  }, [mustDiscard, playsLeft, handKey, targeting?.kind]); // eslint-disable-line react-hooks/exhaustive-deps

  // Once the last play is used the turn ends itself. There is no way to linger: the countdown runs
  // to zero, and pressing End turn once during it just ends the turn now.
  useEffect(() => {
    if (!view) return;
    const idle = myTurn && playsLeft === 0 && !view.pending && canEndTurn && !targeting;
    if (!idle) { setAutoEnd(null); return; }
    setAutoEnd(10);
    const iv = setInterval(() => {
      setAutoEnd((s) => {
        if (s === null) return null;
        if (s <= 1) { clearInterval(iv); send({ type: 'endTurn' }); return null; }
        return s - 1;
      });
    }, 1000);
    return () => clearInterval(iv);
  }, [myTurn, playsLeft, canEndTurn, !!targeting, view?.turnNo, !!view?.pending]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!view || !me) return null;

  // Your own order, with cards drawn a moment ago at the end, so they can fly to their real place.
  const kept = handOrder.filter((id) => handIds.includes(id));
  const orderedHand = [...kept, ...handIds.filter((id) => !kept.includes(id))];
  const payable = payableCards(me);
  const paySelected = targeting?.kind === 'pay' ? targeting.selected : [];
  const payTotal = paySelected.reduce((t, id) => t + cardById(id).value, 0);
  const payAmount = targeting?.kind === 'pay' ? targeting.amount : 0;
  const payValid = targeting?.kind === 'pay' && (payTotal >= payAmount || paySelected.length === payable.length);

  // Why a card can't be played right now, or nothing if it can.
  const whyNot = !connected ? 'Not connected. Try again in a moment.' : view.pending ? 'An action is waiting to resolve' : !myTurn ? 'Not your turn' : playsLeft <= 0 ? 'No plays left this turn' : null;
  const canPlay = !whyNot;
  function valid(d) {
    if (draggingId) return canPlay && takesDrop(draggingId, d, view);
    if (!targeting) return false;
    if (targeting.kind === 'pay') {
      return d.type === 'card' && d.pid === view.you && d.value > 0;
    }
    return isValidTarget(targeting, d, view);
  }

  // With a house or hotel picked up, tapped or being placed, each of your sets that can't take it says why.
  const building = canPlay && (draggingId || targeting?.cardId || armedId);
  const refuses = (d) => (building ? dropRefusal(building, d, view)?.[0] : null);

  function handleTarget(descriptors) {
    if (!targeting) {
      // Nothing in progress: tapping one of your own wild properties starts moving it.
      const mine = descriptors.find((x) => x.type === 'card' && x.pid === view.you && x.zone === 'props');
      if (mine && myTurn && !view.pending && cardById(mine.cardId).wild) {
        setTargeting(beginMove(mine.cardId, view));
      }
      return;
    }
    const d = descriptors.find((x) => valid(x));
    if (!d) return;
    if (targeting.kind === 'pay') { togglePay(d.cardId); return; }
    setTargeting(pickTarget(targeting, d, view, send));
  }

  function togglePay(id) {
    const now = useAppStore.getState().targeting; // two quick taps can land in one frame
    setTargeting({ ...now, selected: togglePayment(now.selected, id, now.amount) });
  }

  function handleColor(color) { setTargeting(pickTarget(targeting, { type: 'colorChip', color }, view, send)); }
  const picking = PICKS.includes(targeting?.kind);

  function startPlay(id) {
    if (whyNot) {
      const card = cardById(id);
      if (card.wild && card.kind === 'property') return; // handled on the table
      pushToast(whyNot);
      return;
    }
    setTargeting(beginPlay(id, view, send));
  }

  // Tapping a card arms it; tapping the same card again plays it, so a stray tap costs nothing.
  function handleHandTap(id) {
    if (targeting?.kind === 'discard') {
      const sel = new Set(targeting.selected);
      sel.has(id) ? sel.delete(id) : sel.add(id);
      setTargeting({ ...targeting, selected: [...sel] });
      return;
    }
    if (targeting?.kind === 'pay') { pushToast('Pick cards from the tray to pay with'); return; }
    if (targeting) { setTargeting(null); setArmedId(null); return; }
    if (armedId === id) { setArmedId(null); startPlay(id); return; }
    setArmedId(id);
    sound('tick');
  }

  // Letting a card go on something that can take it settles that choice; anywhere else on the board
  // plays the card and asks for whatever is still open.
  function handleDrop(id, el) {
    if (targeting?.kind === 'discard' || targeting?.kind === 'pay') return;
    if (whyNot) { pushToast(whyNot); return; }
    const card = cardById(id);
    const d = el && dropInfo(el, view);
    const no = d && dropRefusal(id, d, view);
    if (no) { pushToast(no[1]); return; }
    if (!d || !takesDrop(id, d, view)) { setTargeting(beginPlay(id, view, send)); return; }

    if (d.type === 'bank') { bankCard(id); return; }
    if (card.kind === 'property') { send({ type: 'property', cardId: id, color: d.color }); setTargeting(null); return; }
    if (card.kind === 'rent') {
      if (d.type === 'set') { setTargeting(beginRentFor(id, d.color, view, send)); return; }
      const t = beginPlay(id, view, send); // dropped on a player: they pay, and only the colour is open
      setTargeting(t?.kind === 'rentPlayer' ? pickTarget(t, d, view, send) : t && { ...t, targetId: d.pid });
      return;
    }
    const t = beginPlay(id, view, send);
    setTargeting(t && t.kind !== 'blocked' ? pickTarget(t, d, view, send) : t);
  }
  function bankCard(id) {
    setArmedId(null);
    if (cardById(id).kind === 'money') { send({ type: 'bank', cardId: id }); setTargeting(null); } else setTargeting(beginBank(id));
  }

  // End turn asks twice, so a stray tap never throws away the rest of your turn.
  // Any interaction cancels the auto-end countdown. Touching the table (but not the hand itself)
  // also disarms whichever card was waiting for its second tap.
  function onScreenPointerDown(e) {
    if (!e.target?.closest?.('.hand-dock')) setArmedId(null);
  }

  function requestEndTurn() {
    // Nothing left to play, so there is nothing to protect against: one press ends the turn.
    if ((view?.playsLeft ?? 0) <= 0) {
      clearTimeout(armRef.current);
      setEndArmed(false);
      send({ type: 'endTurn' });
      return;
    }
    if (!endArmed) {
      setEndArmed(true);
      clearTimeout(armRef.current);
      armRef.current = setTimeout(() => setEndArmed(false), 3000);
      return;
    }
    clearTimeout(armRef.current);
    setEndArmed(false);
    send({ type: 'endTurn' });
  }

  // Paying and discarding are things you must do, so their prompt stays until the server's next view
  // takes it away. A second press while that is on its way does nothing.
  function sendOnce(msg) {
    if (Date.now() - (targeting.sentAt || 0) < 1500) return;
    send(msg);
    setTargeting({ ...targeting, sentAt: Date.now() });
  }

  function confirmBar() {
    if (targeting?.kind === 'bankConfirm') {
      send({ type: 'bank', cardId: targeting.cardId });
      setTargeting(null);
    } else if (targeting?.kind === 'rentConfirm') {
      send({ type: 'rent', cardId: targeting.cardId, color: targeting.color, targetId: targeting.targetId, doubleIds: targeting.doubleIds });
      setTargeting(null);
    } else if (targeting?.kind === 'discard') {
      sendOnce({ type: 'discard', cardIds: targeting.selected });
    } else if (targeting?.kind === 'pay') {
      sendOnce({ type: 'respond', action: 'pay', cardIds: targeting.selected });
    }
  }

  function toggleDouble() {
    if (targeting?.kind !== 'rentConfirm') return;
    const on = targeting.doubleIds.length > 0;
    setTargeting({ ...targeting, doubleIds: on ? [] : [targeting.doubles[0]] });
  }

  function onJSN() {
    send({ type: 'respond', action: 'jsn', cardId: haveJSN, targetId: resp.isTarget ? undefined : resp.targetId });
    setTargeting(null);
  }
  function onAccept() {
    send({ type: 'respond', action: 'accept', targetId: resp.isTarget ? undefined : resp.targetId });
    setTargeting(null);
  }

  async function leave() {
    toggleMenu(false);
    const last = view.players.length === 2;
    if (await ask('Leave this game?', { body: last ? 'The other player wins, and you cannot rejoin.' : 'Your cards go back into the pile and the others play on. You cannot rejoin.', yes: 'Leave' })) leaveRoom();
  }
  async function endGame() {
    toggleMenu(false);
    if (await ask('End this game?', { body: 'Everyone goes back to the waiting room.', yes: 'End it' })) send({ type: 'endGame' });
  }

  // When it is yours to answer, the prompt above your hand already says so.
  const pendingText = view.pending && !resp ? statusFor(view) : null;
  const stencilIds = [...new Set([...eventCardIds(view), ...handIds])];
  const stencils = (
    <div id="flight-stencils" aria-hidden="true">
      {stencilIds.map((id) => <FlatCard key={id} id={id} />)}
      <div data-stencil-back><CardBack /></div>
    </div>
  );

  const tools = (
    <div className="ab-tools">
      <button className="btn ghost icon" title="Sort your hand" aria-label="Sort your hand" disabled={handIds.length < 2 || targeting?.kind === 'pay'} onClick={() => { setHandOrder(sortHand(handIds)); sound('draw'); }}><Icon name="sort" size={19} /></button>
      <div className="menu-wrap">
        <button className="btn ghost icon" title="Settings" aria-label="Settings" onClick={() => toggleMenu()}><Icon name="settings" size={19} /></button>
        <AnimatePresence>
          {menuOpen && (
            <motion.div className="menu-pop" initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }}>
              <div className="section-label">Sound</div>
              <SoundSwitch />
              <div className="section-label" style={{ marginTop: 10 }}>Table</div>
              <div className="theme-grid">
                {Object.entries(tableThemes()).map(([key, t]) => (
                  <button
                    key={key}
                    className={`theme-swatch${tableTheme === key ? ' on' : ''}`}
                    style={{ background: t.swatch }}
                    title={t.name}
                    onClick={() => setTableTheme(key)}
                  />
                ))}
              </div>
              <div className="section-label" style={{ marginTop: 10 }}>Table shape</div>
              <div className="seg">
                <button className={tableShape === 'auto' ? 'on' : ''} onClick={() => setTableShape('auto')}>Auto</button>
                <button className={tableShape === 'wide' ? 'on' : ''} onClick={() => setTableShape('wide')}>Wide</button>
                <button className={tableShape === 'round' ? 'on' : ''} onClick={() => setTableShape('round')}>Round</button>
              </div>
              <div className="section-label wide-only" style={{ marginTop: 10 }}>Camera</div>
              <div className="seg wide-only">
                <button className={camera === 'iso' ? 'on' : ''} onClick={() => setCamera('iso')}>Flat angle</button>
                <button className={camera === 'persp' ? 'on' : ''} onClick={() => setCamera('persp')}>Perspective</button>
              </div>
              <div className="section-label wide-only" style={{ marginTop: 10 }}>Opponent cards</div>
              <div className="seg wide-only">
                <button className={seatStyle === 'float' ? 'on' : ''} onClick={() => setSeatStyle('float')}>Floating</button>
                <button className={seatStyle === 'flat' ? 'on' : ''} onClick={() => setSeatStyle('flat')}>Flat on table</button>
              </div>
              <div className="menu-game">
                <button className="btn ghost small" onClick={() => showHelp(true)}>How to play</button>
                <button className="btn ghost small" onClick={leave}>Leave game</button>
                {myPid === hostId && <button className="btn danger small" onClick={endGame}>End game for everyone</button>}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );

  // Hand first, then the action bar right at the bottom edge: table, hand, controls.
  const bottom = (
    <div className="hand-dock" data-anchor={`hand-${view.you}`}>
      {targeting?.kind === 'pay' ? (
        <PayTray
          me={me}
          amount={payAmount}
          selected={paySelected}
          onToggle={togglePay}
        />
      ) : (
        <Hand
          ids={orderedHand}
          playable={myTurn && !view.pending && playsLeft > 0 && !targeting}
          armedId={armedId}
          selected={targeting?.kind === 'discard' ? targeting.selected : []}
          onTap={handleHandTap}
          onReorder={setHandOrder}
          sendingIds={sent?.cards}
          awayId={picking ? targeting.cardId : null}
          describe={(id, el) => (canPlay ? dropWords(id, el && dropInfo(el, view), view) : null)}
          findDrop={(id, x, y) => (canPlay ? dropAt(id, x, y, view) : null)}
          onDropOnTable={handleDrop}
          onDragStart={setDraggingId}
          onDragEnd={() => setDraggingId(null)}
          onView={setViewCardId}
        />
      )}
      <ActionBar
        view={view}
        targeting={targeting}
        onCancel={() => setTargeting(null)}
        onConfirm={confirmBar}
        onToggleDouble={toggleDouble}
        resp={targeting?.kind === 'pay' ? resp : (targeting ? null : resp)}
        haveJSN={haveJSN}
        onJSN={onJSN}
        onAccept={onAccept}
        payTotal={payTotal}
        payValid={payValid}
        myTurn={myTurn}
        canEndTurn={canEndTurn}
        autoEnd={autoEnd}
        onEndTurn={requestEndTurn}
        endArmed={endArmed}
        playsLeft={playsLeft}
        armed={armedId ? cardById(armedId) : null}
        onBank={bankCard}
        onCancelArm={() => setArmedId(null)}
        tools={tools}
        sending={!!sent}
        icons={icons}
      />
    </div>
  );

  const overlays = (
    <>
      <CardViewer id={viewCardId} onClose={() => setViewCardId(null)} />
      <Reactions view={view} />
      {stencils}
    </>
  );

  return (
    <div className={`screen game-screen mode-3d${dealing ? ' dealing' : ''}`} onPointerDownCapture={onScreenPointerDown}>
      <div className="table-wrap">
        <AwayBar view={view} />
        <AnimatePresence>{picking && <ColorPicker key={targeting.cardId} targeting={targeting} view={view} onPick={handleColor} />}</AnimatePresence>
        <Table3D
          view={view}
          connectedMap={connectedMap}
          icons={icons}
          theme={tableTheme}
          seatStyle={seatStyle}
          tableShape={tableShape}
          camera={camera}
          targeting={targeting}
          dragCard={draggingId ? cardById(draggingId) : null}
          onTarget={handleTarget}
          valid={valid}
          refuses={refuses}
          onView={setViewCardId}
          pendingText={pendingText}
        />
      </div>
      {bottom}
      {overlays}
    </div>
  );
}
