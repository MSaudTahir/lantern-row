import { cardById, COLORS, money } from '../packs/active.js';
import CardFace from '../cards/CardFace.jsx';
import { isTouch, useLongPress } from '../ui/useLongPress.js';
import Icon from '../ui/Icon.jsx';
import { bankTotal } from './bank.js';
import { tint } from './tint.js';

// The floating seat style: an opponent's cards stand in front of the table instead of lying on it.
function FloatCard({ id, className, onClick, onView, color, ...rest }) {
  const lp = useLongPress(onView);
  return (
    <div
      className={className}
      data-card-id={id}
      {...rest}
      onClick={(e) => { if (lp.didLongPress()) return; onClick?.(e); }}
      onDoubleClick={isTouch() ? undefined : onView}
      onPointerDown={lp.onPointerDown}
      onPointerMove={lp.onPointerMove}
      onPointerUp={lp.onPointerUp}
      onPointerLeave={lp.onPointerLeave}
      onContextMenu={lp.onContextMenu}
    >
      <CardFace card={cardById(id)} color={color} />
    </div>
  );
}

export default function FloatCards({ player, onTarget, valid, onView }) {
  return (
    <div className="fs-cards">
      <div className="fs-sets" data-anchor={`props-${player.id}`}>
        {player.sets.map((s, i) => {
          const full = s.cards.length >= COLORS[s.color].size;
          const setDesc = { type: 'set', pid: player.id, index: i, color: s.color, full, house: !!s.house, hotel: !!s.hotel };
          return (
            <div
              key={i}
              className={`fs-stack${valid(setDesc) ? ' targetable' : ''}`}
              style={{ '--sc': tint(COLORS[s.color].hex, 0.5) }}
              data-drop="set"
              data-pid={player.id}
              data-index={i}
              onClick={() => onTarget([setDesc])}
            >
              {s.cards.map((id) => {
                const cardDesc = { type: 'card', pid: player.id, cardId: id, zone: 'props', inFullSet: full, value: cardById(id).value };
                return (
                  <FloatCard
                    key={id}
                    id={id}
                    color={s.color}
                    data-drop="card"
                    data-pid={player.id}
                    className={`fs-card card${valid(cardDesc) ? ' targetable' : ''}`}
                    onClick={(e) => { e.stopPropagation(); onTarget([cardDesc, setDesc]); }}
                    onView={() => onView(id)}
                  />
                );
              })}
              <span className="fs-count">
                {s.cards.length}/{COLORS[s.color].size}
                {s.house && <Icon name="house" size={11} className="tag-ic" />}
                {s.hotel && <Icon name="hotel" size={11} className="tag-ic" />}
              </span>
            </div>
          );
        })}
        {player.sets.length === 0 && <span className="fs-none">no properties</span>}
      </div>
      <div className="fs-bank" data-anchor={`bank-${player.id}`}>
        <div className="fs-bank-row">
          {player.bank.slice(-4).map((id) => (
            <FloatCard key={id} id={id} className="fs-money card" onView={() => onView(id)} />
          ))}
        </div>
        {player.bank.length > 0 && <span className="fs-count">{money(bankTotal(player.bank))}</span>}
      </div>
    </div>
  );
}
