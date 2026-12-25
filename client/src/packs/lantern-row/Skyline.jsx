import { GLOW } from '../../cards/cardArt.js';

// Each district has its own roofline, so a set can be told apart without its colour.
// A building is [x, width, height, roof]; everything stands on y = 0.
const TOWNS = {
  brown: [[0, 44, 34, 'gable'], [46, 30, 26, 'chimney'], [78, 48, 38, 'gable'], [128, 28, 28, 'chimney'], [158, 42, 34, 'gable']],
  lightblue: [[4, 38, 24, 'gable'], [52, 34, 42, 'mill'], [98, 44, 22, 'gable'], [152, 38, 30, 'tree']],
  pink: [[0, 36, 30, 'flat'], [40, 62, 36, 'dome'], [106, 34, 46, 'flat'], [146, 54, 32, 'dome']],
  orange: [[2, 46, 20, 'awning'], [52, 46, 26, 'awning'], [102, 46, 20, 'awning'], [152, 46, 28, 'awning']],
  red: [[0, 50, 28, 'saw'], [54, 24, 42, 'chimney'], [82, 62, 28, 'saw'], [148, 22, 48, 'chimney'], [172, 28, 26, 'flat']],
  yellow: [[0, 34, 40, 'step'], [38, 34, 48, 'step'], [76, 48, 36, 'step'], [128, 32, 50, 'step'], [164, 36, 40, 'step']],
  green: [[2, 40, 26, 'tree'], [46, 40, 24, 'gable'], [90, 40, 34, 'tree'], [134, 34, 24, 'tree'], [170, 30, 30, 'tree']],
  darkblue: [[0, 50, 28, 'flat'], [56, 24, 58, 'beacon'], [88, 50, 26, 'mast'], [144, 52, 30, 'mast']],
  railroad: [[14, 76, 16, 'boat'], [112, 76, 16, 'boat']],
  utility: [[0, 40, 28, 'flat'], [46, 34, 44, 'tank'], [86, 44, 30, 'saw'], [138, 34, 44, 'tank'], [176, 24, 28, 'flat']],
};

function Building({ x, w, h, roof, fill }) {
  const t = -h, c = x + w / 2, r = x + w;
  const body = <rect x={x} y={t} width={w} height={h} fill={fill} />;
  const shape = {
    flat: null,
    gable: <path d={`M${x - 3} ${t} L${c} ${t - 17} L${r + 3} ${t} Z`} fill={fill} />,
    chimney: <path d={`M${x + 4} ${t} V${t - 15} H${x + 14} V${t} Z`} fill={fill} />,
    dome: <path d={`M${x + 4} ${t} A${w / 2 - 4} ${w / 2 - 6} 0 0 1 ${r - 4} ${t} Z M${c - 1.5} ${t - w / 2} h3 v10 h-3 Z`} fill={fill} />,
    saw: <path d={`M${x} ${t} V${t - 14} L${x + w / 3} ${t} V${t - 14} L${x + (w * 2) / 3} ${t} V${t - 14} L${r} ${t} Z`} fill={fill} />,
    step: <path d={`M${x} ${t} V${t - 6} H${x + w * 0.2} V${t - 12} H${x + w * 0.36} V${t - 19} H${x + w * 0.64} V${t - 12} H${x + w * 0.8} V${t - 6} H${r} V${t} Z`} fill={fill} />,
    awning: <path d={`M${x - 3} ${t + 5} L${x + 4} ${t - 9} H${r - 4} L${r + 3} ${t + 5} Z`} fill={fill} />,
    mast: <path d={`M${c - 1.2} ${t} V${t - 34} H${c + 1.2} V${t} Z M${c + 3} ${t - 31} L${c + 19} ${t - 6} H${c + 3} Z`} fill={fill} />,
    mill: <g fill={fill}><path d={`M${x} ${t} L${c} ${t - 12} L${r} ${t} Z`} /><g className="m-turn" style={{ transformOrigin: `${c}px ${t - 4}px` }}>{[25, 115, 205, 295].map((a) => <rect key={a} x={c - 2.5} y={t - 30} width="5" height="25" transform={`rotate(${a} ${c} ${t - 4})`} />)}</g></g>,
    tank: <path d={`M${x - 3} ${t} V${t - 16} Q${c} ${t - 28} ${r + 3} ${t - 16} V${t} Z`} fill={fill} />,
    beacon: <path d={`M${x + 3} ${t} V${t - 11} L${c} ${t - 21} L${r - 3} ${t - 11} V${t} Z`} fill={fill} />,
  }[roof];
  if (roof === 'tree') {
    return <g fill={fill}><rect x={c - 2} y={-h} width="4" height={h} /><circle cx={c} cy={-h} r={w * 0.42} /><circle cx={c - w * 0.28} cy={-h + 9} r={w * 0.28} /><circle cx={c + w * 0.28} cy={-h + 9} r={w * 0.28} /></g>;
  }
  if (roof === 'boat') {
    return <g fill={fill}><path d={`M${x} ${-h} H${r} L${r - 13} 0 H${x + 13} Z`} /><rect x={x + 17} y={-h - 15} width={w - 36} height="15" /><rect x={c - 5} y={-h - 31} width="10" height="17" /></g>;
  }
  return <g>{shape}{body}</g>;
}

export default function Skyline({ district, y, fill, scale = 1, lit = true }) {
  const town = TOWNS[district];
  return (
    <g transform={`translate(0 ${y}) scale(1 ${scale})`}>
      {town.map(([x, w, h, roof]) => <Building key={x} x={x} w={w} h={h} roof={roof} fill={fill} />)}
      {lit && town.filter(([, , , roof]) => roof !== 'tree').flatMap(([x, w, h, roof], i) => (
        [0.25, 0.62].filter((_, k) => (i + k) % 3 !== 2).map((f, k) => (
          <rect key={`${x}-${f}`} className={`m-twinkle m-d${(i + k * 2) % 4}`} x={x + w * f} y={roof === 'boat' ? -h - 10 : -h + 7} width="5" height="7" rx="1" fill={GLOW} />
        ))
      ))}
    </g>
  );
}
