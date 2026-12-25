import { words } from './words.js';

export default words({
  id: 'movie',
  name: 'Big Screen',
  tagline: 'Every kind of film, all made up',
  unit: 't', coin: 'ticket',
  sets: `
    Silent #8f6d55: Hand Crank, Title Card
    Comedy #8accde: Banana Peel, Cream Pie, Rubber Chicken
    Romance #dd6f9c: Red Rose, Rainy Street, Love Letter
    Western #e8924a: Cowboy Hat, Saloon Door, Wanted Poster
    Action #d14b45: Car Chase, Big Red Button, Rope Bridge
    Mystery #e5bf4c: Magnifying Glass, Secret Door, Muddy Footprint
    Monsters #569e63: Swamp Creature, Giant Lizard, Alien Egg
    Epics #3f62ad: Lost Temple, Ghost Ship
    Cinemas #6c647f: Drive-In, Picture House, Rooftop Screen, Midnight Show
    Film Crew #70b9a6: Film Camera, Clapperboard`,
  actions: `
    Plot Twist: Take a complete set from any player, extras and all.
    Cut!: Stop any card aimed at you.
    Scene Stealer: Take one card from an unfinished set.
    Recast: Trade one of your cards for one of theirs.
    Box Office: Pick a player. They pay you 5 tickets.
    Opening Night: Everyone else pays you 2 tickets.
    The Sequel: Add to a Rent card. It collects twice as much.
    Special Effects: Dress up a complete set. Rent goes up by 3.
    Best Picture: Needs Special Effects. Rent goes up by 4 more.
    Popcorn Break: Draw two cards.`,
  rent: ['Every opponent pays rent on one of these sets.', 'One opponent pays rent on any set you hold.'],
  wildAny: 'The Stunt Double',
});
