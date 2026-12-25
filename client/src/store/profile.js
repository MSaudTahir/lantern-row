// What the home screen remembers about you. The people you played, your last game and your cards stay
// in this browser. The three counts are also kept by the server (server/players.js), whose numbers
// win: `withCounts` puts them in place. Until it answers, or with saving off, the browser counts.
const KEY = 'md-profile';
const EMPTY = { games: 0, wins: 0, streak: 0, people: {}, last: null, faves: null };
const PEOPLE_KEPT = 12;
export const FAVES_SHOWN = 3;

export function readProfile() {
  try { return { ...EMPTY, ...JSON.parse(localStorage.getItem(KEY)) }; } catch { return EMPTY; }
}
export function writeProfile(profile) {
  try { localStorage.setItem(KEY, JSON.stringify(profile)); } catch { /* private window: fine, forget it */ }
}

// Adds one finished game. `others` are the names of the people you played, `winner` is a name.
export function addGame(profile, { won, winner, others, at }) {
  const people = { ...profile.people };
  for (const name of others) people[name] = { games: (people[name]?.games || 0) + 1, at };
  const recent = Object.entries(people).sort((a, b) => b[1].at - a[1].at).slice(0, PEOPLE_KEPT);
  return {
    ...profile,
    games: profile.games + 1,
    wins: profile.wins + (won ? 1 : 0),
    streak: won ? profile.streak + 1 : 0,
    people: Object.fromEntries(recent),
    last: { won, winner, others, at },
  };
}

export const withCounts = (profile, { games, wins, streak }) => ({ ...profile, games, wins, streak });

// Forgets games and people, but keeps the cards you chose.
export const clearHistory = (profile) => ({ ...EMPTY, faves: profile.faves });

// Puts a card in one of your places; while there is an empty one it goes there instead.
export function placeFave(faves, id, slot) {
  if (faves.includes(id)) return faves;
  if (faves.length < FAVES_SHOWN) return [...faves, id];
  return faves.map((f, i) => (i === slot ? id : f));
}
