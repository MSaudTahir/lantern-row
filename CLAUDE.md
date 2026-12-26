# Third Set

The game is Third Set. Lantern Row, Mainboard and fifteen others are decks (theme packs) inside it; never use a deck's
name for the game. The Cloudflare worker still carries the old name, `lantern-row`.

Read `docs/DESIGN.md` before doing anything non-trivial. §1-§9 are the original design (deck table,
state shape, message protocol, Not Tonight parity loop, rule edge cases) and are still accurate.
§10-§16 are addenda: §10 covers the multi-room home/lobby protocol, §11 covers the React
client rewrite and card/board design system, §12 the 3D table view, card flights and turn log, §13 on-table targeting, drag & drop, card art and house rules, §14 two-tap play, the adaptive hand and seat styles, §15 the pay flow, card inspection, wild colour drops and the rendering/Safari fixes, §16 the reworked house rules and host end-game, §23 phone rows and installing, §24 Cloudflare and the deck popup, §25 the sixteen decks, boards, boxes, 3D viewer and moments, §26 home, players' pictures, dropping and Safari touch, §27 turning cards, the colour picker, move effects, sounds and the cut-paper look, §28 remembering a browser, §29 leaving a game, rematches, payment and movement. Later addenda supersede earlier sections where they
disagree.

## Stack
- `server/`: plain Node + `ws`, unchanged since the original build. `server/game.js` is a pure
  reducer (`reduce(state, pid, msg)` returns a new state or throws `Error`); it never touches
  sockets, timers, or the DOM. `server/hub.js` owns rooms, tokens and message routing without knowing
  what a socket or a disk is. Two thin adapters run it: `server/server.js` (Bun or Node, `bun start`)
  and `server/worker.js` (Cloudflare, `bun run deploy`). Put room behaviour in the hub, never in an
  adapter, and test it in `test/hub.test.js`. `server/server.js`
  serves the built client from `client/dist`.
- `shared/cards.js`: the single source of card data (names, colors, rent tables, deck order). Both
  the server and the client import it directly — the client bundles it at build time via a `@shared`
  Vite alias, so there is exactly one copy, never fetched separately over HTTP.
- `client/`: Vite + React + React Router (`HashRouter`, so no server-side route fallback is
  needed) + Framer Motion (animation, including card-to-zone "FLIP" moves via `layoutId`) + Zustand
  (`store/useAppStore.js`) + `d3-scale` (fan/table geometry) + `vite-plugin-pwa` (installable PWA).

## Where things live
- A theme pack is words and colours in `shared/packs/<id>.js` plus drawings in
  `client/src/packs/<id>/`. Packs never change a rule. Never hard-code a card name: use
  `ACTION_NAMES`, `COLORS`, `cardById` and `money` from `client/src/packs/active.js` in the client
  (live bindings, so read them while rendering), and the helpers at the top of `server/game.js`.
  The host picks the pack (`setPack`). For a new deck follow §25; art is loaded on demand, so call
  `loadPack(id)` (or `choosePack`) before showing one.
- `client/src/cards/`, `table/`, `game/`, `net/`, `ui/`,
  `screens/`, `store/`, `styles/`. Browser and protocol checks are in `scripts/checks/`.
- The district and action ids in `shared/cards.js` (`railroad`, `slyDeal`, ...) are internal. Players
  only ever see the deck's own names. Card art and wording must stay original.
- Sounds are in `client/src/ui/sound.js`, move effects in `client/src/table/effects.js`. New interface parts use
  `--panel`, `--sheet`, `--line` and `--paper` from `tokens.css`: solid, outlined, no glass or gradients.
- `client/src/store/profile.js` is the home screen's memory. The server keeps only a name, picture id and three
  counts for each browser (`server/players.js`, §28). The people someone played, their last game and favourite
  cards stay in the browser. The `device` id is private: never send it to a client or log it.
- `examples/` is local reference material: never commit it.

## Hard constraints
- Don't add a framework on top of what's here (no Next.js, no Redux). Keep new UI as React
  components under `client/src/`.
- `server/game.js` stays pure. Any new rule or message type goes through `reduce`, gets a unit
  test in `test/game.test.js`, and never assumes a socket exists.
- Values, counts and rent go in `shared/cards.js` only; names and wording go in the pack.
- Client screens must fill the viewport with no page-level scroll — see `.screen` in
  `client/src/styles/global.css`. If a section needs to scroll, give it its own `.scroll-y`
  region, don't let `<body>` scroll.

## Workflow

