import { words } from './words.js';

export default words({
  id: 'space',
  name: 'Far Orbit',
  tagline: 'Planets, pups and polite aliens',
  unit: 's', coin: 'star',
  sets: `
    Rocks #8d6a5a: Moon Rock, Lost Asteroid
    Ice Worlds #86d3e8: Ice Moon, Comet, Frozen Ring
    Nebulas #e070b4: Star Nursery, Cosmic Eye, Cloud Pillars
    Crew #f09448: Space Suit, Space Pup, Floating Lunch
    Red Planet #d6503f: Red Dunes, Rover, Dome Garden
    Suns #f3c94a: Little Sun, Twin Suns, Solar Flare
    Aliens #57ad6b: Three Eyes, Flying Saucer, Crop Circle
    Deep Space #4a5cc0: Black Hole, Spiral Galaxy
    Stations #6f6c94: Moon Base, Ring Station, Cargo Dock, Fuel Depot
    Signals #68bfb4: Radio Dish, Satellite`,
  actions: `
    Tractor Beam: Beam up a complete set from any player, extras and all.
    Force Field: Block any card aimed at you.
    Space Pirate: Take one card from an unfinished set.
    Wormhole: Trade one of your cards for one of theirs.
    Docking Fee: Pick a player. They pay you 5 stars.
    Zero-G Party: Everyone else pays you 2 stars.
    Light Speed: Add to a Rent card. It collects twice as much.
    Solar Panels: Power a complete set. Rent goes up by 3.
    Space Elevator: Needs Solar Panels. Rent goes up by 4 more.
    Lift-Off: Draw two cards.`,
  rent: ['Every opponent pays rent on one of these sets.', 'One opponent pays rent on any set you hold.'],
  wildAny: 'Helper Robot',
});
