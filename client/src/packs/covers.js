// What every deck looks like from the outside: its card back, and the colours of the page around it.
// These ship with the page, so the deck picker can show all of them before any deck is loaded.
import { PALETTE, svgOf } from './kit/draw.jsx';

// id: [background, border, page colours light to dark, emblem in a 100-unit box, box lettering]
export const COVERS = {
  city: ['#2f6f5e', '#fbe9c4', ['#4a7568', '#30564d', '#1d3a36', '#101f20'], 'r -44 -14 28 54 1 R;r -16 -38 32 78 1 Y;r 16 -6 28 46 1 B;p M-48 -14 L-30 -30 L-12 -14 Z W;n 2 13 0;n 3 0 19;r -10 -30 7 10 0 K-;/;/;r -36 -2 11 13 0 W-;r 24 4 11 13 0 W-;r -36 22 12 18 0 K-;r 24 22 12 18 0 K-', 'slab'],
  cars: ['#b8352f', '#fbf6ea', ['#6b3340', '#46222f', '#2b1620', '#180d14'], 'r -46 -6 92 26 10 W;p M-28 -6 L-16 -28 H18 L32 -6 Z C;c -24 20 13 K-;c -24 20 5 S-;c 26 20 13 K-;c 26 20 5 S-;r 34 0 12 7 2 Y-', 'narrow'],
  corporate: ['#2f4a70', '#f7f5ef', ['#3d5272', '#2a3b56', '#1b283d', '#101827'], 'r -44 -18 88 56 7 N;l M-44 6 H44 K 4;p M-18 -18 V-30 H18 V-18 H9 V-22 H-9 V-18 Z K-;r -9 -2 18 17 3 Y', 'plain'],
  music: ['#5a2f86', '#ffc35c', ['#5a3a78', '#402659', '#28173a', '#160c22'], 'c 0 0 45 K;c 0 0 34 D-;c 0 0 30 K-;c 0 0 17 O;c 0 0 4 W-;p M0 0 L-30 -26 A40 40 0 0 1 -14 -37 Z W~', 'round'],
  movie: ['#7d1f2e', '#f5d58a', ['#6d2c3c', '#4a1b29', '#2f101a', '#19080f'], 'r -44 -8 88 50 5 K;r -36 14 72 4 0 W-;t 0 -6 -10;r -46 -26 92 17 3 W;n 4 24 0;p M-44 -9 L-34 -26 H-22 L-32 -9 Z K-;/;/', 'slab'],
  gaming: ['#2c2a78', '#ffd84a', ['#40409a', '#2b2a70', '#1b1a4a', '#0f0e2c'], 'p M-32 -24 H32 Q48 -24 52 24 Q52 38 38 34 L22 16 H-22 L-38 34 Q-52 38 -52 24 Q-48 -24 -32 -24 Z M;r -36 -7 22 7 1 K-;r -28.5 -14.5 7 22 1 K-;c 22 -10 6 Y;c 34 0 6 C', 'mono'],
  sports: ['#2f7d46', '#fbf6ea', ['#2f6a55', '#1f4c40', '#14322d', '#0a1c1a'], 'o M-24 -30 H-42 Q-44 -6 -16 -2 M24 -30 H42 Q44 -6 16 -2 Y 6;p M-26 -42 H26 Q28 4 0 10 Q-28 4 -26 -42 Z Y;r -5 8 10 18 0 Y;r -24 26 48 15 3 N;s 0 -18 13 W-', 'narrow'],
  family: ['#c25348', '#fff7e8', ['#8a5058', '#633842', '#41252f', '#23131a'], 'p M-44 -2 L0 -40 L44 -2 Z O;r -34 -4 68 46 2 W;p M0 34 Q-24 16 -13 6 Q-4 1 0 12 Q4 1 13 6 Q24 16 0 34 Z R;r 20 -38 11 20 1 N', 'round'],
  space: ['#262a66', '#ffd35c', ['#3c3f86', '#282a62', '#17173f', '#0b0b24'], 'c 0 2 30 O;l M-26 -4 Q0 -14 28 -8 M-27 10 Q0 2 29 8 Y 5;p M-27 -8 Q-58 4 -46 14 Q0 26 48 -8 Q56 -20 27 -13 L28 -8 Q44 -12 38 -5 Q0 18 -38 9 Q-42 4 -28 -1 Z W;g twinkle;s 38 -34 8 Y;s -40 -30 6 Y;/', 'round'],
  food: ['#c9582f', '#fffaf0', ['#4d8576', '#35645a', '#214640', '#122a28'], 'p M-44 12 A44 40 0 0 1 44 12 Z S;l M-30 0 A32 30 0 0 1 -12 -18 W 5;c 0 -32 7 Y;r -52 12 104 11 5 A;r -14 30 28 7 3 W-', 'round'],
  haunted: ['#3a2c5a', '#f0a848', ['#4a3c68', '#33284c', '#201932', '#100c1b'], 'p M-26 40 V-10 Q-26 -40 0 -40 Q26 -40 26 -10 V40 L17 31 L8 40 L0 31 L-8 40 L-17 31 Z W;e -9 -10 5 7.5 K-;e 9 -10 5 7.5 K-;e 0 8 5 6 K-', 'serif'],
  ocean: ['#1f6f8a', '#fbe7c2', ['#2c6f88', '#1c4f68', '#103549', '#081e2d'], 'p M-9 26 L-42 -6 Q-38 -36 0 -40 Q38 -36 42 -6 L9 26 Z F;l M-6 22 L-26 -20 M0 22 V-31 M6 22 L26 -20 O 4.5;r -14 24 28 12 4 F', 'plain'],
  myths: ['#34508c', '#f0d48a', ['#6a6086', '#4a4467', '#2f2b48', '#19172a'], 'p M-48 -12 L0 -42 L48 -12 Z W;r -46 -12 92 9 1 A;n 4 24 0;r -43 -3 13 32 1 W;/;r -50 29 100 10 1 A;c 0 -23 6 Y', 'serif'],
  trains: ['#7a2f28', '#f6cf7a', ['#4a5a6c', '#33414f', '#212b38', '#11171f'], 'r -30 -40 60 60 12 K;r -22 -32 44 22 4 C;c 0 6 10 Y;r -38 18 76 9 2 R;p M-30 27 H30 L42 40 H-42 Z S;l M-14 28 L-18 40 M0 28 V40 M14 28 L18 40 K 3', 'slab'],
  dinos: ['#4f7a45', '#fdf6e3', ['#5e7550', '#42563a', '#2a3a28', '#151f16'], 'p M-46 24 Q-50 -12 -22 -16 Q-8 -40 18 -36 Q44 -30 42 -6 Q40 10 24 14 H-6 L-40 30 Z W;c 18 -14 9 K-;c 21 -17 2.6 Y-;e -34 0 3.4 4.6 K-;p M-36 28 l3 10 l6 -13 l4 11 l6 -14 l4 11 l6 -13 l4 10 l5 -12 Z W', 'round'],
};

