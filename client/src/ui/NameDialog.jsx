import { useEffect, useRef } from 'react';
import { motion } from 'framer-motion';
import { useAppStore } from '../store/useAppStore.js';
import Icon from './Icon.jsx';
import IconPicker from './IconPicker.jsx';
import NameField from './NameField.jsx';

// Asks who you are: on the first visit, and again if you try to play without a name.
export default function NameDialog({ then, onClose }) {
  const name = useAppStore((s) => s.name);
  const box = useRef(null);
  useEffect(() => {
    const before = document.activeElement;
    box.current.querySelector('input').focus();
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => { window.removeEventListener('keydown', onKey); before?.focus?.(); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  function done(e) {
    e.preventDefault();
    if (!name) return;
    onClose();
    then?.();
  }
  return (
    <motion.div className="name-dialog" role="dialog" aria-modal="true" aria-label="Your name" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.16 }}>
      <motion.form ref={box} onSubmit={done} initial={{ y: 24 }} animate={{ y: 0 }} exit={{ y: 12 }} transition={{ duration: 0.24, ease: [0.2, 0.8, 0.3, 1] }}>
        <button type="button" className="btn ghost icon name-close" onClick={onClose} aria-label="Not now"><Icon name="close" size={16} /></button>
        <h2>Who’s playing?</h2>
        <NameField />
        <IconPicker />
        <button className="btn block big" disabled={!name}>{name ? (then ? `Play as ${name}` : 'That’s me') : 'Type a name first'}</button>
      </motion.form>
    </motion.div>
  );
}
