import { words } from './words.js';

export default words({
  id: 'ocean',
  name: 'Blue Deep',
  tagline: 'From the tide pools to the trench',
  unit: 's', coin: 'shell',
  sets: `
    Driftwood #9c7655: Lost Bottle, Old Barrel
    Shallows #7fd2df: Seahorse, Starfish, Sea Turtle
    Coral Reef #ea7a9c: Fan Coral, Jellyfish, Striped Fish
    Crawlers #f0924c: Big Crab, Hermit Crab, Shrimp
    Hunters #cf4f4c: Hungry Shark, Swordfish, Moray Eel
    Treasure #edc84f: Sunken Chest, Pearl Oyster, Gold Anchor
    Kelp Forest #4f9f72: Tall Kelp, Sea Otter, Pufferfish
    The Trench #35549c: Giant Squid, Anglerfish
    Vessels #67708f: Submarine, Tall Ship, Fishing Boat, Tugboat
    Shoreline #68bba9: Lighthouse, Sandcastle`,
  actions: `
    Tidal Wave: Sweep away a complete set from any player, extras and all.
    Ink Cloud: Slip away from any card aimed at you.
    Cheeky Gull: Swipe one card from an unfinished set.
    Turning Tide: Trade one of your cards for one of theirs.
    Harbour Fee: Pick a player. They pay you 5 shells.
    Whale Song: Everyone else pays you 2 shells.
    High Tide: Add to a Rent card. It collects twice as much.
    Coral Garden: Grow on a complete set. Rent goes up by 3.
    Pearl Palace: Needs a Coral Garden. Rent goes up by 4 more.
    Deep Dive: Draw two cards.`,
  rent: ['Every opponent pays rent on one of these sets.', 'One opponent pays rent on any set you hold.'],
  wildAny: 'The Mermaid',
});
