import { W, H, wrapText } from '../../cards/cardArt.js';
import { Chip, Face, GOLD, INK, LIT, MONO, PANEL, S, SCREEN, STEEL, Title, Window, led } from './kit.jsx';

// One picture per action, centred on (0, 0) in roughly a 150x120 box.
const RED = '#dd4b46', AMBER = '#f09440', SKY = '#7fd3ea', PINK = '#e667a8';
const at = (o) => ({ style: { transformOrigin: o } });
const range = (n) => Array.from({ length: n }, (_, i) => i);
const stick = (x, y, c) => <g key={c}><path d={`M${x} ${y} h62 v26 h-62 Z`} fill={c} stroke={INK} strokeWidth="3" />{range(3).map((i) => <rect key={i} x={x + 7 + i * 17.5} y={y + 5} width="13" height="12" rx="1.5" fill={INK} />)}{range(8).map((i) => <rect key={i} x={x + 5 + i * 7} y={y + 21} width="4" height="8" fill={GOLD} />)}</g>;

const ART = {
  dealBreaker: {
    bg: '#5c3f9e',
    art: (
      <>
        <Window x={-70} y={-54} w={140} h={104} fill={INK}>
          <text x="-60" y="-22" fontFamily={MONO} fontSize="13" fontWeight="700" fill={LIT}>&gt; unlock all</text>
          <rect className="m-twinkle" x="38" y="-33" width="8" height="13" fill={LIT} />
        </Window>
        <g className="m-sway" {...at('-30px 20px')}><g stroke={INK} strokeWidth="17" {...S}><circle cx="-30" cy="18" r="17" /><path d="M-13 18 H52 M34 18 V34 M50 18 V36" /></g><g stroke={GOLD} strokeWidth="10" {...S}><circle cx="-30" cy="18" r="17" /><path d="M-13 18 H52 M34 18 V34 M50 18 V36" /></g></g>
      </>
    ),
  },
  justSayNo: {
    bg: '#26365f',
    art: (
      <>
        <path d="M0 -62 L54 -44 V-4 Q50 40 0 62 Q-50 40 -54 -4 V-44 Z" fill={INK} /><path d="M0 -52 L45 -37 V-4 Q42 32 0 51 Q-42 32 -45 -4 V-37 Z" fill={RED} />
        <path d="M-16 -8 V-20 a16 16 0 0 1 32 0 V-8" stroke={SCREEN} strokeWidth="8" {...S} />
        <rect x="-26" y="-10" width="52" height="38" rx="6" fill={SCREEN} /><circle className="m-twinkle" cy="5" r="6" fill={INK} /><path d="M0 5 V18" stroke={INK} strokeWidth="5" {...S} />
      </>
    ),
  },
  slyDeal: {
    bg: '#1f6f78',
    art: (
      <>
        <g className="m-sway" {...at('0px -80px')}>
          <path d="M8 -76 V20 a18 18 0 0 1 -36 0 V8 l-9 9" stroke={INK} strokeWidth="10" {...S} /><path d="M8 -76 V20 a18 18 0 0 1 -36 0 V8 l-9 9" stroke={STEEL} strokeWidth="5" {...S} />
          <circle cx="8" cy="-44" r="11" fill={RED} stroke={INK} strokeWidth="3" /><path d="M-3 -44 H19" stroke={SCREEN} strokeWidth="4" />
          <g transform="rotate(-10 -20 24)">{range(4).map((i) => <path key={i} d={`M${-36 + i * 11} -4 V50 M-49 ${7 + i * 11} H9`} stroke={GOLD} strokeWidth="4" />)}<rect x="-43" y="1" width="46" height="44" rx="4" fill={INK} /><rect x="-31" y="13" width="22" height="20" rx="2" fill={LIT} /></g>
        </g>
        <path className="m-ripple" d="M-90 52 q12 -10 24 0 t24 0 t24 0 t24 0 t24 0 t24 0 t24 0" stroke={SKY} strokeWidth="6" {...S} />
      </>
    ),
  },
  forcedDeal: {
    bg: '#b4572f',
    art: (
      <>
        {stick(-68, -44, SKY)}{stick(6, 14, PINK)}
        <path className="m-ripple" d="M10 -40 Q46 -42 46 -10 M34 -20 L46 -8 L57 -20" stroke={SCREEN} strokeWidth="7" {...S} />
        <path className="m-ripple m-d3" d="M-10 44 Q-46 44 -46 10 M-57 21 L-46 8 L-35 21" stroke={SCREEN} strokeWidth="7" {...S} />
      </>
    ),
  },
  debtCollector: {
    bg: '#8d3350',
    art: (
      <>
        <Window x={-72} y={-56} w={90} h={62} fill={STEEL} /><Window x={-14} y={-40} w={86} h={58} fill={SKY} />
        <g className="m-bob"><Window x={-52} y={-24} w={104} h={80} bar={RED}>
          <text y="18" textAnchor="middle" fontFamily={MONO} fontSize="26" fontWeight="800" fill={INK}>5V</text>
          <rect className="m-twinkle" x="-34" y="28" width="68" height="19" rx="4" fill={RED} /><text y="42" textAnchor="middle" fontFamily={MONO} fontSize="12" fontWeight="800" fill={SCREEN}>PAY NOW</text>
        </Window></g>
      </>
    ),
  },
  birthday: {
    bg: '#a23c80',
    art: (
      <>
        {[[-72, -40, GOLD], [-50, 8, SKY], [-78, 34, LIT], [66, -48, LIT], [50, 0, GOLD], [76, 26, SKY], [-34, -52, SCREEN], [40, 48, SCREEN]].map(([x, y, c], i) => <rect key={i} className={`m-buzz m-d${i % 4}`} x={x} y={y} width="8" height="8" rx="1" fill={c} />)}
        <g className="m-bob">
          <path className="m-flicker" d="M-13 34 Q-14 54 0 70 Q14 54 13 34 Z" fill={AMBER} /><path d="M-6 34 Q-6 46 0 54 Q6 46 6 34 Z" fill={GOLD} />
          <path d="M-20 8 L-38 34 L-18 32 Z M20 8 L38 34 L18 32 Z" fill={RED} stroke={INK} strokeWidth="3" strokeLinejoin="round" />
          <path d="M0 -66 Q26 -40 20 34 H-20 Q-26 -40 0 -66 Z" fill={SCREEN} stroke={INK} strokeWidth="3.5" /><path d="M0 -66 Q12 -54 17 -36 H-17 Q-12 -54 0 -66 Z" fill={RED} />
          <circle cy="-12" r="11" fill={SKY} stroke={INK} strokeWidth="3.5" /><path d="M-14 18 H14" stroke={STEEL} strokeWidth="4" />
        </g>
      </>
    ),
  },
  doubleRent: {
    bg: '#c0702a',
    art: (
      <>
        <path d="M-62 34 A62 62 0 1 1 62 34 Z" fill={INK} />
        {[[-180, -120, LIT], [-116, -64, GOLD], [-60, 0, RED]].map(([a, b, c]) => { const p = (d) => `${Math.cos((d * Math.PI) / 180) * 48} ${22 + Math.sin((d * Math.PI) / 180) * 48}`; return <path key={c} d={`M${p(a)} A48 48 0 0 1 ${p(b)}`} stroke={c} strokeWidth="11" fill="none" />; })}
        <g className="m-swing" {...at('0px 22px')}><path d="M0 22 L31 -7" stroke={SCREEN} strokeWidth="6" {...S} /></g><circle cy="22" r="8" fill={SCREEN} />
        <rect x="-26" y="38" width="52" height="25" rx="4" fill={INK} /><text className="m-twinkle" y="57" textAnchor="middle" fontFamily={MONO} fontSize="19" fontWeight="800" fill={LIT}>x2</text>
      </>
    ),
  },
  house: {
    bg: '#33808f',
    art: (
      <>
        <rect x="-64" y="-50" width="128" height="106" rx="9" fill={PANEL} stroke={INK} strokeWidth="4" />
        <rect x="-50" y="-39" width="100" height="24" rx="3" fill={INK} /><text className="m-twinkle" y="-21" textAnchor="middle" fontFamily={MONO} fontSize="18" fontWeight="800" fill={LIT}>TURBO</text>
        <ellipse cy="32" rx="40" ry="16" fill={INK} /><g className="m-bob"><path d="M-31 14 V26 A31 12 0 0 0 31 26 V14 Z" fill="#a5302f" /><ellipse cy="14" rx="31" ry="12" fill={RED} /><path d="M-18 10 q8 -5 18 -5" stroke={SCREEN} strokeWidth="4" {...S} /></g>
        {led(-52, 44)}{led(52, 44, GOLD, 1)}
      </>
    ),
  },
  hotel: {
    bg: '#34417f',
    art: (
      <>
        {[[-70, -34], [-23, -58], [24, -34]].map(([x, y], r) => (
          <g key={x}><rect x={x} y={y} width="46" height={58 - y} rx="4" fill={INK} stroke={STEEL} strokeWidth="2.5" />{range(Math.floor((50 - y) / 14)).map((i) => <g key={i}><rect x={x + 6} y={y + 8 + i * 14} width="34" height="9" rx="1.5" fill={PANEL} />{led(x + 12, y + 12.5 + i * 14, [LIT, SKY, GOLD][(i + r) % 3], i + r, 2.4)}<path d={`M${x + 19} ${y + 12.5 + i * 14} h16`} stroke={STEEL} strokeWidth="2.4" /></g>)}</g>
        ))}
        <path d="M-80 60 H80" stroke={INK} strokeWidth="7" {...S} />
      </>
    ),
  },
  passGo: {
    bg: '#2d8a72',
    art: (
      <>
        <path d="M-62 14 V52 H62 V14" stroke={INK} strokeWidth="13" {...S} /><path d="M-62 14 V52 H62 V14" stroke={STEEL} strokeWidth="6" {...S} />
        {[[-26, -8, SKY], [8, 8, PINK]].map(([x, r, c]) => <g key={c} transform={`rotate(${r} ${x + 9} 20)`}><rect x={x - 8} y="-8" width="36" height="50" rx="4" fill={SCREEN} stroke={INK} strokeWidth="3" /><rect x={x - 2} y="-1" width="24" height="17" rx="2" fill={c} /></g>)}
        <g className="m-bob"><path d="M-10 -62 H10 V-36 H26 L0 -10 L-26 -36 H-10 Z" fill={LIT} stroke={INK} strokeWidth="4" strokeLinejoin="round" /></g>
      </>
    ),
  },
};

