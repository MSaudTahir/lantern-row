// Ways to reach a player who is looking elsewhere: the tab's title, a buzz on phones that can, and
// a screen that stays on while a game is running.
import { useEffect } from 'react';

const TITLE = document.title;

export function useAttention(wanted) {
  useEffect(() => {
    if (!wanted) return undefined;
    if (document.hidden || !document.hasFocus()) navigator.vibrate?.(60);
    document.title = `Your turn: ${TITLE}`;
    return () => { document.title = TITLE; };
  }, [wanted]);
}

export function useScreenOn(on) {
  useEffect(() => {
    if (!on || !navigator.wakeLock) return undefined;
    let lock = null;
    let over = false;
    // The browser lets go of it whenever the page is hidden, so it is asked for again each time.
    const hold = async () => {
      if (document.hidden) return;
      try { lock = await navigator.wakeLock.request('screen'); if (over) lock.release(); } catch { /* low battery, or not allowed */ }
    };
    hold();
    document.addEventListener('visibilitychange', hold);
    return () => { over = true; document.removeEventListener('visibilitychange', hold); lock?.release().catch(() => {}); };
  }, [on]);
}
