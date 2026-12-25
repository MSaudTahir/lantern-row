import { words } from './words.js';

export default words({
  id: 'corporate',
  name: 'Corner Office',
  tagline: 'Climb the ladder, mind the stapler',
  unit: 's', coin: 'share',
  sets: `
    Mailroom #94694c: Parcel Cart, Stamp Machine
    Break Room #86c5d8: Water Cooler, Coffee Pot, Snack Machine
    Design #d5709d: Sketchpad, Swatch Book, Mood Board
    Sales #e58f45: Cold Call, Big Handshake, Sales Chart
    Legal #c94c48: Fine Print, Red Tape, Gavel
    Finance #e6c14f: Piggy Bank, Calculator, Office Safe
    Facilities #5a9d68: Desk Plant, Swivel Chair, Paper Shredder
    Boardroom #41619f: Long Table, Corner Window
    Meetings #6a6880: Monday Meeting, Video Call, Stand-Up, Away Day
    Tech Support #72b6a2: Help Desk, Server Closet`,
  actions: `
    Hostile Takeover: Take a complete set from any player, extras and all.
    Out of Office: Ignore any card aimed at you.
    Borrowed Stapler: Take one card from an unfinished set. They'll never know.
    Desk Swap: Trade one of your cards for one of theirs.
    Expense Report: Pick a player. They pay you 5 shares.
    Office Party: Everyone else chips in 2 shares.
    Overtime: Add to a Rent card. It collects twice as much.
    Standing Desk: Upgrade a complete set. Rent goes up by 3.
    Private Jet: Needs a Standing Desk. Rent goes up by 4 more.
    New Memo: Draw two cards.`,
  rent: ['Every opponent pays rent on one of these sets.', 'One opponent pays rent on any set you hold.'],
  wildAny: 'The Intern',
});
