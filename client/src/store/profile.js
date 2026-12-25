// What the home screen remembers about you. It lives in this browser only: the server never sees
// it, so it is a keepsake and not a score anyone else should trust.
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

// Forgets games and people, but keeps the cards you chose.
export const clearHistory = (profile) => ({ ...EMPTY, faves: profile.faves });

// Picking a card past the limit drops the one picked longest ago.
export function toggleFave(faves, id) {
  return faves.includes(id) ? faves.filter((f) => f !== id) : [...faves, id].slice(-FAVES_SHOWN);
}
