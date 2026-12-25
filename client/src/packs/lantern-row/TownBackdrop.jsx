import Skyline from './Skyline.jsx';

const NEAR = ['brown', 'pink', 'yellow', 'darkblue', 'lightblue', 'red'];
const FAR = ['yellow', 'green', 'red', 'brown', 'darkblue', 'pink'];

// The town the game is about, lit up along the bottom of the home and lobby screens.
export default function TownBackdrop() {
  return (
    <svg className="town-backdrop" viewBox="0 0 1200 420" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      {[110, 76, 42].map((r, i) => <circle key={r} cx="860" cy="130" r={r} fill={['#2b3c6c', '#354a80', '#f6ecd9'][i]} />)}
      {FAR.map((d, i) => <g key={i} transform={`translate(${i * 200} 0)`}><Skyline district={d} y={330} fill="#2a3a68" scale={2.2} lit={false} /></g>)}
      {NEAR.map((d, i) => <g key={i} transform={`translate(${i * 200} 0)`}><Skyline district={d} y={350} fill="#131c35" scale={1.5} /></g>)}
      <rect y="348" width="1200" height="72" fill="#0d1426" />
      {Array.from({ length: 22 }, (_, i) => <rect key={i} x={(i * 173) % 1180} y={358 + ((i * 29) % 54)} width={18 + ((i * 7) % 30)} height="2.5" rx="1" fill="#ffd27a" opacity="0.35" />)}
    </svg>
  );
}
