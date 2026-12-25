import { cardById } from '../packs/active.js';
import CardFace from './CardFace.jsx';
import { useAppStore } from '../store/useAppStore.js';
import { useLongPress } from '../ui/useLongPress.js';
import Icon from '../ui/Icon.jsx';

// A card that can always be inspected: long-press on touch, an eye button on desktop, or a
// double-click. Used anywhere a card is shown for choosing (the pay tray, pickers, the table).
export default function InspectCard({ id, className = '', style, onClick }) {
  const setViewCardId = useAppStore((s) => s.setViewCardId);
  const lp = useLongPress(() => setViewCardId(id));
  return (
    <div
      className={className}
      data-card-id={id}
      style={style}
      onClick={(e) => { if (lp.didLongPress()) return; onClick?.(e); }}
      onDoubleClick={() => setViewCardId(id)}
      onPointerDown={lp.onPointerDown}
      onPointerMove={lp.onPointerMove}
      onPointerUp={lp.onPointerUp}
      onPointerLeave={lp.onPointerLeave}
      onContextMenu={lp.onContextMenu}
    >
      <CardFace card={cardById(id)} />
      <button
        className="eye-btn"
        title="View card"
        onPointerDown={(e) => e.stopPropagation()}
        onClick={(e) => { e.stopPropagation(); setViewCardId(id); }}
      >
        <Icon name="eye" size={12} />
      </button>
    </div>
  );
}
