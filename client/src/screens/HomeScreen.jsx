import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useAppStore } from '../store/useAppStore.js';
import { send } from '../net/connection.js';
import CardCase from '../cards/CardCase.jsx';
import CardViewer from '../cards/CardViewer.jsx';
import Icon from '../ui/Icon.jsx';

// Short, punchy table names — the dice button picks one, and never the one already in the box.
const SUGGESTIONS = [
  'Ace', 'Bolt', 'Cash', 'Duke', 'Echo', 'Fox', 'Gem', 'Hawk', 'Iris', 'Jet', 'Koi', 'Lux',
  'Maze', 'Nova', 'Onyx', 'Pike', 'Quill', 'Rook', 'Sage', 'Tide', 'Umber', 'Vega', 'Wren', 'Xen',
  'Yarrow', 'Zephyr', 'Blitz', 'Comet', 'Dime', 'Ember', 'Flint', 'Grit', 'Halo', 'Indigo', 'Jinx',
  'Kite', 'Lark', 'Mint', 'Nickel', 'Opal', 'Penny', 'Quartz', 'Rusty', 'Slate', 'Topaz', 'Vault',
  'Whisk', 'Zinc', 'Baron', 'Cinder', 'Drift', 'Fable', 'Gale', 'Hustle', 'Ivory', 'Jade', 'Knack',
  'Ledger', 'Mogul', 'Noble', 'Orbit', 'Pepper', 'Ruby', 'Sable', 'Tycoon', 'Vixen', 'Wager',
  'Amber', 'Bishop', 'Clover', 'Dapper', 'Fortune', 'Gilt', 'Harbor', 'Ingot', 'Juno', 'Keystone',
  'Lucky', 'Marble', 'Nugget', 'Oxford', 'Parlour', 'Regent', 'Sterling', 'Token', 'Wrench',
];

export default function HomeScreen() {
  const roomList = useAppStore((s) => s.roomList);
  const connected = useAppStore((s) => s.connected);
  const [name, setName] = useState(() => localStorage.getItem('md-name') || '');
  const [code, setCode] = useState('');
  const [isPublic, setIsPublic] = useState(true);
  const [caseOpen, setCaseOpen] = useState(false);
  const viewCardId = useAppStore((s) => s.viewCardId);
  const setViewCardId = useAppStore((s) => s.setViewCardId);

  const ready = !!name.trim();

  function remember() { localStorage.setItem('md-name', name.trim()); }
  function host() { if (!ready) return; remember(); send({ type: 'hostGame', name: name.trim(), isPublic }); }
  function joinCode() { if (!ready || !code.trim()) return; remember(); send({ type: 'joinRoom', roomId: code.trim().toUpperCase(), name: name.trim() }); }
  function joinRoom(roomId) { if (!ready) return; remember(); send({ type: 'joinRoom', roomId, name: name.trim() }); }
  function surprise() {
    const pool = SUGGESTIONS.filter((n) => n !== name);
    setName(pool[Math.floor(Math.random() * pool.length)]);
  }

  return (
    <div className="screen home-screen">
      <div className="home-bg" aria-hidden="true">
        {Array.from({ length: 7 }, (_, i) => (
          <motion.span
            key={i}
            className="home-bg-card"
            style={{ left: `${6 + i * 14}%`, top: `${8 + (i % 3) * 26}%` }}
            animate={{ y: [0, -16, 0], rotate: [-8 + i * 3, 4 + i * 3, -8 + i * 3] }}
            transition={{ duration: 7 + i, repeat: Infinity, ease: 'easeInOut', delay: i * 0.4 }}
          />
        ))}
      </div>

      <div className="home-body scroll-y">
        <div className="home-hero">
          <motion.h1
            className="home-title"
            initial={{ opacity: 0, y: -14, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ type: 'spring', stiffness: 200, damping: 18 }}
          >
            <span className="ht-mono">LANTERN</span>
            <span className="ht-deal">ROW</span>
          </motion.h1>
          <p className="home-subtitle">Light up three districts to win. 2–8 players, any device.</p>
          <div className={`conn-pill${connected ? ' on' : ''}`}>
            <span className="conn-dot" />{connected ? 'Connected' : 'Connecting…'}
          </div>
        </div>

        <motion.div className="glass home-card" initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 }}>
          <label className="section-label" htmlFor="name-input">Your name</label>
          <div className="name-row">
            <input
              id="name-input"
              className="field"
              type="text"
              maxLength={16}
              placeholder="e.g. Sam"
              value={name}
              onChange={(e) => setName(e.target.value.replace(/[^A-Za-z0-9]/g, '').slice(0, 16))}
              onKeyDown={(e) => { if (e.key === 'Enter') host(); }}
            />
            <button className="btn ghost icon" onClick={surprise} title="Random name" aria-label="Random name"><Icon name="dice" size={20} /></button>
          </div>

          <div className="section-label" style={{ marginTop: 14 }}>New game</div>
          <div className="seg vis-seg">
            <button className={isPublic ? 'on' : ''} onClick={() => setIsPublic(true)}><Icon name="globe" size={15} /> Public</button>
            <button className={!isPublic ? 'on' : ''} onClick={() => setIsPublic(false)}><Icon name="lock" size={15} /> Private</button>
          </div>
          <p className="hint tight">{isPublic ? 'Anyone on this server sees it in the list below.' : 'Hidden from the list — share the room code to invite.'}</p>
          <button className="btn block big" onClick={host} disabled={!ready}>Host New Game</button>

          <div className="home-divider"><span>or join one</span></div>
          <div className="join-row">
            <input
              id="code-input"
              className="field code"
              type="text"
              maxLength={4}
              placeholder="CODE"
              aria-label="Room code"
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              onKeyDown={(e) => { if (e.key === 'Enter') joinCode(); }}
            />
            <button className="btn secondary" onClick={joinCode} disabled={!ready || !code.trim()}>Join</button>
          </div>
        </motion.div>

        <motion.div className="glass home-card" initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.12 }}>
          <div className="room-head">
            <div className="section-label">Open games</div>
            <span className="room-count">{roomList.length}</span>
          </div>
          <AnimatePresence mode="wait">
            {roomList.length === 0 ? (
              <motion.p key="empty" className="hint" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                Nothing running right now — host one and share the code.
              </motion.p>
            ) : (
              <motion.div key="list" className="room-rows">
                <AnimatePresence>
                  {roomList.map((r) => (
                    <motion.div key={r.roomId} className="room-row" layout initial={{ opacity: 0, x: -12 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 12 }}>
                      <div className="room-row-name">
                        <strong>{r.hostName}'s game</strong>
                        <span className="room-sub">
                          <span className="seat-pips">
                            {Array.from({ length: 8 }, (_, i) => <i key={i} className={i < r.playerCount ? 'on' : ''} />)}
                          </span>
                          {r.playerCount}/8 · <code>{r.roomId}</code>
                        </span>
                      </div>
                      <button className="btn secondary small" onClick={() => joinRoom(r.roomId)} disabled={!ready}>Join</button>
                    </motion.div>
                  ))}
                </AnimatePresence>
              </motion.div>
            )}
          </AnimatePresence>
          {!ready && <p className="hint tight">Enter a name first to join.</p>}
        </motion.div>

        <motion.button
          className="btn secondary block case-open"
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.18 }}
          onClick={() => setCaseOpen(true)}
        >
          <Icon name="cards" size={17} /> Card case — every card in the deck
        </motion.button>
      </div>
      {caseOpen && <CardCase onClose={() => setCaseOpen(false)} />}
      <CardViewer id={viewCardId} onClose={() => setViewCardId(null)} />
    </div>
  );
}
