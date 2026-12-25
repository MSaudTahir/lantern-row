import { words } from './words.js';

export default words({
  id: 'haunted',
  name: 'Creaky Manor',
  tagline: 'Friendly ghosts and squeaky floors',
  unit: 'c', coin: 'candy', coins: 'candies',
  sets: `
    Cellar #84644f: Old Coffin, Dusty Bottles
    Ghosts #8fc6d6: Shy Ghost, Rattling Chains, Ghost Dog
    Witchcraft #cf6aa6: Bubbling Cauldron, Spell Book, Witch Hat
    Pumpkins #ec8a3a: Carved Pumpkin, Candy Bucket, Scarecrow
    Vampires #c4403f: Velvet Cape, Bat Swarm, Red Goblet
    Candlelight #e4bd4c: Melted Candle, Odd Portrait, Tall Clock
    Graveyard #5c9660: Mossy Tomb, Zombie Hand, Iron Gate
    Moonlight #46589f: Full Moon, Flying Broom
    Rooms #6d6284: Library, Long Hallway, Creepy Attic, Dining Hall
    Creatures #6fae9f: Black Cat, Big Spider`,
  actions: `
    Possession: Take over a complete set from any player, extras and all.
    Garlic Garland: Ward off any card aimed at you.
    Grave Robber: Dig up one card from an unfinished set.
    Body Swap: Trade one of your cards for one of theirs.
    Ferry Toll: Pick a player. They pay you 5 candies.
    Trick or Treat: Everyone else pays you 2 candies.
    Midnight: Add to a Rent card. It collects twice as much.
    Haunting: Haunt a complete set. Rent goes up by 3.
    Ancient Curse: Needs a Haunting. Rent goes up by 4 more.
    Secret Passage: Draw two cards.`,
  rent: ['Every opponent pays rent on one of these sets.', 'One opponent pays rent on any set you hold.'],
  wildAny: 'Shapeshifter',
});
