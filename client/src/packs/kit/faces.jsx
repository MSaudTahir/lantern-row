import { W, H, FONT, FONTS, districtHex, fitSize, inkOn, mix, wrapText } from '../../cards/cardArt.js';
import { COLORS, moneyWords } from '../active.js';
import { Art, PALETTE, tints } from './draw.jsx';

// The card faces of every deck written in the drawing language. A deck picks one of three frames, a
// rent meter, a corner badge and a font; its own drawings do the rest.
const BADGES = {
  disc: 'c 0 0 17 K-;c 0 0 14.5 W-',
  tag: 'r -17 -17 34 34 7 K-;r -14 -14 28 28 5 W-',
  shield: 'p M-17 -16 H17 V3 Q14 15 0 20 Q-14 15 -17 3 Z K-;p M-14 -13 H14 V2 Q11 12 0 16 Q-11 12 -14 2 Z W-',
  ticket: 'p M-19 -15 H19 V-5 a5 5 0 0 0 0 10 V15 H-19 V5 a5 5 0 0 0 0 -10 Z K-;p M-16 -12 H16 V-7 a8 8 0 0 0 0 14 V12 H-16 V7 a8 8 0 0 0 0 -14 Z W-',
  gem: 'p M-9 -18 H9 L18 -9 V9 L9 18 H-9 L-18 9 V-9 Z K-;p M-8 -15 H8 L15 -8 V8 L8 15 H-8 L-15 8 V-8 Z W-',
  bolt: 'a 8 0 0;r -3.5 -20 7 8 2 K-;/;c 0 0 16 K-;c 0 0 13 W-',
};

// The fewest lines that fit, broken as evenly as possible so no word ends up alone.
function balance(text, most) {
  let best = wrapText(text, most);
  for (let n = most - 1; n > 8; n--) {
    const next = wrapText(text, n);
    if (next.length > best.length) break;
    best = next;
  }
  return best;
}

