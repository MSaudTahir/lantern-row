import { motion, AnimatePresence } from 'framer-motion';
import { MAX_PLAYERS, PACKS } from '@shared/cards.js';
import { useAppStore } from '../store/useAppStore.js';
import { send } from '../net/connection.js';
import { money } from '../packs/active.js';
import PackPicker from '../packs/PackPicker.jsx';
import Avatar from '../ui/Avatar.jsx';
import Icon from '../ui/Icon.jsx';

const SET_OPTIONS = [2, 3, 4];
const CASH_OPTIONS = [0, 5, 10, 20];

export default function LobbyScreen() {
  const lobby = useAppStore((s) => s.lobby);
  const myPid = useAppStore((s) => s.myPid);
  const choosePack = useAppStore((s) => s.choosePack);
  const pushToast = useAppStore((s) => s.pushToast);

  if (!lobby) return null;
  const isHost = myPid === lobby.hostId;
  const others = lobby.players.filter((p) => p.id !== myPid);
  const rules = lobby.rules || { setsToWin: 3, cashRequired: 0 };


  function copyCode() {
    navigator.clipboard?.writeText(lobby.roomId).then(() => pushToast('Room code copied'), () => {});
  }

  return (
    <div className="screen lobby-screen">
      <div className="home-body scroll-y">
        <motion.div className="glass home-card" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}>
          <h1 className="gold-text" style={{ textAlign: 'center', marginBottom: 8, fontSize: 'clamp(1.2rem, 6vw, 1.8rem)' }}>Third Set: {PACKS.find((p) => p.id === lobby.pack)?.name}</h1>
          <button className="room-code-btn" onClick={copyCode} title="Copy code">
            {lobby.roomId.split('').map((ch, i) => <span key={i} className="code-tile">{ch}</span>)}
            <span className="code-copy">tap to copy</span>
          </button>
          <p className="hint" style={{ textAlign: 'center' }}>
            <Icon name={lobby.isPublic ? 'globe' : 'lock'} size={14} />{' '}
            {lobby.isPublic ? 'Public — listed for anyone on this server' : 'Private — only this code gets people in'}
          </p>

          <div className="section-label" style={{ margin: '14px 0 8px' }}>Players ({lobby.players.length}/{MAX_PLAYERS})</div>
          <div className="room-rows">
            <AnimatePresence>
              {lobby.players.map((p) => (
                <motion.div key={p.id} className={`room-row ${p.connected ? '' : 'offline'}`} layout initial={{ opacity: 0, x: -12 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 12 }}>
                  <div className="room-row-name inline">
                    <Avatar icon={p.icon} size={34} />
                    <span className={`presence-dot ${p.connected ? '' : 'offline'}`} />
                    <strong>{p.name}{p.id === myPid ? ' (you)' : ''}</strong>
                    {p.id === lobby.hostId && <span className="host-tag">HOST</span>}
                  </div>
                  {isHost && p.id !== lobby.hostId && (
                    <button className="btn secondary small" onClick={() => send({ type: 'kick', pid: p.id })}>Kick</button>
                  )}
                </motion.div>
              ))}
            </AnimatePresence>
          </div>

          <div className="section-label" style={{ margin: '16px 0 6px' }}>Cards for this table</div>
          <PackPicker value={lobby.pack} onPick={isHost ? (pack) => { choosePack(pack); send({ type: 'setPack', pack }); } : undefined} />

          <div className="section-label" style={{ margin: '16px 0 6px' }}>House rules</div>
          <div className="rules-box">
            <div className="rule-row">
              <span>Full sets to win</span>
              {isHost ? (
                <div className="seg tiny">
                  {SET_OPTIONS.map((n) => (
                    <button key={n} className={rules.setsToWin === n ? 'on' : ''} onClick={() => send({ type: 'setRules', setsToWin: n, cashRequired: rules.cashRequired })}>{n}</button>
                  ))}
                </div>
              ) : <b>{rules.setsToWin}</b>}
            </div>
            <div className="rule-row">
              <span>Bank needed to win</span>
              {isHost ? (
                <div className="seg tiny">
                  {CASH_OPTIONS.map((n) => (
                    <button key={n} className={rules.cashRequired === n ? 'on' : ''} onClick={() => send({ type: 'setRules', setsToWin: rules.setsToWin, cashRequired: n })}>{n === 0 ? 'None' : `${money(n)}`}</button>
                  ))}
                </div>
              ) : <b>{rules.cashRequired ? money(rules.cashRequired) : 'None'}</b>}
            </div>
            <p className="hint tight" style={{ margin: 0 }}>
              {rules.cashRequired
                ? `Win by completing ${rules.setsToWin} full sets while holding at least ${money(rules.cashRequired)} in your bank.`
                : `Win by completing ${rules.setsToWin} full sets.`}
            </p>
          </div>

          <p className="hint" style={{ textAlign: 'center', marginTop: 14 }}>
            {isHost
              ? (lobby.players.length < 2 ? 'Need at least 2 players to start.' : 'Everyone in? Deal them in.')
              : 'Waiting for the host to start the game…'}
          </p>

          <div className="lobby-actions">
            {isHost && (
              <button className="btn block big" disabled={lobby.players.length < 2} onClick={() => send({ type: 'start' })}>
                Start Game
              </button>
            )}
            <div className="lobby-actions-row">
              {/* Leaving hands the room to the next player, so it only makes sense with company:
                  on your own it would be the same as closing, which is the clearer word for it. */}
              {(!isHost || others.length > 0) && (
                <button
                  className="btn secondary"
                  onClick={() => {
                    if (isHost && !confirm(`Leave? ${others[0].name} becomes the host.`)) return;
                    send({ type: 'leaveRoom' });
                  }}
                >
                  {isHost ? `Leave (${others[0].name} hosts)` : 'Leave'}
                </button>
              )}
              {isHost && (
                <button className="btn danger" onClick={() => { if (confirm('Close this game for everyone?')) send({ type: 'closeRoom' }); }}>
                  Close Game
                </button>
              )}
            </div>
          </div>

        </motion.div>
      </div>
    </div>
  );
}
