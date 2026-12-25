import { useEffect, useState } from 'react';
import { deckFor, PACKS } from '@shared/cards.js';
import { BOXES } from '../../packs/boxes.js';
import { PALETTE, svgOf } from '../../packs/kit/draw.jsx';
import { coverCard } from './coverCard.js';
import { fitSize, FONTS } from '../cardArt.js';

// The printed box a deck comes in, each side drawn once and kept. What is on it, how deep it is and
// what stands on its lid all come from packs/boxes.js. The front is 200 x 280, like a card.
const drawn = new Map();

function printBox(id) {
  if (drawn.has(id)) return drawn.get(id);
  const b = BOXES[id], font = FONTS[b.font], pal = { ...PALETTE, ...b.pal };
  const { name } = PACKS.find((p) => p.id === id);
  const hexes = Object.values(deckFor(id).COLORS).map((c) => c.hex);
  const svg = (w, h, inner) => `<svg viewBox="0 0 ${w} ${h}" width="100%" height="100%" preserveAspectRatio="none" font-family="${font}">${inner}</svg>`;
  const art = (w, h, src, more = '') => svg(w, h, svgOf(src, pal, 3) + more);

  // The name, on one line or a line a word.
  function title(t) {
    if (!t) return '';
    const words = t.caps ? name.toUpperCase() : name;
    const lines = t.one ? [words] : words.split(' ');
    const size = fitSize(lines, t.w, t.max, font);
    return `<g transform="translate(${t.x} ${t.y}) rotate(${t.turn || 0})">${lines.map((l, i) => `<text y="${((i - (lines.length - 1) / 2) * size * 1.02 + size * 0.35).toFixed(1)}" font-size="${size}" font-weight="800" text-anchor="middle" fill="${t.ink}">${l}</text>`).join('')}</g>`;
  }
  const { x, y, w, h, gap, cols, r, line, place = (i) => [x + (i % cols) * (w + gap), y + Math.floor(i / cols) * (h + 5)] } = b.sets;
  const sets = hexes.map((hex, i) => { const [sx, sy] = place(i); return `<rect x="${sx}" y="${sy}" width="${w}" height="${h}" rx="${r}" fill="${hex}" stroke="${line}" stroke-width="2"/>`; }).join('');

  const side = art(b.d, 280, b.side);
  const box = {
    deep: b.d / 200,
    front: art(200, 280, b.front, title(b.title.front)),
    back: art(200, 280, b.back, sets + title(b.title.back)),
    right: side,
    left: b.left ? art(b.d, 280, b.left, title(b.title.left)) : side,
    lid: art(200, b.d, b.lid),
    base: svg(200, b.d, `<rect width="200" height="${b.d}" fill="${b.base}"/>`),
    top: b.top && { high: b.top.h / 200, at: b.top.at, art: art(200, b.top.h, b.top.art) },
    roof: b.roof && {
      high: b.roof.h / 200, long: Math.hypot(100, b.roof.h) / 200, turn: (Math.atan(b.roof.h / 100) * 180) / Math.PI,
      gable: art(200, b.roof.h, b.roof.gable), slope: art(Math.hypot(100, b.roof.h), b.d, b.roof.slope),
    },
  };
  drawn.set(id, box);
  return box;
}

const Side = ({ at, art }) => <div className={`box-side box-${at}`} dangerouslySetInnerHTML={{ __html: art }} />;

// The lid, and whatever stands on it. That lifts with the lid, out of the cards' way.
function Lid({ box: { lid, top, roof } }) {
  const Up = ({ art, high, at }) => <div className="box-up" style={{ '--high': high, '--at': at }} dangerouslySetInnerHTML={{ __html: art }} />;
  return (
    <div className="box-lid">
      <div className="box-side" dangerouslySetInnerHTML={{ __html: lid }} /><i />
      {top && <Up {...top} />}
      {roof && (
        <>
          <Up art={roof.gable} high={roof.high} at={0} /><Up art={roof.gable} high={roof.high} at={1} />
          {['left', 'right'].map((s) => <div key={s} className={`box-slope ${s}`} style={{ '--long': roof.long, '--turn': `${roof.turn}deg` }} dangerouslySetInnerHTML={{ __html: roof.slope }} />)}
        </>
      )}
    </div>
  );
}

// The whole deck as one block: a real card in front, the deck's back behind, paper edges between.
function CardBlock({ id }) {
  const [face, setFace] = useState(null);
  useEffect(() => {
    let here = true;
    coverCard(id).then((art) => here && setFace(art));
    return () => { here = false; };
  }, [id]);
  return (
    <div className="box-cards" data-pack={id}>
      {face ? <div className="block-front" dangerouslySetInnerHTML={{ __html: face }} /> : <div className="block-front block-back" />}
      <div className="block-back" />
      <i className="block-left" /><i className="block-right" /><i className="block-top" />
    </div>
  );
}

// `still` draws only the three sides you can see on a shelf. `open` lifts the lid and the cards.
export default function DeckBox({ id, still, open }) {
  const box = printBox(id);
  const style = { '--bd': `calc(var(--bw) * ${box.deep})` };
  if (still) return <div className="deck-box still" style={style}><Side at="front" art={box.front} /><Side at="right" art={box.right} /><Lid box={box} /></div>;
  return (
    <div className={`deck-box${open ? ' open' : ''}`} style={style}>
      {['front', 'back', 'right', 'left', 'base'].map((at) => <Side key={at} at={at} art={box[at]} />)}
      <CardBlock id={id} />
      <Lid box={box} />
    </div>
  );
}
