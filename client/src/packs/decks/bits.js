// Little pieces that several drawings share, written in the drawing language of ../kit/draw.jsx.
export const wheel = (x, y, r = 12) => `c ${x} ${y} ${r} K-;c ${x} ${y} ${r * 0.45} S-`;
export const wheels = (x, y, r = 12) => `${wheel(-x, y, r)};${wheel(x, y, r)}`;
export const eyes = (x, y, gap = 8, r = 2.6) => `g blink ${x} ${y};c ${x - gap} ${y} ${r} K-;c ${x + gap} ${y} ${r} K-;/`;
export const smile = (x, y, w = 7) => `l M${x - w} ${y} q${w} ${w} ${w * 2} 0 K 2.6`;
export const cloud = (x, y, k = 1, c = 'W-') => `t ${x} ${y} 0 ${k};c -11 0 8 ${c};c 0 -5 11 ${c};c 12 0 8 ${c};r -18 0 37 8 4 ${c};/`;
export const spark = (x, y, r = 6, c = 'W-') => `p M${x} ${y - r} L${x + r * 0.28} ${y - r * 0.28} L${x + r} ${y} L${x + r * 0.28} ${y + r * 0.28} L${x} ${y + r} L${x - r * 0.28} ${y + r * 0.28} L${x - r} ${y} L${x - r * 0.28} ${y - r * 0.28} Z ${c}`;
export const flame = (x, y, k = 1) => `t ${x} ${y} 0 ${k};g flicker 0 0;p M0 0 q-12 -8 -5 -20 q2 6 5 6 q-1 -8 5 -14 q10 16 5 24 q-3 4 -10 4 Z O;p M1 0 q-6 -4 -1 -11 q7 5 4 10 Z Y-;/;/`;
export const arrows = 'l M-34 -34 A48 48 0 0 1 34 -34 W 6;p M42 -26 L22 -28 L36 -44 Z W;l M34 36 A48 48 0 0 1 -34 36 W 6;p M-42 28 L-22 30 L-36 46 Z W';
