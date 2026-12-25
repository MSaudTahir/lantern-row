import { scaleLinear } from 'd3-scale';

// Computes seat positions (as percentages, for absolute CSS positioning) around the top arc of
// an elliptical table for 1-7 opponents, so the layout re-flows smoothly as players join/leave.
// Used by the 2D view.
export function seatLayout(count) {
  if (count <= 0) return [];
  if (count === 1) return [{ xPct: 50, yPct: 50, rotate: 0 }];

  const spreadDeg = Math.min(150, 40 + count * 14);
  const angleScale = scaleLinear().domain([0, count - 1]).range([-spreadDeg / 2, spreadDeg / 2]);
  const rx = 46;
  const ry = 42;

  return Array.from({ length: count }, (_, i) => {
    const deg = angleScale(i);
    const rad = (deg * Math.PI) / 180;
    return { xPct: 50 + rx * Math.sin(rad), yPct: 50 - ry * Math.cos(rad), rotate: deg * 0.12 };
  });
}

// Seats all the way around the 3D table (virtual plane coordinates). Seat 0 is the local player
// at the bottom edge (angle 90°); everyone else is spread evenly around the rest of the ellipse in
// turn order, each rotated to face the table centre like people sitting around a real table.
export function ringLayout(count, { cx = 500, cy = 310, rx = 400, ry = 218 } = {}) {
  if (count <= 0) return [];
  const angle = scaleLinear().domain([0, count]).range([90, 450]);
  return Array.from({ length: count }, (_, i) => {
    const deg = angle(i);
    const rad = (deg * Math.PI) / 180;
    return {
      x: cx + rx * Math.cos(rad),
      y: cy + ry * Math.sin(rad),
      rotate: deg - 90, // 0 for me at the bottom, 180 for the seat straight across
    };
  });
}
