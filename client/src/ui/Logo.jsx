// The game's banner: two cards and a golden third behind a ribbon with the name. The letters are
// drawn, so it looks the same on every device. `play` deals it in, for the opening.
const LETTERS = {
  T: [30, 'M1 0H29M15 0V40'], H: [30, 'M2 0V40M28 0V40M2 20H28'], I: [4, 'M2 0V40'],
  R: [29, 'M2 40V0H15a11.5 11.5 0 0 1 0 23H2M15 23L28 40'], D: [31, 'M2 0H10a20 20 0 0 1 0 40H2Z'],
  S: [28, 'M26 6Q22 0 14 0Q2 0 2 10Q2 18 14 20Q26 22 26 30Q26 40 14 40Q5 40 2 33'], E: [25, 'M25 0H2V40H25M2 20H21'],
};
const GAP = 15, SPACE = 36;
const placed = [];
let run = 0;
for (const [w, word] of ['THIRD', 'SET'].entries()) {
  if (w) run += SPACE - GAP;
  for (const ch of word) { placed.push({ d: LETTERS[ch][1], x: run, gold: w === 1 }); run += LETTERS[ch][0] + GAP; }
}
const WIDTH = run - GAP;

const CARDS = [
  { turn: -16, x: 178, body: '#3a7d86', ink: '#fbf6ea' },
  { turn: 16, x: 302, body: '#c8505a', ink: '#fbf6ea' },
  { turn: 0, x: 240, body: '#ffc35c', ink: '#2a2200' },
];

export default function Logo({ play, className = '' }) {
  return (
    <svg className={`logo${play ? ' play' : ''} ${className}`} viewBox="0 0 480 200" role="img" aria-label="Third Set">
      {CARDS.map((c, i) => (
        <g key={i} className="logo-card" style={{ '--i': i }}>
          <g transform={`translate(${c.x} ${c.turn ? 80 : 68}) rotate(${c.turn})`}>
            <rect x="-42" y="-58" width="84" height="118" rx="9" fill="#0d1426" />
            <rect x="-38" y="-54" width="76" height="110" rx="6" fill={c.body} />
            {/* one, two, three: a mark for each set */}
            {Array.from({ length: [1, 2, 3][i] }, (_, k) => (
              <path key={k} d="M0 -9L8 0L0 9L-8 0Z" fill={c.ink} transform={`translate(${(k - i / 2) * 21} -30)`} />
            ))}
          </g>
        </g>
      ))}
      <g className="logo-ribbon">
        <path d="M6 104H66V172H6L24 138Z M474 104H414V172H474L456 138Z" fill="#8a4a1c" />
        <path d="M40 160L66 160V174Z M440 160L414 160V174Z" fill="#4c260c" />
        <path d="M40 88H440V160H40Z" fill="#22315a" />
        <path d="M40 91.5H440M40 156.5H440" stroke="#ffc35c" strokeWidth="3.5" />
      </g>
      <g transform={`translate(${240 - WIDTH / 2} 104)`} fill="none" strokeLinecap="square" strokeLinejoin="round">
        {placed.map((l, i) => (
          <g key={i} className="logo-letter" style={{ '--i': i }}>
            <path d={l.d} transform={`translate(${l.x} 4)`} stroke="#0b1122" strokeWidth="11" />
            <path d={l.d} transform={`translate(${l.x} 0)`} stroke={l.gold ? '#ffc35c' : '#fbf6ea'} strokeWidth="9" />
          </g>
        ))}
      </g>
    </svg>
  );
}
