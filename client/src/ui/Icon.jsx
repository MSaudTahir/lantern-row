// One small stroke-icon set, drawn inline so the app keeps working offline and adds no dependency.
// Drawn for this game on a 24x24 grid with 2px round strokes. A small solid shape in each picture
// echoes the lit windows on the cards.
const PATHS = {
  menu: <><path d="M4 7h16" /><path d="M4 12h16" /><path d="M4 17h16" /></>,
  settings: <><path d="M4 7h7M17 7h3M4 17h3M13 17h7" /><circle cx="14" cy="7" r="2.8" /><circle cx="10" cy="17" r="2.8" /></>,
  eye: <><path d="M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12z" /><circle cx="12" cy="12" r="2.6" /></>,
  dice: (
    <>
      <rect x="3.5" y="3.5" width="17" height="17" rx="3.5" />
      <circle cx="8.5" cy="8.5" r="1.3" fill="currentColor" stroke="none" />
      <circle cx="15.5" cy="15.5" r="1.3" fill="currentColor" stroke="none" />
      <circle cx="12" cy="12" r="1.3" fill="currentColor" stroke="none" />
    </>
  ),
  globe: <><circle cx="12" cy="12" r="9" /><path d="M3 12h18" /><path d="M12 3a15 15 0 0 1 0 18 15 15 0 0 1 0-18z" /></>,
  share: <><path d="M12 14.5V3.5M8 7l4-3.8L16 7" /><path d="M8 10.5H5.5v10h13v-10H16" /></>,
  lock: <><rect x="4.5" y="10.5" width="15" height="10" rx="2.4" /><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3" /></>,
  cards: <><path d="M8 6.5 15.5 4.4a1.6 1.6 0 0 1 2 1.1l3 10.8" /><rect x="3.5" y="7.5" width="11.5" height="13" rx="2" /><path d="M9.2 10.8 12 14l-2.8 3.2L6.5 14z" fill="currentColor" stroke="none" /></>,
  house: <><path d="M4 20v-8h16v8zM2.5 12h19" /><path d="M8 12V9.5M16 12V9.5" /><circle cx="8" cy="6.8" r="2.8" /><circle cx="16" cy="6.8" r="2.8" /><path d="M10.2 15h3.6v5h-3.6z" fill="currentColor" stroke="none" /></>,
  hotel: <><path d="M7 21V9l5-6 5 6v12z" /><circle cx="12" cy="11.5" r="2.4" /><path d="M10.5 17h3v4h-3z" fill="currentColor" stroke="none" /><path d="M3.5 21h17" /></>,
  check: <><path d="M4.5 12.5 9.5 17.5 19.5 7" /></>,
  trophy: <><path d="M4 20.5h16M6 20.5V13l6-4.5 6 4.5v7.5" /><path d="M10.3 15.5h3.4v5h-3.4z" fill="currentColor" stroke="none" /><path d="M12 1.8v3.4M5.5 4.2l2 2.4M18.5 4.2l-2 2.4" /></>,
  plus: <><path d="M12 5v14" /><path d="M5 12h14" /></>,
  minus: <><path d="M5 12h14" /></>,
  reset: <><path d="M3.5 12a8.5 8.5 0 1 0 2.6-6.1" /><path d="M3.5 4.5V10h5.5" /></>,
  left: <><path d="M14.5 5.5 8 12l6.5 6.5" /></>,
  right: <><path d="M9.5 5.5 16 12l-6.5 6.5" /></>,
  close: <><path d="M6 6l12 12" /><path d="M18 6 6 18" /></>,
  coins: <><path d="M12 2v2.5M8.5 4.5h7M8.5 19.5h7M12 19.5V22" /><path d="M8 7.5h8q3.6 4.5 0 9H8q-3.6-4.5 0-9z" /><path d="M12 14.8q-2.2-2 0-5 2.2 3 0 5z" fill="currentColor" stroke="none" /></>,
  bolt: <><path d="M12 12V3.5q5 .5 5 5zM12 12h8.5q-.5 5-5 5zM12 12v8.5q-5-.5-5-5zM12 12H3.5q.5-5 5-5z" /></>,
  ban: <><circle cx="12" cy="12" r="8.5" /><path d="M6 6l12 12" /></>,
  handshake: <><path d="M4 8.5h14M14.5 5 18 8.5 14.5 12M20 15.5H6M9.5 12 6 15.5 9.5 19" /></>,
  trash: <><path d="M4.5 7h15" /><path d="M9.5 7V5.5a1 1 0 0 1 1-1h3a1 1 0 0 1 1 1V7" /><path d="M6.5 7l1 12a1 1 0 0 0 1 1h7a1 1 0 0 0 1-1l1-12" /></>,
  arrowRight: <><path d="M4 12h15" /><path d="M13.5 6.5 20 12l-6.5 5.5" /></>,
  dot: <><circle cx="12" cy="12" r="3" fill="currentColor" stroke="none" /></>,
};

export default function Icon({ name, size = 18, className = '', strokeWidth = 2, style }) {
  const d = PATHS[name];
  if (!d) return null;
  return (
    <svg
      className={`icon ${className}`}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      style={style}
    >
      {d}
    </svg>
  );
}
