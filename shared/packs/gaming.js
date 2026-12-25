import { words } from './words.js';

export default words({
  id: 'gaming',
  name: 'Bonus Round',
  tagline: 'Slimes, spikes and secret levels',
  unit: 'c', coin: 'coin',
  sets: `
    Dungeon #97694d: Grumpy Slime, Torch Room
    Ice World #79d0ea: Snow Fort, Frozen Key, Penguin Boss
    Puzzles #ea6cae: Block Stack, Tile Maze, Gem Match
    Platforms #f2943c: Moving Platform, Spring Pad, Spike Pit
    Arena #dc4c49: Broad Sword, Round Shield, Health Potion
    Treasure #f2cb46: Loot Chest, Secret Map, Coin Pile
    Forest #4fa861: Mushroom House, Fairy Pond, Talking Tree
    Sky World #4a6bd0: Cloud Castle, Dragon Nest
    Portals #6b6794: Blue Portal, Red Portal, Green Portal, Gold Portal
    Hardware #5cc4aa: Game Pad, Arcade Cabinet`,
  actions: `
    Final Boss: Take a complete set from any player, upgrades and all.
    Pause: Freeze any card aimed at you.
    Pickpocket: Take one card from an unfinished set.
    Item Trade: Trade one of your cards for one of theirs.
    Toll Troll: Pick a player. They pay you 5 coins.
    Level Up: Everyone else pays you 2 coins.
    Combo: Add to a Rent card. It collects twice as much.
    Power-Up: Boost a complete set. Rent goes up by 3.
    Golden Crown: Needs a Power-Up. Rent goes up by 4 more.
    Extra Life: Draw two cards.`,
  rent: ['Every opponent pays rent on one of these sets.', 'One opponent pays rent on any set you hold.'],
  wildAny: 'Mystery Box',
});
