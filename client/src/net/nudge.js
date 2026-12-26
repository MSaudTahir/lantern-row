// Someone at the table is waiting for you. Any touch says you are here, so there is nothing to answer.
import { useAppStore } from '../store/useAppStore.js';
import { play as sound } from '../ui/sound.js';
import { send } from './connection.js';

const JUST_NOW = 8000;
let touched = 0;

export function watchTouches() {
  const here = () => {
    touched = Date.now();
    const { idle, myPid, setIdle } = useAppStore.getState();
    if (!idle || !(idle.nudged?.pid === myPid || idle.dozing.includes(myPid))) return;
    if (send({ type: 'here' })) setIdle({ ...idle, nudged: null, dozing: idle.dozing.filter((p) => p !== myPid) });
  };
  for (const type of ['pointerdown', 'keydown']) window.addEventListener(type, here, { passive: true, capture: true });
}

export function onNudge() {
  if (Date.now() - touched < JUST_NOW && !document.hidden) { send({ type: 'here' }); return; } // plainly playing already
  sound('nudge');
  navigator.vibrate?.([90, 70, 90, 70, 160]);
}
