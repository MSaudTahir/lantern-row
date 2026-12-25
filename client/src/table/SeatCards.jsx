import { cardById, COLORS, money } from '../packs/active.js';
import CardFace from '../cards/CardFace.jsx';
import { isTouch, useLongPress } from '../ui/useLongPress.js';
import Icon from '../ui/Icon.jsx';
import { bankTotal } from './bank.js';
import { CW, CH, stackLayers, stackStep, zoneSize } from './rowsLayout.js';
import { tint } from './tint.js';

export function FeltCard({ id, style, className = '', onClick, onView, targetable, color, turn, ...rest }) {
  const lp = useLongPress(onView);
  return (
    <div
      className={`c3 card${targetable ? ' targetable' : ''} ${className}`}
      data-card-id={id}
      data-turn={turn}
      {...rest}
      style={style}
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

// One player's cards on the felt: mine carries the drop zones, everyone else's is rotated to face
// the middle (used by the "flat" seat style). Cards are the same size at every seat.
export default function SeatCards({ player, view, mine, seat, cols, upright, fit = 1, slotColors = [], movable, onTarget, valid, refuses, onView }) {
  const size = 1;
  const w = CW;
  const h = CH;
  const gap = 12;
  const stacks = player.sets;
  const { propsWidth, width: needed, height, tops } = zoneSize(player, mine, cols);
  const originX = -needed / 2;

  return (
    <div
      className={`seat-zone${mine ? ' mine' : ''}`}
      style={{
        left: seat.x,
        top: seat.y,
        transform: `translate(-50%, -50%) rotate(${mine ? 0 : seat.rotate}deg) scale(${fit})`,
        // Cards face their owner like on a real table, but the labels are turned back so they can
        // still be read from where you are sitting.
        '--srot': `${mine ? 0 : seat.rotate}deg`,
      }}
      data-anchor={`seat-${player.id}`}
      data-glide={player.id}
    >
      {mine && slotColors.length > 0 && (
        <div className={`color-slots${upright ? ' wrap' : ''}`} style={{ bottom: h / 2 - 10 }}>
          {slotColors.map((c) => (
            <div
              key={c}
              className="color-slot"
              data-drop="color"
              data-color={c}
              style={{ background: COLORS[c].hex }}
              onClick={() => onTarget([{ type: 'colorChip', color: c }])}
            >
              <span>{COLORS[c].name}</span>
            </div>
          ))}
        </div>
      )}

      <div
        className="props-zone"
        data-drop={mine ? undefined : 'player'}
        data-pid={player.id}
        data-anchor={`props-${player.id}`}
        style={{ left: originX, top: -h / 2, width: propsWidth, height: upright && stacks.length ? height - 40 : h }}
      >
        {mine && stacks.length === 0 && <div className="empty-slot">Drop a property here</div>}
        {!mine && stacks.length === 0 && player.bank.length === 0 && <div className="felt-tag sm" style={{ left: w / 2, top: h / 2 }}>nothing yet</div>}
        {stacks.map((s, i) => {
          const full = s.cards.length >= COLORS[s.color].size;
          const setDesc = { type: 'set', pid: player.id, index: i, color: s.color, full, house: !!s.house, hotel: !!s.hotel };
          const layers = stackLayers(s);
          const step = stackStep(s) * size;
          const no = mine && refuses?.(setDesc);
          const col = upright ? i % cols : i;
          const row = upright ? Math.floor(i / cols) : 0;
          return (
            <div
              key={i}
              className={`felt-stack${valid(setDesc) ? ' targetable' : ''}${no ? ' refuses' : ''}`}
              style={{
                left: col * (w + gap),
                top: tops[row],
                width: w,
                height: h + (layers - 1) * step, // the whole set catches a tap or a drop
                '--sc': tint(COLORS[s.color].hex, 0.5),
                '--sh': `${h + (layers - 1) * step}px`,
              }}
              data-part={s.cards[0]}
              data-drop="set"
              data-pid={player.id}
              data-color={s.color}
              data-index={i}
              onClick={() => onTarget([setDesc])}
            >
              {s.cards.map((id, ci) => {
                const cardDesc = { type: 'card', pid: player.id, cardId: id, zone: 'props', inFullSet: full, value: cardById(id).value };
                const canMove = mine && movable && cardById(id).wild;
                return (
                  <FeltCard
                    key={id}
                    id={id}
                    color={s.color}
                    data-drop={mine ? undefined : 'card'}
                    data-pid={player.id}
                    targetable={valid(cardDesc) || canMove}
                    style={{ top: ci * step }}
                    onClick={(e) => { e.stopPropagation(); onTarget([cardDesc, setDesc]); }}
                    onView={() => onView(id)}
                  />
                );
              })}
              {s.house && (
                <FeltCard
                  key={s.house}
                  id={s.house}
                  className="building"
                  style={{ top: s.cards.length * step }}
                  onClick={(e) => e.stopPropagation()}
                  onView={() => onView(s.house)}
                />
              )}
              {s.hotel && (
                <FeltCard
                  key={s.hotel}
                  id={s.hotel}
                  className="building"
                  style={{ top: (s.cards.length + (s.house ? 1 : 0)) * step }}
                  onClick={(e) => e.stopPropagation()}
                  onView={() => onView(s.hotel)}
                />
              )}
              {no && <div className="felt-no"><Icon name="ban" size={30} strokeWidth={3} />{no}</div>}
              <div className="felt-tag" style={{ top: (layers - 1) * step + h + 6 }}>
                {s.cards.length}/{COLORS[s.color].size}
                {full && <Icon name="check" size={13} className="tag-ic" strokeWidth={3} />}
                {s.house && <Icon name="house" size={13} className="tag-ic" />}
                {s.hotel && <Icon name="hotel" size={13} className="tag-ic" />}
              </div>
            </div>
          );
        })}
      </div>

      <div
        className={`bank-zone${mine && valid({ type: 'bank', pid: player.id }) ? ' targetable' : ''}`}
        data-part="bank"
        data-drop={mine ? 'bank' : 'player'}
        data-pid={player.id}
        data-anchor={`bank-${player.id}`}
        style={{ left: originX + propsWidth + 34 * size, top: -h / 2, width: w, height: h }}
      >
        {mine && player.bank.length === 0 && <div className="empty-slot bank">Bank</div>}
        {player.bank.slice(-6).map((id, i) => {
          const d = { type: 'card', pid: player.id, cardId: id, zone: 'bank', value: cardById(id).value };
          return (
            <FeltCard
              key={id}
              id={id}
              targetable={valid(d)}
              style={{ left: i * 6 * size, top: i * 5 * size }}
              onClick={() => onTarget([d])}
              onView={() => onView(id)}
            />
          );
        })}
        {(mine || player.bank.length > 0) && (
          <div className="felt-tag" style={{ top: h + 10 }}>
            {mine ? `Bank ${money(bankTotal(player.bank))}` : money(bankTotal(player.bank))}
          </div>
        )}
      </div>

      {!mine && !upright && (
        <div className="seat-hand" data-anchor={`hand-${player.id}`} style={{ top: h / 2 + 26 }}>
          {Array.from({ length: Math.min(player.handCount, 7) }, (_, i) => (
            <div key={i} className="c3-back mini" style={{ left: i * 22 - Math.min(player.handCount, 7) * 11 }} />
          ))}
        </div>
      )}
    </div>
  );
}
