import { words } from './words.js';

export default words({
  id: 'trains',
  name: 'Night Express',
  tagline: 'All aboard, mind the gap',
  unit: 'f', coin: 'fare',
  sets: `
    Freight #8f6548: Log Wagon, Coal Truck
    Mountain #86c8dc: Snow Plough, Cable Car, Rack Railway
    First Class #d8709c: Tea Trolley, Window Seat, Sleeper Bunk
    Track Crew #ea9143: Hand Car, Rail Crane, Spike Hammer
    Steam #cf4a42: Little Engine, Big Boiler, Fire Box
    Platform #e7c24b: Station Clock, Old Suitcase, Ticket Punch
    Countryside #589c62: Stone Viaduct, Hill Tunnel, Level Crossing
    High Speed #3f63ae: Bullet Train, Floating Train
    Stations #6b6983: City Terminus, Village Halt, Harbour Stop, Desert Junction
    Signals #6cb8a4: Signal Box, Signal Lamp`,
  actions: `
    Runaway Train: Race off with a complete set, extras and all.
    Red Signal: Stop any card aimed at you.
    Stowaway: Sneak off with one card from an unfinished set.
    Change Here: Trade one of your cards for one of theirs.
    Inspector: Pick a player. They pay you 5 fares.
    All Aboard: Everyone else pays you 2 fares.
    Full Steam: Add to a Rent card. It collects twice as much.
    Dining Car: Hitch it to a complete set. Rent goes up by 3.
    Royal Carriage: Needs a Dining Car. Rent goes up by 4 more.
    Next Stop: Draw two cards.`,
  rent: ['Every opponent pays rent on one of these sets.', 'One opponent pays rent on any set you hold.'],
  wildAny: 'The Conductor',
});
