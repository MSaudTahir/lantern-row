import { arc as d3Arc } from 'd3-shape';

const rimPath = d3Arc()({ innerRadius: 0, outerRadius: 1, startAngle: 0, endAngle: Math.PI * 2 });
const feltInset = 'scale(0.94 0.92)';

// The phone felt: a rounded rectangle filling the screen. Drawn in a -1..1
// box that is stretched to w by h, so every length is divided by half of the matching side.
function UprightFelt({ w, h }) {
  const X = (px) => px / (w / 2);
  const Y = (px) => px / (h / 2);
  const rect = (inset, radius) => ({ x: -1 + X(inset), y: -1 + Y(inset), width: 2 - X(inset * 2), height: 2 - Y(inset * 2), rx: X(radius), ry: Y(radius) });
  return (
    <>
      <rect {...rect(0, 22)} fill="url(#rimGrad)" />
      <rect {...rect(12, 16)} fill="url(#feltGrad)" />
      <rect {...rect(12, 16)} fill="none" stroke="rgba(255,225,150,0.22)" strokeWidth={Y(1.5)} />
    </>
  );
}

// The cloth and the rim. The deck's own pattern goes on top (Board.jsx).
export default function Felt({ w, h, PW, PH, upright }) {
  return (
    <svg className="felt-svg" viewBox="-1 -1 2 2" preserveAspectRatio="none" style={{ width: PW, height: PH }}>
      <defs>
        <radialGradient id="feltGrad" cx="50%" cy="38%" r="65%">
          <stop offset="0%" style={{ stopColor: 'var(--felt-a)' }} />
          <stop offset="55%" style={{ stopColor: 'var(--felt-b)' }} />
          <stop offset="100%" style={{ stopColor: 'var(--felt-c)' }} />
        </radialGradient>
        <radialGradient id="rimGrad" cx="50%" cy="30%" r="70%">
          <stop offset="0%" style={{ stopColor: 'var(--rim-a)' }} />
          <stop offset="100%" style={{ stopColor: 'var(--rim-b)' }} />
        </radialGradient>
      </defs>
      {upright ? <UprightFelt w={w} h={h} /> : (
        <>
          <path d={rimPath} fill="url(#rimGrad)" />
          <path d={rimPath} fill="url(#feltGrad)" transform={feltInset} />
          <path d={rimPath} fill="none" stroke="rgba(255,225,150,0.22)" strokeWidth="0.008" transform={feltInset} />
        </>
      )}
    </svg>
  );
}