**The user runs Bun.** Every npm script picks its runtime from `npm_config_user_agent`, so
`bun install` / `bun start` / `bun run build` / `bun test` use Bun end to end (no Node or npm
needed), while the same commands under npm behave exactly as before. That dispatch lives in three
one-page POSIX shell helpers: `scripts/run.sh` (run a file with the caller's runtime),
`scripts/client.sh` (install/build/dev the client with the caller's package manager) and
`scripts/test.sh`. Write bun commands when talking to the user.

- `bun run dev` (repo root) runs the server and the Vite dev client together.
- **Port discipline**: `bun start` (port 3000) is the user's game. Use `bun run start:dev`
  (port 3400) for anything you run, and never kill a server process you did not start — check
  `/proc/<pid>/environ` for `PORT=3400` first. The dev server is a `bun` process now, not `node`,
  so match on the port or the environment, not on the process name.
- `bun run build` builds the client into `client/dist`; the server then serves it, so a page reload
  picks up a rebuild without restarting anything.
- Run `bun test` after any change to `server/game.js` or `shared/cards.js`.
- There is no browser in this environment during development sessions — verify UI changes with the
  scripted browser checks in `scripts/checks/` (`checks/render-test.mjs`, `checks/plates-test.mjs`,
  `checks/turn-test.mjs`, `checks/layout-test.mjs`, `screenshot.mjs`), which use `playwright-core`
  plus system Chrome. The `scripts/manual-ws-*.mjs` scripts exercise the server protocol directly
  and don't need a browser. All of them run under `bun <script>`.

## Table geometry (since round 17)

- `Table3D.jsx` has no fixed table size. `geometry(shape, players, seatWidth)` builds the plane from
  the widest seat zone, so the felt grows with the game and a 2-player table stays small (and its
  cards large). Scale comes from the *projected* height (`PH * cos(tilt)`), not a constant.
- Cards are the same size for every player. Never reintroduce a per-seat scale: opponents in the
  floating style are sized by the CSS variable `--fc`, which Table3D sets to the on-screen width of
  a card lying on the felt.
- Flight clones are always built at the true 5:7 card ratio (`flight.js`), never at the measured
  rectangle of a card lying on the tilted table.
- `CardFace` takes an optional `color`: the colour a wild property is currently played as. Pass the
  stack's colour wherever a card sits on a table so wilds read upright.
- `window.__mdStore` / `window.__mdCardById` exist for the scripted browser tests in `scripts/`.
- There is no 2D view any more. The 3D table is the only game screen; do not add a fallback
  renderer. Cards lie flat on the table by default (`seatStyle: 'flat'`, stored under `md-seats2`;
  the older `md-seats` key is ignored on purpose so a browser that once chose floating still opens
  flat).
- The game screen is table → hand → action bar (bottom). There is no header bar and no game log: the sort and
  settings buttons live in the action bar, whose height is fixed and whose buttons have fixed
  widths so nothing shifts when a label changes.
- `client/src/cards/Collection.jsx` is the home screen's deck browser and favourites picker. `scripts/checks/cardcase-test.mjs`
  screenshots it — use it to review card art after touching `CardFace.jsx`.
- Stacking: the control strip is z-index 250, the settings menu 300, flights
  650, modals 700. Table-plane elements that must sit above the piles use `translateZ`, not
  z-index, because the plane is a `preserve-3d` context.
- After touching `CardFace.jsx`, run `bun scripts/checks/cardart-test.mjs`: it measures every text
  box on every card and fails loudly on overflow, overlap, or text hidden behind a shape.
- The engine refuses every illegal move (74 throws in `server/game.js`); `test/illegal.test.js`
  pins the important ones. The client only ever offers legal choices as a convenience.
- Invite links, nudging and skipping, and faces are in §29 (Friends). `shared/turn.js` says who the table waits for and
  for how long; `skip` reaches `reduce` only through the hub. Check with `scripts/checks/friends-test.mjs`.
- Anything that waits on the network shows it: `ui/Spinner.jsx`, `useWaiting` for the button that asked, `useDeckStatus` for
  decks (§29, Waiting). Check with `scripts/checks/waiting-test.mjs`.
- Ask before anything final with `ask()` from `client/src/ui/ask.js`, not `confirm()`.
- Use `client/src/ui/Icon.jsx` for interface icons. No emoji in the UI.
- Never position an overlay with a percentage transform: the plate bug came from `translate(-50%)`
  resolving against a box whose height changes. Place overlays in pixels from measured sizes.
- Hosting: one process serves the client and the WebSocket, so it needs a real server (not
  serverless). `VITE_WS_URL` at build time points a separately-hosted client at that server;
  unset, the client talks to whatever host served it. `vercel.json` pins the client-only build.
- `server/rooms.js` holds room housekeeping as pure functions over the rooms map (no sockets), so
  it can be unit-tested; `server/server.js` runs it on a timer. Never import `server/server.js`
  from a test: it binds the port.
