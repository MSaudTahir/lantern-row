import { GOLD, INK, LIT, MONO, PANEL, S, SCREEN, STEEL, led } from './kit.jsx';

// One drawing per part, centred on (0, 0) in roughly a 116x104 box. `t` is the set's own tints.
const RED = '#dd4b46', AMBER = '#f09440', SKY = '#7fd3ea', LEAF = '#4aa864', PINK = '#e667a8', BLUE = '#4a6fd6';
const at = (o) => ({ style: { transformOrigin: o } });
const range = (n) => Array.from({ length: n }, (_, i) => i);
const waves = (x, y, c, sizes = [10, 18, 26]) => sizes.map((r, i) => <path key={r} className={`m-twinkle m-d${i}`} d={`M${x - r * 0.7} ${y - r * 0.7} A${r} ${r} 0 0 1 ${x + r * 0.7} ${y - r * 0.7}`} stroke={c} strokeWidth="4" {...S} />);

const MACHINES = {
  'Ribbon Cable': (t) => (
    <>
      {[RED, AMBER, GOLD, LEAF, SKY, BLUE, PINK, SCREEN].map((c, i) => {
        const x = -28 + i * 8, d = `M${x - 14} -36 C${x - 14} 6 ${x + 14} -6 ${x + 14} 36`;
        return <g key={c}><path d={d} stroke={c} strokeWidth="7" fill="none" /><path className="m-pour" d={d} stroke={INK} strokeWidth="1.5" opacity="0.35" fill="none" /></g>;
      })}
      {[[-54, -52], [-26, 34]].map(([x, y]) => <g key={y}><rect x={x} y={y} width="80" height="18" rx="3" fill={INK} />{range(8).map((i) => <rect key={i} x={x + 9 + i * 8} y={y + 5} width="4" height="8" fill={GOLD} />)}</g>)}
      <path d="M-14 -52 h16" stroke={t.light} strokeWidth="4" />
    </>
  ),
  'Patch Lead': (t) => (
    <>
      <path d="M-54 46 C-58 -20 -44 -48 -14 -46 C18 -44 -14 6 18 -20" stroke={INK} strokeWidth="15" {...S} />
      <path d="M-54 46 C-58 -20 -44 -48 -14 -46 C18 -44 -14 6 18 -20" stroke={SKY} strokeWidth="9" {...S} />
      <path className="m-pour" d="M-54 46 C-58 -20 -44 -48 -14 -46 C18 -44 -14 6 18 -20" stroke={SCREEN} strokeWidth="2.5" {...S} />
      <g transform="rotate(-38 26 4)">
        <rect x="6" y="-24" width="40" height="18" rx="4" fill={t.dark} />
        <rect x="2" y="-10" width="48" height="50" rx="4" fill={SCREEN} stroke={INK} strokeWidth="3" />
        <rect x="17" y="-10" width="18" height="24" rx="2" fill={STEEL} />
        {range(6).map((i) => <rect key={i} x={7 + i * 6.6} y="24" width="4" height="15" fill={GOLD} />)}
      </g>
    </>
  ),
  'Case Fan': (t) => (
    <>
      <rect x="-50" y="-50" width="100" height="100" rx="12" fill={INK} />
      <circle r="44" fill={t.mid} />
      <g className="m-spin">{range(7).map((i) => <path key={i} d="M-3 -8 Q-6 -34 16 -39 Q26 -30 12 -8 Z" fill={SCREEN} transform={`rotate(${(i * 360) / 7})`} />)}</g>
      <circle r="13" fill={INK} /><circle r="6" fill={SKY} />
      {[[-42, -42], [42, -42], [-42, 42], [42, 42]].map(([x, y]) => <circle key={`${x}${y}`} cx={x} cy={y} r="3.5" fill={STEEL} />)}
    </>
  ),
  'Heat Sink': () => (
    <>
      {[-30, 0, 30].map((x, i) => <path key={x} className={`m-ripple m-d${i}`} d={`M${x} -34 q7 -6 0 -11 t0 -11`} stroke={RED} strokeWidth="4.5" {...S} />)}
      {range(9).map((i) => <rect key={i} x={-52 + i * 12.2} y="-28" width="7" height="48" rx="1.5" fill={i % 2 ? STEEL : SCREEN} stroke={INK} strokeWidth="1.5" />)}
      <rect x="-56" y="18" width="112" height="13" rx="2" fill={STEEL} stroke={INK} strokeWidth="2" />
      <rect x="-34" y="33" width="68" height="13" fill={INK} />
      {range(8).map((i) => <rect key={i} x={-30 + i * 8.2} y="46" width="4" height="7" fill={GOLD} />)}
    </>
  ),
  'Water Loop': (t) => (
    <>
      <path d="M-34 -34 H34 V34 H-34 Z" stroke={INK} strokeWidth="17" {...S} />
      <path d="M-34 -34 H34 V34 H-34 Z" stroke={SCREEN} strokeWidth="11" {...S} />
      <path className="m-pour" d="M-34 -34 H34 V34 H-34 Z" stroke={BLUE} strokeWidth="5" {...S} />
      <rect x="-58" y="-28" width="34" height="58" rx="6" fill={SCREEN} stroke={INK} strokeWidth="3" />
      <path d="M-55 -8 q7 -6 14 0 t14 0 V24 a3 3 0 0 1 -3 3 H-52 a3 3 0 0 1 -3 -3 Z" fill={BLUE} />
      {[[-46, 14], [-36, 4], [-42, -1]].map(([x, y], i) => <circle key={y} className={`m-bob m-d${i}`} cx={x} cy={y} r="2.8" fill={t.light} />)}
      <circle cx="34" cy="0" r="20" fill={INK} /><g className="m-spin" {...at('34px 0px')}>{range(4).map((i) => <path key={i} d="M34 -3 q9 -4 8 -12 q-8 -1 -8 12" fill={t.hex} transform={`rotate(${i * 90} 34 0)`} />)}</g>
    </>
  ),
  Joystick: (t) => (
    <>
      <g className="m-swing" {...at('-6px 18px')}><path d="M-6 18 V-26" stroke={STEEL} strokeWidth="9" {...S} /><circle cx="-6" cy="-34" r="18" fill={RED} /><circle cx="-12" cy="-40" r="5" fill={SCREEN} /></g>
      <path d="M-26 20 a20 9 0 0 1 40 0 Z" fill={INK} />
      <path d="M-50 18 H50 L58 48 H-58 Z" fill={PANEL} stroke={INK} strokeWidth="3" />
      <ellipse cx="32" cy="28" rx="9" ry="5" fill={GOLD} /><ellipse cx="-36" cy="32" rx="9" ry="5" fill={t.light} />
      <path d="M-58 48 h116" stroke={INK} strokeWidth="6" />
    </>
  ),
  'Coin Slot': (t) => (
    <>
      <rect x="-40" y="-26" width="80" height="78" rx="6" fill={PANEL} stroke={INK} strokeWidth="3" />
      <g className="m-bob"><circle cy="-34" r="19" fill={GOLD} stroke={INK} strokeWidth="3" /><path d="M0 -44 l3 7 7 1 -5 5 1 7 -6 -4 -6 4 1 -7 -5 -5 7 -1 Z" fill={AMBER} /></g>
      <path d="M-40 -20 H40 V-4 H-40 Z" fill={PANEL} /><rect x="-24" y="-19" width="48" height="7" rx="3" fill={INK} />
      <rect className="m-twinkle" x="-28" y="-3" width="56" height="18" rx="3" fill={RED} /><text y="10.5" textAnchor="middle" fontFamily={MONO} fontSize="12" fontWeight="800" fill={SCREEN}>PLAY</text>
      <rect x="-20" y="23" width="40" height="20" rx="3" fill={INK} /><path d="M-15 28 H15" stroke={t.light} strokeWidth="3" />
    </>
  ),
  'High Score': (t) => (
    <>
      <path d="M-46 -50 H46 L52 50 H-52 Z" fill={PANEL} stroke={INK} strokeWidth="3" />
      <rect x="-38" y="-40" width="76" height="56" rx="4" fill={INK} />
      <text y="-24" textAnchor="middle" fontFamily={MONO} fontSize="11" fontWeight="800" fill={t.hex}>1ST</text>
      <text className="m-twinkle" y="-5" textAnchor="middle" fontFamily={MONO} fontSize="19" fontWeight="800" fill={LIT}>48200</text>
      <path d="M-28 6 h22 M4 6 h24" stroke={GOLD} strokeWidth="3" />
      <path d="M-24 36 h16 M-16 28 v16" stroke={SCREEN} strokeWidth="5" {...S} /><circle cx="14" cy="38" r="6" fill={RED} /><circle cx="31" cy="32" r="6" fill={GOLD} />
    </>
  ),
  'Floppy Disk': (t) => (
    <>
      <path d="M-46 -48 H36 L48 -36 V48 H-46 Z" fill={BLUE} stroke={INK} strokeWidth="3.5" strokeLinejoin="round" />
      <rect x="-26" y="-47" width="50" height="32" fill={STEEL} /><rect className="m-ripple" x="4" y="-42" width="11" height="22" fill={INK} />
      <rect x="-34" y="-4" width="70" height="51" fill={SCREEN} />
      <path d="M-26 9 H28 M-26 21 H28 M-26 33 H8" stroke={t.mid} strokeWidth="4" />
    </>
  ),
  'Tape Reel': () => (
    <>
      <path d="M-54 -8 L-40 46 H44 L52 6" stroke={INK} strokeWidth="5" {...S} />
      <circle cx="-20" cy="-14" r="37" fill={INK} /><circle cx="-20" cy="-14" r="30" fill="#6b4a3a" />
      <g className="m-turn" {...at('-20px -14px')}><circle cx="-20" cy="-14" r="35" fill="none" stroke={STEEL} strokeWidth="4" />{range(3).map((i) => <path key={i} d="M-26 -22 L-31 -46 A35 35 0 0 1 -9 -46 L-14 -22 Z" fill={SCREEN} transform={`rotate(${i * 120} -20 -14)`} />)}<circle cx="-20" cy="-14" r="8" fill={RED} /></g>
      <circle cx="36" cy="14" r="22" fill={INK} /><g className="m-turn" {...at('36px 14px')}>{range(3).map((i) => <path key={i} d="M32 9 L30 -4 A19 19 0 0 1 42 -4 L40 9 Z" fill={SCREEN} transform={`rotate(${i * 120} 36 14)`} />)}<circle cx="36" cy="14" r="5" fill={RED} /></g>
      <circle cx="-40" cy="46" r="6" fill={STEEL} /><circle cx="44" cy="46" r="6" fill={STEEL} />
    </>
  ),
  'Hard Drive': () => (
    <>
      <rect x="-42" y="-52" width="84" height="104" rx="7" fill={STEEL} stroke={INK} strokeWidth="3.5" />
      <circle cy="-10" r="36" fill={INK} /><circle cy="-10" r="32" fill={SCREEN} /><circle cy="-10" r="22" fill="none" stroke={STEEL} strokeWidth="2" />
      <path className="m-turn" {...at('0px -10px')} d="M0 -10 L-26 -28 A32 32 0 0 1 -10 -40 Z" fill="#fff" />
      <circle cy="-10" r="9" fill={INK} />
      <g className="m-sway" {...at('28px 38px')}><path d="M28 38 L8 2" stroke={RED} strokeWidth="7" {...S} /><circle cx="28" cy="38" r="8" fill={INK} /></g>
      <rect x="-34" y="33" width="34" height="11" rx="2" fill={INK} />{led(-27, 38.5)}{led(-17, 38.5, GOLD, 1)}
    </>
  ),
  'Battery Pack': (t) => (
    <>
      {[-37, 0, 37].map((x, i) => (
        <g key={x}>
          <rect x={x - 6} y="-50" width="12" height="9" fill={STEEL} /><rect x={x - 16} y="-42" width="32" height="88" rx="5" fill={INK} />
          <rect x={x - 16} y="-26" width="32" height="13" fill={GOLD} />
          {[34, 22, 10, -2].slice(0, 4 - i).map((y, k) => <rect key={y} className={`m-twinkle m-d${k}`} x={x - 10} y={y} width="20" height="8" rx="1.5" fill={LIT} />)}
        </g>
      ))}
      <path d="M-56 44 H56 V52 H-56 Z" fill={t.dark} />
    </>
  ),
  'Fuse Box': (t) => (
    <>
      <path d="M-34 -46 L-58 -38 V46 L-34 50 Z" fill={STEEL} stroke={INK} strokeWidth="3" strokeLinejoin="round" />
      <rect x="-34" y="-50" width="86" height="100" rx="4" fill={SCREEN} stroke={INK} strokeWidth="3.5" />
      {range(6).map((i) => { const x = -24 + (i % 3) * 25, y = -40 + Math.floor(i / 3) * 40, off = i === 4; return <g key={i}><rect x={x} y={y} width="17" height="33" rx="3" fill={PANEL} /><rect className={off ? 'm-twinkle' : ''} x={x + 3} y={off ? y + 17 : y + 3} width="11" height="13" rx="2" fill={off ? RED : LEAF} /></g>; })}
      <path d="M-18 43 H36" stroke={t.mid} strokeWidth="4" />
    </>
  ),
  'Wall Socket': () => (
    <>
      <rect x="-54" y="-46" width="62" height="78" rx="9" fill={SCREEN} stroke={INK} strokeWidth="3.5" />
      <circle cx="-23" cy="-8" r="22" fill={STEEL} /><circle cx="-32" cy="-8" r="4.5" fill={INK} /><circle cx="-14" cy="-8" r="4.5" fill={INK} />
      <path className="m-twinkle" d="M10 -40 l8 -8 M16 -28 l12 -4 M14 -14 l10 2" stroke={GOLD} strokeWidth="4" {...S} />
      <path d="M40 24 Q58 52 14 48 T-50 50" stroke={INK} strokeWidth="7" {...S} />
      <g className="m-sway" {...at('40px 24px')}><path d="M18 2 L8 -4 M27 -13 L17 -19" stroke={STEEL} strokeWidth="5" {...S} /><path d="M34 -18 L52 -6 L46 24 L34 26 L16 10 Z" fill={INK} /></g>
    </>
  ),
  Keyboard: (t) => (
    <>
      <path d="M0 -30 V-52 H30" stroke={INK} strokeWidth="5" {...S} />
      <rect x="-58" y="-32" width="116" height="66" rx="8" fill={INK} />
      {range(24).map((i) => { const x = -52 + (i % 8) * 13.2, y = -26 + Math.floor(i / 8) * 14; const c = i === 10 ? RED : i === 13 ? LIT : i === 19 ? SKY : SCREEN; return <rect key={i} className={c === SCREEN ? '' : `m-twinkle m-d${i % 4}`} x={x} y={y} width="11" height="11" rx="2" fill={c} />; })}
      <rect x="-52" y="16" width="24" height="11" rx="2" fill={STEEL} /><rect x="-25" y="16" width="50" height="11" rx="2" fill={SCREEN} /><rect x="28" y="16" width="24" height="11" rx="2" fill={t.mid} />
      <path d="M-50 40 h100" stroke={t.mid} strokeWidth="5" {...S} />
    </>
  ),
  Trackball: (t) => (
    <>
      <path d="M-56 44 Q-58 -4 -26 -14 H26 Q58 -4 56 44 Z" fill={PANEL} stroke={INK} strokeWidth="3.5" />
      <circle cy="-10" r="37" fill={INK} /><circle cy="-10" r="31" fill={RED} />
      <g className="m-turn" {...at('0px -10px')}><path d="M-31 -10 Q0 8 31 -10 M0 -41 Q18 -10 0 21" stroke="#a5302f" strokeWidth="3.5" fill="none" /></g>
      <circle cx="-11" cy="-23" r="7" fill={SCREEN} />
      <rect x="-46" y="30" width="28" height="9" rx="3" fill={SCREEN} /><rect x="18" y="30" width="28" height="9" rx="3" fill={t.hex} />
    </>
  ),
  Webcam: (t) => (
    <>
      <path d="M-8 22 L-26 50 H26 L8 22 Z" fill={INK} />
      <circle cy="-12" r="40" fill={PANEL} stroke={INK} strokeWidth="3.5" /><circle cy="-12" r="29" fill={SCREEN} /><circle cy="-12" r="20" fill={BLUE} /><circle className="m-blink" cy="-12" r="11" fill={INK} />
      <circle cx="-8" cy="-20" r="5" fill="#fff" />{led(0, 23, RED, 0, 3.5)}
      <path d="M-44 50 H44" stroke={t.dark} strokeWidth="6" {...S} />
    </>
  ),
  Microchip: (t) => (
    <>
      {range(6).map((i) => <path key={i} d={`M${-30 + i * 12} -50 V50 M-50 ${-30 + i * 12} H50`} stroke={GOLD} strokeWidth="5" />)}
      <rect x="-40" y="-40" width="80" height="80" rx="6" fill={INK} /><circle cx="-31" cy="-31" r="3.5" fill={STEEL} />
      <rect x="-20" y="-20" width="40" height="40" rx="3" fill={t.mid} /><path className="m-pour" d="M-34 0 H-20 M20 0 H34 M0 -34 V-20 M0 20 V34" stroke={LIT} strokeWidth="3" />
      <rect className="m-twinkle" x="-11" y="-11" width="22" height="22" rx="2" fill={LIT} />
    </>
  ),
  'Memory Stick': (t) => (
    <g transform="rotate(-14)">
      <path d="M-60 -24 H60 V20 H8 V13 H0 V20 H-60 Z" fill={t.dark} stroke={INK} strokeWidth="3" strokeLinejoin="round" />
      {range(4).map((i) => <g key={i}><rect x={-53 + i * 27.5} y="-17" width="22" height="22" rx="2" fill={INK} />{led(-42 + i * 27.5, -6, LIT, i, 4)}</g>)}
      {range(17).filter((i) => i !== 9).map((i) => <rect key={i} x={-57 + i * 6.8} y="11" width="4" height="13" fill={GOLD} />)}
    </g>
  ),
  'Soldering Iron': (t) => (
    <>
      <path d="M-58 44 H58" stroke={t.dark} strokeWidth="14" /><path d="M-50 40 h24 l10 -6 M14 40 h34" stroke={GOLD} strokeWidth="3" {...S} />
      <path className="m-ripple" d="M-26 12 q-8 -9 0 -18 t0 -18 t0 -14" stroke={SCREEN} strokeWidth="4" {...S} />
      <path d="M-10 32 L12 8" stroke={STEEL} strokeWidth="7" {...S} /><path d="M10 10 L22 -3" stroke={SCREEN} strokeWidth="13" />
      <path d="M22 -4 L48 -34" stroke={RED} strokeWidth="19" {...S} /><path d="M19 -9 L30 1" stroke={INK} strokeWidth="5" {...S} /><path d="M51 -38 q10 -10 2 -16" stroke={INK} strokeWidth="5" {...S} />
      <circle className="m-flicker" cx="-12" cy="34" r="6.5" fill={AMBER} />
    </>
  ),
  Satellite: () => (
    <>
      {[[-50, -40], [48, -44], [-46, 42], [54, 30]].map(([x, y], i) => led(x, y, SCREEN, i, 2.2))}
      <g transform="rotate(-24)"><g className="m-bob">
        <path d="M-58 0 H58" stroke={INK} strokeWidth="5" />
        {[-60, 22].map((x) => <g key={x}><rect x={x} y="-17" width="38" height="34" fill={INK} />{range(6).map((i) => <rect key={i} x={x + 3 + (i % 3) * 11.3} y={-14 + Math.floor(i / 3) * 15} width="9.5" height="13" fill={SKY} />)}</g>)}
        <rect x="-15" y="-21" width="30" height="42" rx="4" fill={SCREEN} stroke={INK} strokeWidth="3" /><rect x="-9" y="-13" width="18" height="10" fill={GOLD} />{led(0, 7, RED)}
        <path d="M-16 24 H16 Q12 38 0 38 Q-12 38 -16 24 Z" fill={STEEL} stroke={INK} strokeWidth="2.5" /><path d="M0 38 V46" stroke={INK} strokeWidth="4" {...S} />
      </g></g>
    </>
  ),
  'Ground Dish': (t) => (
    <>
      <path d="M-4 14 L-26 50 M-4 14 L18 50 M-34 50 H28" stroke={INK} strokeWidth="6" {...S} />
      <path d="M-44 -34 A46 46 0 0 0 26 28 Z" fill={SCREEN} stroke={INK} strokeWidth="3.5" strokeLinejoin="round" /><path d="M-44 -34 Q2 -22 26 28 Q-22 14 -44 -34 Z" fill={t.light} />
      <path d="M-9 -3 L16 -28" stroke={INK} strokeWidth="4" /><circle cx="18" cy="-30" r="6" fill={RED} />
      {[14, 24, 34].map((r, i) => <path key={r} className={`m-twinkle m-d${i}`} d={`M${18 + r * 0.1} ${-30 - r} A${r} ${r} 0 0 1 ${18 + r} ${-30 - r * 0.1}`} stroke={GOLD} strokeWidth="4" {...S} />)}
    </>
  ),
  Router: () => (
    <>
      {waves(0, -8, GOLD, [14, 25, 36])}<circle cy="-8" r="4" fill={GOLD} />
      <path d="M-42 12 L-50 -42 M42 12 L50 -42" stroke={INK} strokeWidth="7" {...S} />
      <rect x="-56" y="10" width="112" height="34" rx="8" fill={SCREEN} stroke={INK} strokeWidth="3.5" /><path d="M-54 34 H54" stroke={STEEL} strokeWidth="4" />
      {range(5).map((i) => led(-38 + i * 13, 22, i === 3 ? RED : '#2f9e5c', i, 4))}<path d="M-42 44 v6 M42 44 v6" stroke={INK} strokeWidth="6" />
    </>
  ),
  Modem: () => (
    <>
      <path d="M22 30 C60 34 26 52 -56 48" stroke={INK} strokeWidth="5" {...S} />
      <rect x="-32" y="-52" width="58" height="94" rx="8" fill={PANEL} stroke={INK} strokeWidth="3.5" />
      <rect x="-23" y="-43" width="40" height="22" rx="3" fill={INK} /><path className="m-pour" d="M-19 -32 h5 l4 -7 6 14 5 -10 3 3 h8" stroke={LIT} strokeWidth="2.6" {...S} />
      {range(4).map((i) => <g key={i}>{led(-15, -9 + i * 12, [LIT, GOLD, LIT, RED][i], i, 4)}<path d={`M-4 ${-9 + i * 12} H15`} stroke={STEEL} strokeWidth="3.5" /></g>)}
      {[10, 20].map((r, i) => <path key={r} className={`m-twinkle m-d${i}`} d={`M${34 + r * 0.6} ${-20 - r} Q${40 + r * 1.3} -20 ${34 + r * 0.6} ${-20 + r}`} stroke={SCREEN} strokeWidth="4" {...S} />)}
    </>
  ),
  Switchboard: () => (
    <>
      <rect x="-56" y="-50" width="112" height="100" rx="7" fill={PANEL} stroke={INK} strokeWidth="3.5" />
      {range(15).map((i) => <circle key={i} cx={-42 + (i % 5) * 21} cy={-34 + Math.floor(i / 5) * 24} r="6.5" fill={INK} stroke={STEEL} strokeWidth="2.5" />)}
      {[['M-42 -34 Q-20 38 0 -10', RED], ['M21 -34 Q34 34 42 14', GOLD], ['M-21 14 Q4 52 21 -10', SKY]].map(([d, c]) => <path key={c} d={d} stroke={c} strokeWidth="5.5" {...S} />)}
      {range(5).map((i) => led(-42 + i * 21, 38, LIT, i, 3.5))}
    </>
  ),
  'Radio Mast': (t) => (
    <>
      <path d="M-26 52 L0 -34 L26 52 M-20 32 H20 M-13 8 H13 M-7 -12 H7 M-20 32 L13 8 M20 32 L-13 8 M-13 8 L7 -12 M13 8 L-7 -12" stroke={INK} strokeWidth="5" {...S} />
      <path d="M0 -34 V-42" stroke={INK} strokeWidth="5" />{led(0, -44, RED, 0, 6.5)}
      {[14, 25, 36].map((r, i) => <path key={r} className={`m-twinkle m-d${i}`} d={`M${-r} ${-44 - r * 0.5} Q${-r * 1.3} -44 ${-r} ${-44 + r * 0.5} M${r} ${-44 - r * 0.5} Q${r * 1.3} -44 ${r} ${-44 + r * 0.5}`} stroke={SCREEN} strokeWidth="4" {...S} />)}
      <path d="M-46 52 H46" stroke={t.dark} strokeWidth="7" {...S} />
    </>
  ),
  'Robot Arm': (t) => (
    <>
      <path d="M-54 52 V40 H-6 V52 Z" fill={INK} /><path d="M-46 40 Q-30 14 -14 40 Z" fill={AMBER} stroke={INK} strokeWidth="3" />
      <path d="M-30 28 L-38 -22" stroke={INK} strokeWidth="20" {...S} /><path d="M-30 28 L-38 -22" stroke={AMBER} strokeWidth="14" {...S} />
      <g className="m-sway" {...at('-38px -24px')}>
        <path d="M-38 -24 L14 -38" stroke={INK} strokeWidth="18" {...S} /><path d="M-38 -24 L14 -38" stroke={AMBER} strokeWidth="12" {...S} />
        <path d="M16 -38 L28 -22 M28 -22 L16 -10 L20 0 M28 -22 L42 -12 L38 0" stroke={INK} strokeWidth="6" {...S} />
        <circle cx="28" cy="11" r="12" fill={t.light} stroke={INK} strokeWidth="6" strokeDasharray="5 4.4" /><circle cx="28" cy="11" r="8" fill={STEEL} stroke={INK} strokeWidth="2" />
        <circle cx="14" cy="-38" r="7" fill={SCREEN} stroke={INK} strokeWidth="3" /><circle cx="-38" cy="-24" r="9" fill={SCREEN} stroke={INK} strokeWidth="3" />
      </g>
      <path d="M6 52 H56" stroke={t.dark} strokeWidth="6" {...S} />
    </>
  ),
  'Pixel Printer': () => (
    <>
      <rect x="-30" y="-52" width="60" height="40" fill={STEEL} />
      <rect x="-54" y="-24" width="108" height="42" rx="8" fill={PANEL} stroke={INK} strokeWidth="3.5" />
      <rect className="m-ripple" x="-22" y="-16" width="18" height="8" rx="2" fill={RED} />{led(40, -11)}{led(30, -11, GOLD, 1)}
      <rect x="-42" y="4" width="84" height="8" rx="3" fill={INK} /><path d="M-32 8 H32 V52 H-32 Z" fill={SCREEN} stroke={INK} strokeWidth="2.5" />
      {['0110110', '1111111', '0111110', '0011100', '0001000'].flatMap((row, y) => [...row].map((c, x) => c === '1' && <rect key={`${x}${y}`} x={-19 + x * 5.5} y={17 + y * 5.8} width="5.7" height="6" fill={PINK} />))}
    </>
  ),
};

export default function Machine({ name, tints }) {
  return MACHINES[name](tints);
}
