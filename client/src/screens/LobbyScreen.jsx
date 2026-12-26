import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { MAX_PLAYERS, PACKS } from '@shared/cards.js';
import { useAppStore, useWaiting } from '../store/useAppStore.js';
import { leaveRoom, send } from '../net/connection.js';
import { ask } from '../ui/ask.js';
import { money } from '../packs/active.js';
import PackPicker from '../packs/PackPicker.jsx';
import Avatar from '../ui/Avatar.jsx';
import Spinner from '../ui/Spinner.jsx';
import InviteSheet from '../ui/InviteSheet.jsx';
import Icon from '../ui/Icon.jsx';

const SET_OPTIONS = [2, 3, 4];
const CASH_OPTIONS = [0, 5, 10, 20];

export default function LobbyScreen() {
  const lobby = useAppStore((s) => s.lobby);
  const myPid = useAppStore((s) => s.myPid);
  const choosePack = useAppStore((s) => s.choosePack);
  const pushToast = useAppStore((s) => s.pushToast);

  const connected = useAppStore((s) => s.connected);
  const [inviting, setInviting] = useState(false);
  const starting = useWaiting('start');
  const leaving = useWaiting('leaveRoom', 'closeRoom');

  if (!lobby) return null;
  const isHost = myPid === lobby.hostId;
  const others = lobby.players.filter((p) => p.id !== myPid);
  const rules = lobby.rules || { setsToWin: 3, cashRequired: 0 };


  function copyCode() {
    navigator.clipboard?.writeText(lobby.roomId).then(() => pushToast('Room code copied'), () => {});
  }

  return (
    <div className="screen lobby-screen">
      <AnimatePresence>{inviting && <InviteSheet code={lobby.roomId} onClose={() => setInviting(false)} />}</AnimatePresence>
      {!connected && <div className="away-bar" role="status"><Spinner /><span>Reconnecting…</span></div>}
      <div className="lobby-body scroll-y">
        <motion.section className="glass" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}>
          <h1 className="gold-text">Third Set: {PACKS.find((p) => p.id === lobby.pack)?.name}</h1>
          <button className="room-code-btn" onClick={copyCode} title="Copy code">
            {lobby.roomId.split('').map((ch, i) => <span key={i} className="code-tile">{ch}</span>)}
            <span className="code-copy">tap to copy</span>
          </button>
          <button className="btn block invite-btn" onClick={() => setInviting(true)}><Icon name="share" size={17} /> Invite friends</button>
          <p className="lobby-open">
            <Icon name={lobby.isPublic ? 'globe' : 'lock'} size={14} />{' '}
            {lobby.isPublic ? 'Anyone can join' : 'Code only'}
          </p>

          <div className="section-label">Players ({lobby.players.length}/{MAX_PLAYERS})</div>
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

        </motion.section>
        <motion.section className="glass" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0, transition: { delay: 0.06 } }}>
          <div className="section-label">Cards for this table</div>
          <PackPicker value={lobby.pack} onPick={isHost ? async (pack) => { const here = await choosePack(pack); if (here) send({ type: 'setPack', pack }); return here; } : undefined} />

          <div className="section-label">House rules</div>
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
          </div>

        </motion.section>
      </div>
      <div className="lobby-foot">
          {isHost ? others.length === 0 && <p className="hint">You need at least 2 players.</p> : <p className="hint">Waiting for the host to start</p>}

          <div>
            {isHost && (
              <button className="btn block big" disabled={lobby.players.length < 2 || !connected || starting} onClick={() => send({ type: 'start' })}>
                {starting && <Spinner />} Start Game
              </button>
            )}
              {/* Leaving hands the room to the next player, so it only makes sense with company:
                  on your own it would be the same as closing, which is the clearer word for it. */}
              {(!isHost || others.length > 0) && (
                <button
                  className="btn secondary"
                  disabled={leaving}
                  onClick={async () => {
                    if (isHost && !(await ask('Leave this game?', { body: `${others[0].name} becomes the host.`, yes: 'Leave' }))) return;
                    leaveRoom();
                  }}
                >
                  {isHost ? `Leave (${others[0].name} hosts)` : 'Leave'}
                </button>
              )}
              {isHost && (
                <button className="btn danger" disabled={leaving || !connected} onClick={async () => { if (await ask('Close this game?', { body: 'Everyone goes back home.', yes: 'Close it' })) send({ type: 'closeRoom' }); }}>
                  Close Game
                </button>
              )}
          </div>
      </div>
    </div>
  );
}
