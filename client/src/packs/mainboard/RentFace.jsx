import { districtHex, inkOn, mix } from '../../cards/cardArt.js';
import { COLORS } from '../active.js';
import { Caption, Traces } from './ActionFace.jsx';
import { Chip, Face, INK, Pattern, STEEL, Title, led } from './kit.jsx';

// A monitor listing the sets it will bill.
export default function RentFace({ card }) {
  const any = card.colors === 'any';
  const keys = any ? Object.keys(COLORS) : card.colors;
  const h = 96 / keys.length;
  return (
    <Face bg={any ? '#232c47' : '#3a4a70'}>
      <Traces />
      <path d="M88 150 H124 L130 168 H82 Z" fill={STEEL} /><rect x="66" y="166" width="80" height="8" rx="3" fill={INK} />
      <rect x="46" y="38" width="120" height="114" rx="8" fill={INK} stroke={STEEL} strokeWidth="2.5" />
      {keys.map((k, i) => (
        <g key={k}>
          <rect className={any ? `m-twinkle m-d${i % 4}` : ''} x="53" y={45 + i * h} width="106" height={h} fill={districtHex(k)} />
          {!any && <><Pattern district={k} fill={mix(districtHex(k), INK, 0.16)} x={55} y={46 + i * h} cols={3} rows={1} scale={0.86} /><Title lines={[COLORS[k].name]} x={106} y={45 + (i + 0.5) * h} width={94} size={18} fill={inkOn(districtHex(k))} /></>}
        </g>
      ))}
      {led(156, 146.5, '#8dffb8', 0, 2.4)}
      <Caption title={any ? 'Rent, any set' : card.name} text={card.desc} /><Chip value={card.value} />
    </Face>
  );
}
