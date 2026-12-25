import { COLORS } from '@shared/cards.js';
import { W, H, DEEP, PAPER, GLOW, districtHex, inkOn, mix, wrapText } from '../cardArt.js';
import { Face, Lantern, Ripples, Title } from './parts.jsx';
import Skyline from './Skyline.jsx';

// Rent climbs a flight of steps out of the canal: one step per street owned, the last one lit
// because the district is finished.
function RentSteps({ district, base, tall, x = 16, width = W - 32 }) {
  const { rent, size } = COLORS[district];
  const gap = 5;
  const w = (width - gap * (size - 1)) / size;
  return rent.map((r, i) => {
    const done = i === size - 1;
    const h = 24 + ((tall - 24) * (i + 1)) / size;
    const left = x + i * (w + gap);
    const ink = done ? DEEP : PAPER;
    return (
      <g key={i}>
        <rect x={left} y={base - h} width={w} height={h} rx="3" fill={done ? GLOW : mix(districtHex(district), DEEP, 0.45)} />
        <text x={left + w / 2} y={base - h + 17} textAnchor="middle" fontSize="16" fontWeight="800" fill={ink}>{r}</text>
        {Array.from({ length: i + 1 }, (_, k) => (
          <circle key={k} cx={left + w / 2 + (k - i / 2) * 7} cy={base - 5.5} r="2.3" fill={ink} />
        ))}
      </g>
    );
  });
}

function StreetFace({ card }) {
  const key = card.colors[0];
  const hex = districtHex(key);
  const ink = inkOn(hex);
  return (
    <Face sky={hex}>
      <circle cx="150" cy="82" r="24" fill={mix(hex, '#ffffff', 0.4)} />
      <Title lines={wrapText(card.name, 11)} x={48} y={26} width={W - 58} size={19} fill={ink} anchor="start" />
      <Skyline district={key} y={148} fill={mix(hex, DEEP, 0.38)} scale={1.2} lit={false} />
      <Skyline district={key} y={164} fill={mix(hex, DEEP, 0.78)} />
      <rect y="164" width={W} height={H - 164} fill={DEEP} />
      <Ripples y={170} fill={hex} />
      <text x="16" y="194" fontSize="10" fontWeight="700" fill={mix(hex, '#ffffff', 0.45)} letterSpacing="0.8">{COLORS[key].name.toUpperCase()} RENT</text>
      <RentSteps district={key} base={268} tall={64} />
      <Lantern value={card.value} />
    </Face>
  );
}

function Bank({ district, value }) {
  const hex = districtHex(district);
  return (
    <g>
      <rect width={W} height={H / 2} fill={hex} />
      <Skyline district={district} y={86} fill={mix(hex, DEEP, 0.55)} scale={0.62} />
      <rect y="86" width={W} height="54" fill={mix(hex, DEEP, 0.82)} />
      <Title lines={[COLORS[district].name]} x={48} y={20} width={W - 60} size={20} fill={inkOn(hex)} anchor="start" />
      <RentSteps district={district} base={134} tall={42} />
      <Lantern value={value} />
    </g>
  );
}

// Two banks of one canal, each the right way up from its own side. The side in play faces you.
function BridgeFace({ card, color }) {
  const [a, b] = color === card.colors[1] ? [card.colors[1], card.colors[0]] : card.colors;
  return (
    <Face>
      <Bank district={a} value={card.value} />
      <g transform={`rotate(180 ${W / 2} ${H / 2})`}><Bank district={b} value={card.value} /></g>
      <rect y={H / 2 - 1.5} width={W} height="3" fill={GLOW} />
    </Face>
  );
}

function FerrymanFace({ card, color }) {
  const keys = Object.keys(COLORS);
  return (
    <Face sky="#24305a">
      <circle cx="146" cy="92" r="22" fill={PAPER} />
      <Title lines={wrapText(card.name, 12)} x={W / 2} y={26} width={W - 40} size={20} fill={PAPER} />
      <path d="M100 62 V166" stroke={DEEP} strokeWidth="4" />
      {keys.map((k, i) => {
        const left = i % 2 === 0, y = 66 + Math.floor(i / 2) * 18, span = 26 + Math.floor(i / 2) * 9;
        return <path key={k} d={`M${left ? 97 : 103} ${y} h${left ? -span : span} l${left ? 7 : -7} 8 l${left ? -7 : 7} 8 h${left ? span : -span} Z`} fill={districtHex(k)} />;
      })}
      <path d="M28 162 H172 L150 190 H50 Z" fill="#8a5a44" />
      <path d="M28 162 H172 L168 168 H32 Z" fill={GLOW} />
      <rect y="188" width={W} height="92" fill={DEEP} />
      <Ripples y={194} fill="#8fc7d4" />
      {color ? (
        <>
          <rect x="14" y="222" width={W - 28} height="42" rx="6" fill={districtHex(color)} />
          <Title lines={[COLORS[color].name]} x={W / 2} y={243} width={W - 50} size={20} fill={inkOn(districtHex(color))} />
        </>
      ) : (
        <text textAnchor="middle" fontSize="11.5" fontWeight="600" fill={PAPER}>
          <tspan x={W / 2} y="232">Docks in any district.</tspan>
          <tspan x={W / 2} y="249">Never spent as money.</tspan>
        </text>
      )}
    </Face>
  );
}

export default function PropertyFace({ card, color }) {
  if (card.colors === 'any') return <FerrymanFace card={card} color={color} />;
  if (card.wild) return <BridgeFace card={card} color={color} />;
  return <StreetFace card={card} />;
}
