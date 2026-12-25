import { words } from './words.js';

export default words({
  id: 'family',
  name: 'Sunday Lunch',
  tagline: 'One house, everyone home at once',
  unit: 'h', coin: 'hug',
  sets: `
    Shed #9c7050: Toolbox, Old Bicycle
    Bathroom #8bcfe0: Rubber Duck, Bubble Bath, Toothbrushes
    Playroom #e57fa8: Teddy Bear, Doll House, Toy Blocks
    Kitchen #ee9a52: Soup Pot, Cookie Jar, Fridge Art
    Living Room #c5534a: Comfy Sofa, Fireplace, Knitting Basket
    Attic #e8c45a: Photo Album, Old Trunk, Dusty Lamp
    Garden #62a869: Tree House, Swing Set, Veg Patch
    Bedrooms #4a69ac: Bunk Beds, Night Light
    Relatives #77708f: Grandma, Grandpa, Cool Aunt, Funny Uncle
    Pets #84c5b0: Sleepy Cat, Muddy Dog`,
  actions: `
    Spring Clean: Clear out a complete set from any player, extras and all.
    I Said No: Refuse any card aimed at you.
    Last Slice: Sneak one card from an unfinished set.
    Chore Swap: Trade one of your cards for one of theirs.
    Pocket Money: Pick a player. They give you 5 hugs.
    Birthday Cake: Everyone else gives you 2 hugs.
    Double Helping: Add to a Rent card. It collects twice as much.
    Fairy Lights: Decorate a complete set. Rent goes up by 3.
    Family Portrait: Needs Fairy Lights. Rent goes up by 4 more.
    Snack Time: Draw two cards.`,
  rent: ['Every opponent pays rent on one of these sets.', 'One opponent pays rent on any set you hold.'],
  wildAny: 'The Neighbour',
});
