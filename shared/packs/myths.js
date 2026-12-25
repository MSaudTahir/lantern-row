import { words } from './words.js';

export default words({
  id: 'myths',
  name: 'Tall Tales',
  tagline: 'Gods, monsters and enchanted things',
  unit: 'o', coin: 'obol',
  sets: `
    Underworld #8c6e5d: River Boat, Three-Headed Dog
    Sky #8ecbe0: Thunder Cloud, Winged Horse, Rainbow Bridge
    Enchanted #d074a9: Siren Harp, Love Arrow, Magic Lamp
    Fire #ec8d45: Sun Chariot, Firebird, Wax Wings
    Monsters #cb4a44: Minotaur, Red Dragon, Cyclops
    Gold #e6c04c: Golden Fleece, Golden Apple, Lucky Pot
    Wild Wood #5a9a62: Forest Spirit, World Tree, Unicorn
    Deep Water #4062a8: Kraken, Sea Serpent
    Holy Places #756f8d: Marble Temple, Stone Circle, Step Pyramid, Cliff Shrine
    Relics #71b5a4: Stone Sword, Winged Sandals`,
  actions: `
    Divine Wrath: Seize a complete set from any player, extras and all.
    Mirror Shield: Turn away any card aimed at you.
    The Trickster: Steal one card from an unfinished set.
    Changeling: Trade one of your cards for one of theirs.
    Tribute: Pick a player. They pay you 5 obols.
    Grand Feast: Everyone else pays you 2 obols.
    Prophecy: Add to a Rent card. It collects twice as much.
    Sacred Flame: Light it over a complete set. Rent goes up by 3.
    Laurel Crown: Needs a Sacred Flame. Rent goes up by 4 more.
    The Oracle: Draw two cards.`,
  rent: ['Every opponent pays rent on one of these sets.', 'One opponent pays rent on any set you hold.'],
  wildAny: 'The Hero',
});
