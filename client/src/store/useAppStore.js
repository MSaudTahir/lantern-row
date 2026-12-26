import { DEFAULT_PACK } from '@shared/cards.js';
import { activatePack, cardById } from '../packs/active.js';
import { loadPack, packReady } from '../packs/index.js';
import { create } from 'zustand';
import { ICONS } from '@shared/icons.js';
import { takeInvite } from '../net/invite.js';
import { readProfile, writeProfile } from './profile.js';

function readPref(key, fallback) {
  try { return localStorage.getItem(key) || fallback; } catch { return fallback; }
}
function writePref(key, value) {
  try { localStorage.setItem(key, value); } catch {}
}

// A picture to start with, the same one every time until you choose.
function firstIcon() {
  const kept = readPref('md-icon', '');
  if (ICONS.includes(kept)) return kept;
  const icon = ICONS[Math.floor(Math.random() * ICONS.length)];
  writePref('md-icon', icon);
  return icon;
}

// Central client state. The WebSocket connection (lib/connection.js) is the only thing that
// writes the game payloads here; everything else just reads/dispatches actions.
export const useAppStore = create((set, get) => ({
  connected: false,
  // The last thing we asked the server for that it hasn't answered: { raw, msg, cards, view, lobby }.
  // Any new view or lobby answers it, so read it through `waitingOn`.
  sent: null,
  setSent: (sent) => set({ sent }),
  gettingDeck: null,    // the table's deck, while everything waits for its drawings
  rejoining: !!readPref('md-token', ''), // opened with a seat in a game to go back to
  updating: false,
  myPid: null,
  myRoomId: null,

  screen: 'home', // 'home' | 'lobby' | 'game'
  roomList: [],
  lobby: null,
  view: null,
  connectedMap: {},
  awaySince: {},        // pid -> when we saw them drop out, for as long as they are gone
  gameNo: 0,            // goes up when a new game starts, so the table is set afresh
  icons: {},            // pid -> picture, during a game
  hostId: null,

  packId: activatePack(DEFAULT_PACK), // the names themselves are in packs/active.js
  // A deck's drawings load the first time it is used. If they can't, the default deck stands in:
  // every deck has the same cards underneath, so the game is still right.
  setPack: (id) => set({ packId: activatePack(packReady(id) ? id : DEFAULT_PACK) }),
  // Your own pick is remembered; a pack another host chose is not.
  choosePack: async (id) => {
    const before = readPref('md-pack', DEFAULT_PACK);
    writePref('md-pack', id);
    const here = await loadPack(id);
    const still = readPref('md-pack', DEFAULT_PACK) === id; // nothing else was picked meanwhile
    if (!here) {
      get().pushToast('That deck did not download. Check your connection and try again.');
      if (still) writePref('md-pack', before);
    } else if (still && get().screen !== 'game') get().setPack(id);
    return here;
  },
  myPack: () => readPref('md-pack', DEFAULT_PACK),

  // Who you are at the table. Sent when you host or join, unlike the profile below.
  name: readPref('md-name', ''),
  icon: firstIcon(),
  setName: (raw) => { const name = raw.replace(/[^A-Za-z0-9]/g, '').slice(0, 16); writePref('md-name', name); set({ name }); },
  setIcon: (icon) => { writePref('md-icon', icon); set({ icon }); },
  // Whether the server remembers you: null while it hasn't said (or can't), then true or false.
  saved: null,
  setSaved: (saved) => set({ saved }),
  wantsSaving: readPref('md-save', 'on') === 'on',
  setWantsSaving: (v) => { writePref('md-save', v ? 'on' : 'off'); set({ wantsSaving: v }); },
  invited: takeInvite(), // the code in the link this page was opened with, until it is used
  opened: false, // the opening has finished or was skipped

  profile: readProfile(),
  updateProfile: (fn) => set((s) => { const profile = fn(s.profile); writeProfile(profile); return { profile }; }),

  tableTheme: readPref('md-table', 'classic'),
  // Cards lie flat on the table for everyone now. The key is deliberately not 'md-seats': that one
  // holds the old per-browser choice, and reading it would keep showing floating cards to anyone
  // who had picked that before it became the default.
  seatStyle: readPref('md-seats2', 'flat'), // 'flat' lying on the felt, or 'float' above it
  tableShape: readPref('md-shape', 'auto'),  // 'auto' | 'wide' | 'round'
  camera: readPref('md-camera', 'iso'),      // 'iso' keeps far cards the same size as near ones
  helpOpen: false,
  menuOpen: false,

  handOrder: [],        // client-side hand ordering, so players can rearrange their hand
  targeting: null,      // on-table action in progress — see lib/targeting.js
  viewCardId: null,     // card being inspected full-screen

  idle: null,           // how long the table has waited: { since, nudged: { pid, by, at }, dozing }, in our own time
  setIdle: (idle) => set({ idle }),
  reaction: null,       // the last face sent: { key, pid, face, to }
  setReaction: (r) => set((s) => ({ reaction: { ...r, key: (s.reaction?.key || 0) + 1 } })),

  toasts: [],
  modal: null,          // the question being asked, see ui/ask.js
  jsnStamp: null,       // the last refusal: { key, who }
  winInfo: null,

  setConnected: (v) => set(v ? { connected: true } : { connected: false, sent: null }),
  setIdentity: (pid, roomId) => set({ myPid: pid, myRoomId: roomId }),

  setTableTheme: (t) => { writePref('md-table', t); set({ tableTheme: t }); },
  setSeatStyle: (v) => { writePref('md-seats2', v); set({ seatStyle: v }); },
  setTableShape: (v) => { writePref('md-shape', v); set({ tableShape: v }); },
  setCamera: (v) => { writePref('md-camera', v); set({ camera: v }); },
  showHelp: (open) => set({ helpOpen: open, menuOpen: false }),
  toggleMenu: (open) => set((s) => ({ menuOpen: open === undefined ? !s.menuOpen : open })),

  setHandOrder: (ids) => set({ handOrder: ids }),
  setTargeting: (t) => set({ targeting: t }),
  setViewCardId: (id) => set({ viewCardId: id }),

  showHome: (roomList) => set({ screen: 'home', packId: activatePack(packReady(get().myPack()) ? get().myPack() : DEFAULT_PACK), roomList: roomList ?? get().roomList, lobby: null, view: null, awaySince: {}, menuOpen: false, modal: null, myRoomId: null, winInfo: null, targeting: null }),
  setRoomList: (roomList) => set({ roomList }),

  showLobby: (payload) => set({ screen: 'lobby', lobby: payload, myRoomId: payload.roomId, hostId: payload.hostId, view: null, menuOpen: false, targeting: null }),

  showGame: (payload) => set((s) => ({
    screen: 'game',
    view: payload.view,
    connectedMap: payload.connected || {},
    awaySince: Object.fromEntries(Object.entries(payload.connected || {}).filter(([, here]) => !here).map(([pid]) => [pid, s.awaySince[pid] || Date.now()])),
    gameNo: s.gameNo + (s.view && (payload.view.turnNo < s.view.turnNo || (s.view.phase === 'over' && payload.view.phase === 'playing')) ? 1 : 0),
    icons: payload.icons || {},
    hostId: payload.hostId,
    myRoomId: payload.roomId || get().myRoomId,
  })),

  pushToast: (text) => {
    const id = Math.random().toString(36).slice(2);
    set((s) => ({ toasts: [...s.toasts, { id, text }] }));
    setTimeout(() => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })), 3000);
  },

  stampRefusal: (who) => set((s) => ({ jsnStamp: { key: (s.jsnStamp?.key || 0) + 1, who } })),
  setWinInfo: (info) => set({ winInfo: info }),

  openModal: (modal) => set({ modal }),
  closeModal: () => set({ modal: null }),
}));

// What we are waiting for the server to answer, or null.
export const waitingOn = (s) => (s.sent && s.sent.view === s.view && s.sent.lobby === s.lobby ? s.sent : null);
// Whether that is one of these, for the button that asked.
export const useWaiting = (...types) => useAppStore((s) => types.includes(waitingOn(s)?.msg.type));

// Handy for debugging and for the scripted UI tests: the view here is already the redacted one
// the server sent to this client, so this exposes nothing a player could not already see.
if (typeof window !== 'undefined') {
  window.__mdStore = useAppStore;
  window.__mdCardById = (id) => cardById(id);
}
