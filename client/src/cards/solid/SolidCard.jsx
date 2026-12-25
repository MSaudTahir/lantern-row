import CardFace from '../CardFace.jsx';

// A card with a front, a back and a paper edge you can see from the side. Fills its Turntable.
const LAYERS = [-1.5, -0.5, 0.5, 1.5];

export default function SolidCard({ card, color }) {
  return (
    <div className="solid-card">
      {LAYERS.map((z) => <i key={z} style={{ transform: `translateZ(${z}px)` }} />)}
      <div className="solid-front card-live"><CardFace card={card} color={color} /><span className="solid-sheen" /></div>
      <div className="solid-back"><span className="solid-sheen" /></div>
    </div>
  );
}