export function makeFaces(deck) {
  const pal = { ...PALETTE, ...deck.colours };
  const { K: INK, W: PAPER } = pal;
  const font = FONTS[deck.font] || FONT;
  const LIT = deck.lit;
  const tinted = (hex) => ({ ...pal, ...tints(hex, INK) });

  const Face = ({ bg, children }) => (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" height="100%" style={{ display: 'block' }} fontFamily={font}>
      <rect width={W} height={H} fill={bg} />
      {children}
    </svg>
  );
  const Badge = ({ value }) => (
    <g>
      <Art src={BADGES[deck.badge]} pal={pal} transform="translate(23 23)" />
      <text x="23" y={value > 9 ? 29 : 30.5} textAnchor="middle" fontSize={value > 9 ? 16 : 21} fontWeight="800" fill={INK}>{value}</text>
    </g>
  );
  const Title = ({ lines, x = W / 2, y, width, size, fill, anchor = 'middle' }) => {
    const fs = fitSize(lines, width, size, font);
    return (
      <text textAnchor={anchor} fontSize={fs} fontWeight="800" fill={fill}>
        {lines.map((l, i) => <tspan key={i} x={x} y={y + (i - (lines.length - 1) / 2) * (fs + 2) + fs * 0.35}>{l}</tspan>)}
      </text>
    );
  };

  // One small repeating mark per set, so a set never depends on its colour alone.
  const Pattern = ({ district, fill, x = 0, y = 0, cols = 5, rows = 3, scale = 1 }) => {
    const src = deck.marks[Object.keys(COLORS).indexOf(district)];
    return Array.from({ length: rows * cols }, (_, i) => (
      <Art key={i} src={src} edge={0} pal={{ ...pal, T: fill }} tag={fill}
        transform={`translate(${x + ((i % cols) * 40 + 20) * scale} ${y + (Math.floor(i / cols) * 44 + 22) * scale}) scale(${scale})`} />
    ));
  };

  // Rent climbs by one step for each card held; the last step is lit, because the set is complete.
  const Meter = ({ district, base, step, dark, x = 16, width = W - 32 }) => {
    const { rent, size } = COLORS[district];
    const gap = 6, w = (width - gap * (size - 1)) / size, hex = districtHex(district);
    return rent.map((r, i) => {
      const done = i === size - 1, left = x + i * (w + gap), mid = left + w / 2, top = base - (i + 1) * step;
      const fill = done ? LIT : mix(hex, dark ? '#ffffff' : INK, dark ? 0.12 : 0.1);
      const cls = done ? 'm-twinkle' : '';
      return (
        <g key={i}>
          {deck.meter === 'cols' && <path className={cls} d={`M${left} ${base} V${top + 5} a5 5 0 0 1 5 -5 H${left + w - 5} a5 5 0 0 1 5 5 V${base} Z`} fill={fill} />}
          {deck.meter === 'blocks' && Array.from({ length: i + 1 }, (_, k) => <path key={k} className={done ? `m-twinkle m-d${k}` : ''} d={`M${left} ${base - k * step - 2} h${w} v${2 - step} h${-w} Z`} fill={fill} />)}
          {deck.meter === 'pips' && Array.from({ length: i + 1 }, (_, k) => <path key={k} className={done ? `m-twinkle m-d${k}` : ''} d={`M${mid - step * 0.4} ${base - (k + 0.5) * step} a${step * 0.4} ${step * 0.4} 0 1 0 ${step * 0.8} 0 a${step * 0.4} ${step * 0.4} 0 1 0 ${-step * 0.8} 0 Z`} fill={fill} stroke={dark ? 'none' : INK} strokeWidth="1.5" />)}
          <text x={mid} y={top - 4} textAnchor="middle" fontSize="17" fontWeight="800" fill={dark ? (done ? LIT : PAPER) : INK}>{r}</text>
        </g>
      );
    });
  };

  const Picture = ({ card, x, y, scale = 1 }) => (
    <Art src={deck.pictures[card.name]} pal={tinted(districtHex(card.colors[0]))} transform={`translate(${x} ${y}) scale(${scale})`} />
  );

  // Name on a dark strip along the top, picture, rent on a dark panel.
  const Strip = ({ card, k, hex }) => (
    <Face bg={hex}>
      <Pattern district={k} fill={mix(hex, INK, 0.13)} y={46} />
      <Picture card={card} x={100} y={112} />
      <rect width={W} height="44" fill={INK} /><rect y="44" width={W} height="3" fill={mix(hex, '#ffffff', 0.45)} />
      <rect y="178" width={W} height={H - 178} fill={INK} /><rect y="178" width={W} height="3" fill={mix(hex, INK, 0.45)} />
      <Title lines={wrapText(card.name, 12)} x={50} y={22} width={W - 60} size={18} fill={PAPER} anchor="start" />
      <text x="16" y="198" fontSize="11" fontWeight="700" fill={mix(hex, '#ffffff', 0.4)}>{COLORS[k].name} rent</text>
      <Meter district={k} base={270} step={COLORS[k].size > 3 ? 13 : 16} dark />
      <Badge value={card.value} />
    </Face>
  );
  // A framed print on paper, with its name underneath.
  const Print = ({ card, k, hex }) => (
    <Face bg={PAPER}>
      <rect x="9" y="9" width={W - 18} height="140" rx="7" fill={hex} />
      <g transform="translate(9 9)"><Pattern district={k} fill={mix(hex, INK, 0.12)} x={-9} y={4} /></g>
      <Picture card={card} x={104} y={80} scale={1.02} />
      <path d={`M9 9 H${W - 9} V149 H9 Z`} fill="none" stroke={INK} strokeWidth="3.5" strokeLinejoin="round" />
      <Title lines={[card.name]} y={165} width={W - 26} size={21} fill={INK} />
      <text x={W / 2} y="191" textAnchor="middle" fontSize="11" fontWeight="700" fill={mix(hex, INK, 0.5)}>{COLORS[k].name} rent</text>
      <Meter district={k} base={271} step={COLORS[k].size > 3 ? 13 : 16} />
      <Badge value={card.value} />
    </Face>
  );
  // The picture fills the card and the numbers sit on a plate at the foot.
  const Plate = ({ card, k, hex }) => (
    <Face bg={hex}>
      <Pattern district={k} fill={mix(hex, INK, 0.12)} rows={4} />
      <Picture card={card} x={100} y={100} scale={1.12} />
      <rect x="7" y="170" width={W - 14} height={H - 177} rx="10" fill={PAPER} stroke={INK} strokeWidth="3" />
      <Title lines={[card.name]} y={185} width={W - 34} size={18} fill={INK} />
      <Meter district={k} base={267} step={COLORS[k].size > 3 ? 11 : 14} />
      <Title lines={[COLORS[k].name]} x={W - 12} y={19} width={130} size={16} fill={inkOn(hex)} anchor="end" />
      <Badge value={card.value} />
    </Face>
  );
  const Frame = { strip: Strip, print: Print, plate: Plate }[deck.frame];
  const darkHalf = deck.frame === 'strip';

  const Half = ({ district, value }) => {
    const hex = districtHex(district);
    return (
      <g>
        <rect width={W} height={H / 2} fill={darkHalf ? INK : PAPER} />
        <rect width={W} height="44" fill={hex} /><Pattern district={district} fill={mix(hex, INK, 0.16)} cols={5} rows={1} />
        <Title lines={[COLORS[district].name]} x={50} y={23} width={W - 62} size={21} fill={inkOn(hex)} anchor="start" />
        <Meter district={district} base={131} step={COLORS[district].size > 3 ? 13 : 15} dark={darkHalf} />
        <Badge value={value} />
      </g>
    );
  };
  const Both = ({ card, color }) => {
    const [a, b] = color === card.colors[1] ? [card.colors[1], card.colors[0]] : card.colors;
    return (
      <Face bg={PAPER}>
        <Half district={a} value={card.value} />
        <g transform={`rotate(180 ${W / 2} ${H / 2})`}><Half district={b} value={card.value} /></g>
        <rect y={H / 2 - 2} width={W} height="4" fill={LIT} />
      </Face>
    );
  };
  // Any set at all: the ten colours fan out behind the deck's own mascot.
  const Any = ({ card, color }) => (
    <Face bg={deck.night}>
      {Object.keys(COLORS).map((k, i) => {
        const p = (d) => `${100 + Math.cos(((i + d) * Math.PI) / 5 - Math.PI / 2) * 170} ${116 + Math.sin(((i + d) * Math.PI) / 5 - Math.PI / 2) * 170}`;
        return <path key={k} className={`m-twinkle m-d${i % 4}`} d={`M100 116 L${p(-0.5)} L${p(0.5)} Z`} fill={districtHex(k)} />;
      })}
      <circle cx="100" cy="116" r="62" fill={deck.night} stroke={INK} strokeWidth="4" />
      <Art src={deck.wild} pal={pal} transform="translate(100 116)" />
      <rect y="194" width={W} height={H - 194} fill={PAPER} /><rect y="194" width={W} height="4" fill={INK} />
      <Title lines={[card.name]} y={213} width={W - 24} size={21} fill={INK} />
      {color ? (
        <><rect x="12" y="230" width={W - 24} height="40" rx="7" fill={districtHex(color)} stroke={INK} strokeWidth="2.5" /><Title lines={[COLORS[color].name]} y={250} width={W - 46} size={20} fill={inkOn(districtHex(color))} /></>
      ) : (
        <text textAnchor="middle" fontSize="12" fontWeight="600" fill={INK}><tspan x={W / 2} y="244">Fits any set.</tspan><tspan x={W / 2} y="260">Never spent as money.</tspan></text>
      )}
    </Face>
  );

  const Caption = ({ title, text }) => (
    <>
      <rect y="180" width={W} height={H - 180} fill={PAPER} /><rect y="180" width={W} height="4" fill={INK} />
      <Title lines={[title]} y={203} width={W - 24} size={22} fill={INK} />
      <text textAnchor="middle" fontSize="12" fontWeight="600" fill={mix(INK, PAPER, 0.15)}>{balance(text, deck.font === 'mono' ? 23 : 28).map((l, i) => <tspan key={i} x={W / 2} y={231 + i * 15}>{l}</tspan>)}</text>
    </>
  );

  return {
    property({ card, color }) {
      if (card.colors === 'any') return <Any card={card} color={color} />;
      if (card.wild) return <Both card={card} color={color} />;
      const k = card.colors[0];
      return <Frame card={card} k={k} hex={districtHex(k)} />;
    },
    action({ card }) {
      const [bg, src] = deck.actions[card.action];
      return (
        <Face bg={pal[bg] || bg}>
          <g opacity="0.13"><Art src={deck.texture} edge={0} pal={{ ...pal, T: '#ffffff' }} tag="tex" /></g>
          <Art src={src} pal={{ ...pal, ...tints(pal[bg] || bg, INK) }} transform="translate(104 100) scale(1.08)" />
          <Caption title={card.name} text={card.desc} /><Badge value={card.value} />
        </Face>
      );
    },
    rent({ card }) {
      const any = card.colors === 'any', keys = any ? Object.keys(COLORS) : card.colors, h = 84 / keys.length;
      return (
        <Face bg={deck.night}>
          <g opacity="0.13"><Art src={deck.texture} edge={0} pal={{ ...pal, T: '#ffffff' }} tag="tex" /></g>
          <Art src={deck.sign} pal={pal} transform="translate(108 98)" />
          {keys.map((k, i) => (
            <g key={k}>
              <rect className={any ? `m-twinkle m-d${i % 4}` : ''} x="57" y={56 + i * h} width="102" height={h} fill={districtHex(k)} />
              {!any && <><Pattern district={k} fill={mix(districtHex(k), INK, 0.14)} x={57} y={57 + i * h} cols={3} rows={1} scale={0.85} /><Title lines={[COLORS[k].name]} x={108} y={56 + (i + 0.5) * h} width={92} size={18} fill={inkOn(districtHex(k))} /></>}
            </g>
          ))}
          <path d="M57 56 h102 v84 h-102 Z" fill="none" stroke={INK} strokeWidth="3" />
          <Caption title={any ? 'Rent, any set' : card.name} text={card.desc} /><Badge value={card.value} />
        </Face>
      );
    },
    // Count them: a card worth four shows four.
    money({ card }) {
      const rows = { 1: [1], 2: [2], 3: [3], 4: [2, 2], 5: [2, 3], 10: [5, 5] }[card.value];
      const k = card.value === 1 ? 2 : card.value === 2 ? 1.5 : card.value === 3 ? 1.15 : card.value === 10 ? 0.74 : 1.05;
      const hue = { 1: 'lightblue', 2: 'green', 3: 'yellow', 4: 'pink', 5: 'darkblue', 10: 'red' }[card.value];
      return (
        <Face bg={mix(districtHex(hue), INK, 0.3)}>
          <g opacity="0.13"><Art src={deck.texture} edge={0} pal={{ ...pal, T: '#ffffff' }} tag="tex" /></g>
          {rows.flatMap((n, r) => Array.from({ length: n }, (_, i) => (
            <Art key={`${r}${i}`} src={deck.coin} pal={pal} transform={`translate(${102 + (i - (n - 1) / 2) * 48 * k} ${112 + (r - (rows.length - 1) / 2) * 62 * k}) scale(${k})`} />
          )))}
          <rect y="196" width={W} height={H - 196} fill={PAPER} /><rect y="196" width={W} height="4" fill={INK} />
          <Title lines={[moneyWords(card.value)]} y={239} width={W - 30} size={34} fill={INK} />
          <Badge value={card.value} />
        </Face>
      );
    },
  };
}
