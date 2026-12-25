import { useSyncExternalStore } from 'react';

// Adding the game to a phone's home screen. Android and desktop Chrome hand us a prompt to show
// when we like; iPhones have none, so there we can only say where the button is.
let prompt = null;
let state = 'none'; // 'none' | 'prompt' | 'ios'
const listeners = new Set();
const set = (next) => { state = next; listeners.forEach((fn) => fn()); };

const installed = () => window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
// An iPad calls itself a Mac, but no Mac has a touch screen.
const isIOS = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

export function watchInstall() {
  if (installed()) return;
  if (isIOS()) set('ios');
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); prompt = e; set('prompt'); });
  window.addEventListener('appinstalled', () => { prompt = null; set('none'); });
}

export async function install() {
  const p = prompt;
  prompt = null; // each prompt works once
  set('none');
  await p?.prompt();
}

export const useInstall = () => useSyncExternalStore((fn) => { listeners.add(fn); return () => listeners.delete(fn); }, () => state);

const HIDDEN = 'md-install-hidden';
export const offerInstall = (how) => how !== 'none' && localStorage.getItem(HIDDEN) !== '1';
export const hideInstall = () => localStorage.setItem(HIDDEN, '1');
