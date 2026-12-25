import { W, H, DEEP, PAPER, GLOW, NIGHT, wrapText } from '../../cards/cardArt.js';
import { Face, Lantern, Stars, Title } from './parts.jsx';

// One picture per action, drawn around (0, 0) in roughly a 130x110 box.
const line = { fill: 'none', strokeLinecap: 'round', strokeLinejoin: 'round' };
const lamp = (x, y, c, r = 9) => <g key={`${x}${y}`} className={`m-twinkle m-d${Math.abs(x) % 4}`}><circle cx={x} cy={y} r={r} fill={c} /><rect x={x - 4} y={y - r - 3} width="8" height="4" fill={DEEP} /></g>;

const ART = {
  dealBreaker: {
    sky: '#6d3f86',
    art: (
      <>
        <g className="m-sway" style={{ transformOrigin: '42px -56px' }}>
        <path d="M42 -56 L4 8" stroke="#c98d5a" strokeWidth="7" {...line} />
        <path d="M-8 0 L16 14 L2 50 Q-34 50 -46 26 Z" fill={GLOW} />
        <path d="M-6 12 L-32 32 M2 17 L-16 44 M9 20 L0 46" stroke="#b5813a" strokeWidth="3" {...line} />
        <path d="M-10 -3 L18 14 L14 21 L-14 4 Z" fill="#c9443f" />
        </g>
        {[[-52, 2], [-60, 26], [30, 42]].map(([x, y]) => <path key={x} d={`M${x} ${y} l8 -7 8 7 v11 h-16 Z`} fill={PAPER} />)}
      </>
    ),
  },
  justSayNo: {
    sky: '#24305a',
    art: (
      <>
        <rect x="-46" y="-50" width="92" height="100" rx="4" fill={PAPER} />
        {[-40, 3].map((x) => <g key={x}><rect x={x} y="-44" width="37" height="88" fill="#3d64a8" />{[-34, -20, -6, 8, 22, 34].map((y) => <rect key={y} x={x + 5} y={y} width="27" height="6" fill="#24305a" />)}</g>)}
        <path d="M-40 26 L34 -36" stroke="#c9443f" strokeWidth="11" {...line} />
        <rect x="-54" y="48" width="108" height="9" rx="3" fill="#8a5a44" />
      </>
    ),
  },
  slyDeal: {
    sky: '#2f6a62',
    art: (
      <>
        <circle cx="26" cy="-20" r="32" fill={PAPER} />
        <path d="M-22 44 Q-26 8 -2 -4 L-6 -30 L6 -21 H18 L30 -30 L26 0 Q36 18 32 44 Z" fill={DEEP} />
        <path className="m-sway" style={{ transformOrigin: '-20px 40px' }} d="M-20 40 Q-56 40 -48 10" stroke={DEEP} strokeWidth="8" {...line} />
        <circle className="m-blink" cx="6" cy="-10" r="2.6" fill={GLOW} /><circle className="m-blink" cx="18" cy="-10" r="2.6" fill={GLOW} />
        <g stroke={GLOW} strokeWidth="4" {...line}><circle cx="-6" cy="6" r="6" /><path d="M-12 8 L-32 16 M-26 14 l2 7 M-31 16 l2 7" /></g>
        <rect x="-62" y="44" width="124" height="10" rx="3" fill="#8a5a44" />
      </>
    ),
  },
  forcedDeal: {
    sky: '#b8643a',
    art: (
      <>
        {[[-60, '#8fc7d4'], [18, '#e9c04b']].map(([x, c]) => (
          <g key={x}><path d={`M${x - 5} -12 L${x + 21} -36 L${x + 47} -12 Z`} fill={DEEP} /><rect x={x} y="-12" width="42" height="46" fill={c} /><rect x={x + 14} y="10" width="14" height="24" fill={DEEP} /></g>
        ))}
        <path className="m-ripple" d="M-36 -46 Q0 -66 34 -48 M24 -56 L35 -47 L23 -41" stroke={PAPER} strokeWidth="6" {...line} />
        <path className="m-ripple m-d3" d="M36 46 Q0 64 -34 48 M-24 57 L-35 47 L-22 42" stroke={PAPER} strokeWidth="6" {...line} />
      </>
    ),
  },
  debtCollector: {
    sky: '#8c3a3a',
    art: (
      <>
        <path d="M-50 -52 H36 M-36 -52 V-34" stroke={DEEP} strokeWidth="7" {...line} />
        <path d="M0 -52 V-38" stroke={DEEP} strokeWidth="5" {...line} />
        <g className="m-swing" style={{ transformOrigin: '0px -48px' }}>
        <path d="M-38 24 Q-26 12 -26 -10 Q-24 -38 0 -38 Q24 -38 26 -10 Q26 12 38 24 Z" fill={GLOW} />
        <rect x="-44" y="22" width="88" height="10" rx="5" fill="#b5813a" />
        <circle cx="4" cy="40" r="9" fill={DEEP} />
        </g>
        <path d="M-52 -8 Q-60 6 -54 20 M52 -8 Q60 6 54 20" stroke={PAPER} strokeWidth="4" {...line} />
      </>
    ),
  },
  birthday: {
    sky: '#a8487c',
    art: (
      <>
        <path d="M-90 -44 Q0 0 90 -44 M-90 -8 Q0 34 90 -8" stroke={DEEP} strokeWidth="3" {...line} />
        {[[-62, -22, GLOW], [-24, -11, '#8fc7d4'], [16, -10, '#e58a3c'], [58, -20, PAPER], [-46, 20, '#5b9a62'], [0, 28, GLOW], [46, 20, '#c9443f']].map(([x, y, c]) => lamp(x, y, c, 11))}
        {[-54, -30, -6, 20, 46].map((x, i) => <g key={x} fill={DEEP}><circle cx={x} cy={i % 2 ? 46 : 42} r="6" /><path d={`M${x - 9} 62 Q${x} ${i % 2 ? 46 : 42} ${x + 9} 62 Z`} /></g>)}
      </>
    ),
  },
  doubleRent: {
    sky: '#c07a2c',
    art: (
      <>
        {[[-24, -8, PAPER], [26, 12, GLOW]].map(([x, y, c]) => (
          <g key={x} transform={`translate(${x} ${y})`}><circle r="35" fill={DEEP} /><circle r="28" fill={c} /><path className="m-spin" d="M0 -17 V0 L12 8" stroke={DEEP} strokeWidth="5" {...line} />{[0, 90, 180, 270].map((a) => <rect key={a} x="-1.5" y="-26" width="3" height="6" fill={DEEP} transform={`rotate(${a})`} />)}</g>
        ))}
        <path d="M-74 -26 h-14 M-72 -8 h-20 M-68 10 h-14" stroke={PAPER} strokeWidth="4" {...line} />
      </>
    ),
  },
  house: {
    sky: '#4a7f8c',
    art: (
      <>
        <rect x="-50" y="4" width="100" height="52" fill={DEEP} />
        {[-36, -8, 20].map((x) => <rect key={x} x={x} y="20" width="15" height="20" fill={GLOW} />)}
        <rect x="-58" y="-6" width="116" height="12" rx="2" fill="#8a5a44" />
        {[[-38, 15], [0, 21], [36, 14]].map(([x, r]) => <g key={x} className={`m-sway m-d${r % 3}`} style={{ transformOrigin: `${x}px -4px` }}><rect x={x - 2} y="-24" width="4" height="20" fill="#5e3c2c" /><circle cx={x} cy="-30" r={r} fill="#5b9a62" /><circle cx={x - 5} cy="-34" r="3.5" fill="#e58a3c" /><circle cx={x + 6} cy="-26" r="3.5" fill="#c65b8e" /></g>)}
      </>
    ),
  },
  hotel: {
    sky: '#3b4a86',
    art: (
      <>
        <path d="M-24 56 V-26 H24 V56 Z" fill="#c9443f" />
        <path d="M-32 -26 L0 -64 L32 -26 Z" fill={DEEP} />
        <circle cy="-4" r="18" fill={PAPER} /><path className="m-turn" style={{ transformOrigin: '0px -4px' }} d="M0 -14 V-4 L8 1" stroke={DEEP} strokeWidth="4" {...line} />
        <path d="M-8 56 V36 A8 8 0 0 1 8 36 V56 Z" fill={GLOW} />
        <path d="M-66 56 V22 H-24 V56 Z M24 56 V14 H66 V56 Z" fill={DEEP} />
        {[[-54, 32], [-40, 32], [36, 26], [50, 26]].map(([x, y]) => <rect key={x} x={x} y={y} width="7" height="10" fill={GLOW} />)}
      </>
    ),
  },
  passGo: {
    sky: '#3f8f86',
    art: (
      <>
        <path d="M0 0 V58" stroke={DEEP} strokeWidth="6" {...line} />
        <g className="m-spin" style={{ transformOrigin: '0px -8px' }}>{[GLOW, '#c65b8e', PAPER, '#e58a3c'].map((c, i) => <path key={c} d="M0 0 L0 -46 Q34 -42 30 -16 Z" fill={c} transform={`translate(0 -8) rotate(${i * 90})`} />)}</g>
        <circle cy="-8" r="6" fill={DEEP} />
        <path className="m-ripple" d="M-90 -36 H-64 Q-52 -36 -54 -46 M-92 -18 H-58 M-86 22 H-62 Q-50 22 -53 32" stroke={PAPER} strokeWidth="4" {...line} />
      </>
    ),
  },
};

// The plain lower panel every non-property card shares: its name, then what it does.
export function Caption({ title, text }) {
  return (
    <>
      <rect y="178" width={W} height={H - 178} fill={PAPER} />
      <Title lines={[title]} x={W / 2} y={199} width={W - 28} size={23} fill={DEEP} />
      <text textAnchor="middle" fontSize="12" fontWeight="500" fill={NIGHT}>
        {wrapText(text, 27).map((l, i) => <tspan key={i} x={W / 2} y={229 + i * 15}>{l}</tspan>)}
      </text>
    </>
  );
}

export default function ActionFace({ card }) {
  const { sky, art } = ART[card.action];
  return (
    <Face sky={sky}>
      <Stars points={[[66, 18], [118, 12, 1.8], [160, 26], [186, 60, 1.7], [14, 84], [180, 128], [22, 150, 1.8]]} />
      <g transform="translate(104 106)">{art}</g>
      <Caption title={card.name} text={card.desc} />
      <Lantern value={card.value} />
    </Face>
  );
}
