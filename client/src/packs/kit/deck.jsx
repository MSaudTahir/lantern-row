import { Art, PALETTE } from './draw.jsx';
import { makeFaces } from './faces.jsx';

// Shops, trees or stars along the bottom of the home screen. Each drawing stands on y = 0.
function makeBackdrop({ far, near, ground }, pal) {
  const row = (items, every, y, scale, opacity) => Array.from({ length: Math.ceil(1200 / every) + 1 }, (_, i) => (
    <g key={i} opacity={opacity}><Art src={items[(i * 5 + (i >> 2)) % items.length]} pal={pal} edge={0} transform={`translate(${i * every + ((i * 37) % 30)} ${y}) scale(${scale * (0.9 + ((i * 7) % 5) * 0.06)})`} /></g>
  ));
  return function Backdrop() {
    return (
      <svg className="town-backdrop" viewBox="0 0 1200 420" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
        {row(far, 118, 352, 1.5, 0.32)}
        {row(near, 176, 368, 1.35, 0.75)}
        <rect y="364" width="1200" height="60" fill={ground} />
      </svg>
    );
  };
}

// A deck written in the drawing language: see draw.jsx for the language and faces.jsx for the cards.
export function deck(d) {
  const [name, a, b, c, rimA, rimB] = d.table;
  return {
    faces: makeFaces(d),
    Backdrop: makeBackdrop(d.scene, { ...PALETTE, ...d.colours }),
    lamp: d.lit,
    board: d.board,
    table: { name, swatch: b, vars: { '--felt-a': a, '--felt-b': b, '--felt-c': c, '--rim-a': rimA, '--rim-b': rimB, '--scene-a': d.night, '--scene-b': '#07090f', '--glow': 'rgba(255,240,210,0.10)' } },
  };
}
