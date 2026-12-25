// Room housekeeping, kept free of sockets so it can be tested on its own.
//
// Closing every tab used to leave a room in the list forever: only its host may close a room, and
// its host was gone. Rooms nobody is connected to are therefore swept. A waiting room goes quickly
// because it is cheap to recreate; a game in progress is held far longer so players can close a
// tab, come back, and carry on.
export const EMPTY_LOBBY_MS = 2 * 60 * 1000;
export const EMPTY_GAME_MS = 30 * 60 * 1000;

export function sweepRooms(rooms, now = Date.now(), onDelete = () => {}) {
  let removed = 0;
  for (const room of [...rooms.values()]) {
    const anyone = [...room.connected.values()].some(Boolean);
    if (anyone) { room.emptySince = null; continue; }
    if (room.emptySince == null) { room.emptySince = now; continue; }
    const limit = room.phase === 'lobby' ? EMPTY_LOBBY_MS : EMPTY_GAME_MS;
    if (now - room.emptySince >= limit) {
      onDelete(room);
      rooms.delete(room.id);
      removed++;
    }
  }
  return removed;
}
