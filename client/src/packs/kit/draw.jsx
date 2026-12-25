// A small drawing language, so a card's picture is a line or two instead of a page of SVG.
// Statements are split by ";". Numbers are in card units with (0, 0) in the middle of the picture.
//
//   r x y w h radius C      rectangle          p <path> C       filled shape
//   c x y r C               circle             l <path> C width line
//   e x y rx ry C           ellipse            o <path> C width line with an ink edge
//   s x y r C               five-point star    x x y size C text
//   t x y turn scale … /    move a group       g class x y … /  animate a group around a point
//   n count dx dy … /       repeat in a row    a count x y … /  repeat in a ring
//
// C is one letter from the palette. Filled things get an ink outline; "R-" leaves it off and "R~"
// also makes it see-through.
import { mix } from '../../cards/cardArt.js';

export const PALETTE = {
  K: '#141824', W: '#fbf6ea', S: '#aab4c4', A: '#dfe4ea', D: '#3c4458', R: '#d94a44', O: '#ee8a3a', Y: '#f7c948', G: '#4f9d5d',
  L: '#a5cf5a', C: '#7ed0e6', B: '#3f6fc4', P: '#7a56b8', M: '#e46aa3', N: '#8b5a3c', F: '#e8b98a',
};

// T is the set's own colour, with t lighter, m darker and d darkest.
export const tints = (hex, ink = PALETTE.K) => ({ T: hex, t: mix(hex, '#ffffff', 0.5), m: mix(hex, ink, 0.35), d: mix(hex, ink, 0.68) });

const star = (x, y, r) => `M${Array.from({ length: 10 }, (_, i) => {
  const a = (i * Math.PI) / 5 - Math.PI / 2, d = i % 2 ? r * 0.45 : r;
  return `${(x + Math.cos(a) * d).toFixed(1)} ${(y + Math.sin(a) * d).toFixed(1)}`;
}).join('L')}Z`;

function render(list, at, end, pal, edge) {
  let out = '';
  const colour = (c) => pal[c[0]] || c;
  const paint = (c) => {
    const bare = c.length === 2 && (c[1] === '-' || c[1] === '~');
    return `fill="${colour(c)}"${c[1] === '~' && bare ? ' opacity="0.35"' : ''}${bare || !edge ? '' : ` stroke="${pal.K}" stroke-width="${edge}" stroke-linejoin="round"`}`;
  };
  let i = at;
  while (i < end) {
    const w = list[i];
    const op = w[0];
    if ('tgna'.includes(op) && op.length === 1) {
      let depth = 1, j = i + 1;
      for (; depth && j < end; j++) { if (list[j][0] === '/') depth--; else if ('tgna'.includes(list[j][0]) && list[j][0].length === 1) depth++; }
      const inner = render(list, i + 1, j - 1, pal, edge);
      const [a, b, c, d] = w.slice(1);
      if (op === 't') out += `<g transform="translate(${a} ${b})${c ? ` rotate(${c})` : ''}${d ? ` scale(${d})` : ''}">${inner}</g>`;
      else if (op === 'g') out += `<g class="${a.split('.').map((k) => `m-${k}`).join(' ')}" style="transform-origin:${b || 0}px ${c || 0}px">${inner}</g>`;
      else for (let k = 0; k < +a; k++) out += op === 'n' ? `<g transform="translate(${b * k} ${c * k})">${inner}</g>` : `<g transform="rotate(${(360 / a) * k} ${b || 0} ${c || 0})">${inner}</g>`;
      i = j;
      continue;
    }
    if (op === 'r') out += `<rect x="${w[1]}" y="${w[2]}" width="${w[3]}" height="${w[4]}" rx="${w[5]}" ${paint(w[6])}/>`;
    else if (op === 'c') out += `<circle cx="${w[1]}" cy="${w[2]}" r="${w[3]}" ${paint(w[4])}/>`;
    else if (op === 'e') out += `<ellipse cx="${w[1]}" cy="${w[2]}" rx="${w[3]}" ry="${w[4]}" ${paint(w[5])}/>`;
    else if (op === 's') out += `<path d="${star(+w[1], +w[2], +w[3])}" ${paint(w[4])}/>`;
    else if (op === 'p') out += `<path d="${w.slice(1, -1).join(' ')}" ${paint(w.at(-1))}/>`;
    else if (op === 'l' || op === 'o') {
      const d = w.slice(1, -2).join(' '), c = w.at(-2), width = +w.at(-1);
      const line = (stroke, sw) => `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round"${c[1] === '~' ? ' opacity="0.35"' : ''}/>`;
      out += (op === 'o' ? line(pal.K, width + 6) : '') + line(colour(c), width);
    } else if (op === 'x') out += `<text x="${w[1]}" y="${w[2]}" font-size="${w[3]}" font-weight="800" text-anchor="middle" fill="${colour(w[4])}">${w.slice(5).join(' ')}</text>`;
    else throw new Error(`Unknown drawing: ${w.join(' ')}`);
    i++;
  }
  return out;
}

const parsed = new Map();
export function svgOf(src, palette, edge = 3) {
  if (!parsed.has(src)) parsed.set(src, src.split(';').map((s) => s.trim().split(/\s+/)).filter((w) => w[0]));
  const list = parsed.get(src);
  return render(list, 0, list.length, palette, edge);
}

// The same picture is on screen many times over, so each one is only written out once.
const drawn = new Map();
export function Art({ src, pal, tag = '', edge = 3, transform }) {
  const key = `${tag}|${edge}|${pal.K}|${pal.T || ''}|${src}`;
  if (!drawn.has(key)) drawn.set(key, svgOf(src, pal, edge));
  return <g transform={transform} dangerouslySetInnerHTML={{ __html: drawn.get(key) }} />;
}
