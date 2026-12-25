import { W, H, fitSize, mix } from '../../cards/cardArt.js';

// Shared pieces of the Mainboard look. As with every pack: no ids, gradients or clip paths.
export const INK = '#0b0f1a';
export const PANEL = '#161d2e';
export const SCREEN = '#e9f1f7';
export const LIT = '#8dffb8';
export const STEEL = '#aab6c8';
export const GOLD = '#f2cf4d';
export const MONO = "ui-monospace, 'SF Mono', Menlo, Consolas, 'Roboto Mono', monospace";
export const S = { fill: 'none', strokeLinecap: 'round', strokeLinejoin: 'round' };

export function Face({ bg = INK, children }) {
  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" height="100%" style={{ display: 'block' }} fontFamily={MONO}>
      <rect width={W} height={H} fill={bg} />
      {children}
    </svg>
  );
}

// What a card is worth, printed on a microchip in the corner.
export function Chip({ value }) {
  return (
    <g>
      {[12, 20, 28].map((d) => <path key={d} d={`M3 ${d + 2} H41 M${d + 2} 3 V41`} stroke={STEEL} strokeWidth="3" />)}
      <rect x="7" y="7" width="30" height="30" rx="4" fill={INK} stroke={STEEL} strokeWidth="1.5" />
      <text x="22" y="29" textAnchor="middle" fontSize={value > 9 ? 17 : 21} fontWeight="800" fill={LIT}>{value}</text>
    </g>
  );
}

export function Title({ lines, x, y, width, size, fill, anchor = 'middle' }) {
  const fs = fitSize(lines, width, size, MONO);
  return (
    <text textAnchor={anchor} fontSize={fs} fontWeight="800" fill={fill}>
      {lines.map((l, i) => <tspan key={i} x={x} y={y + (i - (lines.length - 1) / 2) * (fs + 1) + fs * 0.35}>{l}</tspan>)}
    </text>
  );
}

// One small repeating mark per set, so a set never depends on its colour alone. 40x44 each.
const TILES = {
  brown: (c) => <path d="M2 14 q9 -10 18 0 t18 0 M2 32 q9 -10 18 0 t18 0" stroke={c} strokeWidth="4" {...S} />,
  lightblue: (c) => <path d="M20 8 V36 M8 15 L32 29 M32 15 L8 29" stroke={c} strokeWidth="3.5" {...S} />,
  pink: (c) => <path d="M12 8h4v4h8v-4h4v4h4v14h-4v4h-4v-4h-8v4h-4v-4h-4v-14h4z M15 17h3v4h-3z M22 17h3v4h-3z" fill={c} fillRule="evenodd" />,
  orange: (c) => <g fill="none" stroke={c} strokeWidth="3"><circle cx="20" cy="22" r="13" /><circle cx="20" cy="22" r="4" /></g>,
  red: (c) => <path d="M23 5 L9 25 H18 L15 39 L31 18 H21 Z" fill={c} />,
  yellow: (c) => <g fill="none" stroke={c} strokeWidth="3"><rect x="7" y="9" width="26" height="26" rx="5" /><path d="M14 27 H26" /></g>,
  green: (c) => <g stroke={c} strokeWidth="3" {...S}><path d="M4 36 V24 L16 12 H30" /><circle cx="33" cy="12" r="3.5" /><path d="M18 38 V30 H32" /></g>,
  darkblue: (c) => <g fill="none" stroke={c} strokeWidth="2.6"><ellipse cx="20" cy="22" rx="16" ry="7" transform="rotate(-28 20 22)" /><circle cx="20" cy="22" r="4.5" fill={c} /></g>,
  railroad: (c) => <g stroke={c} strokeWidth="2.6"><path d="M9 11 L30 20 L15 35 Z" fill="none" /><g fill={c}><circle cx="9" cy="11" r="4" /><circle cx="30" cy="20" r="4" /><circle cx="15" cy="35" r="4" /></g></g>,
  utility: (c) => <g fill="none" stroke={c}><circle cx="20" cy="22" r="12" strokeWidth="6" strokeDasharray="5 4.42" /><circle cx="20" cy="22" r="8" strokeWidth="4" /></g>,
};
export function Pattern({ district, fill, x = 0, y = 0, cols = 5, rows = 3, scale = 1 }) {
  return Array.from({ length: rows * cols }, (_, i) => (
    <g key={i} transform={`translate(${x + (i % cols) * 40 * scale} ${y + Math.floor(i / cols) * 44 * scale}) scale(${scale})`}>{TILES[district](fill)}</g>
  ));
}

export const tintsOf = (hex) => ({ hex, dark: mix(hex, INK, 0.68), mid: mix(hex, INK, 0.38), light: mix(hex, '#ffffff', 0.5) });

export function Window({ x, y, w, h, fill = SCREEN, bar = PANEL, children }) {
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} rx="5" fill={fill} stroke={INK} strokeWidth="3" />
      <path d={`M${x} ${y + 13} V${y + 5} a5 5 0 0 1 5 -5 H${x + w - 5} a5 5 0 0 1 5 5 V${y + 13} Z`} fill={bar} />
      {['#dd4b46', GOLD, LIT].map((c, i) => <circle key={c} cx={x + 8 + i * 8} cy={y + 7} r="2.4" fill={c} />)}
      {children}
    </g>
  );
}
export const led = (x, y, c = LIT, n = 0, r = 3) => <circle key={`${x},${y}`} className={`m-twinkle m-d${n % 4}`} cx={x} cy={y} r={r} fill={c} />;
