const RACKS = Array.from({ length: 20 }, (_, i) => ({ x: i * 60, h: 90 + ((i * 67) % 120), far: 170 + ((i * 41) % 110) }));
const LEDS = ['#8dffb8', '#7fd3ea', '#f2cf4d', '#8dffb8', '#e667a8'];

// A machine room at night, along the bottom of the home and lobby screens.
export default function Backdrop() {
  return (
    <svg className="town-backdrop" viewBox="0 0 1200 420" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      {RACKS.map(({ x, far }) => <rect key={x} x={x - 20} y={360 - far} width="56" height={far} fill="#22305a" />)}
      {RACKS.map(({ x, h }, r) => (
        <g key={x}>
          <rect x={x} y={362 - h} width="54" height={h} rx="3" fill="#121a30" />
          {Array.from({ length: Math.floor((h - 12) / 15) }, (_, i) => <g key={i}><rect x={x + 6} y={370 - h + i * 15} width="42" height="9" rx="1.5" fill="#1c2744" />{(i * 7 + r * 3) % 4 !== 0 && <circle cx={x + 12} cy={374.5 - h + i * 15} r="2.2" fill={LEDS[(i + r * 2) % 5]} />}</g>)}
        </g>
      ))}
      <rect y="360" width="1200" height="60" fill="#0b0f1a" />
      <g fill="none" stroke="#8dffb8" strokeWidth="2" opacity="0.3">{Array.from({ length: 12 }, (_, i) => <path key={i} d={`M${i * 100 + 27} 362 V${376 + (i % 3) * 10} L${i * 100 + 41} ${390 + (i % 3) * 10} H${i * 100 + 90}`} />)}</g>
    </svg>
  );
}
