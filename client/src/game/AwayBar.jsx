import { useEffect, useState } from 'react';
import { useAppStore, waitingOn } from '../store/useAppStore.js';
import { send } from '../net/connection.js';
import Spinner from '../ui/Spinner.jsx';
import { awaited, DOZE_AFTER, NUDGE_AFTER, SKIP_AFTER } from '@shared/turn.js';
import { ask } from '../ui/ask.js';

const WAIT = 60; // seconds, the same as AWAY_MS in server/hub.js, which has the last word

// Says so when the line is down, yours or someone the table is waiting for, and after a minute
// lets the others carry on. Someone who is here but not playing can be nudged, then skipped.
export default function AwayBar({ view }) {
  const connected = useAppStore((s) => s.connected);
  const awaySince = useAppStore((s) => s.awaySince);
  const sent = useAppStore(waitingOn);
  const [slow, setSlow] = useState(false);
  const [, tick] = useState(0);
  const idle = useAppStore((s) => s.idle);
  const others = view.phase === 'playing' ? awaited(view).filter((pid) => pid !== view.you) : [];
  const slowOne = others.find((pid) => pid === idle?.nudged?.pid) || others[0];
  const gone = view.phase === 'playing' && awaited(view).find((pid) => pid !== view.you && awaySince[pid]);
  useEffect(() => {
    if (!gone && !slowOne) return undefined;
    const t = setInterval(() => tick((n) => n + 1), 1000);
    return () => clearInterval(t);
  }, [gone, slowOne]);

  // The ring round your picture shows a move on its way; one that takes long gets words as well.
  useEffect(() => {
    setSlow(false);
    if (!sent) return undefined;
    const t = setTimeout(() => setSlow(true), 1500);
    return () => clearTimeout(t);
  }, [sent]);

  if (!connected) return <div className="away-bar" role="status"><Spinner /><span>{navigator.onLine ? 'Connection lost. Reconnecting…' : 'You are offline. Waiting for a connection…'}</span></div>;
  if (sent && slow) return <div className="away-bar" role="status"><Spinner /><span>Slow connection. Sending your move…</span></div>;
  const nameOf = (pid) => view.players.find((p) => p.id === pid)?.name;
  if (idle?.nudged?.pid === view.you) return <div className="away-bar calling" role="alert"><span><b>{nameOf(idle.nudged.by) || 'Someone'}</b> is waiting for you</span></div>;
  if (!gone) return slowOne && idle ? <SlowBar pid={slowOne} name={nameOf(slowOne)} idle={idle} view={view} /> : null;
  const name = nameOf(gone);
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

function SlowBar({ pid, name, idle, view }) {
  const now = Date.now();
  const dozing = idle.dozing.includes(pid);
  const nudged = idle.nudged?.pid === pid;
  if (!dozing && !nudged && now - idle.since < NUDGE_AFTER) return null;
  const left = Math.ceil((dozing ? DOZE_AFTER - (now - idle.since) : nudged ? SKIP_AFTER - (now - idle.nudged.at) : 0) / 1000);
  async function skip() {
    if (await ask(`Skip ${name}?`, { body: view.pending ? 'The card played on them goes ahead, and they pay if they owe.' : 'Their turn ends. They stay in the game.', yes: 'Skip', danger: false })) send({ type: 'skip', pid });
  }
  return (
    <div className="away-bar" role="status">
      <span>{dozing ? <><b>{name}</b> is not answering</> : nudged ? <><b>{name}</b> was nudged</> : <>Waiting for <b>{name}</b></>}</span>
      {dozing || nudged
        ? <button className="btn small" disabled={left > 0} onClick={skip}>{left > 0 ? `Skip in ${left}` : 'Skip'}</button>
        : <button className="btn small" onClick={() => send({ type: 'nudge', pid })}>Nudge</button>}
    </div>
  );
}
