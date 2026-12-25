# Overhaul plan

Status: the Lantern Row identity, a first full card set, the folder layout and the malformed-URL
fix are in. Everything else below is still to do.

## Direction

An original game with its own name, places, cards, wording, currency and art. What makes a card work
in the hand:

- the value sits in a corner, so it survives being fanned
- a set can be identified before any text is read, and without relying on colour
- rent reads in order, with the finished district called out
- a two-district wild reads correctly from either end
- money, actions and property are distinguishable at a glance

### Identity

A canal town at dusk, drawn as layered cut paper. Players buy up its streets.

| Element | Proposal |
|---|---|
| Currency | Glims, shown as a small lantern mark beside the number |
| Property sets | Ten districts, each with its own colour, pattern and skyline, so sets never rely on colour alone |
| Property card | Full-bleed street scene, with a vertical spine on the left carrying value, district and rent |
| Action card | One bold illustration per card, short title, one line of rules |
| Money card | Lantern clusters that can be counted, no ornamental banknote border |
| Wilds | Two street scenes meeting at a diagonal canal; the any-district wild is a ferry |
| Type | One bundled open-licence family, so every device looks the same |
| Palette | Ink blue, warm lamplight, paper white, in place of casino green and gold |

Draft action names (internal ids such as `slyDeal` stay, so rules and tests are untouched):

| Id | Draft name | | Id | Draft name |
|---|---|---|---|---|
| dealBreaker | Clean Sweep | | birthday | Street Party |
| justSayNo | Not Tonight | | doubleRent | Rush Hour |
| slyDeal | Light Fingers | | house | Roof Garden |
| forcedDeal | Swap Meet | | hotel | Clock Tower |
| debtCollector | Tab's Due | | passGo | Second Wind |

The names have not been checked for availability. Do that before buying a domain.

## Stage 0: safety net

- Turn the scripted opponent into `scripts/bot.mjs`, able to use every action card.
- Run the tests on every push once there is a remote.

Done when: tests and browser scripts run on this Mac with one command each.

## Stages 1 and 2: art (second pass done)

Every street has its own scene, and the card back, icons, buttons and table match the cards.
The scene moves on the card being looked at, unless the device asks for reduced motion.

- Review the card set in greyscale and with colour-blindness simulation.
- Bundle one open-licence typeface, so every device looks the same.

## Theme packs

A pack changes names, wording, colours, money and drawings, never a rule. The host picks one for the
whole table in the waiting room. Words are in `shared/packs/`, drawings in `client/src/packs/`.

- **Lantern Row** (done): a canal town at dusk, paid for in glims.
- **Mainboard** (done): computer parts, paid for in volts.
- **Cars** (next): invented models and garages. No real brands, logos or car designs.
- **Later**: Corporate, Music, Movie, Gaming, Sports, Family.

Every deck uses invented names and art: no real brands, films, games, teams, bands or people.

## Stage 3: layout and feel

- Phone first (done): every opponent on screen in rows; tap a name to zoom in.
- Played cards shown large on their way to the table (done).
- Show set progress and distance to winning for every player without zooming.
- Stop the "tap again" hint covering the selected card's name.
- Clearer moments for rent, theft, refusal and a completed set. Respect reduced motion.
- Break up `Table3D.jsx` and `table3d.css` by responsibility.

Done when: two, four and five players are playable at 375x812 with nothing clipped or overlapping.

## Stage 4: server split

- Move room logic (host, join, leave, kick, rules, reconnect) out of `server/server.js` into a pure
  module beside `game.js`, with tests. The Bun server becomes a thin adapter over it.
- Save a room after each move, so a restart no longer loses games.
- Limit message size and rate, and generate room codes with secure randomness.

Done when: the current protocol scripts pass unchanged against the new structure.

## Stage 5: Cloudflare

- A Worker serves the client. One Durable Object per room holds its sockets and saved state; one
  more keeps the public room list. Both reuse the Stage 4 modules.
- The client uses one socket for home and play today. It will need to reconnect to a room's own
  object, with the room code stored beside the token.
- Use hibernating WebSockets so idle rooms cost little. This means no in-memory timers: the
  abandoned-room sweep becomes an alarm.
- `bun start` keeps working for local play. Fly and Render configs go once this is live.

Free-plan limits need checking against Cloudflare's own page before launch. Creating the account
and the first deploy need you.

Done when: two people on different networks finish a game, including one mid-game reconnect.

## Stage 6: accounts and progress

Accounts are optional: guests can always play by room code.

- Sign in with a passkey or an existing Google or GitHub login. No passwords stored here.
- Keep as little as possible: a display name, a login id, and game results. Offer export and delete.
- Results are written by the server when a game ends, never reported by the client.
- Progress: games played, wins, districts finished, streaks, and unlockable table themes and card
  backs. Cosmetic only, nothing that changes the odds.
- Cloudflare D1 holds accounts and results; rooms stay in their Durable Objects. A guest can claim
  their recent games when they sign up.
- A public launch with accounts needs a short privacy notice.
- The home screen already keeps games, wins, people and favourite cards in the browser
  (`client/src/store/profile.js`). Favourites can move to an account; the counts can't be trusted, so
  server results start fresh.

## Stage 7: AR experiment

- A time-boxed prototype: place the table on a real surface and watch a live game. Playing cards
  stays on the normal screen, since hands must remain private and readable.
- WebXR on Android Chrome; iPhones keep the normal table. Loaded only on request.

## Order and decisions

Stages run in order, except that 4 and 5 can go ahead of 2 and 3 if playing online matters sooner.
A public launch still waits for Stage 2.

Open decision: whether playing online or the phone layout comes first.
