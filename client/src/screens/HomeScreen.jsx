import { useState, useSyncExternalStore } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useAppStore } from '../store/useAppStore.js';
import { clearHistory, toggleFave } from '../store/profile.js';
import { send } from '../net/connection.js';
import CardCase from '../cards/CardCase.jsx';
import CardFace from '../cards/CardFace.jsx';
import CardViewer from '../cards/CardViewer.jsx';
import InstallCard from '../ui/InstallCard.jsx';
import Icon from '../ui/Icon.jsx';
import PackPicker from '../packs/PackPicker.jsx';
import { cardById } from '../packs/active.js';
import { buildDeck, MAX_PLAYERS } from '@shared/cards.js';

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

// Shown until you choose your own. Card ids mean the same card in every pack.
const deck = buildDeck();
const firstCard = (test) => deck.find((id) => test(cardById(id)));
const STARTER_FAVES = [
  firstCard((c) => c.action === 'slyDeal'),
  deck.findLast((id) => { const c = cardById(id); return !c.wild && c.colors?.[0] === 'darkblue'; }),
  firstCard((c) => c.action === 'birthday'),
];

function greeting(hour = new Date().getHours()) {
  if (hour < 5) return 'Still up';
  if (hour < 12) return 'Good morning';
  return hour < 18 ? 'Good afternoon' : 'Good evening';
}

function when(at) {
  const day = (t) => new Date(t).setHours(0, 0, 0, 0);
  const days = Math.round((day(at) - day(Date.now())) / 86400000);
  return new Intl.RelativeTimeFormat('en', { numeric: 'auto' }).format(days, 'day');
}

const list = (names) => new Intl.ListFormat('en').format(names);

function lastGame({ won, winner, others, at }) {
  if (won) return `You beat ${list(others)} ${when(at)}.`;
  return `${winner} won your last game, ${when(at)}. Time for a rematch?`;
}

function useOnline() {
  return useSyncExternalStore((fn) => {
    window.addEventListener('online', fn);
    window.addEventListener('offline', fn);
    return () => { window.removeEventListener('online', fn); window.removeEventListener('offline', fn); };
  }, () => navigator.onLine);
}

