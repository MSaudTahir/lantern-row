import { words } from './words.js';

export default words({
  id: 'cars',
  name: 'Open Road',
  tagline: 'Cars, trucks and the roads they live on',
  unit: 'm', coin: 'mile',
  sets: `
    Vans #9c6f55: Milk Van, Camper
    City #88c9df: Bubble Car, Taxi Cab, Scooter
    Cruisers #dc6c9f: Drop Top, Tail Fin, Lowrider
    Site #ee9340: Digger, Dump Truck, Cement Mixer
    Racers #c2433e: Go-Kart, Slipstream, Dragster
    Classics #edc548: Wood Wagon, Roadster, Steam Car
    Off-road #5fa66b: Mud Truck, Dune Buggy, Tractor
    Concepts #4668b8: Rocket Car, Hover Car
    Highways #6d6a86: Coast Road, Desert Road, Mountain Pass, Ring Road
    Pit Stop #6bbfa6: Fuel Pump, Car Wash`,
  actions: `
    Tow Truck: Haul away a complete set from any player, extras and all.
    Red Light: Stop any card aimed at you.
    Joyride: Drive off with one car from an unfinished set.
    Trade-In: Trade one of your cars for one of theirs.
    Speeding Ticket: Pick a player. They pay you 5 miles.
    Road Trip: Everyone else pays you 2 miles.
    Turbo Boost: Add to a Rent card. It collects twice as much.
    Racing Stripes: Paint a complete set. Rent goes up by 3.
    Gold Trophy: Needs Racing Stripes. Rent goes up by 4 more.
    Green Light: Go! Draw two cards.`,
  rent: ['Every opponent pays rent on one of these sets.', 'One opponent pays rent on any set you hold.'],
  wildAny: 'Spare Key',
});
