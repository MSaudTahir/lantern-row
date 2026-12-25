import { useEffect } from 'react';
import { motion } from 'framer-motion';
import { buildDeck } from '@shared/cards.js';
import { ACTION_NAMES, cardById, money } from '../packs/active.js';
import CardFace from '../cards/CardFace.jsx';
import Icon from '../ui/Icon.jsx';

const DECK = buildDeck();
const pick = (test) => cardById(DECK.find((id) => test(cardById(id))));

// The whole game on one page, with cards from the deck in use.
export default function HowTo({ rules, onClose }) {
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const sets = rules?.setsToWin || 3;
  const steps = [
    [pick((c) => c.kind === 'property' && !c.wild && c.colors[0] === 'red'), `Finish ${sets} sets`, `Lay property cards in front of you. A set is finished when it has every card of its colour. First to ${sets} wins${rules?.cashRequired ? `, with ${money(rules.cashRequired)} in the bank` : ''}.`],
    [pick((c) => c.action === 'passGo'), 'Draw 2, play up to 3', 'Your turn starts with two new cards, or five if your hand is empty. End your turn with seven cards or fewer.'],
    [pick((c) => c.kind === 'money' && c.value === 5), 'Bank what you can spare', 'Money goes in your bank. So can actions and rent, but from then on they are only money.'],
    [pick((c) => c.kind === 'rent' && c.colors !== 'any'), 'Charge rent', 'Pick one of your sets on the card. The fuller the set, the higher the rent. Nobody gives change, and property counts as money when the bank runs out.'],
    [pick((c) => c.action === 'justSayNo'), 'Refuse', `${ACTION_NAMES.justSayNo} stops any card played on you, at any time. It costs no play.`],
  ];
  return (
    <motion.div className="howto" role="dialog" aria-modal="true" aria-label="How to play" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.16 }} onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <motion.div className="howto-sheet" initial={{ y: 24 }} animate={{ y: 0 }} exit={{ y: 12 }} transition={{ duration: 0.24, ease: [0.2, 0.8, 0.3, 1] }}>
        <header><h2>How to play</h2><button className="btn ghost icon" onClick={onClose} aria-label="Close"><Icon name="close" size={16} /></button></header>
        <ol className="scroll-y">
          {steps.map(([card, title, text]) => (
            <li key={title}><span className="howto-card"><CardFace card={card} /></span><div><strong>{title}</strong><p>{text}</p></div></li>
          ))}
          <li className="howto-hands"><p>Tap a card twice to play it, or drag it to where it should go. Hold a card to see it up close.</p></li>
        </ol>
      </motion.div>
    </motion.div>
  );
}
