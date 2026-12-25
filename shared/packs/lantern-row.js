// The words and colours of the Lantern Row pack. A pack never changes a rule: values, counts and
// rents live in ../cards.js, and the keys here are the internal ids those rules use.
export default {
  id: 'lantern-row',
  name: 'Lantern Row',
  tagline: 'Light up a canal town at dusk',
  unit: 'g',
  money: (n) => `${n} ${n === 1 ? 'glim' : 'glims'}`,
  // One street per card in the set.
  districts: {
    brown:     { name: 'Tannery', hex: '#8a5a44', streets: ['Hide Lane', 'Cooper Steps'] },
    lightblue: { name: 'Millpond', hex: '#8fc7d4', streets: ['Heron Walk', 'Sluice Street', 'Willow Weir'] },
    pink:      { name: 'Theatre', hex: '#c65b8e', streets: ['Curtain Row', 'Mask Alley', 'Encore Court'] },
    orange:    { name: 'Market', hex: '#e58a3c', streets: ['Saffron Stalls', 'Barrow Street', 'Fishers Quay'] },
    red:       { name: 'Foundry', hex: '#c9443f', streets: ['Anvil Yard', 'Bellows Lane', 'Crucible Street'] },
    yellow:    { name: 'Guild', hex: '#e9c04b', streets: ['Assay Court', 'Gilders Gate', 'Ledger Street'] },
    green:     { name: 'Orchard', hex: '#5b9a62', streets: ['Quince Terrace', 'Damson Hill', 'Beekeepers Rise'] },
    darkblue:  { name: 'Harbour', hex: '#3d64a8', streets: ['Admiralty Wharf', 'Lighthouse Point'] },
    railroad:  { name: 'Ferries', hex: '#5a5470', streets: ['North Ferry', 'South Ferry', 'Tide Ferry', 'Night Ferry'] },
    utility:   { name: 'Works', hex: '#7fb8a4', streets: ['Lamp Works', 'Ice Works'] },
  },
  actions: {
    dealBreaker: { name: 'Clean Sweep', text: 'Take a finished district from any player, extras and all.' },
    justSayNo: { name: 'Not Tonight', text: 'Answer any card aimed at you and call it off.' },
    slyDeal: { name: 'Light Fingers', text: 'Pocket one street from an unfinished district.' },
    forcedDeal: { name: 'Swap Meet', text: 'Trade one of your streets for one of theirs.' },
    debtCollector: { name: 'Last Call', text: 'Pick a player. They settle up: 5 glims.' },
    birthday: { name: 'Street Party', text: 'Everyone else chips in 2 glims.' },
    doubleRent: { name: 'Rush Hour', text: 'Add to a Rent card. It collects twice as much.' },
    house: { name: 'Roof Garden', text: 'Top a finished district. Rent goes up by 3.' },
    hotel: { name: 'Clock Tower', text: 'Needs a Roof Garden. Rent goes up by 4 more.' },
    passGo: { name: 'Second Wind', text: 'Catch your breath and draw two cards.' },
  },
  rent: {
    name: 'Rent',
    pair: 'Every opponent pays rent on one of these districts.',
    any: 'One opponent pays rent on any district you hold.',
  },
  wildAny: 'The Ferryman',
};