// The first two decks have hand-drawn card backs of their own, so these are only for their boxes.
export const BOXES = {
  'lantern-row': ['#2f4a80', '#ffd27a', null, 'l M0 -46 V-34 K- 4;r -13 -36 26 9 3 K-;p M-22 -27 H22 Q40 2 22 31 H-22 Q-40 2 -22 -27 Z Y;l M-11 -26 Q-20 2 -11 30 M11 -26 Q20 2 11 30 O- 3;g flicker 0 14;p M0 18 Q-15 6 0 -16 Q15 6 0 18 Z O;/;r -14 31 28 8 3 K-;l M0 39 V48 K- 4', 'plain'],
  mainboard: ['#24407a', '#8dffb8', null, 'a 4 0 0;n 4 18 0;l M-27 -30 V-45 A- 5;/;/;r -33 -33 66 66 8 K;r -22 -22 44 44 5 B-;p M5 -20 L-15 5 H-2 L-6 20 L15 -5 H2 Z L', 'mono'],
  ...COVERS,
};

const svg = (inner, bg, line) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 280" preserveAspectRatio="none"><rect width="200" height="280" fill="${bg}"/><g stroke="${line}" stroke-width="3" fill="none" opacity="0.22">${Array.from({ length: 12 }, (_, i) => `<path d="M${i * 40 - 240} 280 L${i * 40 + 40} 0"/>`).join('')}</g><circle cx="100" cy="140" r="64" fill="${bg}"/><g transform="translate(100 74) scale(0.92)">${inner}</g><g transform="translate(100 206) rotate(180) scale(0.92)">${inner}</g><path d="M14 140 H186" stroke="${line}" stroke-width="5"/><rect x="7" y="7" width="186" height="266" rx="9" fill="none" stroke="${line}" stroke-width="4"/></svg>`;

document.head.append(Object.assign(document.createElement('style'), {
  textContent: Object.entries(COVERS).map(([id, [bg, line, page, emblem]]) => `
[data-pack='${id}'][data-pack] { --card-back: ${bg} url("data:image/svg+xml,${encodeURIComponent(svg(svgOf(emblem, PALETTE, 4), bg, line)).replace(/'/g, '%27')}") center / 100% 100%; }
html[data-pack='${id}'] { ${page.map((c, i) => `--felt-${i + 1}: ${c};`).join(' ')} }`).join(''),
}));
