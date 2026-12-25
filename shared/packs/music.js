import { words } from './words.js';

export default words({
  id: 'music',
  name: 'Backstage',
  tagline: 'Instruments, bands and the big tour',
  unit: 'b', coin: 'beat',
  sets: `
    Buskers #9b6846: Street Guitar, Harmonica
    Choir #82cbe0: Song Sheet, Tuning Fork, Pipe Organ
    Pop #e56ba4: Microphone, Disco Ball, Fan Sign
    Folk #ee9142: Banjo, Accordion, Fiddle
    Rock #d84a46: Drum Kit, Electric Guitar, Amp Stack
    Brass #f0c648: Trumpet, Tuba, Saxophone
    Rhythm #53a466: Maracas, Bongos, Tambourine
    Classical #4566b6: Grand Piano, Harp
    On Tour #6f6790: Tour Bus, Main Stage, Festival Field, Ticket Booth
    Studio #6cc0ab: Mixing Desk, Turntable`,
  actions: `
    Show Stealer: Walk off with a complete set, extras and all.
    Mute Button: Silence any card aimed at you.
    Sample It: Lift one card from an unfinished set.
    Duet: Trade one of your cards for one of theirs.
    Royalties: Pick a player. They pay you 5 beats.
    Encore: Everyone else pays you 2 beats.
    Double Time: Add to a Rent card. It collects twice as much.
    Light Show: Light up a complete set. Rent goes up by 3.
    Gold Record: Needs a Light Show. Rent goes up by 4 more.
    New Track: Draw two cards.`,
  rent: ['Every opponent pays rent on one of these sets.', 'One opponent pays rent on any set you hold.'],
  wildAny: 'Session Player',
});
