// The server's memory of this browser (server/players.js): it gives us a cookie we cannot read, and
// sends back the name, picture and counts it holds for it. The people you played are never sent.
import { clearHistory, withCounts } from '../store/profile.js';
import { useAppStore } from '../store/useAppStore.js';
import { send } from './connection.js';

const app = () => useAppStore.getState();

// Asked once per visit, before the first connection. Without an answer the game simply goes on.
let asked = null;
export function getDevice() {
  if (import.meta.env.VITE_WS_URL) return null; // another site's server: browsers drop its cookies
  const mine = asked ||= fetch('/device', { signal: AbortSignal.timeout?.(2500) }).catch(() => { if (asked === mine) asked = null; });
  return asked;
}

let offered = false; // a full server says no by answering with nothing, so ask only once
export function onProfile(player) {
  const { name, icon, wantsSaving, setName, setIcon, setSaved, updateProfile } = app();
  setSaved(!!player);
  if (!player) { if (!offered) save(); offered = true; return; }
  if (!wantsSaving) { send({ type: 'forgetMe' }); return; } // asked to be deleted, but the line was down
  // No name here means the browser lost its copy, so take the server's. Otherwise this one is newer.
  if (!name) { setName(player.name); setIcon(player.icon); } else if (name !== player.name || icon !== player.icon) save();
  updateProfile((p) => withCounts(p, player));
}

function save() {
  const { name, icon, wantsSaving, saved, profile } = app();
  if (!name || !wantsSaving || saved === null) return;
  if (localStorage.getItem('md-save') === 'off') return; // deleted from another tab
  send({ type: 'saveProfile', name, icon, games: profile.games, wins: profile.wins, streak: profile.streak });
}

// Names are typed a letter at a time, so wait for a pause.
let timer = null;
useAppStore.subscribe((now, was) => {
  if (now.name === was.name && now.icon === was.icon) return;
  clearTimeout(timer);
  timer = setTimeout(save, 700);
});

export function forgetGames() {
  app().updateProfile(clearHistory);
  if (app().saved) send({ type: 'clearGames' });
}
export function deleteFromServer() {
  app().setWantsSaving(false);
  send({ type: 'forgetMe' });
}
export function saveOnServer() {
  app().setWantsSaving(true);
  save();
}
