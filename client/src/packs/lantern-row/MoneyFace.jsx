import { W, H, DEEP, GLOW, PAPER } from '../../cards/cardArt.js';
import { Face, Lantern, Ripples } from './parts.jsx';

const SKY = { 1: '#4d6a7c', 2: '#5c7a5a', 3: '#8a6a3c', 4: '#7a4a5e', 5: '#5a4a86', 10: '#a8562c' };
const ROWS = { 1: [1], 2: [2], 3: [1, 2], 4: [2, 2], 5: [2, 3], 10: [3, 4, 3] };

// Count the floating lanterns: a card worth four shows four of them.
export default function MoneyFace({ card }) {
  const rows = ROWS[card.value];
  const size = card.value === 10 ? 0.72 : 1;
  const dy = 58 * size;
  return (
    <Face sky={SKY[card.value]}>
      <rect y="190" width={W} height={H - 190} fill={DEEP} />
      <Ripples y={198} fill={GLOW} />
      {rows.flatMap((n, r) => Array.from({ length: n }, (_, i) => (
        <g key={`${r}-${i}`} transform={`translate(${108 + (i - (n - 1) / 2) * 50 * size} ${122 + (r - (rows.length - 1) / 2) * dy}) scale(${size})`}>
          <path d="M-13 -20 H13 Q22 0 11 20 H-11 Q-22 0 -13 -20 Z" fill={GLOW} />
          <path d="M-13 -20 H13 L9 -26 H-9 Z M-11 20 H11 L7 25 H-7 Z" fill={DEEP} />
          <path className={`m-flicker m-d${(r + i) % 4}`} d="M0 13 Q-7 5 0 -8 Q7 5 0 13 Z" fill="#e58a3c" />
        </g>
      )))}
      <text x={W / 2} y="256" textAnchor="middle" fill={PAPER} fontWeight="800" fontSize="46">
        {card.value}<tspan fontSize="16" dx="6">{card.value === 1 ? 'glim' : 'glims'}</tspan>
      </text>
      <Lantern value={card.value} />
    </Face>
  );
}
