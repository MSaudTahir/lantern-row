import { AnimatePresence, motion } from 'framer-motion';
import { COLORS, cardById } from '@shared/cards.js';
import { MONEY_PENDING, rentAmount } from './targeting.js';
import Icon from '../ui/Icon.jsx';

// Three pips instead of a sentence: how many plays are left reads at a glance and never changes
// the width of anything around it.
function Plays({ left, label, armed = false, idle = false, counting = false }) {
  return (
    <span className={`plays${idle ? ' idle' : ''}${armed ? ' armed' : ''}${counting ? ' counting' : ''}`}>
      <b className="plays-label">{label}</b>
      {!idle && (
        <span className="pips" title={`${left} play${left === 1 ? '' : 's'} left`} aria-label={`${left} plays left`}>
          {[0, 1, 2].map((i) => <i key={i} className={i < left ? 'on' : ''} />)}
        </span>
      )}
    </span>
  );
}

const ACTION_LABELS = { rent: 'Rent', birthday: "Street Party", debtCollector: 'Last Call', slyDeal: 'Light Fingers', forcedDeal: 'Swap Meet', dealBreaker: 'Clean Sweep' };

export default function ActionBar({
  view, targeting, onCancel, onChip, onConfirm, onToggleDouble,
  resp, haveJSN, onJSN, onAccept, payTotal, payValid,
  myTurn, canEndTurn, autoEnd, onEndTurn, playsLeft, endArmed, armedName, onCancelArm, tools,
}) {
  let body = null;
  let hint = null;   // the "what do I do now" line, shown as a tooltip above the hand

  if (targeting && targeting.kind === 'propColor') {
    const mine = new Set(view.players.find((p) => p.id === view.you).sets.map((s) => s.color));
    hint = targeting.prompt;
    body = (
      <>
        <div className="ab-chips">
          {targeting.colors.map((c) => (
            <button key={c} data-color={c} className={`chip-btn${mine.has(c) ? ' owned' : ''}`} style={{ background: COLORS[c].hex }} onClick={() => onChip(c)}>
              <span>{COLORS[c].name}</span>
            </button>
          ))}
        </div>
        <button className="btn ghost small fixed" onClick={onCancel}>Cancel</button>
      </>
    );
  } else if (targeting && targeting.kind === 'rentConfirm') {
    const amount = rentAmount(view, targeting.color, targeting.doubleIds.length);
    hint = <>Charge <b>{amount}g</b> for {COLORS[targeting.color].name}</>;
    body = (
      <>
        {targeting.doubles.length > 0 && (
          <button className={`btn small ${targeting.doubleIds.length ? '' : 'ghost'}`} onClick={onToggleDouble}>
            ×2 Rush Hour {targeting.doubleIds.length ? <Icon name="check" size={13} strokeWidth={3} /> : null}
          </button>
        )}
        <button className="btn small fixed" onClick={onConfirm}>Charge rent</button>
        <button className="btn ghost small fixed" onClick={onCancel}>Cancel</button>
      </>
    );
  } else if (targeting && targeting.kind === 'discard') {
    hint = <>Tap {targeting.need} card{targeting.need === 1 ? '' : 's'} in your hand to discard ({targeting.selected.length}/{targeting.need})</>;
    body = (
      <>
        <button className="btn small fixed" disabled={targeting.selected.length !== targeting.need} onClick={onConfirm}>Discard</button>
      </>
    );
  } else if (targeting && targeting.kind === 'pay') {
    const p = resp?.pending;
    const actor = p && view.players.find((x) => x.id === p.actor);
    const label = p ? (ACTION_LABELS[p.type] || p.type) : 'debt';
    hint = <><b>{actor?.name}</b>'s {label} — you owe <b>{targeting.amount}g</b></>;
    body = (
      <>
        {haveJSN && <button className="btn small danger" onClick={onJSN}>Not Tonight!</button>}
        <button className="btn small fixed" disabled={!payValid} onClick={onConfirm}>
          {payValid ? `Pay ${payTotal}g` : `Select ${targeting.amount}g`}
        </button>
      </>
    );
  } else if (targeting && targeting.kind === 'blocked') {
    hint = targeting.prompt;
    body = <button className="btn ghost small fixed" onClick={onCancel}>OK</button>;
  } else if (targeting) {
    hint = targeting.prompt;
    body = <button className="btn ghost small fixed" onClick={onCancel}>Cancel</button>;
  } else if (resp) {
    const p = resp.pending;
    const actor = view.players.find((x) => x.id === p.actor);
    const label = ACTION_LABELS[p.type] || p.type;
    if (!resp.isTarget) {
      const t = view.players.find((x) => x.id === resp.targetId);
      hint = <><b>{t?.name}</b> said Not Tonight!</>;
      body = (
        <>
          {haveJSN && <button className="btn small danger" onClick={onJSN}>Not Tonight back!</button>}
          <button className="btn ghost small fixed" onClick={() => onAccept()}>Back down</button>
        </>
      );
    } else if (MONEY_PENDING.has(p.type)) {
      hint = <><b>{actor?.name}</b>'s {label} — you owe <b>{p.amount}g</b></>;
      body = (
        <>
          {haveJSN && <button className="btn small danger" onClick={onJSN}>Not Tonight!</button>}
          <button className="btn small fixed" disabled={!payValid} onClick={onConfirm}>Pay {payTotal}g</button>
        </>
      );
    } else {
      hint = <><b>{actor?.name}</b> played {label} on you</>;
      body = (
        <>
          {haveJSN && <button className="btn small danger" onClick={onJSN}>Not Tonight!</button>}
          <button className="btn small fixed" onClick={() => onAccept()}>Allow it</button>
        </>
      );
    }
  } else if (myTurn && armedName) {
    hint = <>Tap <b>{armedName}</b> again to play it, or drag it onto the table</>;
    body = (
      <>
        <Plays left={playsLeft} label={armedName} armed />
        <button className="btn ghost small fixed" onClick={onCancelArm}>Cancel</button>
      </>
    );
  } else if (myTurn) {
    body = (
      <>
        <Plays left={playsLeft} label={autoEnd !== null ? `Turn ends in ${autoEnd}` : 'Your turn'} counting={autoEnd !== null} />
        <button
          className={`btn end-turn fixed${playsLeft === 0 && !endArmed ? ' urgent' : ''}${endArmed ? ' danger armed' : ''}`}
          disabled={!canEndTurn}
          onClick={onEndTurn}
        >
          {endArmed ? 'Confirm?' : 'End turn'}
        </button>
      </>
    );
  } else {
    const turnPlayer = view.players.find((p) => p.id === view.turn);
    body = <Plays left={0} label={`${turnPlayer?.name}'s turn`} idle />;
  }

  return (
    <>
      <AnimatePresence>
        {hint && (
          <motion.div
            className="hand-hint"
            key={String(targeting?.kind || resp?.sig || armedName || 'hint')}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 6 }}
            transition={{ duration: 0.16 }}
          >
            {hint}
          </motion.div>
        )}
      </AnimatePresence>
    <div className="action-dock">
      <AnimatePresence mode="wait">
        <motion.div
          className={`action-bar${targeting || resp ? ' active' : ''}`}
          key={(targeting?.kind || resp?.sig || (armedName ? 'armed' : myTurn ? 'turn' : 'wait'))}
          initial={{ y: 10, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: -8, opacity: 0 }}
          transition={{ duration: 0.16 }}
        >
          <div className="ab-body">{body}</div>
        </motion.div>
      </AnimatePresence>
      {tools}
    </div>
    </>
  );
}