// The light lower panel shared by everything that is not a property.
export function Caption({ title, text }) {
  return (
    <>
      <rect y="182" width={W} height={H - 182} fill={SCREEN} /><rect y="182" width={W} height="4" fill={INK} />
      <Title lines={[title]} x={W / 2} y={204} width={W - 22} size={20} fill={INK} />
      <text textAnchor="middle" fontSize="11.5" fontWeight="600" fill={PANEL}>{wrapText(text, 25).map((l, i) => <tspan key={i} x={W / 2} y={229 + i * 15}>{l}</tspan>)}</text>
    </>
  );
}

export function Traces({ fill = '#fff' }) {
  return <g stroke={fill} strokeWidth="2.5" opacity="0.13" {...S}><path d="M60 0 V18 L74 32 H200 M0 70 H16 L34 88 V182 M200 74 H184 L168 90 V182 M0 120 H12 L22 130 V182 M200 128 H190 L180 138 V182" /><circle cx="60" cy="4" r="4" /></g>;
}

export default function ActionFace({ card }) {
  const { bg, art } = ART[card.action];
  return (
    <Face bg={bg}>
      <Traces /><g transform="translate(103 106)">{art}</g>
      <Caption title={card.name} text={card.desc} /><Chip value={card.value} />
    </Face>
  );
}
