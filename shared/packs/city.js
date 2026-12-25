import { words } from './words.js';

export default words({
  id: 'city',
  name: 'Main Street',
  tagline: 'Buy the block, then the railway',
  unit: 'k', coin: 'grand', coins: 'grand',
  sets: `
    Old Town #8a5c42: Cobbler Court, Laundry Lane
    Seaside #8fcfe8: Pier Parade, Beach Hut Row, Gull Terrace
    Arts Quarter #cf5f9b: Gallery Mews, Playhouse Walk, Piano Place
    Shopping #ec8f3c: Arcade Avenue, Bakery Corner, Toyshop Hill
    Downtown #cf3f3a: Cinema Square, Diner Drive, Fire Station Road
    Garden City #f0cb45: Sunflower Close, Bandstand Green, Fountain Circus
    Uptown #3f9158: Townhouse Row, Museum Mile, Clocktower Street
    Skyline #3a57a8: Penthouse Point, Grand Spire
    Railways #4b4f5e: Northern Line, Coastal Line, Valley Line, Airport Line
    Services #8fb7a0: Power Station, Water Tower`,
  actions: `
    Takeover: Take a complete set from anyone, buildings and all.
    Objection: Stop any card aimed at you.
    Quiet Purchase: Take one card from an unfinished set.
    House Swap: Trade one of your cards for one of theirs.
    Rent Collector: Pick a player. They pay you 5 grand.
    Street Fair: Everyone else pays you 2 grand.
    Rush Hour: Add to a Rent card. It collects twice as much.
    Townhouse: Build on a complete set. Rent goes up by 3.
    Grand Hotel: Needs a Townhouse. Rent goes up by 4 more.
    Morning Post: Draw two cards.`,
  rent: ['Every opponent pays rent on one of these sets.', 'One opponent pays rent on any set you hold.'],
  wildAny: 'The Surveyor',
});
