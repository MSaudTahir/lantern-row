import { W, H, districtHex, inkOn, mix, wrapText } from '../../cards/cardArt.js';
import { COLORS } from '../active.js';
import Machine from './machines.jsx';
import { Chip, Face, INK, LIT, Pattern, SCREEN, STEEL, S, Title, tintsOf } from './kit.jsx';

// Rent is a signal meter: one more block for every part held, and the last bar lights up because
// the set is complete.
function Meter({ district, base, block = 9, x = 16, width = W - 32 }) {
  const { rent, size } = COLORS[district];
  const gap = 6, w = (width - gap * (size - 1)) / size;
  return rent.map((r, i) => {
    const done = i === size - 1, left = x + i * (w + gap), top = base - (i + 1) * (block + 2);
    const c = done ? LIT : mix(districtHex(district), '#ffffff', 0.12);
    return (
      <g key={i}>
        {Array.from({ length: i + 1 }, (_, k) => <rect key={k} className={done ? `m-twinkle m-d${k}` : ''} x={left} y={base - (k + 1) * (block + 2) + 2} width={w} height={block} rx="1.5" fill={c} />)}
        <text x={left + w / 2} y={top - 3} textAnchor="middle" fontSize="17" fontWeight="800" fill={done ? LIT : SCREEN}>{r}</text>
      </g>
    );
  });
}

function PartFace({ card }) {
  const key = card.colors[0], hex = districtHex(key);
  return (
    <Face bg={hex}>
      <Pattern district={key} fill={mix(hex, INK, 0.13)} y={46} />
      <g transform="translate(100 111)"><Machine name={card.name} tints={tintsOf(hex)} /></g>
      <rect width={W} height="44" fill={INK} /><rect y="44" width={W} height="3" fill={mix(hex, '#ffffff', 0.45)} />
      <rect y="178" width={W} height={H - 178} fill={INK} /><rect y="178" width={W} height="3" fill={mix(hex, INK, 0.45)} />
      <Title lines={wrapText(card.name, 11)} x={50} y={22} width={W - 58} size={17} fill={SCREEN} anchor="start" />
      <text x="16" y="198" fontSize="10.5" fontWeight="700" fill={mix(hex, '#ffffff', 0.4)}>{COLORS[key].name.toUpperCase()} RENT</text>
      <Meter district={key} base={271} block={COLORS[key].size > 3 ? 11 : 14} />
      <Chip value={card.value} />
    </Face>
  );
}

function Half({ district, value }) {
  const hex = districtHex(district);
  return (
    <g>
      <rect width={W} height={H / 2} fill={INK} />
      <rect y="42" width={W} height="26" fill={hex} /><Pattern district={district} fill={mix(hex, INK, 0.45)} y={43} cols={9} rows={1} scale={0.56} />
      <Title lines={[COLORS[district].name]} x={50} y={22} width={W - 60} size={20} fill={mix(hex, '#ffffff', 0.45)} anchor="start" />
      <Meter district={district} base={132} block={COLORS[district].size > 3 ? 8 : 9} />
      <Chip value={value} />
    </g>
  );
}

// Two sets joined end to end, each the right way up from its own side. The side in play faces you.
function LinkFace({ card, color }) {
  const [a, b] = color === card.colors[1] ? [card.colors[1], card.colors[0]] : card.colors;
  return (
    <Face>
      <Half district={a} value={card.value} />
      <g transform={`rotate(180 ${W / 2} ${H / 2})`}><Half district={b} value={card.value} /></g>
      <rect y={H / 2 - 2} width={W} height="4" fill={STEEL} />
    </Face>
  );
}

function AdapterFace({ card, color }) {
  return (
    <Face bg="#232c47">
      <Title lines={wrapText(card.name, 10)} x={W / 2} y={29} width={W - 30} size={20} fill={SCREEN} />
      {Object.keys(COLORS).map((k, i) => {
        const left = i < 5, y = 72 + (i % 5) * 27, dir = left ? -1 : 1, hex = districtHex(k);
        return (
          <g key={k}>
            <path d={`M100 134 C${100 + dir * 40} 134 ${100 + dir * 30} ${y} ${100 + dir * 62} ${y}`} stroke={hex} strokeWidth="6" {...S} />
            <path className={`m-pour m-d${i % 4}`} d={`M100 134 C${100 + dir * 40} 134 ${100 + dir * 30} ${y} ${100 + dir * 62} ${y}`} stroke={INK} strokeWidth="1.6" opacity="0.5" {...S} />
            <rect x={left ? 22 : 158} y={y - 9} width="20" height="18" rx="3" fill={hex} /><path d={`M${left ? 22 : 178} ${y - 4} h${dir * 9} M${left ? 22 : 178} ${y + 4} h${dir * 9}`} stroke={STEEL} strokeWidth="3" />
          </g>
        );
      })}
      <rect x="72" y="102" width="56" height="64" rx="9" fill={INK} stroke={STEEL} strokeWidth="3" /><circle className="m-twinkle" cx="100" cy="134" r="13" fill={LIT} />
      <rect y="212" width={W} height={H - 212} fill={INK} />
      {color ? (
        <><rect x="12" y="224" width={W - 24} height="44" rx="6" fill={districtHex(color)} /><Title lines={[COLORS[color].name]} x={W / 2} y={246} width={W - 46} size={21} fill={inkOn(districtHex(color))} /></>
      ) : (
        <text textAnchor="middle" fontSize="11.5" fontWeight="600" fill={SCREEN}><tspan x={W / 2} y="240">Fits any set.</tspan><tspan x={W / 2} y="257">Never spent as money.</tspan></text>
      )}
    </Face>
  );
}

export default function PropertyFace({ card, color }) {
  if (card.colors === 'any') return <AdapterFace card={card} color={color} />;
  if (card.wild) return <LinkFace card={card} color={color} />;
  return <PartFace card={card} />;
}
