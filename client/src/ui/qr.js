// A QR code for a short text such as a link: byte mode, error correction M, versions 1 to 6 (up to
// 106 bytes). Returns rows of true/false, or null if the text is too long.
const SPEC = [[26, 10, 1], [44, 16, 1], [70, 26, 1], [100, 18, 2], [134, 24, 2], [172, 16, 4]]; // all codewords, check words a block, blocks

const EXP = [], LOG = [];
for (let i = 0, x = 1; i < 255; i++) { EXP[i] = x; LOG[x] = i; x = (x << 1) ^ (x & 128 ? 0x11d : 0); }
const mul = (a, b) => (a && b ? EXP[(LOG[a] + LOG[b]) % 255] : 0);

function checkWords(data, n) {
  let gen = [1];
  for (let i = 0; i < n; i++) gen = [...gen, 0].map((c, j) => c ^ (j ? mul(gen[j - 1], EXP[i]) : 0));
  const rest = [...data, ...Array(n).fill(0)];
  for (let i = 0; i < data.length; i++) {
    const lead = rest[i];
    if (lead) gen.forEach((c, j) => { rest[i + j] ^= mul(c, lead); });
  }
  return rest.slice(data.length);
}

const MASKS = [
  (r, c) => (r + c) % 2, (r) => r % 2, (r, c) => c % 3, (r, c) => (r + c) % 3,
  (r, c) => ((r >> 1) + Math.floor(c / 3)) % 2, (r, c) => ((r * c) % 2) + ((r * c) % 3),
  (r, c) => (((r * c) % 2) + ((r * c) % 3)) % 2, (r, c) => (((r + c) % 2) + ((r * c) % 3)) % 2,
];

export function qr(text) {
  const bytes = [...new TextEncoder().encode(text)];
  const version = SPEC.findIndex(([all, ec, blocks]) => bytes.length + 2 <= all - ec * blocks) + 1;
  if (!version) return null;
  const [all, ec, blocks] = SPEC[version - 1];
  const room = all - ec * blocks;

  // Mode, length, the text, then padding.
  let bits = '0100' + [bytes.length, ...bytes].map((b) => b.toString(2).padStart(8, '0')).join('');
  bits = bits.padEnd(Math.min(bits.length + 4, room * 8), '0');
  bits = bits.padEnd(Math.ceil(bits.length / 8) * 8, '0');
  const words = bits.match(/.{8}/g).map((b) => parseInt(b, 2));
  for (let i = 0; words.length < room; i++) words.push(i % 2 ? 17 : 236);

  // Up to version 6 every block at this level is the same length, so they interleave evenly.
  const size = room / blocks;
  const parts = Array.from({ length: blocks }, (_, i) => words.slice(i * size, (i + 1) * size));
  const checks = parts.map((p) => checkWords(p, ec));
  const stream = [];
  for (let i = 0; i < size; i++) for (const p of parts) stream.push(p[i]);
  for (let i = 0; i < ec; i++) for (const p of checks) stream.push(p[i]);

  const n = 17 + version * 4;
  const grid = Array.from({ length: n }, () => Array(n).fill(null));
  const put = (r, c, v) => { if (r >= 0 && c >= 0 && r < n && c < n) grid[r][c] = !!v; };
  for (const [r0, c0] of [[0, 0], [0, n - 7], [n - 7, 0]]) {
    for (let r = -1; r < 8; r++) for (let c = -1; c < 8; c++) { const d = Math.max(Math.abs(r - 3), Math.abs(c - 3)); put(r0 + r, c0 + c, d === 3 || d < 2); }
  }
  if (version > 1) for (let r = -2; r < 3; r++) for (let c = -2; c < 3; c++) put(n - 7 + r, n - 7 + c, Math.max(Math.abs(r), Math.abs(c)) !== 1);
  for (let i = 8; i < n - 8; i++) { put(6, i, i % 2 === 0); put(i, 6, i % 2 === 0); }

  const spots = Array.from({ length: 15 }, (_, i) => [ // where each bit of the format goes, twice over
    i < 6 ? [8, i] : i < 8 ? [8, i + 1] : i === 8 ? [7, 8] : [14 - i, 8],
    i < 7 ? [n - 1 - i, 8] : [8, n - 15 + i],
  ]);
  for (const pair of spots) for (const [r, c] of pair) put(r, c, false);
  put(n - 8, 8, true);

  const free = [];
  for (let right = n - 1, up = true; right > 0; right -= 2, up = !up) {
    if (right === 6) right = 5;
    for (let i = 0; i < n; i++) for (const c of [right, right - 1]) { const r = up ? n - 1 - i : i; if (grid[r][c] === null) free.push([r, c]); }
  }

  let best = null;
  MASKS.forEach((mask, m) => {
    const g = grid.map((row) => [...row]);
    free.forEach(([r, c], i) => { g[r][c] = !!((stream[i >> 3] >> (7 - (i & 7))) & 1) !== (mask(r, c) === 0); });
    let rest = m << 10; // error level M is 00
    for (let i = 14; i > 9; i--) if (rest & (1 << i)) rest ^= 0x537 << (i - 10);
    const format = ((m << 10) | rest) ^ 0x5412;
    spots.forEach((pair, i) => { for (const [r, c] of pair) g[r][c] = !!((format >> (14 - i)) & 1); });
    // Prefer the mask with the fewest long runs and solid squares: easiest for a camera.
    let cost = 0;
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
      if (r > 3 && [1, 2, 3, 4].every((k) => g[r - k][c] === g[r][c])) cost += 2;
      if (c > 3 && [1, 2, 3, 4].every((k) => g[r][c - k] === g[r][c])) cost += 2;
      if (r && c && g[r - 1][c] === g[r][c] && g[r][c - 1] === g[r][c] && g[r - 1][c - 1] === g[r][c]) cost += 3;
    }
    if (!best || cost < best.cost) best = { cost, g };
  });
  return best.g;
}
