import { words } from './words.js';

export default words({
  id: 'dinos',
  name: 'Lost Valley',
  tagline: 'Big teeth, small brains, good hearts',
  unit: 'b', coin: 'bone',
  sets: `
    Fossils #9a7352: Ammonite, Old Skull
    Flyers #86cde0: Pteranodon, Giant Dragonfly, Cliff Nest
    Babies #e37fa6: Speckled Egg, Baby Longneck, Sleepy Hatchling
    Horned #ee9448: Triceratops, Styracosaurus, Bonehead
    Hunters #d14d42: Tyrannosaurus, Velociraptor, Spinosaurus
    Armoured #e6c34e: Stegosaurus, Ankylosaurus, Spiky Tail
    Jungle #57a05c: Brachiosaurus, Duckbill, Giant Fern
    Sea Giants #3f66ac: Plesiosaur, Mosasaur
    The Valley #756b84: Volcano, Tar Pit, Hot Springs, River Crossing
    Dig Site #72b8a2: Digging Kit, Museum Hall`,
  actions: `
    Stampede: Run off with a complete set from any player, extras and all.
    Tail Swipe: Knock back any card aimed at you.
    Egg Thief: Take one card from an unfinished set.
    Migration: Trade one of your cards for one of theirs.
    Watering Hole: Pick a player. They pay you 5 bones.
    Hatching Day: Everyone else pays you 2 bones.
    Mighty Roar: Add to a Rent card. It collects twice as much.
    Cosy Nest: Build it on a complete set. Rent goes up by 3.
    Amber Throne: Needs a Cosy Nest. Rent goes up by 4 more.
    New Dig: Draw two cards.`,
  rent: ['Every opponent pays rent on one of these sets.', 'One opponent pays rent on any set you hold.'],
  wildAny: 'Fossil Hunter',
});
