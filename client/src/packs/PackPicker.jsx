import { PACKS } from '@shared/cards.js';

// Choose a card pack. Without `onPick` it only shows the one in use, for players who aren't hosting.
export default function PackPicker({ value, onPick }) {
  return (
    <div className="pack-row">
      {PACKS.filter((p) => onPick || p.id === value).map((p) => (
        <button
          key={p.id}
          className={`pack-option${p.id === value ? ' on' : ''}`}
          aria-pressed={p.id === value}
          disabled={!onPick}
          onClick={() => onPick(p.id)}
        >
          <span className="pack-back" data-pack={p.id} />
          <span className="pack-text"><strong>{p.name}</strong><small>{p.tagline}</small></span>
        </button>
      ))}
    </div>
  );
}
