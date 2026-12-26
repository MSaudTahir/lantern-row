// Who the table is waiting for, and how long before the others may do something about it.
export const NUDGE_AFTER = 25 * 1000; // no move for this long: you may nudge them
export const SKIP_AFTER = 20 * 1000;  // no answer to that: you may skip them
export const DOZE_AFTER = 10 * 1000;  // skipped before and not seen since: no need to nudge again

// Works on the full state and on what a player is sent.
export function awaited(game) {
  if (!game.pending) return [game.turn];
  const { targets, actor } = game.pending;
  return [...new Set(Object.entries(targets).filter(([, t]) => t.status !== 'done').map(([pid, t]) => (t.jsnCount % 2 ? actor : pid)))];
}
