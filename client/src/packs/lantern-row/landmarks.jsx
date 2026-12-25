import { DEEP, GLOW, PAPER } from '../../cards/cardArt.js';

// One landmark per street, so no two streets in a district look alike. Each stands on y = 0,
// centred on x = 0, about 100 wide and 90 tall. `t` is the district's own tints: dark, mid, light.
const S = { fill: 'none', strokeLinecap: 'round', strokeLinejoin: 'round' };
const WOOD = '#8a5a44', RED = '#c9443f', LEAF = '#5b9a62', AMBER = '#e58a3c', ICE = '#cfe9ee';

const barrel = (x, y) => (
  <g key={`${x},${y}`} transform={`translate(${x} ${y})`}>
    <path d="M-11 0 Q-17 -14 -11 -28 H11 Q17 -14 11 0 Z" fill={WOOD} />
    <path d="M2 0 Q6 -14 2 -28 H11 Q17 -14 11 0 Z" fill={DEEP} opacity="0.25" />
    <path d="M-13.5 -7 H13.5 M-13.5 -21 H13.5" stroke={GLOW} strokeWidth="2.6" />
  </g>
);
const fruit = (pts, fill, r = 5) => pts.map(([x, y]) => <circle key={`${x},${y}`} cx={x} cy={y} r={r} fill={fill} />);

function Ferry({ t, trim, children }) {
  return (
    <g className="m-bob">
      <path d="M-58 -20 H60 L46 2 H-46 Z" fill={t.dark} />
      <path d="M-58 -20 H60 L57.5 -16 H-55 Z" fill={trim} />
      <rect x="-38" y="-42" width="74" height="22" fill={PAPER} />
      <rect x="-24" y="-58" width="44" height="16" fill={t.light} />
      {[-32, -15, 2, 19].map((x) => <rect key={x} x={x} y="-36" width="10" height="9" rx="1.5" fill={GLOW} stroke={DEEP} strokeWidth="1.5" />)}
      <path d="M-7 -58 L-5 -80 H9 L11 -58 Z" fill={trim} />
      <path d="M-5.6 -73 H9.6 L10 -68 H-6 Z" fill={DEEP} />
      {children}
    </g>
  );
}

