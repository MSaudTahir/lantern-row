// Redacts full game state into what a specific player is allowed to see:
// hide other players' hands, hide deck order, keep only the discard top card.

export function viewFor(state, pid) {
  const view = {
    phase: state.phase,
    turn: state.turn,
    playsLeft: state.playsLeft,
    turnNo: state.turnNo,
    rules: state.rules,
    pack: state.pack,
    order: state.order,
    deckCount: state.deck.length,
    discardTop: state.discard.length ? state.discard[state.discard.length - 1] : null,
    pending: state.pending,
    winner: state.winner,
    log: state.log,
    events: state.events,
    you: pid,
    players: state.players.map((p) => {
      const isMe = p.id === pid;
      return {
        id: p.id,
        name: p.name,
        bank: p.bank,
        sets: p.sets,
        hand: isMe ? p.hand : undefined,
        handCount: p.hand.length,
      };
    }),
  };
  return view;
}