export default function HomeScreen() {
  const roomList = useAppStore((s) => s.roomList);
  const connected = useAppStore((s) => s.connected);
  const [name, setName] = useState(() => localStorage.getItem('md-name') || '');
  const [code, setCode] = useState('');
  const [isPublic, setIsPublic] = useState(true);
  const [caseMode, setCaseMode] = useState(null); // null | 'browse' | 'pick'
  const viewCardId = useAppStore((s) => s.viewCardId);
  const setViewCardId = useAppStore((s) => s.setViewCardId);
  const packId = useAppStore((s) => s.packId);
  const choosePack = useAppStore((s) => s.choosePack);
  const profile = useAppStore((s) => s.profile);
  const updateProfile = useAppStore((s) => s.updateProfile);

  const online = useOnline();
  const named = !!name.trim();
  const ready = named && connected;
  const hostLabel = !named ? 'Add your name to play' : connected ? 'Host a game' : online ? 'Connecting…' : 'You are offline';
  const faves = profile.faves || STARTER_FAVES;
  const people = Object.entries(profile.people).sort((a, b) => b[1].at - a[1].at).slice(0, 5);

  function changeName(value) {
    const clean = value.replace(/[^A-Za-z0-9]/g, '').slice(0, 16);
    setName(clean);
    localStorage.setItem('md-name', clean);
  }
  function host() { if (ready) send({ type: 'hostGame', name, isPublic, pack: packId }); }
  function joinRoom(roomId) { if (ready && roomId) send({ type: 'joinRoom', roomId, name }); }
  function surprise() {
    const pool = SUGGESTIONS.filter((n) => n !== name);
    changeName(pool[Math.floor(Math.random() * pool.length)]);
  }
  function forget() {
    if (confirm('Forget your games and the people you played with? Your cards stay.')) updateProfile(clearHistory);
  }

  return (
    <div className="screen home-screen">
      <div className="home-scroll scroll-y">
        <header className="home-top">
          <h1 className="home-mark"><span>Lantern</span> Row</h1>
          <span className={`conn-pill${connected ? ' on' : ''}`}><span className="conn-dot" />{connected ? 'Connected' : online ? 'Connecting…' : 'Offline'}</span>
        </header>

        <motion.section className="home-me" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }}>
          <label className="home-greet" htmlFor="name-input">{named ? `${greeting()},` : 'Welcome. What should we call you?'}</label>
          <div className="home-name">
            <input
              id="name-input"
              type="text"
              maxLength={16}
              placeholder="Your name"
              autoComplete="off"
              spellCheck={false}
              value={name}
              onChange={(e) => changeName(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }}
            />
            <button className="btn ghost icon" onClick={surprise} title="Random name" aria-label="Random name"><Icon name="dice" size={20} /></button>
          </div>
          <p className="home-line">{profile.last ? lastGame(profile.last) : `Finish three sets before anyone else does. 2–${MAX_PLAYERS} players, any device.`}</p>

          <div className="home-faves">
            {faves.map((id, i) => (
              <button key={id} className="home-fave" style={{ '--turn': `${(i - (faves.length - 1) / 2) * 9}deg`, '--drop': `${Math.abs(i - (faves.length - 1) / 2) * 12}px` }} onClick={() => setViewCardId(id)} title={cardById(id).name}>
                <span className="card"><CardFace card={cardById(id)} /></span>
              </button>
            ))}
          </div>
          <div className="home-links">
            <button className="btn ghost small" onClick={() => setCaseMode('pick')}>{faves.length ? 'Change my cards' : 'Pick my cards'}</button>
            <button className="btn ghost small" onClick={() => setCaseMode('browse')}>See every card</button>
          </div>
        </motion.section>

        <div className="home-side">
          <motion.section className="glass home-panel" initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.06 }}>
            <h2>Start a game</h2>
            <PackPicker value={packId} onPick={choosePack} />
            <div className="seg vis-seg">
              <button className={isPublic ? 'on' : ''} aria-pressed={isPublic} onClick={() => setIsPublic(true)}><Icon name="globe" size={15} /> Public</button>
              <button className={!isPublic ? 'on' : ''} aria-pressed={!isPublic} onClick={() => setIsPublic(false)}><Icon name="lock" size={15} /> Private</button>
            </div>
            <p className="hint tight">{isPublic ? 'Anyone on this server can see it and join.' : 'Hidden from the list. Share the room code to invite people.'}</p>
            <button className="btn block big" onClick={host} disabled={!ready}>{hostLabel}</button>
          </motion.section>

          <motion.section className="glass home-panel" initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.12 }}>
            <h2>Join a game</h2>
            <div className="join-row">
              <input
                id="code-input"
                className="field code"
                type="text"
                maxLength={4}
                placeholder="CODE"
                aria-label="Room code"
                autoComplete="off"
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
                onKeyDown={(e) => { if (e.key === 'Enter') joinRoom(code.trim()); }}
              />
              <button className="btn secondary" onClick={() => joinRoom(code.trim())} disabled={!ready || !code.trim()}>Join</button>
            </div>
          <AnimatePresence mode="wait">
            {roomList.length === 0 ? (
              <motion.p key="empty" className="hint" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                No open games right now.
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
                          {r.playerCount}/{MAX_PLAYERS} · <code>{r.roomId}</code>
                        </span>
                      </div>
                      <button className="btn secondary small" onClick={() => joinRoom(r.roomId)} disabled={!ready}>Join</button>
                    </motion.div>
                  ))}
                </AnimatePresence>
              </motion.div>
            )}
          </AnimatePresence>
          </motion.section>

          <InstallCard />

          {profile.games > 0 && (
            <motion.section className="glass home-panel" initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.18 }}>
              <h2>Your story so far</h2>
              <dl className="home-stats">
                <div><dt>{profile.games === 1 ? 'Game' : 'Games'}</dt><dd>{profile.games}</dd></div>
                <div><dt>{profile.wins === 1 ? 'Win' : 'Wins'}</dt><dd>{profile.wins}</dd></div>
                <div><dt>Win streak</dt><dd>{profile.streak}</dd></div>
              </dl>
              <div className="home-people">
                {people.map(([who, p]) => <span key={who}><b>{who}</b> {p.games} {p.games === 1 ? 'game' : 'games'}</span>)}
              </div>
              <p className="hint tight">Kept in this browser only. <button className="text-btn" onClick={forget}>Forget it</button></p>
            </motion.section>
          )}
        </div>
      </div>
      {caseMode && (
        <CardCase
          onClose={() => setCaseMode(null)}
          faves={caseMode === 'pick' ? faves : undefined}
          onFave={caseMode === 'pick' ? (id) => updateProfile((p) => ({ ...p, faves: toggleFave(p.faves || STARTER_FAVES, id) })) : undefined}
        />
      )}
      <CardViewer id={viewCardId} onClose={() => setViewCardId(null)} />
    </div>
  );
}
