import { scaleLinear } from 'd3-scale';

// Computes a fanned-hand layout: for N cards, each gets a rotation (degrees), a horizontal
// offset (px) and a vertical "sag" (px) that curves the row into an arc, like cards held in hand.
export function fanLayout(count, { cardW = 92, maxSpreadDeg = 46, arcRadius = 640 } = {}) {
  if (count <= 0) return [];
  const center = (count - 1) / 2;

  // More cards -> narrower per-card angle, but the total spread is capped so a big hand doesn't
  // fan out wildly off-screen.
  const perCardDeg = Math.min(10, maxSpreadDeg / Math.max(count - 1, 1));
  const angleScale = scaleLinear().domain([0, count - 1]).range([-perCardDeg * center, perCardDeg * center]);

  const spacing = Math.max(cardW * 0.34, cardW * 0.62 - count * 1.6);

  return Array.from({ length: count }, (_, i) => {
    const offset = i - center;
    const angleDeg = count > 1 ? angleScale(i) : 0;
    const angleRad = (angleDeg * Math.PI) / 180;
    // Cards curve upward toward the edges, like a fan spread from a pivot below the hand
    // (the classic "smile" arc) — negative y lifts a card, so edges lift and the center rests low.
    const lift = arcRadius * (1 - Math.cos(angleRad));
    return {
      x: offset * spacing,
      y: -lift,
      rotate: angleDeg,
      zIndex: i,
    };
  });
}
