import { W, H } from '../../cards/cardArt.js';
import { moneyWords } from '../active.js';
import { Traces } from './ActionFace.jsx';
import { Chip, Face, GOLD, INK, LIT, SCREEN, STEEL } from './kit.jsx';

const BG = { 1: '#4b647c', 2: '#3f7a63', 3: '#94703a', 4: '#87496a', 5: '#5a4a9c', 10: '#b0502c' };
const ROWS = { 1: [1], 2: [2], 3: [3], 4: [2, 2], 5: [2, 3], 10: [5, 5] };

// Count the batteries: a card worth four shows four of them.
export default function MoneyFace({ card }) {
  const rows = ROWS[card.value], k = rows.length === 1 ? 1.25 : card.value === 10 ? 0.8 : 0.92;
  return (
    <Face bg={BG[card.value]}>
      <Traces />
      {rows.flatMap((n, r) => Array.from({ length: n }, (_, i) => (
        <g key={`${r}${i}`} transform={`translate(${104 + (i - (n - 1) / 2) * 40 * k} ${116 + (r - (rows.length - 1) / 2) * 76 * k}) scale(${k})`}>
          <rect x="-6" y="-34" width="12" height="8" fill={STEEL} /><rect x="-15" y="-27" width="30" height="58" rx="5" fill={INK} /><rect x="-15" y="-19" width="30" height="9" fill={GOLD} />
          <path className={`m-twinkle m-d${(i + r) % 4}`} d="M3 -6 L-9 13 H-1 L-4 27 L9 7 H1 Z" fill={LIT} />
        </g>
      )))}
      <rect y="194" width={W} height={H - 194} fill={INK} /><rect y="194" width={W} height="3" fill={LIT} />
      <text x={W / 2} y="252" textAnchor="middle" fill={SCREEN} fontWeight="800" fontSize="44">{card.value}<tspan fontSize="17" dx="7">{moneyWords(card.value).split(' ')[1]}</tspan></text>
      <Chip value={card.value} />
    </Face>
  );
}
