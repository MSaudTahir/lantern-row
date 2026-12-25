# Third Set

A card game for 2–5 players. Finish three sets before anyone else does. Pick one of
seventeen decks for the table, from **Lantern Row**, a canal town at dusk, to **Lost Valley**, full of
dinosaurs. Each has its own cards, board and box, and all play by the same rules. Host a game from any machine that stays
reachable to your players — on your LAN, or on a real host if you deploy it — and everyone else
just opens a URL, no installs required (though it's installable as a PWA if you want an app icon).

## Run it

```
bun install
bun run build     # builds the React client into client/dist
bun start         # serves the game on port 3000
```

Every command works the same with npm (`npm install`, `npm run build`, `npm start`). Each script
follows whichever package manager you used, so Bun runs the server and the tests on Bun and never
needs Node or npm installed, and npm runs them on Node exactly as before.

`bun start` always uses port 3000. Development and test tooling uses port 3400 instead
(`bun run start:dev`, and every script in `scripts/` defaults to it), so a game you are playing is
never disturbed by a test run.

This prints a URL like `http://192.168.1.42:3000` (or `http://localhost:3000` if no LAN interface
is found). Open it on the host machine and share the same URL with everyone else who can reach that
machine — over Wi-Fi, or over the internet if you've deployed the server somewhere with a public
address. All game state lives on the server; players never talk to each other directly.

For development (auto-rebuilding client, no separate build step needed), run `bun run dev` instead
— it starts the server and the Vite dev server together.

### Playing

- Everyone lands on a home screen: **Host a game** (choose Public or Private) to start a fresh
  lobby, or join an existing one from the **Hosted Games** list or by typing its 4-character room
  code. Private games never appear in the list — only someone with the code can join.
- **See the whole deck** on the home screen shows one of every card, what it does and how many copies
  there are. Pick up to three to keep on your home screen. Drag an opened card to turn it round.
- **Change** next to a deck opens the shelf: pick up a box, turn it, open it, and use that deck.
- One server can run several games at once, each its own room with its own code.
- The host can start the game once 2+ players have joined, kick players before start, end a game
  that is already running (everyone goes back to the waiting room), or close the room entirely. A
  host who leaves hands the room to the next player; alone, the only option is to close it. Rooms
  nobody is connected to disappear on their own: waiting rooms after a couple of minutes, games in
  progress after half an hour, so a closed tab never strands a room in the list.
- Refreshing your browser mid-game rejoins your same seat in the same room (remembered in
  `localStorage`).
- The server remembers each browser's name, picture, and games won and played in `data/`, with no login.
  Anyone can delete theirs from the profile tab. `data/` is never committed.
- If the server restarts, all games are lost — this is meant for a single sitting.
- On a phone, "Add to Home Screen" installs it as a standalone app (PWA) with its own icon.
- The host sets the house rules in the lobby: how many full sets win, and optionally how much
  money you must have banked before those sets count as a win.
- The game is played on a **3D table**: everyone's cards lie on a tilted oval felt, each player's
  hand and sets in front of their own seat. Open the **Log** for a turn-by-turn account of what
  happened. Cards fly from your hand to your properties, your bank, the discard pile, or the player
  who takes them.
- Play happens on the table: drag a card out of your hand onto your properties or bank, or tap it
  twice (the first tap arms it, so a stray tap never costs a play) and then tap whatever it targets.
  Rent is a single gesture: drop the rent card on one of your own sets and it charges for that
  colour, asking who pays only when the card is the wild rent.
- Everything you need sits in one bar along the bottom: whose turn it is, your plays left as three
  pips, the end-turn button, a button to sort your hand and the settings menu. What to do next appears as a
  tooltip above your hand rather than in the bar.
- When your last play is spent the turn ends itself after ten seconds, and pressing End turn once
  ends it straight away.
- Names are letters and digits, up to 16 characters. The server enforces that too: it checks every
  move as well, so nothing a modified client sends can break the rules.
  On a wide screen your whole hand is laid out flat side by side; on a phone it is a spinnable wheel
  that tells you how many cards are off each edge. Long-press (or the eye button) to see any card full size, pinch
  or scroll to zoom the table, and pick a table design from the ⚙ menu.
- Everyone's cards are drawn at the same size, wherever they sit. The default camera is a flat
  angle with no perspective, so a card across the table is exactly as big as one in front of you and
  keeps its true shape, and the felt itself is only as large as the game needs: two players get a
  small table, five get a big one. A pool of light marks whose turn it is. Player name plates
  stay on screen with an arrow pointing at their seat; tap one to slide the view over to them, which
  is also how you pick a player for a card like Last Call.
- A property stack glows in its own colour, and a two-colour wild is turned so the colour it is
  being played as reads upright, exactly like laying one down on a real table.
- Ending your turn takes two presses while you still have plays left, and one press when you don't.

## Deploying

### Cloudflare

`wrangler.jsonc` holds the whole setup: Cloudflare serves the client, and one Durable Object holds
the rooms and saves them after every move, so a deploy doesn't end anyone's game.

```
bunx wrangler login      # once, opens a browser
bun run deploy
```

`bun run dev:cloudflare` runs the same thing on this computer (run `bun run build` first).

### From your own computer, for friends anywhere

[Tailscale Funnel](https://tailscale.com/kb/1223/funnel) gives this computer a public https address
while you play. Friends don't need Tailscale. The computer has to stay awake, and the address shows
its Tailscale device name.

```
bun run build
caffeinate -i bun start      # macOS: keeps it awake while the server runs
tailscale funnel 3000        # in a second terminal; Ctrl+C takes it offline
```

### A container or your own machine

Here the game is one long-lived process: it holds every room in memory and talks to players over a
WebSocket, and it serves the built client itself. Anywhere that runs a container will do, and the
repo carries the config for the usual free hosts:

```
fly launch --no-deploy && fly deploy      # Fly.io, using fly.toml (sleeps when empty, wakes on a visit)
                                          # Render: New > Blueprint, which reads render.yaml
                                          # Railway / Koyeb: point them at the Dockerfile
docker build -t third-set . && docker run -p 8080:8080 third-set   # or anywhere else
```

Without a container, any machine with Bun installed:

```
bun install
bun run build
PORT=8080 bun start
```

**Vercel (and other static hosts) can only serve the client.** Serverless functions cannot hold a
WebSocket open or keep rooms in memory, so the server has to live somewhere else. To split them,
deploy the server as above, then build the client pointed at it:

| Vercel setting | Value |
| --- | --- |
| Install Command | `bun install` |
| Build Command | `bun run build` |
| Output Directory | `client/dist` |
| Development Command | leave empty |
| Environment variable | `VITE_WS_URL` = `wss://your-server.example.com/ws` |

`vercel.json` in the repo root already pins those three commands, so the dashboard fields can be
left alone. `VITE_WS_URL` is read at build time; without it the client talks to whatever host served
it, which is what you want when one process serves both.

## Run the tests

```
bun test
```

Runs the rules-engine unit tests in `test/` (pure `server/game.js` logic — no server or browser
needed). `npm test` runs the same files on Node's test runner.

There are also scripted multi-client checks in `scripts/` that drive the real server. The protocol
ones need no browser (`checks/ws-integration.mjs`, `checks/ws-lobby-test.mjs`,
`checks/ws-multiroom-test.mjs`, `checks/ws-private-rooms-test.mjs`); the rest drive the app in
headless Chrome through `playwright-core` and your system Chrome, and check the table rather than
just taking pictures of it:

```
bun run start:dev &                         # server on port 3400, which the scripts default to

bun scripts/checks/ws-lobby-test.mjs        # hosting, joining, kicking, restarting
bun scripts/checks/lobby-host-test.mjs      # the host leaving hands the room over
bun scripts/checks/render-test.mjs          # houses, hotels, wild orientation, stack glows
bun scripts/checks/plates-test.mjs          # name plates stay on screen at 2 and 6 players
bun scripts/checks/turn-test.mjs            # end-turn presses, stale prompts, card flight shape
bun scripts/checks/layout-test.mjs          # table and hand fit, phone and desktop
bun scripts/checks/cardart-test.mjs         # every card's text: overflow, overlap, hidden by art
bun scripts/checks/zorder-test.mjs          # colour slots and settings really are on top
bun scripts/checks/comforts-test.mjs        # help, sorting, dropping out, leaving and rematches
bun scripts/checks/moments-test.mjs         # payments, thefts, refusals and finished sets are called out
bun scripts/checks/home-test.mjs            # every home tab fits every window; names and pictures
bun scripts/checks/phone-play-test.mjs      # playing by finger: drops, paying, a whole game
bun scripts/checks/bar-test.mjs             # the bottom bar in every state and width
bun scripts/checks/rent-test.mjs            # charging rent by dropping the card on a set
bun scripts/checks/server-abuse-test.mjs    # hostile requests can't read files or crash it
bun scripts/checks/cardcase-test.mjs .      # the deck popup: screenshots and swapping a favourite

bun scripts/bot.mjs CODE 2                  # two scripted opponents join your game on port 3400
bun test                                    # includes test/illegal.test.js: every illegal move
bun scripts/checks/screenshot.mjs http://localhost:3400 4     # 4-player game, screenshots saved to .
bun scripts/checks/screenshot-3d.mjs http://localhost:3400 . # a tour of the table: targeting, themes, phone
```

## Project layout

| Path | What is there |
| --- | --- |
| `server/` | The rules engine (`game.js`, pure), rooms, and the WebSocket server |
| `shared/cards.js` | Card values, counts and rent tables: the only copy |
| `shared/packs/` | The words and colours of each deck |
| `client/src/packs/` | The drawings of each deck: `decks/` one file each, `kit/` what draws them |
| `client/src/cards/` | Card components, and `solid/`: cards and boxes you can turn |
| `client/src/table/` | The 3D table, card flights and themes |
| `client/src/game/` | Hand, action bar, paying, targeting, how to play |
| `client/src/net/`, `store/`, `ui/`, `screens/` | Connection, state, shared UI, pages |
| `scripts/checks/` | Browser and protocol checks |
| `docs/` | [Design notes](docs/DESIGN.md) and the [roadmap](docs/ROADMAP.md) |

## Licence

- **Code:** [AGPL-3.0](LICENSE). If you host a modified version, you must offer its source to the
  people who use it.
- **Card art, icons and name:** [all rights reserved](LICENSE-ART.md). Forks need their own.
