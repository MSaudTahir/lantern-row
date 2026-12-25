import { buildDeck, deckFor, MAX_PLAYERS, PACKS } from '@shared/cards.js';
import { BOXES } from '../../packs/covers.js';
import { PALETTE, svgOf } from '../../packs/kit/draw.jsx';
import { fitSize, FONTS, inkOn, mix } from '../cardArt.js';

// The printed box a deck comes in: six sides, each drawn once and kept. The front is 200 x 280 like
// a card, and the box is 64 deep.
const D = 64;
const DECK_SIZE = buildDeck().length;
const drawn = new Map();

function printBox(id) {
  if (drawn.has(id)) return drawn.get(id);
  const [bg, line, , emblem, fontName] = BOXES[id];
  const { name, tagline } = PACKS.find((p) => p.id === id);
  const { COLORS } = deckFor(id);
  const font = FONTS[fontName] || FONTS.plain;
  const dark = mix(bg, '#0b0f1a', 0.42), deep = mix(bg, '#0b0f1a', 0.62);
  const ink = '#141824', paper = '#fbf6ea';
  const sets = Object.values(COLORS).map((c) => c.hex);
  const art = svgOf(emblem, PALETTE, 4);
  const text = (x, y, size, fill, words, weight = 800) => `<text x="${x}" y="${y}" font-size="${size}" font-weight="${weight}" text-anchor="middle" fill="${fill}">${words}</text>`;
  const svg = (w, h, inner) => `<svg viewBox="0 0 ${w} ${h}" width="100%" height="100%" preserveAspectRatio="none" font-family="${font}">${inner}</svg>`;

  // the name on one line, or two if it would have to be small
  const one = fitSize([name], 164, 40, font);
  const lines = one < 29 && name.includes(' ') ? name.split(' ') : [name];
  const size = fitSize(lines, 164, 38, font);
  const title = lines.map((l, i) => text(100, 222 + (i - (lines.length - 1) / 2) * size + size * 0.34, size, ink, l)).join('');
  const rays = Array.from({ length: 12 }, (_, i) => `<path d="M0 0 L-24 -190 H24 Z" transform="translate(100 98) rotate(${i * 30})"/>`).join('');
  const words = tagline.split(' ');
  const half = Math.ceil(words.length / 2);

  const box = {
    front: svg(200, 280, `
      <rect width="200" height="280" fill="${bg}"/><g fill="${line}" opacity="0.13">${rays}</g>
      <circle cx="100" cy="98" r="67" fill="${dark}"/><circle cx="100" cy="98" r="67" fill="none" stroke="${line}" stroke-width="4"/>
      <g transform="translate(100 98) scale(1.02)">${art}</g>
      <path d="M0 176 H200 V268 H0 Z" fill="${paper}"/><path d="M0 178 H200 M0 266 H200" stroke="${ink}" stroke-width="4"/>
      ${title}<text x="100" y="22" font-size="11" font-weight="800" text-anchor="middle" fill="${inkOn(bg)}" letter-spacing="1">Third Set</text>`),
    back: svg(200, 280, `
      <rect width="200" height="280" fill="${dark}"/><rect x="10" y="10" width="180" height="260" rx="8" fill="none" stroke="${line}" stroke-width="3"/>
      <g transform="translate(100 62) scale(0.62)">${art}</g>
      ${text(100, 122, 15, paper, words.slice(0, half).join(' '), 700)}${text(100, 141, 15, paper, words.slice(half).join(' '), 700)}
      ${sets.map((hex, i) => `<rect x="${32 + (i % 5) * 28}" y="${160 + Math.floor(i / 5) * 30}" width="22" height="24" rx="3" fill="${hex}" stroke="${ink}" stroke-width="2"/>`).join('')}
      ${text(100, 240, 13, line, `${DECK_SIZE} cards, 2 to ${MAX_PLAYERS} players`, 700)}`),
    side: svg(D, 280, `
      <rect width="${D}" height="280" fill="${deep}"/><path d="M0 178 H${D} M0 266 H${D}" stroke="${line}" stroke-width="2" opacity="0.5"/>
      <g transform="translate(${D / 2} 222) scale(0.44)">${art}</g>
      <text transform="translate(${D / 2 + 8} 92) rotate(90)" font-size="${fitSize([name], 146, 24, font)}" font-weight="800" text-anchor="middle" fill="${paper}">${name}</text>`),
    lid: svg(200, D, `<rect width="200" height="${D}" fill="${bg}"/><rect x="5" y="5" width="190" height="${D - 10}" rx="4" fill="none" stroke="${line}" stroke-width="2"/><g transform="translate(100 ${D / 2}) scale(0.44)">${art}</g>`),
    base: svg(200, D, `<rect width="200" height="${D}" fill="${deep}"/>${sets.map((hex, i) => `<rect x="${15 + i * 17}" y="${D / 2 - 7}" width="14" height="14" rx="3" fill="${hex}"/>`).join('')}`),
  };
  drawn.set(id, box);
  return box;
}

const Side = ({ at, art }) => <div className={`box-side box-${at}`} dangerouslySetInnerHTML={{ __html: art }} />;

const Lid = ({ art }) => <div className="box-lid"><div className="box-side" dangerouslySetInnerHTML={{ __html: art }} /><i /></div>;

// `still` draws only the three sides you can see on a shelf. `open` lifts the lid and the cards.
export default function DeckBox({ id, still, open }) {
  const art = printBox(id);
  if (still) return <div className="deck-box still"><Side at="front" art={art.front} /><Side at="right" art={art.side} /><Lid art={art.lid} /></div>;
  return (
    <div className={`deck-box${open ? ' open' : ''}`}>
      <Side at="front" art={art.front} />
      <Side at="back" art={art.back} />
      <Side at="right" art={art.side} />
      <Side at="left" art={art.side} />
      <Side at="base" art={art.base} />
      <div className="box-cards" data-pack={id}>
        {[-15, -9, -3, 3, 9, 15].map((z) => <i key={z} style={{ transform: `translateZ(${z}px)` }} />)}
      </div>
      <Lid art={art.lid} />
    </div>
  );
}
