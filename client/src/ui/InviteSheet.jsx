import { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { useAppStore } from '../store/useAppStore.js';
import { inviteLink, onlyHere, share } from '../net/invite.js';
import { qr } from './qr.js';
import Icon from './Icon.jsx';

function QrCode({ text }) {
  const cells = useMemo(() => qr(text), [text]);
  if (!cells) return null;
  const n = cells.length;
  const d = cells.map((row, r) => row.map((on, c) => (on ? `M${c} ${r}h1v1h-1z` : '')).join('')).join('');
  return <svg className="qr" viewBox={`-4 -4 ${n + 8} ${n + 8}`} shapeRendering="crispEdges" role="img" aria-label="QR code for this game"><path d={`M-4 -4h${n + 8}v${n + 8}h${-n - 8}z`} fill="#fff" /><path d={d} fill="#14192b" /></svg>;
}

// For a friend across the table (the QR code) or somewhere else (the link).
export default function InviteSheet({ code, onClose }) {
  const pushToast = useAppStore((s) => s.pushToast);
  const [copied, setCopied] = useState(false);
  const first = useRef(null);
  const link = inviteLink(code);
  useEffect(() => {
    const before = document.activeElement;
    first.current?.focus();
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => { window.removeEventListener('keydown', onKey); before?.focus?.(); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  async function send() {
    const how = await share(code);
    if (how === 'copied') { setCopied(true); setTimeout(() => setCopied(false), 2000); }
    if (how === 'failed') pushToast('Could not copy. Hold the link to copy it.');
  }
  return (
    <motion.div className="modal-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.16 }} onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <motion.div className="modal-sheet invite" role="dialog" aria-modal="true" aria-label="Invite friends" initial={{ y: 40 }} animate={{ y: 0 }} exit={{ y: 24 }} transition={{ duration: 0.22, ease: [0.2, 0.8, 0.3, 1] }}>
        <header><h2>Invite friends</h2><button className="btn ghost icon" onClick={onClose} aria-label="Close"><Icon name="close" size={16} /></button></header>
        <QrCode text={link} />
        <p>Scan with a phone camera, or send the link.</p>
        <output className="invite-link">{link.replace(/^https?:\/\//, '')}</output>
        {onlyHere && <p className="invite-warn">You opened the game on this computer only, so this link won’t work anywhere else. Open the game at its shared address to invite people.</p>}
        <button ref={first} className="btn block big" onClick={send}><Icon name={copied ? 'check' : 'share'} size={18} /> {copied ? 'Link copied' : 'Send link'}</button>
      </motion.div>
    </motion.div>
  );
}
