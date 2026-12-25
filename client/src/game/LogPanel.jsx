import { useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { seatColor } from '../table/Table3D.jsx';
import { ACTION_NAMES, money } from '../packs/active.js';
import Icon from '../ui/Icon.jsx';

const ICONS = {
  turn: 'arrowRight', money: 'coins', property: 'house', action: 'bolt', rent: 'coins', pay: 'coins',
  jsn: 'ban', accept: 'handshake', discard: 'trash', win: 'trophy', info: 'dot',
};

// Bold card names / amounts inside a log line so it reads at a glance.
function decorate(text) {
  const names = Object.entries(ACTION_NAMES).filter(([id]) => id !== 'rent').map(([, name]) => name);
  const parts = text.split(new RegExp(`(\\b${money('\\d+')}\\b|FULL SET!|${names.join('|')})`, 'g'));
  return parts.map((p, i) => (i % 2 === 1 ? <b key={i}>{p}</b> : p));
}

export default function LogPanel({ view, open, onClose }) {
  const bodyRef = useRef(null);
  useEffect(() => {
    if (open && bodyRef.current) bodyRef.current.scrollTop = bodyRef.current.scrollHeight;
  }, [open, view?.log?.length]);

  if (!view) return null;

  // Group consecutive entries by turn number.
  const groups = [];
  for (const e of view.log) {
    const last = groups[groups.length - 1];
    if (last && last.turn === e.turn) last.entries.push(e);
    else groups.push({ turn: e.turn, pid: e.kind === 'turn' ? e.pid : (last?.pid ?? e.pid), entries: [e] });
  }
  for (const g of groups) {
    const turnEntry = g.entries.find((e) => e.kind === 'turn');
    if (turnEntry) g.pid = turnEntry.pid;
  }

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="log-drawer"
          initial={{ opacity: 0, x: 30 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: 30 }}
          transition={{ type: 'spring', stiffness: 380, damping: 34 }}
        >
          <div className="log-head">
            <h3>Game log</h3>
            <button className="btn ghost small" onClick={onClose}>Close</button>
          </div>
          <div className="log-body" ref={bodyRef}>
            {groups.map((g, gi) => {
              const who = view.players.find((p) => p.id === g.pid);
              const color = g.pid ? seatColor(view, g.pid) : '#888';
              return (
                <div className="log-turn" key={gi} style={{ '--turn-color': color }}>
                  <div className="log-turn-head">
                    <span className="tn">Turn {g.turn}</span>
                    <span className="who">{who ? who.name : ''}</span>
                  </div>
                  {g.entries.map((e, i) => (
                    <div className={`log-entry kind-${e.kind}`} key={i}>
                      <span className="ico"><Icon name={ICONS[e.kind] || 'dot'} size={14} /></span>
                      <span className="txt">{decorate(e.text)}</span>
                    </div>
                  ))}
                </div>
              );
            })}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
