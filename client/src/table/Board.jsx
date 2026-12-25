import { packArt } from '../packs/index.js';
import { Art, PALETTE } from '../packs/kit/draw.jsx';

// What the current deck draws on the table: a floor pattern, a centrepiece under the piles, and
// pieces set into the rim. `px` is how many plane units one screen pixel takes on a phone, where the
// table is a rounded rectangle; elsewhere it is an oval.
export default function Board({ w, h, upright, px = 1, centre }) {
  const { board, lamp } = packArt();
  const [fw, fh, floor] = board.floor;
  const [every, stud] = board.rim;
  const pal = { ...PALETTE, T: '#ffffff', ...board.colours };
  const rimPal = { ...PALETTE, T: lamp };
  const inset = 12 * px;
  const shape = upright
    ? <rect x={inset} y={inset} width={w - inset * 2} height={h - inset * 2} rx={16 * px} />
    : <ellipse cx={w / 2} cy={h / 2} rx={w * 0.47} ry={h * 0.46} />;
  const size = upright ? Math.min(w * 0.3, h * 0.17) : Math.min(w, h) * 0.27;
  return (
    <svg className="felt-svg board" viewBox={`0 0 ${w} ${h}`} style={{ width: w, height: h }} aria-hidden="true">
      <defs>
        <clipPath id="boardShape">{shape}</clipPath>
        <pattern id="boardFloor" width={fw} height={fh} patternUnits="userSpaceOnUse" patternTransform={upright ? `scale(${px * 0.75})` : undefined}>
          <Art src={floor} pal={pal} edge={0} tag="board" />
        </pattern>
      </defs>
      <g clipPath="url(#boardShape)">
        <rect width={w} height={h} fill="url(#boardFloor)" opacity={board.floorOpacity || 0.1} />
        <g opacity={board.medalOpacity || 0.2}><Art src={board.medal} pal={pal} edge={0} tag="board" transform={`translate(${centre.x} ${centre.y}) scale(${size / 100})`} /></g>
      </g>
      {rimSpots(w, h, upright, px, every).map(([x, y, turn], i) => (
        <Art key={i} src={stud} pal={rimPal} edge={0} tag="rim" transform={`translate(${x} ${y}) rotate(${turn}) scale(${upright ? px * 0.5 : 1.15})`} />
      ))}
    </svg>
  );
}

// Evenly spaced places along the rim, each turned to follow it.
function rimSpots(w, h, upright, px, every) {
  const out = [];
  if (upright) {
    const e = 6 * px, gap = every * px * 0.55;
    const nx = Math.round((w - 40 * px) / gap), ny = Math.round((h - 40 * px) / gap);
    for (let i = 0; i < nx; i++) { const x = 20 * px + ((i + 0.5) * (w - 40 * px)) / nx; out.push([x, e, 0], [x, h - e, 180]); }
    for (let i = 0; i < ny; i++) { const y = 20 * px + ((i + 0.5) * (h - 40 * px)) / ny; out.push([e, y, -90], [w - e, y, 90]); }
    return out;
  }
  const rx = w * 0.485, ry = h * 0.48, steps = 720;
  const at = (k) => { const a = (k / steps) * Math.PI * 2; return [w / 2 + Math.cos(a) * rx, h / 2 + Math.sin(a) * ry]; };
  let total = 0;
  const walked = [0];
  for (let k = 1; k <= steps; k++) { const [a, b] = [at(k - 1), at(k)]; total += Math.hypot(b[0] - a[0], b[1] - a[1]); walked.push(total); }
  const n = Math.round(total / every);
  for (let i = 0, k = 0; i < n; i++) {
    while (walked[k] < (i / n) * total) k++;
    const a = (k / steps) * Math.PI * 2;
    out.push([...at(k), (Math.atan2(Math.cos(a) * ry, -Math.sin(a) * rx) * 180) / Math.PI + 180]);
  }
  return out;
}
