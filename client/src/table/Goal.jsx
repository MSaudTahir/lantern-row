import Icon from '../ui/Icon.jsx';
import { COLORS, money } from '../packs/active.js';
import { bankTotal } from './bank.js';

export const doneSets = (player) => player.sets.filter((s) => s.cards.length >= COLORS[s.color].size);

// How close a player is to winning: one block per set the game asks for, filled in that set's
// colour with a tick once it is finished. The last empty one glows when it is all they need.
export default function Goal({ player, rules }) {
  const { setsToWin, cashRequired } = rules;
  const done = doneSets(player).slice(0, setsToWin);
  const left = setsToWin - done.length;
  const short = Math.max(0, cashRequired - bankTotal(player.bank));
  const say = `${done.length} of ${setsToWin} sets finished${short ? `, ${money(short)} short in the bank` : ''}`;
  return (
    <span className={`goal${left === 1 ? ' close' : ''}`} role="img" aria-label={say} title={say}>
      {Array.from({ length: setsToWin }, (_, i) => (
        <i key={i} className={done[i] ? 'on' : ''} style={done[i] && { background: COLORS[done[i].color].hex }}>
          {done[i] && <Icon name="check" size={9} strokeWidth={5} />}
        </i>
      ))}
    </span>
  );
}
