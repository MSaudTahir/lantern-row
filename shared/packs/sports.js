import { words } from './words.js';

export default words({
  id: 'sports',
  name: 'Home Ground',
  tagline: 'Every game, one big match',
  unit: 'p', coin: 'point',
  sets: `
    Bowling #9a6a48: Bowling Ball, Ten Pins
    Winter #84cbe2: Skis, Ice Skate, Sled
    Gymnastics #df6ea2: Balance Beam, Ribbon, Trampoline
    Court #ec9040: Basketball, Hoop, High-Top
    Ring #d24a46: Boxing Glove, Ring Bell, Black Belt
    Rackets #e9c84a: Tennis Racket, Shuttlecock, Table Tennis
    Pitch #54a05f: Football, Goal Net, Corner Flag
    Water #3f69b8: Surfboard, Diving Board
    Stands #6b6a84: North Stand, South Stand, East Stand, West Stand
    Officials #6dbda6: Whistle, Stopwatch`,
  actions: `
    Grand Slam: Take a complete set from any player, extras and all.
    Great Save: Block any card aimed at you.
    Interception: Take one card from an unfinished set.
    Transfer: Trade one of your cards for one of theirs.
    Penalty: Pick a player. They pay you 5 points.
    Team Party: Everyone else pays you 2 points.
    Extra Time: Add to a Rent card. It collects twice as much.
    Floodlights: Light up a complete set. Rent goes up by 3.
    The Cup: Needs Floodlights. Rent goes up by 4 more.
    Kick-Off: Draw two cards.`,
  rent: ['Every opponent pays rent on one of these sets.', 'One opponent pays rent on any set you hold.'],
  wildAny: 'The Mascot',
});
