import { useAppStore } from '../store/useAppStore.js';
import Avatar from './Avatar.jsx';
import Icon from './Icon.jsx';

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

// Your picture and your name. Names are letters and digits only; the server checks that too.
export default function NameField() {
  const name = useAppStore((s) => s.name);
  const icon = useAppStore((s) => s.icon);
  const setName = useAppStore((s) => s.setName);
  function surprise() {
    const pool = SUGGESTIONS.filter((n) => n !== name);
    setName(pool[Math.floor(Math.random() * pool.length)]);
  }
  return (
    <div className="name-field">
      <Avatar icon={icon} size={56} />
      <input
        id="name-input"
        type="text"
        maxLength={16}
        placeholder="Your name"
        aria-label="Your name"
        autoComplete="off"
        spellCheck={false}
        value={name}
        onChange={(e) => setName(e.target.value)}
      />
      <button type="button" className="btn ghost icon" onClick={surprise} title="Random name" aria-label="Random name"><Icon name="dice" size={20} /></button>
    </div>
  );
}
