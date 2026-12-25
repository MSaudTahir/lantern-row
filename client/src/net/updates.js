import { registerSW } from 'virtual:pwa-register';
import { useAppStore } from '../store/useAppStore.js';

const HOUR = 60 * 60 * 1000;

// An installed app can stay open for days, so look for a new version whenever it comes back to the
// front, and hourly. A new version loads by restarting the page, which waits for the home screen:
// never in the middle of a game.
export function watchUpdates() {
  const apply = registerSW({
    immediate: true,
    onNeedRefresh() {
      const tryNow = () => {
        if (useAppStore.getState().screen !== 'home') return false;
        apply(true);
        return true;
      };
      if (tryNow()) return;
      const stop = useAppStore.subscribe(() => { if (tryNow()) stop(); });
    },
    onRegisteredSW(_url, registration) {
      if (!registration) return;
      const check = () => { if (navigator.onLine && !document.hidden) registration.update().catch(() => {}); };
      document.addEventListener('visibilitychange', check);
      setInterval(check, HOUR);
    },
  });
}