const LANDMARKS = {
  'Hide Lane': (t) => (
    <>
      <path d="M-50 0 V-62 M50 0 V-62 M-58 -58 H58" stroke={DEEP} strokeWidth="5" {...S} />
      {[[-32, '#c98d5a'], [0, PAPER], [32, AMBER]].map(([x, c]) => (
        <path key={x} className={`m-sway m-d${(x + 32) / 32}`} style={{ transformOrigin: `${x}px -58px` }} d={`M${x - 11} -57 h22 l3 12 -4 10 5 14 -9 -3 -6 10 -6 -10 -9 3 5 -14 -4 -10 Z`} fill={c} />
      ))}
      <path d="M-58 0 h116" stroke={t.dark} strokeWidth="5" />
    </>
  ),
  'Cooper Steps': (t) => (
    <>
      <path d="M-56 0 V-10 H-20 V-20 H20 V-30 H56 V0 Z" fill={t.dark} />
      {[[-38, -10], [0, -20], [38, -30]].map(([x, y]) => barrel(x, y))}
    </>
  ),
  'Heron Walk': (t) => (
    <>
      <path d="M-46 0 Q-44 -30 -52 -52 M-36 0 Q-36 -24 -30 -44 M44 0 Q42 -22 50 -40" stroke={t.dark} strokeWidth="3.5" {...S} />
      <path d="M-52 -52 v-12 M-30 -44 v-12 M50 -40 v-12" stroke={WOOD} strokeWidth="6" {...S} />
      <path d="M2 0 V-30 M12 -30 L18 -16 L10 -12" stroke={AMBER} strokeWidth="3" {...S} />
      <path d="M-20 -36 Q0 -58 24 -40 Q14 -24 -4 -27 Z" fill={PAPER} />
      <path d="M-20 -36 Q0 -46 16 -34 Q4 -26 -4 -27 Z" fill={t.mid} />
      <path d="M20 -42 Q34 -54 22 -66 Q14 -76 22 -82" stroke={PAPER} strokeWidth="6" {...S} />
      <path d="M22 -86 L42 -79 L22 -77 Z" fill={AMBER} />
      <path d="M20 -84 L8 -88" stroke={DEEP} strokeWidth="3" {...S} />
      <circle cx="23" cy="-82" r="1.6" fill={DEEP} />
    </>
  ),
  'Sluice Street': (t) => (
    <>
      <path d="M-56 0 V-44 H-34 V0 Z M34 0 V-44 H56 V0 Z" fill={t.dark} />
      <path d="M-56 -36 H-34 M-56 -24 H-34 M-56 -12 H-34 M34 -36 H56 M34 -24 H56 M34 -12 H56" stroke={t.mid} strokeWidth="1.6" />
      <path d="M-40 -44 V-72 M40 -44 V-72 M-48 -72 H48" stroke={DEEP} strokeWidth="6" {...S} />
      <rect x="-34" y="-46" width="68" height="28" fill={WOOD} />
      <path d="M-17 -46 V-18 M0 -72 V-18 M17 -46 V-18" stroke={DEEP} strokeWidth="2.5" />
      <circle cy="-72" r="9" fill="none" stroke={GLOW} strokeWidth="4" />
      <path d="M-34 -18 H34 V0 H-34 Z" fill={ICE} />
      <path className="m-pour" d="M-24 -16 V-3 M-8 -14 V-2 M8 -16 V-4 M24 -14 V-2" stroke={t.mid} strokeWidth="3" {...S} />
    </>
  ),
  'Willow Weir': (t) => (
    <>
      <path d="M-4 0 Q2 -30 -8 -56 M0 -30 Q10 -44 18 -54" stroke={WOOD} strokeWidth="9" {...S} />
      <path d="M-46 -44 Q-40 -82 4 -84 Q46 -80 48 -42 Q22 -60 0 -56 Q-22 -60 -46 -44 Z" fill={LEAF} />
      {[-44, -34, -24, -14, 16, 26, 36, 46].map((x, i) => <path key={x} className={`m-sway m-d${i % 4}`} style={{ transformOrigin: `${x}px -54px` }} d={`M${x} -54 Q${x + (x < 0 ? -5 : 5)} -32 ${x} ${i % 2 ? -10 : -20}`} stroke={i % 2 ? t.dark : LEAF} strokeWidth="4.5" {...S} />)}
      <path d="M-56 0 H56" stroke={t.dark} strokeWidth="6" />
    </>
  ),
  'Curtain Row': (t) => (
    <>
      <path d="M-52 0 V-66 Q0 -96 52 -66 V0 Z" fill={DEEP} />
      <path d="M-42 -8 V-60 Q0 -80 42 -60 V-8 Z" fill={GLOW} />
      <path d="M-42 -8 V-62 L-8 -72 Q-12 -34 -34 -26 L-30 -8 Z M42 -8 V-62 L8 -72 Q12 -34 34 -26 L30 -8 Z" fill={RED} />
      <path d="M-34 -58 Q-32 -40 -38 -28 M-22 -64 Q-22 -44 -32 -30 M34 -58 Q32 -40 38 -28 M22 -64 Q22 -44 32 -30" stroke="#8c2f34" strokeWidth="2.5" {...S} />
      <rect x="-58" y="-9" width="116" height="9" fill={WOOD} />
      <circle cy="-20" r="5" fill={DEEP} /><path d="M-7 -8 Q0 -26 7 -8 Z" fill={DEEP} />
      <path d="M-58 -9 h116" stroke={t.light} strokeWidth="2" />
    </>
  ),
  'Mask Alley': (t) => (
    <>
      <path d="M-60 -82 H60" stroke={DEEP} strokeWidth="4" {...S} />
      <path d="M-28 -82 V-70 M30 -82 V-60" stroke={DEEP} strokeWidth="2.5" />
      <g className="m-sway" style={{ transformOrigin: '-28px -82px' }}>
      <path d="M-52 -70 H-4 Q-2 -30 -28 -20 Q-54 -30 -52 -70 Z" fill={PAPER} />
      <path d="M-45 -54 q6 -6 12 0 M-23 -54 q6 -6 12 0 M-42 -40 Q-28 -26 -14 -40" stroke={DEEP} strokeWidth="4" {...S} />
      </g>
      <g className="m-sway m-d2" style={{ transformOrigin: '30px -82px' }}>
      <path d="M6 -60 H54 Q56 -20 30 -10 Q4 -20 6 -60 Z" fill={GLOW} />
      <path d="M13 -44 q6 6 12 0 M35 -44 q6 6 12 0 M20 -24 Q30 -34 40 -24" stroke={DEEP} strokeWidth="4" {...S} />
      </g>
      <path d="M-60 0 V-10 H60 V0 Z" fill={t.dark} />
    </>
  ),
  'Encore Court': (t) => (
    <>
      <path d="M-52 0 V-44 H52 V0 Z" fill={t.dark} />
      <path d="M-60 -44 H60 L50 -68 H-50 Z" fill={PAPER} />
      <path d="M0 -92 l5 11 12 1 -9 8 3 12 -11 -6 -11 6 3 -12 -9 -8 12 -1 Z" fill={GLOW} />
      {[-48, -36, -24, -12, 0, 12, 24, 36, 48].map((x) => <circle key={x} className={`m-twinkle m-d${(x + 48) / 12 % 4}`} cx={x} cy="-48" r="2.6" fill={AMBER} />)}
      {[-38, -8, 22].map((x) => <path key={x} d={`M${x} 0 V-28 a8 8 0 0 1 16 0 V0 Z`} fill={GLOW} />)}
      <path d="M-30 0 V-34 M0 0 V-34 M30 0 V-34" stroke={DEEP} strokeWidth="1.8" />
    </>
  ),
  'Saffron Stalls': (t) => (
    <>
      <path d="M-46 0 V-50 M46 0 V-50" stroke={DEEP} strokeWidth="5" />
      {[-54, -36, -18, 0, 18, 36].map((x, i) => <path key={x} d={`M${x * 0.86} -78 h15.5 L${x + 18} -50 a9 7 0 0 1 -18 0 Z`} fill={i % 2 ? PAPER : RED} />)}
      <rect x="-52" y="-24" width="104" height="24" fill={WOOD} />
      <path d="M-46 -24 Q-34 -44 -22 -24 Z" fill={GLOW} /><path d="M-14 -24 Q0 -46 14 -24 Z" fill={AMBER} /><path d="M22 -24 Q34 -42 46 -24 Z" fill={RED} />
      <path d="M-52 -14 H52" stroke={t.dark} strokeWidth="2" />
    </>
  ),
  'Barrow Street': () => (
    <>
      <path d="M-44 -34 H36 L24 -10 H-34 Z" fill={WOOD} />
      <path d="M36 -34 L62 -44 M-22 -10 L-26 0" stroke={DEEP} strokeWidth="5" {...S} />
      <circle cx="4" cy="-10" r="14" fill={DEEP} /><circle cx="4" cy="-10" r="9" fill={PAPER} />
      <path d="M-5 -10 H13 M4 -19 V-1" stroke={DEEP} strokeWidth="2.5" /><circle cx="4" cy="-10" r="3" fill={DEEP} />
      {fruit([[-34, -40], [-20, -41], [-6, -40], [8, -41], [22, -40]], RED, 7)}
      {fruit([[-27, -52], [-13, -53], [1, -52], [15, -53]], GLOW, 7)}
      {fruit([[-20, -64], [-6, -65], [8, -64]], LEAF, 7)}
    </>
  ),
  'Fishers Quay': (t) => (
    <>
      <path d="M-50 0 V-74 M50 0 V-74 M-56 -70 H56" stroke={DEEP} strokeWidth="5" {...S} />
      {[[-30, ICE], [0, PAPER], [30, '#8fc7d4']].map(([x, c]) => (
        <g key={x} className={`m-sway m-d${(x + 30) / 30}`} style={{ transformOrigin: `${x}px -70px` }}>
          <path d={`M${x} -70 V-58`} stroke={DEEP} strokeWidth="2" />
          <path d={`M${x - 8} -14 L${x} -24 Q${x - 13} -42 ${x} -60 Q${x + 13} -42 ${x} -24 L${x + 8} -14 Z`} fill={c} />
          <circle cx={x + 2} cy="-51" r="2" fill={DEEP} />
          <path d={`M${x - 6} -44 Q${x} -40 ${x + 6} -44`} stroke={t.dark} strokeWidth="1.8" fill="none" />
        </g>
      ))}
      <path d="M-60 0 V-7 H60 V0 Z" fill={WOOD} />
    </>
  ),
  'Anvil Yard': (t) => (
    <>
      <path d="M-26 0 V-24 H26 V0 Z" fill={WOOD} /><path d="M-26 -14 H26" stroke={DEEP} strokeWidth="3" />
      <path d="M-56 -56 H40 V-44 Q20 -42 18 -32 L26 -24 H-26 L-18 -32 Q-20 -44 -56 -56 Z" fill={DEEP} />
      <path d="M-56 -56 H40 V-52 H-46 Z" fill={t.light} />
      <rect x="-6" y="-62" width="34" height="7" rx="2" fill={AMBER} />
      <g className="m-strike" style={{ transformOrigin: '48px -92px' }}><path d="M14 -70 L48 -92" stroke={WOOD} strokeWidth="6" {...S} /><path d="M2 -72 L14 -82 L22 -70 L10 -60 Z" fill={PAPER} /></g>
      <path className="m-twinkle" d="M-14 -66 l-10 -9 M-10 -72 l-3 -12 M-18 -60 l-12 -1" stroke={GLOW} strokeWidth="3" {...S} />
    </>
  ),
  'Bellows Lane': (t) => (
    <>
      <path d="M-50 0 V-52 Q-50 -74 -22 -74 V-94 H-2 V-74 Q20 -74 20 -52 V0 Z" fill={DEEP} />
      <path d="M-40 -62 H10 M-46 -48 H-36 M6 -48 H16 M-46 -20 H-38 M8 -20 H16" stroke={t.mid} strokeWidth="2" />
      <path d="M-34 0 V-28 A19 19 0 0 1 4 -28 V0 Z" fill={AMBER} />
      <path className="m-flicker" d="M-26 0 Q-30 -18 -15 -32 Q0 -18 -4 0 Z" fill={GLOW} />
      <path d="M22 -12 L56 -34 V6 Z" fill={WOOD} /><path d="M34 -20 V-4 M45 -27 V0" stroke={DEEP} strokeWidth="2.5" />
      <path d="M56 -34 L64 -40" stroke={DEEP} strokeWidth="4" {...S} />
    </>
  ),
  'Crucible Street': (t) => (
    <>
      <path d="M-46 0 V-84 M-56 -80 H26 M8 -80 V-68" stroke={DEEP} strokeWidth="6" {...S} />
      <g transform="translate(8 -50) rotate(24)"><path d="M-20 -18 H20 L14 16 H-14 Z" fill={t.dark} /><path d="M-20 -18 H20 L19 -11 H-19 Z" fill={GLOW} /></g>
      <path className="m-pour" d="M30 -56 Q38 -40 37 -14" stroke={GLOW} strokeWidth="7" {...S} />
      <path d="M12 0 V-16 H60 V0 Z" fill={DEEP} /><path d="M18 -16 H54 V-11 H18 Z" fill={AMBER} />
      <path className="m-twinkle" d="M26 -26 l-7 -7 M48 -28 l7 -8 M50 -20 l9 -2" stroke={GLOW} strokeWidth="2.6" {...S} />
    </>
  ),
  'Assay Court': () => (
    <>
      <path d="M-24 0 H24 L16 -10 H-16 Z" fill={WOOD} />
      <path d="M0 -10 V-78" stroke={DEEP} strokeWidth="6" /><g className="m-sway" style={{ transformOrigin: '0px -69px' }}><path d="M-44 -64 L44 -74" stroke={DEEP} strokeWidth="5" {...S} />
      <path d="M-44 -64 L-58 -30 M-44 -64 L-30 -30 M44 -74 L30 -44 M44 -74 L58 -44" stroke={DEEP} strokeWidth="2" />
      <path d="M-62 -30 H-26 Q-30 -16 -44 -16 Q-58 -16 -62 -30 Z M26 -44 H62 Q58 -30 44 -30 Q30 -30 26 -44 Z" fill={PAPER} stroke={DEEP} strokeWidth="2" />
      <path d="M-52 -30 L-49 -38 H-39 L-36 -30 Z" fill={AMBER} />{fruit([[40, -48], [49, -48]], RED, 4)}</g>
      <circle cy="-80" r="6" fill={PAPER} stroke={DEEP} strokeWidth="2" />
    </>
  ),
  'Gilders Gate': (t) => (
    <>
      <path d="M-58 0 V-60 H-40 V0 Z M40 0 V-60 H58 V0 Z" fill={t.dark} />
      <circle cx="-49" cy="-66" r="8" fill={PAPER} /><circle cx="49" cy="-66" r="8" fill={PAPER} />
      <path d="M-40 -48 Q0 -98 40 -48 M-40 -14 H40 M-40 -44 H40" stroke={DEEP} strokeWidth="4" fill="none" />
      {[-30, -20, -10, 0, 10, 20, 30].map((x) => <path key={x} d={`M${x} 0 V${-64 + Math.abs(x) * 0.5}`} stroke={DEEP} strokeWidth="3" />)}
      <circle cy="-52" r="12" fill={RED} stroke={DEEP} strokeWidth="3" /><path d="M-6 -52 L0 -60 L6 -52 L0 -44 Z" fill={PAPER} />
    </>
  ),
  'Ledger Street': () => (
    <>
      {[[-46, 0, 84, RED], [-38, -15, 74, '#3d64a8'], [-44, -30, 78, LEAF]].map(([x, y, w, c]) => (
        <g key={y}><rect x={x} y={y - 15} width={w} height="15" rx="3" fill={c} /><rect x={x + 10} y={y - 12} width={w - 10} height="9" fill={PAPER} /><path d={`M${x + 14} ${y - 7.5} h${w - 16}`} stroke={DEEP} strokeWidth="1" opacity="0.4" /></g>
      ))}
      <path d="M-10 -45 H12 L9 -60 H-7 Z" fill={DEEP} />
      <g className="m-sway" style={{ transformOrigin: '2px -58px' }}><path d="M2 -58 Q10 -84 42 -94 Q42 -74 6 -58" fill={PAPER} /><path d="M2 -58 Q18 -78 42 -94" stroke={DEEP} strokeWidth="1.8" fill="none" /></g>
    </>
  ),
  'Quince Terrace': (t) => (
    <>
      <path d="M-4 0 Q0 -20 -4 -40" stroke={WOOD} strokeWidth="10" {...S} />
      <circle cx="-22" cy="-48" r="24" fill={t.dark} /><circle cx="18" cy="-50" r="25" fill={t.dark} /><circle cx="-2" cy="-68" r="25" fill={LEAF} />
      {fruit([[-28, -44], [-14, -60], [4, -76], [16, -54], [30, -44], [-4, -48]], GLOW, 5.5)}
      <path d="M26 0 L40 -54 M40 0 L50 -52 M29 -10 H42 M32 -22 H44 M35 -34 H46" stroke={PAPER} strokeWidth="3" {...S} />
    </>
  ),
  'Damson Hill': (t) => (
    <>
      <path d="M-62 0 Q0 -40 62 0 Z" fill={t.dark} />
      <path d="M-34 -52 Q0 -100 34 -52" stroke={WOOD} strokeWidth="5" fill="none" />
      {fruit([[-24, -52], [-10, -56], [5, -57], [20, -53], [-17, -62], [-2, -66], [12, -63]], '#6d3f86', 8)}
      {fruit([[-26, -55], [-4, -69], [10, -66]], '#b08cc4', 2)}
      <path d="M-38 -50 H38 L28 -14 H-28 Z" fill={AMBER} />
      <path d="M-35 -40 H35 M-32 -28 H32 M-16 -50 L-12 -14 M0 -50 V-14 M16 -50 L12 -14" stroke={WOOD} strokeWidth="2.4" />
    </>
  ),
  'Beekeepers Rise': (t) => (
    <>
      <path d="M-40 0 V-10 H40 V0 Z" fill={WOOD} />
      {[[34, -10], [36, -24], [32, -38], [24, -52], [13, -66]].map(([w, y], i) => <rect key={y} x={-w} y={y - 15} width={w * 2} height="16" rx="8" fill={i % 2 ? GLOW : AMBER} />)}
      <path d="M-9 -10 V-18 A9 9 0 0 1 9 -18 V-10 Z" fill={DEEP} />
      {[[-48, -56], [46, -66], [52, -34]].map(([x, y]) => <g key={x} transform={`translate(${x} ${y})`}><g className={`m-buzz m-d${Math.abs(y) % 4}`}><ellipse cx="-2" cy="-5" rx="4" ry="5" fill={PAPER} /><ellipse rx="7" ry="4.5" fill={GLOW} /><path d="M-2 -4 V4 M2 -4 V4" stroke={DEEP} strokeWidth="2" /></g></g>)}
      <path d="M-60 0 h120" stroke={t.dark} strokeWidth="4" />
    </>
  ),
  'Admiralty Wharf': (t) => (
    <g className="m-bob">
      <path d="M-54 -20 H50 Q46 0 30 2 H-36 Q-50 0 -54 -20 Z" fill={WOOD} /><path d="M-54 -20 H50 L49 -14 H-53 Z" fill={GLOW} />
      <path d="M-20 -20 V-88 M20 -20 V-80 M50 -20 L68 -32" stroke={DEEP} strokeWidth="4" {...S} />
      <path d="M-42 -80 H0 Q6 -66 0 -54 H-42 Q-36 -66 -42 -80 Z M-46 -50 H4 Q10 -38 4 -26 H-46 Q-40 -38 -46 -50 Z" fill={PAPER} />
      <path d="M8 -72 H36 Q42 -60 36 -50 H8 Q13 -60 8 -72 Z M8 -46 H40 Q46 -36 40 -26 H8 Q13 -36 8 -46 Z" fill={t.light} />
      <path d="M-20 -88 L-2 -92 L-20 -96 Z" fill={RED} />
    </g>
  ),
  'Lighthouse Point': (t) => (
    <>
      <path className="m-beam" style={{ transformOrigin: '8px -80px' }} d="M8 -80 L-92 -100 V-58 Z" fill={GLOW} opacity="0.55" />
      <path d="M-46 0 Q-20 -22 10 -18 Q42 -18 58 0 Z" fill={t.dark} />
      <path d="M-6 -14 L0 -68 H20 L26 -14 Z" fill={PAPER} />
      <path d="M-4.4 -28 L-2.5 -44 H22.6 L24.4 -28 Z M-1 -58 L0 -68 H20 L21.1 -58 Z" fill={RED} />
      <rect x="-5" y="-72" width="30" height="5" fill={DEEP} /><rect x="2" y="-87" width="16" height="15" fill={GLOW} stroke={DEEP} strokeWidth="2.5" />
      <path d="M-2 -87 L10 -98 L22 -87 Z" fill={DEEP} />
    </>
  ),
  'North Ferry': (t) => (
    <Ferry t={t} trim="#8fc7d4"><g stroke={PAPER} strokeWidth="2.6" transform="translate(-42 -84)" {...S}>{[0, 60, 120].map((a) => <path key={a} d="M-10 0 H10" transform={`rotate(${a})`} />)}</g></Ferry>
  ),
  'South Ferry': (t) => (
    <Ferry t={t} trim={AMBER}><g transform="translate(-42 -84)"><circle r="7" fill={GLOW} />{[0, 45, 90, 135, 180, 225, 270, 315].map((a) => <path key={a} d="M10 0 H14" stroke={GLOW} strokeWidth="2.6" strokeLinecap="round" transform={`rotate(${a})`} />)}</g></Ferry>
  ),
  'Tide Ferry': (t) => (
    <>
      <g transform="rotate(-5)"><Ferry t={t} trim={LEAF} /></g>
      <path d="M-70 2 q9 -12 18 0 t18 0 t18 0 t18 0 t18 0 t18 0 t18 0 t18 0 V8 H-70 Z" fill="#8fc7d4" />
    </>
  ),
  'Night Ferry': (t) => (
    <Ferry t={t} trim="#c65b8e">
      <path d="M-56 -22 L2 -92 L58 -22" stroke={DEEP} strokeWidth="1.8" fill="none" />
      {fruit([[-44, -36], [-30, -53], [-15, -71], [18, -72], [32, -54], [46, -37]], GLOW, 4.5)}
    </Ferry>
  ),
  'Lamp Works': (t) => (
    <>
      <path d="M-56 0 V-14 H56 V0 Z" fill={t.dark} />
      <path d="M0 -96 V-84" stroke={DEEP} strokeWidth="4" /><path d="M-18 -84 H18 L24 -74 H-24 Z M-22 -22 H22 L15 -14 H-15 Z" fill={DEEP} />
      <path d="M-24 -74 H24 Q38 -48 22 -22 H-22 Q-38 -48 -24 -74 Z" fill={GLOW} />
      <path d="M-10 -74 Q-18 -48 -9 -22 M10 -74 Q18 -48 9 -22" stroke={AMBER} strokeWidth="2.5" fill="none" />
      <path className="m-flicker" d="M0 -34 Q-12 -46 0 -64 Q12 -46 0 -34 Z" fill={RED} />
      {[-46, 46].map((x) => <g key={x}><path d={`M${x} -14 V-30`} stroke={DEEP} strokeWidth="3" /><circle className="m-twinkle" cx={x} cy="-36" r="7" fill={GLOW} /></g>)}
    </>
  ),
  'Ice Works': (t) => (
    <>
      {[[-46, 0], [-4, 0], [-26, -28]].map(([x, y]) => (
        <g key={`${x}${y}`}><path d={`M${x} ${y} v-28 l10 -8 h40 v28 l-10 8 Z`} fill="#8fc7d4" /><path d={`M${x} ${y} v-28 h40 v28 Z`} fill={ICE} /><path d={`M${x + 7} ${y - 8} l10 -12 M${x + 20} ${y - 8} l5 -6`} stroke="#fff" strokeWidth="3" {...S} /></g>
      ))}
      <path d="M-22 -56 Q-26 -78 -6 -84 Q14 -78 12 -56 M-6 -84 V-96" stroke={DEEP} strokeWidth="4.5" {...S} />
      <path d="M-60 0 h120" stroke={t.dark} strokeWidth="4" />
    </>
  ),
};

export default function Landmark({ name, tints }) {
  return LANDMARKS[name](tints);
}
export const landmarkNames = Object.keys(LANDMARKS);
