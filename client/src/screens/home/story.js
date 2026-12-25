function when(at) {
  const day = (t) => new Date(t).setHours(0, 0, 0, 0);
  const days = Math.round((day(at) - day(Date.now())) / 86400000);
  return new Intl.RelativeTimeFormat('en', { numeric: 'auto' }).format(days, 'day');
}

const list = (names) => new Intl.ListFormat('en').format(names);

export function lastGame({ won, winner, others, at }) {
  if (won) return `You beat ${list(others)} ${when(at)}.`;
  return `${winner} won your last game, ${when(at)}. Time for a rematch?`;
}

