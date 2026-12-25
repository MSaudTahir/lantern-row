import { AnimatePresence, motion } from 'framer-motion';
import { COLORS, ACTION_NAMES, cardById, money } from '../packs/active.js';
import { MONEY_PENDING, rentAmount } from './targeting.js';
import Icon from '../ui/Icon.jsx';
import Avatar from '../ui/Avatar.jsx';
import Goal from '../table/Goal.jsx';
import { bankTotal } from '../table/bank.js';

const plural = (n) => `${n} play${n === 1 ? '' : 's'} left`;

// A player's picture inside a ring of three: one part of it goes out with every card played.
function PlayRing({ icon, left, live }) {
  return (
    <span className={`play-ring${live ? ' live' : ''}`} role="img" aria-label={live ? plural(left) : undefined} title={live ? plural(left) : undefined}>
      <svg viewBox="0 0 44 44" aria-hidden="true">
        {[0, 1, 2].map((i) => (
          <circle key={i} className={live && i < left ? 'on' : ''} cx="22" cy="22" r="20" pathLength="120" strokeDasharray="30 90" transform={`rotate(${i * 120 - 75} 22 22)`} />
        ))}
      </svg>
      <Avatar icon={icon} size="100%" />
    </span>
  );
}

// What the bar says while nothing is being asked: the state of play, then your sets and your bank.
function Status({ label, wide, note, tone = '', me, rules }) {
  const bank = bankTotal(me.bank);
  const { cashRequired } = rules;
  return (
    <span className={`status ${tone}`}>
      <b className="status-label">{wide && <span className="status-wide">{wide} </span>}{label}</b>
      {note ? <small>{note}</small> : (
        <span className="status-row">
          <Goal player={me} rules={rules} />
          <span className={`bank-chip${cashRequired && bank >= cashRequired ? ' met' : ''}`} title="In your bank">
            <Icon name="coins" size={12} />{cashRequired ? `${bank}/${money(cashRequired)}` : money(bank)}
          </span>
        </span>
      )}
    </span>
  );
}

