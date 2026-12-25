import { COLORS, PROPERTY_NAMES } from '@shared/cards.js';
import { W, H, DEEP, PAPER, GLOW, districtHex, inkOn, mix, wrapText } from '../../cards/cardArt.js';
import { Face, Lantern, Ripples, Title } from './parts.jsx';
import Landmark from './landmarks.jsx';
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

// Where the moon hangs, and which way the rooftops run, differ from street to street.
const MOONS = [[158, 84], [44, 78], [120, 72], [170, 70]];

function StreetFace({ card }) {
  const key = card.colors[0];
  const hex = districtHex(key);
  const nth = PROPERTY_NAMES[key].indexOf(card.name);
  const [mx, my] = MOONS[nth];
  const tints = { dark: mix(hex, DEEP, 0.72), mid: mix(hex, DEEP, 0.4), light: mix(hex, '#ffffff', 0.45) };
  return (
    <Face sky={hex}>
      {[[62, 0.1], [42, 0.2], [22, 0.55]].map(([r, t]) => <circle key={r} cx={mx} cy={my} r={r} fill={mix(hex, '#ffffff', t)} />)}
      <path d={`M${mx - 58} ${my + 16} h34 a7 7 0 0 0 0 -11 h-9 a9 9 0 0 0 -17 1 h-8 a5 5 0 0 0 0 10 Z`} fill={mix(hex, '#ffffff', 0.3)} />
      <g transform={nth % 2 ? `translate(${W} 0) scale(-1 1)` : undefined}>
        <Skyline district={key} y={160} fill={mix(hex, DEEP, 0.22)} scale={1.25} lit={false} />
      </g>
      <rect y="156" width={W} height="10" fill={mix(hex, DEEP, 0.55)} />
      <g transform="translate(100 158)"><Landmark name={card.name} tints={tints} /></g>
      <rect y="165" width={W} height={H - 165} fill={DEEP} />
      <rect y="165" width={W} height="3" fill={mix(hex, DEEP, 0.3)} />
      <Ripples y={173} fill={hex} />
      <Title lines={wrapText(card.name, 11)} x={48} y={26} width={W - 58} size={19} fill={inkOn(hex)} anchor="start" />
      <text x="16" y="197" fontSize="10" fontWeight="700" fill={mix(hex, '#ffffff', 0.45)} letterSpacing="0.8">{COLORS[key].name.toUpperCase()} RENT</text>
      <RentSteps district={key} base={268} tall={62} />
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
      <g className="m-bob" style={{ transformOrigin: '100px 190px' }}>
      <path d="M100 62 V166" stroke={DEEP} strokeWidth="4" />
      {keys.map((k, i) => {
        const left = i % 2 === 0, y = 66 + Math.floor(i / 2) * 18, span = 26 + Math.floor(i / 2) * 9;
        return <path key={k} d={`M${left ? 97 : 103} ${y} h${left ? -span : span} l${left ? 7 : -7} 8 l${left ? -7 : 7} 8 h${left ? span : -span} Z`} fill={districtHex(k)} />;
      })}
      <path d="M28 162 H172 L150 190 H50 Z" fill="#8a5a44" />
      <path d="M28 162 H172 L168 168 H32 Z" fill={GLOW} />
      </g>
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
