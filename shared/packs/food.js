import { words } from './words.js';

export default words({
  id: 'food',
  name: 'Second Helping',
  tagline: 'A full table from breakfast to pudding',
  unit: 'c', coin: 'cookie',
  sets: `
    Bakery #a0714b: Crusty Loaf, Cinnamon Roll
    Drinks #83cde0: Iced Tea, Smoothie, Lemonade
    Sweets #ea7fb0: Cupcake, Candy Floss, Macarons
    Street Food #f0954a: Crunchy Taco, Noodle Box, Samosas
    Spicy #d64c43: Chilli Pepper, Hot Curry, Fire Wings
    Breakfast #f2ca50: Pancakes, Fried Egg, Cereal Bowl
    Greens #63aa5c: Salad Bowl, Pea Pod, Avocado
    Seafood #4570b8: Lobster, Sushi Roll
    Restaurants #75698a: Pizza Place, Ramen Bar, Burger Stand, Ice Cream Van
    Kitchen #74bfa8: Stove Top, Mixing Bowl`,
  actions: `
    Grand Buffet: Take a complete set from any player, extras and all.
    I'm Full: Say no to any card aimed at you.
    Stolen Fries: Take one card from an unfinished set.
    Plate Swap: Trade one of your cards for one of theirs.
    The Bill: Pick a player. They pay you 5 cookies.
    Tip Jar: Everyone else pays you 2 cookies.
    Extra Cheese: Add to a Rent card. It collects twice as much.
    Secret Sauce: Pour over a complete set. Rent goes up by 3.
    Golden Spoon: Needs Secret Sauce. Rent goes up by 4 more.
    Order Up: Draw two cards.`,
  rent: ['Every opponent pays rent on one of these sets.', 'One opponent pays rent on any set you hold.'],
  wildAny: 'Head Chef',
});
