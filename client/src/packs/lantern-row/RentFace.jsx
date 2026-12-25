import { COLORS } from '@shared/cards.js';
import { DEEP, GLOW, PAPER, districtHex, inkOn } from '../../cards/cardArt.js';
import { Face, Lantern, Stars } from './parts.jsx';
import { Caption } from './ActionFace.jsx';

// The rent collector's boat: its sail carries the districts it will collect from.
export default function RentFace({ card }) {
  const any = card.colors === 'any';
  const keys = any ? Object.keys(COLORS) : card.colors;
  const band = 100 / keys.length;
  return (
    <Face sky={any ? '#24305a' : '#33476e'}>
      <Stars points={[[64, 16], [176, 22, 1.8], [186, 70], [16, 92], [26, 124, 1.8]]} />
      <g className="m-bob" style={{ transformOrigin: '105px 160px' }}>
      <path d="M58 20 H164 V120 H58 Z" fill={DEEP} />
      {keys.map((k, i) => (
        <g key={k}>
          <rect x="61" y={23 + i * band * 0.94} width="100" height={band * 0.94} fill={districtHex(k)} />
          {!any && <text x="111" y={23 + (i + 0.5) * band * 0.94 + 6} textAnchor="middle" fontSize="16" fontWeight="800" fill={inkOn(districtHex(k))}>{COLORS[k].name}</text>}
        </g>
      ))}
      <path d="M111 118 V136" stroke={DEEP} strokeWidth="6" />
      <path d="M34 134 H176 L154 160 H56 Z" fill="#8a5a44" />
      <path d="M34 134 H176 L171 140 H40 Z" fill={GLOW} />
      </g>
      <rect y="158" width="200" height="20" fill={DEEP} />
      <path className="m-ripple" d="M12 166 h40 M84 170 h50 M154 165 h30" stroke={PAPER} strokeWidth="2" opacity="0.5" />
      <Caption title={any ? 'Rent, anywhere' : 'Rent'} text={card.desc} />
      <Lantern value={card.value} />
    </Face>
  );
}
