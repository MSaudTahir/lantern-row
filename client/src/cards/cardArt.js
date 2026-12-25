// Shared helpers for the SVG card faces.
import { COLORS } from '../packs/active.js';

export const W = 200;
export const H = 280;
export const NIGHT = '#16203a';
export const DEEP = '#0d1426';
export const PAPER = '#f6ecd9';
export const GLOW = '#ffd27a';
export const FONT = "'Avenir Next', 'Segoe UI', system-ui, -apple-system, Roboto, sans-serif";
// The lettering a deck can choose from.
export const FONTS = {
  plain: FONT,
  round: "ui-rounded, 'SF Pro Rounded', 'Arial Rounded MT Bold', 'Nunito', 'Avenir Next', system-ui, sans-serif",
  serif: "'Iowan Old Style', 'Palatino Linotype', Palatino, 'Noto Serif', Georgia, serif",
  slab: "Rockwell, 'Roboto Slab', 'Rockwell Nova', 'DejaVu Serif', Georgia, serif",
  narrow: "'Avenir Next Condensed', 'Roboto Condensed', 'Arial Narrow', 'Helvetica Neue', sans-serif",
  mono: "ui-monospace, 'SF Mono', Menlo, Consolas, 'Roboto Mono', monospace",
};

// Mixes a hex colour towards another; t = 0 keeps the first, 1 gives the second.
export function mix(a, b, t) {
  const p = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const [x, y] = [p(a), p(b)];
  return `rgb(${x.map((v, i) => Math.round(v + (y[i] - v) * t)).join(',')})`;
}

// Dark or light lettering, whichever reads better on this colour.
export function inkOn(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  return r * 0.299 + g * 0.587 + b * 0.114 > 140 ? DEEP : PAPER;
}

export const districtHex = (key) => COLORS[key].hex;

// Text widths are measured in the font this machine really draws with, so nothing overflows
// where that font is wider than expected.
let measurer = null;
export function fitSize(lines, width, max, font = FONT) {
  measurer ||= document.createElement('canvas').getContext('2d');
  measurer.font = `800 100px ${font}`;
  return Math.min(max, ...lines.map((l) => (width / measurer.measureText(l).width) * 100));
}

export function wrapText(text, maxChars) {
  const lines = [];
  let cur = '';
  for (const w of text.split(' ')) {
    const next = cur ? `${cur} ${w}` : w;
    if (next.length > maxChars && cur) { lines.push(cur); cur = w; } else cur = next;
  }
  if (cur) lines.push(cur);
  return lines;
}
