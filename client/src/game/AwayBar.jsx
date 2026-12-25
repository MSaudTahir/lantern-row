import { useEffect, useState } from 'react';
import { useAppStore } from '../store/useAppStore.js';
import { send } from '../net/connection.js';
import { ask } from '../ui/ask.js';

const WAIT = 60; // seconds, the same as AWAY_MS in server/hub.js, which has the last word

// Everyone the game can't go on without right now.
function awaited(view) {
  if (!view.pending) return [view.turn];
  return Object.entries(view.pending.targets).filter(([, t]) => t.status !== 'done').map(([pid, t]) => (t.jsnCount % 2 ? view.pending.actor : pid));
}

// Says so when the line is down, yours or someone the table is waiting for, and after a minute
// lets the others carry on.
export default function AwayBar({ view }) {
  const connected = useAppStore((s) => s.connected);
  const awaySince = useAppStore((s) => s.awaySince);
  const [, tick] = useState(0);
  const gone = view.phase === 'playing' && awaited(view).find((pid) => pid !== view.you && awaySince[pid]);
  useEffect(() => {
    if (!gone) return undefined;
    const t = setInterval(() => tick((n) => n + 1), 1000);
    return () => clearInterval(t);
  }, [gone]);

  if (!connected) return <div className="away-bar" role="status"><span>Connection lost. Getting you back in…</span></div>;
  if (!gone) return null;
  const name = view.players.find((p) => p.id === gone)?.name;
  const left = Math.ceil(WAIT - (Date.now() - awaySince[gone]) / 1000);
  async function playOn() {
    const two = view.players.length === 2;
    if (await ask(`Play on without ${name}?`, { body: two ? 'You are the only one left, so you win.' : 'Their cards go back into the pile and they cannot rejoin.', yes: 'Play on' })) send({ type: 'playWithout', pid: gone });
  }
  return (
    <div className="away-bar" role="status">
      <span><b>{name}</b> lost connection</span>
      <button className="btn small" disabled={left > 0} onClick={playOn}>{left > 0 ? `Play on in ${left}` : 'Play on'}</button>
    </div>
  );
}