export default function ActionBar({
  view, targeting, onCancel, onChip, onConfirm, onToggleDouble,
  resp, haveJSN, onJSN, onAccept, payTotal, payValid,
  myTurn, canEndTurn, autoEnd, onEndTurn, playsLeft, endArmed, armed, onBank, onCancelArm, tools, icons,
}) {
  const me = view.players.find((p) => p.id === view.you);
  let body = null;
  let hint = null;   // the "what do I do now" line, shown as a tooltip above the hand

  if (targeting && targeting.kind === 'propColor') {
    const mine = new Set(view.players.find((p) => p.id === view.you).sets.map((s) => s.color));
    hint = targeting.prompt;
    body = (
      <>
        <div className="ab-chips">
          {[...targeting.colors].sort((a, b) => mine.has(b) - mine.has(a)).map((c) => (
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
    hint = <>Charge <b>{money(amount)}</b> for {COLORS[targeting.color].name}</>;
    body = (
      <>
        {targeting.doubles.length > 0 && (
          <button className={`btn small double ${targeting.doubleIds.length ? '' : 'ghost'}`} aria-pressed={targeting.doubleIds.length > 0} onClick={onToggleDouble}>
            <span>×2 {ACTION_NAMES.doubleRent}</span> {targeting.doubleIds.length ? <Icon name="check" size={13} strokeWidth={3} /> : null}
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
    const label = p ? (ACTION_NAMES[p.type] || p.type) : 'debt';
    hint = <><b>{actor?.name}</b>'s {label} — you owe <b>{money(targeting.amount)}</b></>;
    body = (
      <>
        {haveJSN && <button className="btn small danger" onClick={onJSN}>{ACTION_NAMES.justSayNo}!</button>}
        <button className="btn small fixed" disabled={!payValid} onClick={onConfirm}>
          {payValid ? `Pay ${money(payTotal)}` : `Select ${money(targeting.amount)}`}
        </button>
      </>
    );
  } else if (targeting && targeting.kind === 'blocked') {
    hint = targeting.prompt;
    body = (
      <>
        <button className="btn small fixed" onClick={() => onBank(targeting.cardId)}>Bank {money(cardById(targeting.cardId).value)}</button>
        <button className="btn ghost small fixed" onClick={onCancel}>Keep it</button>
      </>
    );
  } else if (targeting) {
    hint = targeting.prompt;
    body = <button className="btn ghost small fixed" onClick={onCancel}>Cancel</button>;
  } else if (resp) {
    const p = resp.pending;
    const actor = view.players.find((x) => x.id === p.actor);
    const label = ACTION_NAMES[p.type] || p.type;
    if (!resp.isTarget) {
      const t = view.players.find((x) => x.id === resp.targetId);
      hint = <><b>{t?.name}</b> said {ACTION_NAMES.justSayNo}!</>;
      body = (
        <>
          {haveJSN && <button className="btn small danger" onClick={onJSN}>{ACTION_NAMES.justSayNo} back!</button>}
          <button className="btn ghost small fixed" onClick={() => onAccept()}>Back down</button>
        </>
      );
    } else if (MONEY_PENDING.has(p.type)) {
      hint = <><b>{actor?.name}</b>'s {label} — you owe <b>{money(p.amount)}</b></>;
      body = (
        <>
          {haveJSN && <button className="btn small danger" onClick={onJSN}>{ACTION_NAMES.justSayNo}!</button>}
          <button className="btn small fixed" disabled={!payValid} onClick={onConfirm}>Pay {money(payTotal)}</button>
        </>
      );
    } else {
      hint = <><b>{actor?.name}</b> played {label} on you</>;
      body = (
        <>
          {haveJSN && <button className="btn small danger" onClick={onJSN}>{ACTION_NAMES.justSayNo}!</button>}
          <button className="btn small fixed" onClick={() => onAccept()}>Allow it</button>
        </>
      );
    }
  } else if (myTurn && armed) {
    body = (
      <>
        <Status label={armed.name} note="Tap again to play" tone="armed" me={me} rules={view.rules} />
        {armed.kind !== 'property' && armed.kind !== 'money' && playsLeft > 0
          ? <button className="btn ghost small fixed" onClick={() => onBank(armed.id)}>Bank {money(armed.value)}</button>
          : <button className="btn ghost small fixed" onClick={onCancelArm}>Cancel</button>}
      </>
    );
  } else if (myTurn) {
    body = (
      <>
        <Status
          label={autoEnd !== null ? `Ends in ${autoEnd}` : playsLeft ? plural(playsLeft) : 'No plays left'}
          wide={autoEnd === null && 'Your turn:'}
          tone={autoEnd !== null ? 'counting' : ''}
          me={me}
          rules={view.rules}
        />
        <button
          className={`btn end-turn fixed${playsLeft === 0 && !endArmed ? ' urgent' : ''}${endArmed ? ' danger armed' : ''}${autoEnd !== null ? ' draining' : ''}`}
          disabled={!canEndTurn}
          onClick={onEndTurn}
        >
          {endArmed ? 'Confirm?' : 'End turn'}
        </button>
      </>
    );
  } else {
    const turnPlayer = view.players.find((p) => p.id === view.turn);
    body = (
      <>
        <Status label={`${turnPlayer?.name}'s turn`} tone="idle" me={me} rules={view.rules} />
        <span className="turn-of"><PlayRing icon={icons?.[view.turn]} left={view.playsLeft} live /></span>
      </>
    );
  }

  // Answers that need the whole strip on a phone: the log and settings step aside until it is settled.
  const crowded = targeting?.colors?.length > 2 || targeting?.doubles?.length > 0 || (haveJSN && !!(resp || targeting?.kind === 'pay'));

  return (
    <>
      <AnimatePresence>
        {hint && (
          <motion.div
            className="hand-hint"
            key={String(targeting?.kind || resp?.sig || armed?.name || 'hint')}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 6 }}
            transition={{ duration: 0.16 }}
          >
            {hint}
          </motion.div>
        )}
      </AnimatePresence>
    <div className={`action-dock${myTurn ? ' mine' : ''}${targeting || resp ? ' asking' : ''}${crowded ? ' crowded' : ''}`}>
      <span className="dock-me"><PlayRing icon={icons?.[view.you]} left={playsLeft} live={myTurn} /></span>
      <AnimatePresence mode="wait">
        <motion.div
          className={`action-bar${targeting || resp ? ' active' : ''}`}
          key={(targeting?.kind || resp?.sig || (armed ? 'armed' : myTurn ? 'turn' : 'wait'))}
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
