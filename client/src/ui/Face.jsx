import { REACTIONS } from '@shared/reactions.js';

// The faces players send each other, on the same 100 x 100 grid as the player pictures.
const K = '#1a2036', W = '#fffaf0', RED = '#e0506a', BLUE = '#58b0ef';
const line = { fill: 'none', stroke: K, strokeWidth: 5.5, strokeLinecap: 'round', strokeLinejoin: 'round' };
const dots = (y = 44, r = 6.5) => <><circle cx="33" cy={y} r={r} fill={K} /><circle cx="67" cy={y} r={r} fill={K} /></>;
const drop = (x, y) => <path d={`M${x} ${y}q9 12 0 17q-9 -5 0 -17z`} fill={BLUE} stroke={K} strokeWidth="3" />;
const heart = (x, y) => <path d={`M${x} ${y + 12}C${x - 20} ${y - 2} ${x - 10} ${y - 15} ${x} ${y - 5}C${x + 10} ${y - 15} ${x + 20} ${y - 2} ${x} ${y + 12}Z`} fill={RED} stroke={K} strokeWidth="3" />;

const DRAWN = {
  laugh: ['Laughing', '#ffc94d', <><path d="M23 45l10-9 10 9M57 45l10-9 10 9" {...line} /><path d="M25 57H75Q73 84 50 84Q27 84 25 57Z" fill={K} /><path d="M31 57H69V64H31Z" fill={W} /><path d="M36 77Q50 65 64 77Q58 84 50 84Q42 84 36 77Z" fill={RED} />{drop(13, 50)}{drop(87, 50)}</>],
  love: ['Love it', '#ffc94d', <>{heart(32, 42)}{heart(68, 42)}<path d="M31 64Q50 84 69 64" {...line} /></>],
  wow: ['Shocked', '#ffc94d', <><circle cx="32" cy="42" r="12" fill={W} stroke={K} strokeWidth="4" /><circle cx="68" cy="42" r="12" fill={W} stroke={K} strokeWidth="4" /><circle cx="32" cy="42" r="4" fill={K} /><circle cx="68" cy="42" r="4" fill={K} /><path d="M22 22q8-7 18-4M78 22q-8-7-18-4" {...line} strokeWidth="4.5" /><ellipse cx="50" cy="73" rx="10" ry="13" fill={K} /></>],
  cry: ['Crying', '#ffc94d', <><path d="M23 42q10 9 20 0M57 42q10 9 20 0" {...line} /><path d="M27 49h11v38q-6 5-11-1zM62 49h11v37q-5 6-11 1z" fill={BLUE} /><path d="M41 75Q50 63 59 75" {...line} /><path d="M20 30l14-6M80 30l-14-6" {...line} strokeWidth="4.5" /></>],
  angry: ['Angry', '#f07a52', <><path d="M20 30l24 11M80 30l-24 11" {...line} strokeWidth="7" />{dots(50)}<path d="M29 66H71V80H29Z" fill={W} stroke={K} strokeWidth="4.5" strokeLinejoin="round" /><path d="M39.500 66V80M50 66V80M60.500 66V80M29 73H71" stroke={K} strokeWidth="3" /></>],
  cool: ['Cool', '#ffc94d', <><path d="M12 36H88V43Q86 58 69 58Q56 58 53 45H47Q44 58 31 58Q14 58 12 43Z" fill={K} /><path d="M22 42l10 0-7 9zM60 42l10 0-7 9z" fill={BLUE} /><path d="M35 71Q53 81 68 66" {...line} /></>],
  sly: ['Sly', '#ffc94d', <><path d="M21 34l23 4M79 27l-21 6" {...line} /><path d="M22 46H44Q43 57 33 57Q23 57 22 46ZM56 46H78Q77 57 67 57Q57 57 56 46Z" fill={W} stroke={K} strokeWidth="4" strokeLinejoin="round" /><circle cx="38" cy="50" r="4.500" fill={K} /><circle cx="72" cy="50" r="4.500" fill={K} /><path d="M32 72Q54 82 72 65M72 65l5 6" {...line} /></>],
  sleepy: ['Falling asleep', '#b9c8ee', <><path d="M22 48q10 8 20 0M54 48q10 8 20 0" {...line} /><ellipse cx="48" cy="72" rx="8" ry="9" fill={K} /><path d="M58 13H72L58 29H72M76 27H86L76 38H86" {...line} strokeWidth="5" /></>],
};

export const faceName = (id) => DRAWN[id][0];
export default function Face({ id, size = 44 }) {
  const [, bg, art] = DRAWN[id] || DRAWN[REACTIONS[0]];
  return <svg className="face" viewBox="0 0 100 100" width={size} height={size} aria-hidden="true"><circle cx="50" cy="50" r="46.500" fill={bg} stroke={K} strokeWidth="6" />{art}</svg>;
}
