// One small stroke-icon set, drawn inline so the app keeps working offline and adds no dependency.
// Geometry follows the usual 24x24 open-source icon grid (2px strokes, round caps), so the icons
// look like a set rather than a pile of emoji that render differently on every platform.
const PATHS = {
  menu: <><path d="M4 7h16" /><path d="M4 12h16" /><path d="M4 17h16" /></>,
  settings: (
    <>
      <circle cx="12" cy="12" r="3.2" />
      <path d="M19.4 14.4a1.6 1.6 0 0 0 .32 1.77l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.6 1.6 0 0 0-1.77-.32 1.6 1.6 0 0 0-1 1.47V21a2 2 0 1 1-4 0v-.12a1.6 1.6 0 0 0-1.05-1.46 1.6 1.6 0 0 0-1.77.32l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.6 1.6 0 0 0 .32-1.77 1.6 1.6 0 0 0-1.47-1H3a2 2 0 1 1 0-4h.12a1.6 1.6 0 0 0 1.46-1.05 1.6 1.6 0 0 0-.32-1.77l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.6 1.6 0 0 0 1.77.32H9a1.6 1.6 0 0 0 1-1.47V3a2 2 0 1 1 4 0v.12a1.6 1.6 0 0 0 1 1.47 1.6 1.6 0 0 0 1.77-.32l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.6 1.6 0 0 0-.32 1.77V9a1.6 1.6 0 0 0 1.47 1H21a2 2 0 1 1 0 4h-.12a1.6 1.6 0 0 0-1.47 1z" />
    </>
  ),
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
  lock: <><rect x="4.5" y="10.5" width="15" height="10" rx="2.4" /><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3" /></>,
  cards: <><rect x="3.5" y="6.5" width="11" height="14" rx="2" /><path d="M8 4.5h8.5a2 2 0 0 1 2 2V16" /></>,
  house: <><path d="M4 11.5 12 5l8 6.5" /><path d="M6.5 10.5V19a1 1 0 0 0 1 1h9a1 1 0 0 0 1-1v-8.5" /></>,
  hotel: <><rect x="5" y="4" width="14" height="16" rx="1.6" /><path d="M9 8h2M13 8h2M9 12h2M13 12h2" /><path d="M10.5 20v-3.5h3V20" /></>,
  check: <><path d="M4.5 12.5 9.5 17.5 19.5 7" /></>,
  trophy: <><path d="M7 4h10v5a5 5 0 0 1-10 0z" /><path d="M7 5.5H4.5a3 3 0 0 0 3 3M17 5.5h2.5a3 3 0 0 1-3 3" /><path d="M12 14v3.5M8.5 20.5h7" /></>,
  plus: <><path d="M12 5v14" /><path d="M5 12h14" /></>,
  minus: <><path d="M5 12h14" /></>,
  reset: <><path d="M3.5 12a8.5 8.5 0 1 0 2.6-6.1" /><path d="M3.5 4.5V10h5.5" /></>,
  left: <><path d="M14.5 5.5 8 12l6.5 6.5" /></>,
  right: <><path d="M9.5 5.5 16 12l-6.5 6.5" /></>,
  close: <><path d="M6 6l12 12" /><path d="M18 6 6 18" /></>,
  coins: <><ellipse cx="12" cy="7" rx="7.5" ry="3.2" /><path d="M4.5 7v5c0 1.8 3.4 3.2 7.5 3.2s7.5-1.4 7.5-3.2V7" /><path d="M4.5 12v5c0 1.8 3.4 3.2 7.5 3.2s7.5-1.4 7.5-3.2v-5" /></>,
  bolt: <><path d="M13.5 3 6 13.5h5l-.5 7.5L18 10.5h-5z" /></>,
  ban: <><circle cx="12" cy="12" r="8.5" /><path d="M6 6l12 12" /></>,
  handshake: <><path d="M3.5 12.5 8 8l3 2.5 2-1.5 3 2.5 4.5-4" /><path d="M8 8l-4.5 4.5 4 4 2.5-2 2.5 2 4-4L16 8" /></>,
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
