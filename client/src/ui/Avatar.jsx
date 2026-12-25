import { ICONS } from '@shared/icons.js';

// Player pictures: simple faces on a coloured disc, drawn on a 100 x 100 grid. They belong to the
// player, not the deck, so they look the same at every table.
const K = '#1a2036', W = '#fffaf0';
const eyes = (x = 14, y = 52, r = 5) => <><circle cx={50 - x} cy={y} r={r} fill={K} /><circle cx={50 + x} cy={y} r={r} fill={K} /></>;
const big = (x, y, r, pupil = r * 0.5) => [-1, 1].map((s) => <g key={s}><circle cx={50 + s * x} cy={y} r={r} fill={W} /><circle cx={50 + s * x} cy={y} r={pupil} fill={K} /></g>);
const smile = (y, w = 7) => <path d={`M${50 - w} ${y}q${w} ${w} ${w * 2} 0`} fill="none" stroke={K} strokeWidth="3.5" strokeLinecap="round" />;
const both = (d, fill) => <><path d={d} fill={fill} /><path d={d} fill={fill} transform="matrix(-1 0 0 1 100 0)" /></>;

const DRAWN = {
  fox: ['#2f7f86', <>{both('M22 18 L48 40 L22 58 Z', '#e8743b')}{both('M27 28 L38 40 L27 48 Z', K)}<path d="M20 48Q50 22 80 48Q76 70 50 86Q24 70 20 48Z" fill="#e8743b" />{both('M21 52Q40 54 50 86Q24 72 21 52Z', W)}{eyes(15, 54)}<ellipse cx="50" cy="80" rx="6" ry="5" fill={K} /></>],
  owl: ['#5b4b9a', <>{both('M22 18 L48 32 L24 48 Z', '#8a5a3a')}<ellipse cx="50" cy="56" rx="30" ry="32" fill="#a9713f" /><path d="M34 76Q50 62 66 76Q60 88 50 88Q40 88 34 76Z" fill="#e9c791" />{big(13, 48, 13, 6.5)}<path d="M44 57H56L50 68Z" fill="#ffb53d" /></>],
  cat: ['#e0a02f', <>{both('M22 20 L46 36 L22 54 Z', '#4a5170')}{both('M27 29 L37 37 L27 45 Z', '#f0a0a8')}<ellipse cx="50" cy="57" rx="31" ry="27" fill="#4a5170" /><ellipse cx="36" cy="53" rx="7" ry="8" fill="#b9ec7a" /><ellipse cx="64" cy="53" rx="7" ry="8" fill="#b9ec7a" /><ellipse cx="36" cy="53" rx="2.4" ry="7" fill={K} /><ellipse cx="64" cy="53" rx="2.4" ry="7" fill={K} /><path d="M46 64H54L50 69Z" fill="#f0a0a8" /><path d="M42 72q4 4 8-2q4 6 8 2M10 60l16 3M10 72l16-2M90 60l-16 3M90 72l-16-2" fill="none" stroke={W} strokeWidth="2.4" strokeLinecap="round" /></>],
  frog: ['#d8567a', <><circle cx="31" cy="34" r="15" fill="#5fb05a" /><circle cx="69" cy="34" r="15" fill="#5fb05a" /><ellipse cx="50" cy="59" rx="35" ry="25" fill="#5fb05a" />{big(19, 33, 9.5, 5)}<path d="M26 60Q50 82 74 60" fill="none" stroke={K} strokeWidth="4" strokeLinecap="round" /><circle cx="24" cy="66" r="5" fill="#f0a0a8" /><circle cx="76" cy="66" r="5" fill="#f0a0a8" /></>],
  bear: ['#4f8a4c', <><circle cx="27" cy="32" r="13" fill="#8a5a3a" /><circle cx="73" cy="32" r="13" fill="#8a5a3a" /><circle cx="27" cy="32" r="6" fill="#d9a878" /><circle cx="73" cy="32" r="6" fill="#d9a878" /><circle cx="50" cy="56" r="31" fill="#8a5a3a" /><ellipse cx="50" cy="68" rx="16" ry="13" fill="#e9c791" />{eyes(14, 49)}<ellipse cx="50" cy="62" rx="6" ry="4.5" fill={K} />{smile(70, 5)}</>],
  rabbit: ['#3b6fb5', <>{both('M36 46Q20 8 36 8Q48 10 47 44Z', '#f2ece0')}{both('M38 40Q29 15 36 15Q42 18 43 40Z', '#f0a0a8')}<ellipse cx="50" cy="63" rx="27" ry="25" fill="#f2ece0" />{eyes(12, 58)}<path d="M46 67H54L50 72Z" fill="#e0788a" /><path d="M45 77h10v8h-10z" fill={W} stroke={K} strokeWidth="2.4" /><path d="M50 77v8M42 76q8 2 8-4q0 6 8 4" fill="none" stroke={K} strokeWidth="2.4" strokeLinecap="round" /></>],
  penguin: ['#58b0cf', <><ellipse cx="50" cy="55" rx="33" ry="35" fill="#26304f" /><path d="M50 40Q34 26 27 46Q24 76 50 86Q76 76 73 46Q66 26 50 40Z" fill={W} />{eyes(12, 51)}<path d="M40 60H60L50 71Z" fill="#ffa63d" /><circle cx="31" cy="64" r="4.5" fill="#f0a0a8" /><circle cx="69" cy="64" r="4.5" fill="#f0a0a8" /></>],
  octopus: ['#1f3a68', <><path d="M22 50Q22 18 50 18Q78 18 78 50V72q0 12-7 12t-7-10q0 12-7 12t-7-12q0 12-7 12t-7-12q0 10-7 10t-7-12Z" fill="#e0608a" />{big(13, 48, 9, 5)}{smile(62, 6)}<circle cx="38" cy="29" r="3.5" fill="#f3a0bb" /><circle cx="50" cy="25" r="2.6" fill="#f3a0bb" /></>],
  robot: ['#e8743b', <><path d="M50 26V14" stroke={K} strokeWidth="4" /><circle cx="50" cy="13" r="5.5" fill="#ffd35c" /><rect x="12" y="46" width="9" height="20" rx="3" fill="#7b88a8" /><rect x="79" y="46" width="9" height="20" rx="3" fill="#7b88a8" /><rect x="20" y="26" width="60" height="56" rx="12" fill="#b9c5dc" /><rect x="27" y="36" width="46" height="22" rx="9" fill={K} /><circle cx="39" cy="47" r="5.5" fill="#6fe0c8" /><circle cx="61" cy="47" r="5.5" fill="#6fe0c8" /><path d="M36 69H64M43 65v8M50 65v8M57 65v8" stroke={K} strokeWidth="3" strokeLinecap="round" /></>],
  ghost: ['#7a4fa0', <><path d="M22 84V48Q22 16 50 16Q78 16 78 48V84L68 76L59 85L50 76L41 85L32 76Z" fill="#f4f1fb" />{eyes(12, 46, 6)}<ellipse cx="50" cy="62" rx="6" ry="8" fill={K} /><circle cx="30" cy="56" r="4.5" fill="#f0a0c8" /><circle cx="70" cy="56" r="4.5" fill="#f0a0c8" /></>],
  alien: ['#26304f', <><path d="M37 26L28 12M63 26L72 12" stroke="#8edb6a" strokeWidth="4" strokeLinecap="round" /><circle cx="28" cy="12" r="5" fill="#ffd35c" /><circle cx="72" cy="12" r="5" fill="#ffd35c" /><path d="M50 20Q84 20 82 48Q78 74 50 88Q22 74 18 48Q16 20 50 20Z" fill="#8edb6a" /><ellipse cx="35" cy="50" rx="8" ry="12" fill={K} transform="rotate(-24 35 50)" /><ellipse cx="65" cy="50" rx="8" ry="12" fill={K} transform="rotate(24 65 50)" /><circle cx="37" cy="45" r="2.6" fill={W} /><circle cx="67" cy="45" r="2.6" fill={W} />{smile(72, 6)}</>],
  rocket: ['#c23b46', <g transform="rotate(32 50 50)"><path d="M42 76Q50 100 58 76Z" fill="#ffd35c" />{both('M36 50L20 72L38 72Z', '#3b6fb5')}<path d="M50 6Q70 26 66 76H34Q30 26 50 6Z" fill={W} /><path d="M50 6Q60 15 64 30H36Q40 15 50 6Z" fill="#3b6fb5" /><circle cx="50" cy="46" r="9" fill="#58b0cf" stroke={K} strokeWidth="4" /></g>],
};

export default function Avatar({ icon, size = 32, className = '' }) {
  const id = DRAWN[icon] ? icon : ICONS[0];
  const [bg, art] = DRAWN[id];
  return (
    <svg className={`avatar ${className}`} viewBox="0 0 100 100" width={size} height={size} aria-hidden="true">
      <circle cx="50" cy="50" r="50" fill={bg} />{art}
    </svg>
  );
}
