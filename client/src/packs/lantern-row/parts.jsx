import { W, H, FONT, NIGHT, DEEP, GLOW, fitSize } from '../../cards/cardArt.js';

// Every face is a full-bleed 200x280 drawing. No clip paths, gradients or ids: a card is cloned
// while it flies, and url(#id) references break in the clone.
export function Face({ sky = NIGHT, children }) {
  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" height="100%" style={{ display: 'block' }} fontFamily={FONT}>
      <rect width={W} height={H} fill={sky} />
      {children}
    </svg>
  );
}

// What a card is worth, written on a lit lantern hanging from the top edge.
export function Lantern({ x = 25, y = 0, value }) {
  return (
    <g transform={`translate(${x} ${y})`} className="lantern">
      <path d="M0 0 V9" stroke={DEEP} strokeWidth="2" />
      <path d="M-9 9 H9 L12 15 H-12 Z M-11 41 H11 L7 47 H-7 Z" fill={DEEP} />
      <path d="M-12 15 H12 Q19 28 12 41 H-12 Q-19 28 -12 15 Z" fill={GLOW} stroke={DEEP} strokeWidth="2" />
      <text y="35" textAnchor="middle" fontSize={value > 9 ? 18 : 21} fontWeight="800" fill={DEEP}>{value}</text>
    </g>
  );
}

export function Title({ lines, x, y, width, size, fill, anchor = 'middle' }) {
  const fs = fitSize(lines, width, size);
  return (
    <text textAnchor={anchor} fontSize={fs} fontWeight="800" fill={fill}>
      {lines.map((l, i) => <tspan key={i} x={x} y={y + (i - (lines.length - 1) / 2) * (fs + 1) + fs * 0.35}>{l}</tspan>)}
    </text>
  );
}

export function Stars({ points, fill = '#fff' }) {
  return points.map(([x, y, r = 1.3], i) => <circle key={`${x}-${y}`} className={`m-twinkle m-d${i % 4}`} cx={x} cy={y} r={r} fill={fill} opacity="0.75" />);
}

export function Ripples({ y, fill }) {
  return [[20, 0, 34], [92, 6, 46], [150, 1, 26], [52, 13, 30]].map(([x, dy, w], i) => (
    <rect key={x} className={`m-ripple m-d${i}`} x={x} y={y + dy} width={w} height="2" rx="1" fill={fill} opacity="0.5" />
  ));
}
