// The phone table. A ring of seats does not fit a tall narrow screen, so opponents sit in upright
// rows across the top, the piles go in the middle and your own cards at the bottom. Everybody's
// cards share one size: the largest at which the whole table fits. Sizes ending in `Px` are screen
// pixels; everything else is in table units (a card is CW wide).
export const CW = 116;
export const CH = 163;
export const STACK_GAP = 12;
export const BANK_GAP = 34;
const TAG = 40;        // the count under a stack, with a little air
const FAN = 30;        // how far a bank's cards fan out past the first
const SIDE = 18;
const PLATE_PX = 42;
const TALL_PLATE_PX = 54;
const MIN_COLUMN_PX = 84;

export const stackLayers = (s) => s.cards.length + (s.house ? 1 : 0) + (s.hotel ? 1 : 0);
// A tall stack (a full set plus its buildings) overlaps more, so it stays on the felt.
export const stackStep = (s) => (stackLayers(s) > 3 ? 21 : 30);

// How much felt one player's cards need, with their sets wrapped after `cols`.
export function zoneSize(player, mine, cols = Infinity) {
  const { sets } = player;
  const across = Math.min(sets.length, cols);
  const propsWidth = Math.max(across * (CW + STACK_GAP), mine ? 220 : CW);
  const tops = [];
  let height = 0;
  for (let i = 0; i < sets.length; i += cols) {
    tops.push(height);
    height += CH + TAG + Math.max(...sets.slice(i, i + cols).map((s) => (stackLayers(s) - 1) * stackStep(s)));
    if (cols === Infinity) break;
  }
  return { propsWidth, width: propsWidth + CW + BANK_GAP, height: Math.max(height, CH + TAG), tops: tops.length ? tops : [0] };
}

export function rowsLayout(me, opponents, w, h) {
  let best = null;
  for (let perRow = 1; perRow <= Math.max(1, opponents.length); perRow++) {
    if (perRow > 1 && w / perRow < MIN_COLUMN_PX) break;
    const rowCount = Math.ceil(opponents.length / perRow);
    const platePx = perRow > 2 ? TALL_PLATE_PX : PLATE_PX;
    for (let cols = 2; cols <= 6; cols++) {
      const zones = opponents.map((p) => zoneSize(p, false, cols));
      const rows = Array.from({ length: rowCount }, (_, r) => zones.slice(r * perRow, (r + 1) * perRow));
      for (let myCols = 2; myCols <= 6; myCols++) {
        const mine = zoneSize(me, true, myCols);
        const widest = Math.max(mine.width + FAN, ...rows.map((r) => r.reduce((t, z) => t + z.width + FAN, 0))) + SIDE * 2;
        const heights = rows.map((r) => Math.max(...r.map((z) => z.height)));
        const tall = heights.reduce((t, x) => t + x, 0) + CH + 24 + mine.height;
        const s = Math.min(w / widest, (h - rowCount * platePx - 12) / tall, (w * 0.25) / CW, 0.85);
        if (!best || s > best.s + 0.001) best = { s, perRow, cols, myCols, rows, heights, mine, tall, platePx };
      }
    }
  }
  const { s, perRow, cols, myCols, rows, heights, mine, tall, platePx } = best;
  const PW = w / s;
  const PH = h / s;
  const plate = platePx / s;
  const spare = Math.max(0, PH - tall - rows.length * plate) / (rows.length + 3);
  let y = 0;
  const seats = [];
  rows.forEach((row, r) => {
    y += spare + plate;
    const free = (PW - row.reduce((t, z) => t + z.width + FAN, 0)) / (row.length + 1);
    let x = 0;
    for (const z of row) {
      x += free;
      seats.push({ x: x + z.width / 2, y: y + CH / 2, rotate: 0 });
      x += z.width + FAN;
    }
    y += heights[r];
  });
  y += spare;
  const centre = { x: PW / 2, y: y + CH / 2 + 12 };
  y += CH + 24 + spare;
  const mySeat = { x: PW / 2 - (mine.width > 380 ? FAN / 2 : 0), y: y + CH / 2, rotate: 0 };
  return { scale: s, PW, PH, seats: [mySeat, ...seats], centre, cols, myCols, tight: perRow > 2, pair: perRow === 2 };
}
