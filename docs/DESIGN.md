# Third Set: design notes

The game was called Lantern Row until 25 December 2026; that is now the name of its first deck.

## Context

Build a browser card game for 2–5 players, playable from anywhere (not just one LAN). One Node
process holds all game state and talks WebSocket; the client is a separate build. Goals, in order:
a correct, complete rules engine, and — per a later revision of this brief — an intuitive, polished,
animated multi-screen UI over "keep it simple." This plan was executed in two passes: §1-§9 below
are the *original* small-vanilla-JS build; **§10 and §11 are addenda that supersede them** — the
client described in §6 was replaced by a React app (§11), and the server grew multi-room support
(§10). `server/game.js` (§3-§4) and the deck data (§2) are still accurate and unchanged throughout.
Read the addenda first; treat §1/§6's "no framework, one dependency" constraint as historical.

Paths in older sections predate the current folders; see `CLAUDE.md` for where things live now.

---

## 1. Stack & file layout

- Node 20, `"type": "module"` in package.json. Only dependency: `ws`.
- No build step. Client is plain ES modules served statically. `shared/` is served to the client
  too, so card definitions exist once.
- One server process, many concurrent rooms (games). A client lands on a home screen that lists
  open (lobby-phase) hosted games and can host a new one or join by code/list. See the addendum
  at the end of this file for the exact multi-room protocol — it supersedes the single-room
  description below wherever the two disagree; the per-room lobby/game logic (§3, §4, §6) is
  unchanged, just scoped to one room instead of the whole server.

```
package.json            { "type":"module", scripts: { start: "node server/server.js", test: "node --test test/" }, deps: { ws } }
CLAUDE.md
docs/DESIGN.md
shared/cards.js         deck builder, color table, rent table, card helpers (used by server AND client)
server/server.js        http static server + ws; room, players, tokens, message routing, broadcast
server/game.js          PURE rules engine: createGame(playerIds), reduce(state, pid, msg) -> newState (throws Error on illegal)
server/view.js          viewFor(state, pid) -> redacted state (hide other hands, hide deck order)
public/index.html       lobby section + game section + modals, all in one page
public/style.css        layout, felt table, responsive
public/cards.css        card faces drawn with CSS (no images)
public/app.js           ws client, localStorage token, lobby UI, holds latest view, wires input -> ws messages
public/render.js        render(view) -> rebuilds DOM from template strings, keyed by data-card-id
public/flip.js          FLIP animation helper (measure -> render -> invert -> play)
public/prompts.js       modal flows: choose color, choose target, pick payment cards, JSN, discard
test/game.test.js       node:test unit tests for game.js
```

Run: `npm start` prints `Open http://192.168.x.x:3000` using `os.networkInterfaces()` (first non-internal IPv4).

---

## 2. Cards (`shared/cards.js`)

Every card is `{ id, kind, name, value, ...extra }`. `id` is `"c0".."c105"`, assigned when the deck
is built (deterministic order before shuffle, so tests can reference cards).

### Districts

`COLORS` holds ten districts. The keys (`brown`, `railroad` and so on) are internal ids used by the
rules and tests; players only see the district names. Read the current values in `shared/cards.js`.
A Roof Garden (`house`) adds 3 rent and a Clock Tower (`hotel`) adds 4 more; neither can be built on
`railroad` or `utility`.

### Deck composition (106 cards)

| kind | name / colors | value | count |
|---|---|---|---|
| money | 1 / 2 / 3 / 4 / 5 / 10 glims | 1/2/3/4/5/10 | 6/5/3/3/2/1 |
| action | Clean Sweep | 5 | 2 |
| action | Not Tonight | 4 | 3 |
| action | Light Fingers | 3 | 3 |
| action | Swap Meet | 3 | 3 |
| action | Last Call | 3 | 3 |
| action | Street Party | 2 | 3 |
| action | Rush Hour | 1 | 2 |
| action | Roof Garden | 3 | 3 |
| action | Clock Tower | 4 | 2 |
| action | Second Wind | 1 | 10 |
| rent | wild (all colors) | 3 | 3 |
| rent | darkblue+green / lightblue+brown / pink+orange / red+yellow / railroad+utility | 1 | 2 each |
| property | brown / lightblue / pink / orange / red / yellow / green / darkblue / railroad / utility | 1/1/2/2/3/3/4/4/2/2 | 2/3/3/3/3/3/3/2/4/2 |
| wild property | darkblue+green (4) / lightblue+brown (1) / pink+orange (2) ×2 / red+yellow (3) ×2 / railroad+green (4) / railroad+lightblue (4) / railroad+utility (2) | as listed | 1/1/2/2/1/1/1 |
| wild property | any color | 0 | 2 |

Card shapes:
- `{kind:'money', value}`
- `{kind:'action', action:'dealBreaker'|'justSayNo'|'slyDeal'|'forcedDeal'|'debtCollector'|'birthday'|'doubleRent'|'house'|'hotel'|'passGo', value}`
- `{kind:'rent', colors:[...]|'any', value}`
- `{kind:'property', colors:[color], value}` (fixed color has a 1-element array)
- `{kind:'property', colors:[a,b] | 'any', value, wild:true}`

Helpers to export: `buildDeck()`, `shuffle(arr, rng)`, `cardById(id)` (static lookup table),
`isProperty(c)`, `canBeColor(c, color)`, `rentFor(color, count, house, hotel)`.

---

## 3. Game state (`server/game.js`)

```js
state = {
  phase: 'lobby' | 'playing' | 'over',
  players: [ { id, name, hand:[cardId], bank:[cardId],
               sets:[ { color, cards:[cardId], house:cardId|null, hotel:cardId|null } ] } ],
  order: [pid...],           // turn order
  turn: pid,
  playsLeft: 3,
  drawn: false,              // has current player drawn this turn
  deck: [cardId], discard: [cardId],
  pending: null | Pending,   // an action awaiting responses (see §4)
  winner: null | pid,
  log: [ {t, text} ]         // last 50 entries, plain strings, for the sidebar
  events: [ Event ]          // transient, cleared after broadcast; drives client animations/toasts
}
```

Rules of `game.js`:
- `createGame(players, seed)` -> shuffled deck, deal 5 each, first player in `order` starts.
- `reduce(state, pid, msg)` deep-clones state (`structuredClone`), applies, returns new state. Throws
  `Error('...')` for anything illegal (wrong turn, no plays left, card not in hand, invalid target).
  Server catches and sends `{type:'error', msg}` to that client only.
- Property stacks: `sets` is an array of stacks. Adding a property of color X goes into the first
  stack of color X with `cards.length < size`, else creates a new stack. A stack is **full** when
  `cards.length === COLORS[color].size`. Extra cards of a color beyond a full set start a new stack.
- Win check after every reduce: a player with 3 full stacks of **distinct** colors wins ->
  `phase='over'`, `winner=pid`.
- Deck empty on draw -> shuffle discard into deck.
- Start of turn: draw 2; if hand is empty draw 5 instead. (Auto-done by `endTurn` of previous
  player, so the next player's view already has cards.)
- End of turn: hand must be ≤ 7; `endTurn` throws if >7 — the client shows the discard modal first.

### Messages accepted by `reduce` (client -> server, `msg.type`)

| type | payload | rule |
|---|---|---|
| `bank` | `{cardId}` | any money/action/rent card from hand to bank. Uses 1 play. |
| `property` | `{cardId, color}` | property card to a stack. `color` must be in `card.colors` (or any color if `'any'`). Uses 1 play. |
| `move` | `{cardId, color}` | move a wild property between own stacks. **Free** (no play used). Only on own turn, only if no `pending`. If the source stack had house/hotel and is no longer full, those go to the owner's bank. |
| `passGo` | `{cardId}` | draw 2. 1 play. |
| `house` / `hotel` | `{cardId, stackIndex}` | stack must be full, not railroad/utility; hotel needs house. 1 play. |
| `rent` | `{cardId, color, targetId?, doubleIds:[]}` | `color` in card colors; card `'any'` needs `targetId` (one victim), colored rent hits **everyone else**. Amount = `rentFor(best stack of that color)` × 2^doubleIds.length. Player must own ≥1 stack of that color. Uses 1 + doubleIds.length plays (must have enough). Creates pending. |
| `birthday` | `{cardId}` | 2M from everyone. Pending. |
| `debtCollector` | `{cardId, targetId}` | 5M from one. Pending. |
| `slyDeal` | `{cardId, targetId, targetCardId}` | steal one property not in a full stack. Pending. |
| `forcedDeal` | `{cardId, targetId, targetCardId, myCardId}` | swap; target card not in full stack; my card any property of mine. Pending. |
| `dealBreaker` | `{cardId, targetId, stackIndex}` | steal a full stack incl. house/hotel. Pending. |
| `respond` | see §4 | target/actor responses to `pending` |
| `discard` | `{cardIds:[]}` | only when hand > 7 and it's your turn; must bring hand to exactly 7. |
| `endTurn` | `{}` | requires `pending === null` and hand ≤ 7. Advances turn, draws for next player. |

Playing an action card sends it to `discard` (Not Tonight, Double the Rent too). House/Hotel go
onto the stack. When a stack with house/hotel is Deal-Breaker'd, they travel with it.

---

## 4. Pending actions & Not Tonight (the only tricky part — implement exactly this)

```js
pending = {
  type: 'rent'|'birthday'|'debtCollector'|'slyDeal'|'forcedDeal'|'dealBreaker',
  actor: pid,
  amount: number|null,                    // for money actions
  payload: { targetCardId, myCardId, stackIndex, color },   // as relevant
  targets: { [pid]: { status:'awaiting'|'done', jsnCount:0 } }
}
```

For each target, `jsnCount` parity says whose move it is:
- **even** -> the target must respond: `{type:'respond', action:'pay', cardIds:[]}` (money actions)
  or `{type:'respond', action:'accept'}` (property actions) or `{type:'respond', action:'jsn', cardId}`.
- **odd** -> the actor must respond: `{type:'respond', action:'jsn', cardId, targetId}` (counter) or
  `{type:'respond', action:'accept', targetId}` (give up -> that target's status becomes `done`,
  nothing happens to them).
- `jsn` requires the responder to hold a Not Tonight; the card goes to discard; `jsnCount++`.
- Not Tonight **does not** use a play.
- When all targets are `done`, `pending = null`. The actor may continue their turn.
- `endTurn` is illegal while `pending` exists.

Payment validation (`action:'pay'`): `cardIds` must all be in the target's bank or stacks, none may be
a 0-value card (multicolor wild). Sum must be `>= amount`, **or** the selection is every card the
target owns with value > 0 (can't pay in full -> pay everything). No change is given. Paid money
and action cards go to the actor's bank. Paid house/hotel go to the actor's bank as money. Paid
properties go to the actor's stacks, keeping the color they were assigned (via `addProperty`). When
a stack loses cards and stops being full, its house/hotel drop into that player's bank.

Property actions on `accept`: sly deal moves the card; forced deal swaps; deal breaker moves the
whole stack object. Stolen wild cards keep their assigned color.

Emit an `events` entry for each resolution so the client can animate/toast:
`{type:'cardsMoved', cardIds, from:{pid,zone}, to:{pid,zone}}`, `{type:'jsn', pid}`,
`{type:'action', pid, action, targetId}`, `{type:'turn', pid}`, `{type:'win', pid}`.

---

## 5. Server (`server/server.js`, `server/view.js`)

- `http.createServer` serves `public/` and `shared/` (map extension -> content-type, 404 else).
- `WebSocketServer({server})`. In-memory: `room = { state, sockets: Map<pid, ws>, tokens: Map<token,pid>, hostId }`.
- Client -> server envelope: `{type, ...}`. Server -> client: `{type:'view', view}`, `{type:'error', msg}`, `{type:'lobby', players:[{id,name,connected}], hostId, you}`.
- `join {name, token?}`: if token known -> reattach socket to that pid (reconnect). Else if phase is
  `lobby` and < 5 players -> create pid + random token, reply `{type:'joined', token, pid}`. Else error.
- `start`: host only, ≥2 players -> `createGame`, broadcast views.
- Any game message: `state = reduce(state, pid, msg)`; on throw send error to sender; on success
  broadcast `viewFor(state, p)` to every connected p, then clear `state.events`.
- `restart`: host only, when `phase==='over'` -> back to lobby with the same players.
- Disconnect: mark player disconnected (lobby list shows it); seat kept; game does not pause.
  Host gets a `kick {pid}` message that works only in lobby.
- `viewFor(state, pid)`: clone; for other players replace `hand` with `handCount`; replace `deck`
  with `deckCount`; keep `discard` top card only as `discardTop`; add `you: pid`. Keep `events` and
  `log`.

---

## 6. Client

### `app.js`
- On load: `token = localStorage.getItem('md-token')`; open `ws://${location.host}`; send `join`.
- Holds `view` (latest). On `view` message: `flip.capture()` -> `render(view)` -> `flip.play()` ->
  process `view.events` (toasts, flip-in for drawn cards, confetti on win).
- Exposes `send(msg)`. All clicks are delegated from `document` via `data-action` attributes on
  elements, so `render.js` never attaches listeners.
- `prompts.js` owns a single `<dialog id="modal">`. Every multi-step input is a promise chain, e.g.
  `playCard(card)`: menu (Bank / Property / Action) -> `chooseColor(card.colors)` -> `chooseTarget()`
  -> `send(...)`. Payment: `pickPayment(amount, cards)` lists bank + property cards with checkboxes and
  a running total; confirm enabled when total ≥ amount or all selected. If `view.pending` targets me
  and it's my move, `app.js` opens the right prompt automatically (payment / accept / JSN choice).

### `render.js`
Single `render(view)` writing `innerHTML` of `#game`. Layout (CSS grid):
```
+------------------------------------------------------------+
| opponents row (compact tiles, scrolls horizontally on phone)|
+------------------------------------------------------------+
| deck | discard |   action log / pending banner               |
+------------------------------------------------------------+
| my property stacks (row, wraps)                             |
| my bank (row of small cards, total shown)                   |
| my hand (fanned, larger cards)                              |
| [End turn (plays left: 2)]                                  |
+------------------------------------------------------------+
```
- Opponent tile: name, turn indicator, hand count, bank total, one chip per stack: color dot +
  `2/3`, filled when full, 🏠/🏨 badges. Clicking a chip expands the tile to full card view (needed
  for Light Fingers / Swap Meet / Clean Sweep targeting).
- Every card element: `<div class="card <kind> [color-x]" data-card-id="c12" data-action="card">`.
  Card face is CSS only: color band header for properties (two bands for dual wilds, rainbow for
  any), big `$5M` for money, icon + name for actions, `RENT` + color bands for rent cards.
- Highlight playable cards (`.playable`) when it's my turn and plays left > 0 and no pending.
- Turn tile pulses. Pending banner: "Alice played Rent (Red) — waiting for Bob, Carol".

### `flip.js` (the animation engine, ~60 lines)
```js
capture(): rects = Map(cardId -> getBoundingClientRect()) for all [data-card-id] on page
play():   for each [data-card-id] now on page:
            if had old rect -> dx,dy,scale from old to new -> set transform (inverted), force reflow,
                                add class .moving, clear transform -> CSS transition 450ms cubic-bezier
            else -> new card: start at deck position (or opponent tile position if it came from
                    another player per the event), add .flip-in (3D rotateY 180->0)
          cards that disappeared: clone node absolutely positioned at old rect, animate to
                    discard/target position, remove after transition
```
Transition stagger of 40ms per card in a group. `prefers-reduced-motion` -> durations 0.
Extra polish: hover lift on hand cards, `.playable` soft glow, money "chip" count-up in bank
total, confetti canvas (30 lines, no lib) on win, JSN shows a big red stamp overlay for 800ms.

### `style.css`
Dark green felt (`radial-gradient`), cards `aspect-ratio: 5/7`, width via CSS var `--card-w`
(90px desktop, 62px under 600px). Hand uses `display:flex` with negative margin overlap and
`translateY(-12px)` on hover. Phone: opponents row `overflow-x:auto`, hand scrolls horizontally.

---

## 7. Rule decisions (already made, don't re-debate)

- Not Tonight does not consume a play; can counter a JSN with another JSN, any depth.
- Rearranging own wild properties is free and unlimited on your turn.
- Wild rent (`'any'`) charges one chosen player; two-color rent charges all other players.
- Double the Rent: each copy doubles once more (2 copies = ×4) and each costs a play.
- Cannot pay with the 0-value multicolor wild. If a player owns nothing of value they pay nothing.
- No change given. Received house/hotel as payment become bank money.
- If a set becomes incomplete for any reason, its house/hotel drop into the owner's bank.
- Light Fingers / Swap Meet cannot take from a full stack; Clean Sweep only takes full stacks.
- Hand limit 7 checked at end of turn only. Empty hand at turn start -> draw 5.
- Game does not pause for disconnected players; they can rejoin with their token anytime.

---

## 8. Build order (each step is a self-contained Sonnet session; verify before moving on)

1. **Scaffold + lobby.** package.json, server.js static + ws, join/reconnect via token, lobby UI in
   index.html with player list and host Start button (disabled < 2). Print LAN URL.
   *Verify:* open two tabs, both appear; refresh keeps the seat; Start switches both to a blank game screen.
2. **Cards + core engine + tests.** `shared/cards.js`, `game.js` with createGame, bank, property,
   move, passGo, discard, endTurn, win check, deck reshuffle. `test/game.test.js` covering: deck is
   106, deal 5, draw 2 / draw 5 when empty, 3-play limit, hand-limit discard, stack overflow makes
   new stack, win with 3 distinct colors.
   *Verify:* `npm test` green.
3. **Render + FLIP.** `render.js`, `cards.css`, `style.css`, `flip.js`, prompts for bank/property/
   color choice and endTurn/discard. Money and property play only.
   *Verify:* play a full game of just money/properties between two tabs; cards visibly fly from hand
   to bank/stacks, drawn cards flip in, phone-width layout works (DevTools device mode).
4. **Money actions + payment.** rent (+ doubleRent), birthday, debtCollector, pending machinery,
   Not Tonight parity loop, payment prompt with validation. Tests: pay exact, overpay, pay-all when
   short, JSN cancel, JSN counter-counter, double rent play cost.
   *Verify:* tests + manual 3-tab game.
5. **Property actions + buildings.** slyDeal, forcedDeal, dealBreaker (with JSN), house/hotel,
   house/hotel drop rules, opponent tile expand-to-target UI. Tests for each.
6. **Polish.** Log panel, toasts from events, JSN stamp overlay, win screen with confetti + host
   Restart, disconnected badges, host kick in lobby, reduced-motion support. Final playtest 2 and 4
   players on phones over Wi-Fi.

---

## 9. Verification (end-to-end)

- `npm test` passes (engine).
- `npm start`, open the printed LAN URL on a laptop and a phone on the same Wi-Fi; join both; start.
- Scripted checklist: play property, bank money, pass go, charge rent with double rent, JSN it, counter
  JSN, pay with a mix of bank + property, sly deal, forced deal, deal breaker on a set with a house,
  discard to 7, refresh mid-game and rejoin, win with 3 sets, restart to lobby.
- Watch that every card move animates and nothing "teleports" (FLIP capture happens before every render).

---

## 10. Addendum: multi-room home screen (host / join / list)

Added after the initial build. The server now holds `Map<roomId, room>` instead of one global
`room`; each `room` object is exactly the §5 room shape, just keyed by a 4-character code (charset
`ABCDEFGHJKLMNPQRSTUVWXYZ23456789`, no `0/O/1/I`). A `ws` that hasn't joined a room lives in a
`homeSockets` set and receives room-list pushes; once joined it carries `ws.roomId`/`ws.pid` for its
membership. Tokens are now global: `Map<token, {roomId, pid}>`, so a stored token alone is enough
to reconnect into the right room after a refresh, without the client needing to remember the code.

### Client flow

`app.js` on connect: if `localStorage['md-token']` exists, send `{type:'reconnect', token}`;
otherwise send `{type:'listRooms'}` and show the **home** screen (a new section, sibling to the
existing lobby/game sections). Home screen has a name field, a "Host a game" button, a "join by
code" field, and a live "Hosted Games" list (one row per open room: host name, `players/5`, code,
a Join button). The existing in-room lobby is unchanged except it now shows its room code and has
Leave/Close buttons.

### New/changed messages (client -> server)

| type | payload | notes |
|---|---|---|
| `listRooms` | `{}` | puts this ws in `homeSockets`, replies with `roomList` |
| `reconnect` | `{token}` | replaces the old dual-purpose `join`; looks up the global token map |
| `hostGame` | `{name}` | creates a room, joiner becomes host |
| `joinRoom` | `{roomId, name}` | joins an existing lobby-phase room by code (typed or from the list) |
| `leaveRoom` | `{}` | lobby-phase only; leaving host reassigns to the next player; empty room is deleted |
| `closeRoom` | `{}` | host-only, lobby-phase only; kicks everyone in it back to the home screen |

`start`, `kick`, `restart`, and all game moves are unchanged in shape, just resolved via
`rooms.get(ws.roomId)` instead of a single global room. `start`/`restart` also call
`broadcastRoomList()` since a room's joinability just changed.

### New messages (server -> client)

- `roomList`: `{rooms: [{roomId, hostName, playerCount, connectedCount}]}` — only lobby-phase rooms,
  pushed to every `homeSockets` member whenever any room's lobby state changes (create/join/leave/
  kick/start/restart/close).
- `roomClosed`: sent to everyone still in a room the host just closed (or to a kicked player); the
  client clears its stored token and returns to the home screen.
- `lobby`/`view` now include `roomId`.

Room lifecycle is intentionally simple: a room is deleted only when it becomes empty (last player
left or was kicked) or the host explicitly closes it. There is no idle/expiry timer — an abandoned
lobby with only disconnected players just lingers in the list until someone closes or reuses it.

---

## 11. Addendum: React client rewrite, card art, and the board

Replaced the original single-page vanilla-JS client (§6) with a proper multi-screen React app,
because the single-page-with-hidden-sections approach didn't give real screen transitions and the
game board didn't fit small viewports without page scroll. The server (§5, §10) is unchanged —
only `public/` was removed and replaced by `client/`.

### Stack

- **Vite + React + React Router** (`HashRouter`) instead of Next.js: this app has no content to
  server-render (everything is live multiplayer state) and no need for API routes (the WebSocket
  server already exists), so Next's SSR/routing machinery adds complexity without adding value here.
  `HashRouter` means every real HTTP request the browser makes is either `/` or a static built
  asset — `server/server.js` needs no SPA-fallback routing.
- **Framer Motion** for all animation: page transitions between screens, the win confetti overlay,
  modal enter/exit, and — critically — card movement. Every `<Card>` carries
  `layoutId={`card-${id}`}`; Framer Motion detects the same `layoutId` re-appearing anywhere else
  in the tree (hand → bank, an opponent's board → mine, etc.) and automatically tweens position/size
  between the two spots. This replaced the old hand-rolled `flip.js` FLIP helper entirely — same
  idea, done by the animation library instead of manual `getBoundingClientRect()` math.
- **Zustand** (`client/src/store/useAppStore.js`) holds connection state, the current screen, the
  latest `lobby`/`view` payload, toasts, and the modal descriptor. `client/src/lib/connection.js`
  is the only thing that writes to it, in response to server messages.
- **`d3-scale`** for two pieces of layout geometry (not for rendering — React still owns the DOM):
  `lib/handFan.js` maps a card's index in hand to a fan angle, and `lib/tableLayout.js` maps an
  opponent's seat index to a position around an elliptical table. Both return plain numbers that
  React/Framer Motion then animate to.
- **`vite-plugin-pwa`** makes the app installable (manifest + service worker precaching the app
  shell). This is a realtime multiplayer game, not an offline-playable one — the service worker's
  job is instant shell loading and a home-screen icon, not caching game state.

### File layout

```
client/
  vite.config.js       React + PWA plugins, @shared alias -> ../shared, /ws dev proxy to :3000
  index.html
  public/icons/         PWA icons (generated from client/icon-source.svg via ImageMagick)
  src/
    main.jsx             mounts <App>, registers the service worker
    App.jsx               HashRouter + route-change animation + always-mounted overlays
                           (Toasts, JsnStamp, WinOverlay, Modal)
    store/useAppStore.js
    lib/
      connection.js        WebSocket singleton; the only writer to the store
      promptEngine.js       async modal-driven flows (play a card, respond to a pending action,
                             discard, pay rent) — same architecture as the old prompts.js, just
                             dispatching into the store instead of manipulating a <dialog>
      handFan.js, tableLayout.js   d3-scale-based layout geometry (see above)
      cardArt.js, svgCardIcons.jsx  visual constants + hand-drawn action-card icons
    components/
      Card.jsx              SVG card face + pointer-driven 3D tilt/gloss (see below)
      CardFace.jsx           the actual SVG per card kind (property/action/rent/money)
      HandFan.jsx, TableBoard.jsx, OpponentTile.jsx
      Modal.jsx, Toasts.jsx, JsnStamp.jsx, WinOverlay.jsx
    screens/
      HomeScreen.jsx, LobbyScreen.jsx, GameScreen.jsx
    styles/
      tokens.css            design tokens (felt/gold/ink palette, spacing, --card-w/h)
      buttons.css            skeuomorphic .btn system (raised, presses down on :active)
      global.css, screens.css, cards.css
```

### Card faces

Cards are original full-bleed SVG drawings, one file per kind in `client/src/packs/lantern-row/`. The
value hangs from the top edge on a lantern so it survives fanning, each district has its own
roofline so sets never depend on colour alone, and rent is a flight of steps whose last, lit step is
the finished district. Two-district wilds are two banks of one canal, readable from either side.

`Card.jsx` wraps `CardFace` with a pointer-driven 3D tilt (rotateX/rotateY from cursor position via
Framer Motion springs, `transformPerspective` set per-card) and a radial-gradient gloss overlay that
follows the pointer — both no-ops on touch/when the pointer isn't over the card.

### Hand fan and table

`HandFan.jsx` positions every hand card via `lib/handFan.js`: each card gets a rotation and an x/y
offset computed from its distance from the center of the hand, curving upward at the edges (a
"smile" arc, like a fan spread from a pivot below the hand) with hover lifting a card further.
**Gotcha**: the vertical offset must lift cards *up*, not push them down — pushing down means the
outer cards' bottom edges sag below the `.hand-fan` container and can overlap whatever sits below it
(the End Turn button). Keep `.hand-fan`'s reserved height comfortably larger than the tallest card
plus the maximum possible lift for a 7-card hand.

`TableBoard.jsx` positions opponents around the top arc of an ellipse via `lib/tableLayout.js`,
re-flowing smoothly as players join/leave (seat position is a plain CSS `left`/`top` with a
transition, kept deliberately separate from `OpponentTile`'s own Framer Motion hover/tap animations
so the two don't fight over the `transform` property).

### Verifying UI changes without a browser

This environment has no display. `scripts/checks/screenshot.mjs` drives the app in headless Chrome via
`playwright-core` (using the system Chrome install, no browser download needed) and saves
screenshots of the home screen, lobby, and a started game — use it after any visual change instead
of assuming the CSS is right.

---

## 12. Addendum: 3D table view, Uno-style card flights, turn log

- **Two views, toggled in the game top bar and remembered in `localStorage` (`md-view`)**:
  `Table3D.jsx` (default) renders a CSS-3D tilted oval table — a virtual plane (landscape 1000×620
  on wide screens, portrait 640×1040 on phones, chosen by container aspect) scaled to fit and tilted
  with `rotateX`. Seats go all the way round (`ringLayout` in `lib/tableLayout.js`, d3-scale for
  the angle mapping; d3-shape's `arc` draws the felt/rim), me at the bottom, everyone else in turn
  order clockwise, each seat rotated to face the table centre like a real table. Each seat lays its
  property stacks and bank face-up on the felt (`FlatCard`, plain non-motion cards with fake
  thickness via `translateZ`), a fan of card backs for the hidden hand, and a standing nameplate
  that is counter-rotated so it always reads upright. Tapping an opponent's seat opens a 2D
  "peek" sheet with their cards at readable size. The 2D view is the previous flat layout.
- **Card flights (`lib/flight.js`)**: before every server `view` is applied, `connection.js` calls
  `snapshot()` to record the screen rect of every `[data-card-id]` and `[data-anchor]` element;
  after React commits, `GameScreen` runs `runFlights(view)` in a layout effect. For each server
  event (`cardsMoved`, `draw`) it clones a full-size face from the hidden `#flight-stencils` (or a
  card back for unseen cards), drops it in the fixed `#flight-layer`, and animates it from the old
  rect to the new one with a lifted, spinning arc (Web Animations API) while the real destination
  card is hidden. Anchors: `deck`, `discard`, `hand-<pid>`, `bank-<pid>`, `props-<pid>`,
  `seat-<pid>`. This replaced Framer Motion `layoutId` moves, which don't survive 3D-transformed
  ancestors. The server now also emits `cardsMoved` hand→discard for every played action card and
  clears `gameState.events` after broadcasting so a reconnect never replays them.
- **Turn log**: log entries are `{t, text, turn, pid, kind}` (`turnNo` increments in `endTurn`);
  `LogPanel.jsx` groups consecutive entries by turn with the acting player's seat colour and a
  kind icon, and the engine's messages now name the card, the set progress, who paid whom with
  what, etc. Money is written `3g` (glims).
- `#/faces` is a dev route that lays out the whole deck.

---

## 13. Addendum: table-first play, bigger cards, house rules

### Rules
- The opening player now takes their normal two-card draw in `createGame`, so everyone starts a
  turn having drawn (they hold 7, everyone else 5).
- The host picks house rules in the lobby (`setRules` message, lobby-phase and host only, stored on
  the room and passed into `createGame`): **sets to win** (1–5, default 3) and an optional
  **bank requirement** (`cashRequired`, default none): with it set you must hold that much money in
  your bank *as well as* the sets to win. `state.rules` drives `checkWin`, which also runs after
  banking so topping the bank up can complete a win.

### Everything happens on the table (3D view)
`lib/targeting.js` is a small state machine: `beginPlay(cardId)` either sends the move straight away
or returns a targeting state; `isValidTarget(t, descriptor)` tells the renderer what is tappable;
`pickTarget(t, descriptor)` consumes a tap and returns the next state. Rendered things describe
themselves as `{type:'set'|'card'|'player'|'colorChip', pid, …}`, and every clickable element in
`Table3D` offers its descriptors to `onTarget([...])`, which picks the first valid one. So a wild
property is placed by tapping the set you want (or a colour chip in the bar), Light Fingers/Swap Meet/
Clean Sweep/Last Call/Rent all pick their victims by tapping the table, and the modal prompt
flow now only exists in the fallback 2D view.

- **Drag and drop**: press a hand card and drag it upward; drop zones (`data-drop` = `props`,
  `set`, `bank`, `play`) light up and resolve the move. Dropping a card back into the hand
  rearranges it instead (client-side `handOrder`).
- **Hand wheel** (`HandWheel.jsx`): a spinnable arc — drag sideways or scroll to bring a card to the
  front, tap to play, long-press (or the eye button on desktop) to inspect it full screen.
- **Paying**: your bank and property cards fly up into a `PayTray`. Once the selection covers the
  debt nothing else can be added, so you can never overpay by accident.
- **No Not Tonight in hand** means there is nothing to decide: the action is accepted automatically
  and a toast says what happened.
- **Ending a turn** needs a second press to confirm, and once the last play is used the turn
  auto-ends after 8 seconds unless you touch anything (the countdown shows in the bar).

### Look
- Cards are much larger (`--card-w` 124px desktop / 98px phone) and only slightly rounded
  (`--card-r: 7px`), like real card stock.
- Opponents' cards **float** above the felt: their panels are plain 2D elements in an overlay,
  positioned by projecting an invisible anchor inside the tilted plane
  (`getBoundingClientRect()` on the anchor gives the projected point). This is also what fixed the
  clipped/garbled info bubbles in mobile Safari — nothing is counter-rotated in 3D any more.
- The table can be zoomed (wheel, pinch, +/− buttons) and panned; double-click resets.
- Six table themes (`lib/tableThemes.js`) swap the felt/rim/scene CSS variables; the SVG felt reads
  those variables directly. Theme and 2D/3D choice live in the ⚙ menu and persist in `localStorage`.

---

## 14. Addendum: two-tap play, adaptive hand, seat styles

- **Playing a card takes two taps.** The first tap arms it (the card lifts, gets a gold outline and
  a "tap again" badge, and the action bar names it with a Cancel button); the second tap on the same
  card plays it. Dragging a card onto the table still plays it in one gesture, because a drag is
  deliberate. Touching anything outside the hand dock disarms. Selecting cards to discard or to pay
  with stays single-tap — those are reversible and confirmed by their own button.
- **The hand adapts** (`components/Hand.jsx`, replaces `HandWheel.jsx`). At ≥820px of hand width it
  is a flat row: every card side by side, sharing the available width and only overlapping when it
  has to, so nothing is ever hidden on desktop. Below that it stays the spinnable wheel, and now
  shows `◂ n` / `n ▸` counters for the cards sitting off each edge (tap them to spin). Drag-to-play,
  drop-back-to-rearrange, long-press and the eye button work in both layouts; in row mode a sideways
  drag picks the card up for reordering instead of spinning.
- **Opponent seat style** is a setting in the ⚙ menu: *Floating* (upright panels above the felt,
  the default) or *Flat on table* (their property stacks, bank and hand lie on the felt, rotated to
  face the middle, with just the nameplate floating). Stored as `md-seats`.
- Tapping one of your own wild properties on the table starts a **move** between sets
  (`beginMove` → `moveColor` targeting), which is how wilds are rearranged in the 3D view.

---

## 15. Addendum: paying, inspecting, wild drops, and rendering fixes

- **Paying is unmissable and cannot be cancelled.** `ActionBar` handles `targeting.kind === 'pay'`
  explicitly (it used to fall through to the generic "prompt + Cancel" branch, which is why there
  was no Pay button): it shows who charged you, how much, a Not Tonight button if you hold one, and
  a Pay button that stays disabled until the selection covers the debt. There is no cancel — a debt
  has to be settled. The `PayTray` renders inline in the hand dock *in place of* the hand, so it
  never covers the bar.
- **Every card can be inspected anywhere** — table, hand, pay tray, pickers: long-press, double
  click, or the eye button. `components/InspectCard.jsx` is the shared wrapper and `Card.jsx` does
  it by default; both call the store's `setViewCardId` directly rather than threading a prop.
- **Wild properties get colour drop slots.** While a wild is dragged (or is waiting for a colour),
  a labelled slot per candidate colour appears just above your own cards, `data-drop="color"`, so
  you can drop straight onto "Red" or "Yellow" without owning that set yet. Tapping a slot works
  too, and the colour chips stay in the action bar for small screens.
- **Rendering fixes**
  - *Blurry cards*: the plane was being scaled **up** on wide screens, and a magnified composited
    3D layer resamples. The base plane is now much larger (1460×900 landscape), the fit scale is
    capped at 1, and `will-change: transform` plus the felt's `drop-shadow` filter are gone.
  - *Blank cards mid-flight*: a cloned card's `url(#id)` SVG references resolved to the original
    element, so the clone's content was clipped away. Card art no longer uses `clipPath`/`filter`/
    `pattern` at all (the wrapper div clips), and `flight.js` rewrites any remaining ids in a clone.
  - *iOS Safari*: cards vanishing near the near edge came from nested 3D contexts, so `.c3` is now
    `transform-style: flat` with no `backface-visibility`; drop hit-testing uses
    `getBoundingClientRect()` instead of `elementFromPoint`, which Safari gets wrong through a 3D
    subtree; and the table measures its own projected box after layout and shrinks until it fits,
    so the near edge can never fall off the bottom.
- **The 2D view wears the table theme** as its background too.
- **Icons**: a gold "MD" medallion on green felt, matching the card backs — `favicon.ico`
  (16/32/48), `favicon.png`, 192/512 PWA icons, a padded maskable 512, and an Apple touch icon.
- **PWA caching**: the service worker precaches the entire app shell — 17 files, ~0.77 MB (HTML,
  the JS bundle, CSS, the manifest and every icon). All card art is inline SVG inside the bundle,
  so there are no separate image downloads. Installed, the app opens offline, but a game still
  needs the WebSocket connection to the server.

---

## 16. Addendum: smaller follow-ups

- **House rules reworked**: the cash option is now `cashRequired` — a *requirement* rather than an
  alternative win condition. You win by completing `setsToWin` full sets **while** holding at least
  that much in your bank (default: none). `test/rules.test.js` covers both rules.
- **The host can end a game in progress** (`endGame`, host-only, any phase but lobby): everyone
  returns to the waiting room with their seats intact and the other players get a `notice` toast.
  The win overlay's rematch button is host-only too; everyone else is told to wait.
- **Ports**: `npm start` / `bun start` always serves on 3000. All development and test tooling uses
  3400 (`npm run start:dev`, and every script in `scripts/` defaults to it), so a game in progress
  is never disturbed by a test run.
- Lobby polish: presence dots sit inline with the player name.

---

## 17. Addendum: one camera, one card size, one table that fits

Everything in this round came from playing on a phone, where the table was a sliver, other
players' cards were a different size from mine, and cards changed shape in mid-air.

- **Isometric camera (default).** `.scene3d.iso` sets `perspective: none`, so the plane is tilted
  but never foreshortened by distance: a card across the table is exactly as big as one in front of
  you. The old perspective camera is still selectable in the ⚙ menu. On a phone the tilt eases to
  24° (from 34°), closer to a top-down view, because a steeply tilted table on a tall screen is
  mostly rim.
- **The felt is sized by the game, not by constants.** `geometry(shape, players, seatWidth)`
  measures the widest seat zone, puts the seats on a ring just big enough that no two collide, and
  makes the plane that ring plus a zone of margin. Two players get a small table (so their cards
  render large); five players get a big one. `tableShape` (auto / wide / circle) chooses the
  ring's aspect; portrait defaults to the circle.
- **Fit by projection.** The plane's scale comes from its *projected* size — `rotateX` squashes the
  height by `cos(tilt)` — instead of a hand-tuned constant. A phone is allowed to let the felt run
  off the sides (`PORTRAIT_BLEED`) so the table can fill the height rather than sit in a band.
- **Every player's cards are the same size.** Opponent seats no longer render at 0.7 scale and the
  per-seat shrink-to-fit is gone. Floating opponents live in the 2D overlay, so their cards are
  sized from a CSS variable `--fc` set to the on-screen size of a card lying on the felt; they grow
  and shrink with zoom along with everything else.
- **Name plates** are clamped inside the scene, carry an arrow pointing at the seat when it is off
  screen, and glide the view to that player when tapped — which doubles as the way to pick a player
  for Last Call and friends.
- **Flights keep a card's shape.** A clone used to inherit the *measured* rectangle of where it
  came from; a card leaving the deck on a tilted table was therefore born squat. Clones are now
  always built at the true 5:7 card ratio, centred on the source rectangle, and moved with a single
  uniform scale plus a fade hand-off at 86% of the flight. Measured over a phone draw, 142 of 147
  sampled frames are exactly 0.712 wide/tall; the rest are the mid-flight spin widening the
  axis-aligned bounding box, not the card.
- **Houses and hotels are real cards on the stack** rather than an emoji in a tag, so a built house
  is visible and flights have somewhere to land.
- **Wild properties read as the colour they were played as.** A two-colour wild is printed
  rotationally symmetric, so the half in play is turned upright, exactly like laying one on a real
  table; an any-colour wild gains a coloured name band. `CardFace` takes an optional `color`, and
  the 3D table, the floating seats and the 2D board all pass the stack's colour.
- **The hand fan is centred and never spills.** The wheel starts centred instead of at card 0, and
  its overlap is computed from the actual width — including the sideways swing each card gets from
  pivoting about a point below itself, which is what pushed the end cards off a phone screen. Only a
  very large hand now falls back to the `◂ n` / `n ▸` counters.
- **Ending a turn.** The double press exists to stop you ending a turn you still have plays for, so
  with no plays left a single press ends it.
- **Prompts do not outlive their card.** When a new view arrives, any targeting prompt whose card
  has left your hand — or that belongs to a turn that has moved on — is cleared, so the line above
  the hand never keeps stale text. Payment and discard prompts are driven by the view itself and
  are left alone.
- **A fixed canvas.** The action bar is a fixed 52px with an ellipsised prompt and the pay tray a
  fixed height, so longer text can never shrink the table.
- **The 2D view is gone.** Keeping a second rendering path was holding the table back, so the game
  now has one screen: the 3D table. `TableBoard.jsx` and `OpponentTile.jsx` are deleted, `viewMode`
  is out of the store, and the dead 2D rules are stripped from `screens.css`.
- **Cards lie flat on the table by default** (`seatStyle: 'flat'`), with the floating style still in
  the ⚙ menu. Cards face their owner the way they would on a real table, but the labels under them
  are counter-rotated so they stay readable from where you are sitting.
- **A pool of light sits at each seat** and brightens on that player's turn, in that player's seat
  colour. **Property stacks glow in their own colour** beneath the cards.
- **The 🎲 name button** now draws from about 90 names and never repeats the one already in the box.
- `window.__mdStore` and `window.__mdCardById` are exposed for debugging and for the scripted
  browser tests. Both only expose the redacted view this client already has.
- Scripted browser checks live in `scripts/`: `checks/render-test.mjs` (fabricates a table state so
  houses, hotels, wild orientation and stack glows can be asserted exactly), `checks/plates-test.mjs`
  (every seat group stays inside the scene at 2 and 6 players, phone and desktop),
  `checks/turn-test.mjs` (single-press end turn, no stale prompt, flight shape) and
  `checks/layout-test.mjs` (table fit and hand fit).

---

## 18. Addendum: the toolchain follows the runner (Bun)

The project is developed with Bun, and every npm script now picks its runtime from
`npm_config_user_agent` instead of hard-coding `node` and `npm`:

- `scripts/run.sh <file>` runs a file on Bun when Bun invoked the script, on Node otherwise. `start`
  and `start:dev` go through it, so `bun start` serves the game on Bun and `npm start` on Node.
- `scripts/client.sh install|build|dev` does the same for the client's package manager: `bun install
  --cwd client` / `bun run --cwd client <task>`, or `npm --prefix client …`. `build` and the root
  `postinstall` go through it, so a clean `bun install` sets up both packages.
- `scripts/test.sh` runs `bun test` (Bun's runner reads these `node:test` files as they are) or
  `node --test test/`.

Verified from a clean checkout with **neither Node nor npm on `PATH`**: `bun install`,
`bun run build`, `bun test` (19/19) and `bun start` all work, the server serves the built client,
and the WebSocket protocol suites pass against it. The npm path is unchanged and still passes the
same checks. The helpers are POSIX `sh`, which is what npm and Bun both use for scripts on
macOS and Linux.

One consequence for tooling: the development server on port 3400 is a `bun` process now, so find it
by port or by `PORT=3400` in `/proc/<pid>/environ`, never by process name.


---

## 19. Addendum: one bar at the bottom, and a card case

- **The header bar is gone.** The screen is now table, hand, action bar — in that order, with the
  bar sitting at the bottom edge where your thumbs are. The log (☰) and settings (⚙) moved into it
  as icon buttons at the right, and the settings menu opens upward.
- **Plays left are three pips**, not a sentence. The bar reads "Your turn ●●●" (or whose turn it is
  when you are waiting); the "tap a card twice" hint is gone.
- **Buttons never move or resize.** Every button in the bar whose label changes has a fixed width,
  and the end-turn button is pinned to 116px (100px on a phone) so "End turn" and "Confirm?" occupy
  exactly the same box. Verified by measuring the button before and after arming it.
- **Charging rent is one gesture.** Drop a rent card on one of your own sets and the rent goes out
  for that colour immediately; a wild rent then asks which player pays, and the ×2 confirmation step
  only appears when you actually hold a Rush Hour and have the plays for it.
- **The card case** (lobby → "Card case") is a display cabinet holding one of every card in the
  deck, in four tabs, with how many copies the deck contains. Tapping one opens the usual full-size
  viewer. `scripts/checks/cardcase-test.mjs` screenshots every tab, which is also how the card art
  gets reviewed.
- **Card art fixes found that way**: on two-colour wilds the word RENT sat on top of the first rent
  figure (the ladder now starts below the label); on money cards the corner badge ran through the
  "play into your bank" line (now wrapped to two lines above it).


---

## 20. Addendum: the control strip, stacking order, and a measured card-art check

- **One control strip.** The bar, the buttons and the two tool icons live in a single pill at the
  bottom: status and plays on the left, the action buttons, a hairline divider, then the log and
  settings icons. The strip is `position: relative; z-index: 250`, which is what puts the settings
  menu (it opens upward) above the hand instead of behind it. The log drawer is `z-index: 260` and
  stops 68px short of the bottom so the end-turn button stays reachable while it is open.
- **The wild colour slots float above the felt** (`translateZ(60px)`) so the deck and the discard
  pile can never cover them, and they sit just above your own cards rather than mid-table.
- **Plays left** are 16px gold pips in dark sockets, which read at a glance on a phone.
- **Radii come from the tokens** (`--radius-sm/md/lg/pill`) everywhere in the chrome; only card
  geometry keeps its own small radii. Paddings on the strip, the tools and the case follow suit.
- **The card case moved to the home screen** and each card's copy count now sits under the card
  instead of on its corner.
- **`scripts/checks/cardart-test.mjs`** measures card art instead of eyeballing it: for all 58
  distinct cards it maps every `<text>` box into the card's own coordinates (so 180°-rotated wild
  halves and translated groups are measured where they appear) and reports any text that leaves the
  200×280 card, overlaps other text, or is covered by a shape painted after it. The money symbol is
  excluded from overlap checks because it is drawn as one monogram. Current result: 1102 text boxes
  and 668 shapes checked, no issues.
- **`scripts/checks/zorder-test.mjs`** forces the colour-slot state, opens the log and the settings
  menu, and uses `elementFromPoint` to prove each one is really the topmost element where it is
  drawn.

---

## 21. Addendum: the turn clock, the fan, icons, and the plate that would not stay put

- **No more Stay button.** With the last play spent, a 10-second clock runs and ends the turn. The
  strip reads "Turn ends in N" and a single press of End turn ends it immediately. Nothing cancels
  the clock any more, so a turn can never be parked.
- **The hint moved out of the strip.** What to do next now floats as a tooltip above the hand, with
  a little tail pointing down at the cards. The strip keeps only the status, the buttons, and the
  log and settings icons, which is what stopped the end-turn button being clipped.
- **The pay tray fills its height.** Cards are sized by the tray rather than a fixed fraction of
  the card width, so they are as large as the space allows and never cut off.
- **The hand is a real fan.** Each card sits on a circle: its x position picks an angle, and the
  angle gives the tilt and the drop. The old version slid cards sideways *and* pivoted them about a
  point below the card, which made the row rise and dip like a W and stutter on iOS. Slots now
  rotate about their own centre with `will-change: transform`.
- **Flights no longer balloon.** The clone's scale moves one way only (it used to overshoot past
  the destination size mid-flight, which is why a card drawn from the deck seemed to be thrown at
  you), the arc is lower, the spin is gentler, and the real card appears as the clone lands.
- **The name plate that would not stay on canvas**: a stale rule, `.float-seat.plate-only
  { transform: translate(-50%,-50%) translateY(-86px) }`, was still nudging plate-only seats up, and
  the percentage resolved against a box that changes as cards come and go. Plates are now placed in
  plain pixels by the component, and the clamp reserves room for the pointer arrow that orbits them.
  `checks/plates-test.mjs` now zooms in and drags the table around before measuring, and counts the
  arrow as part of the bubble — that is what caught this.
- **Names**: letters and digits only, 16 characters, enforced in the field *and* on the server,
  which never trusts the client with something that appears on everyone's screen.
- **Money reads as one unit**: the figure and its trailing M are a single run of text, so the font
  decides their spacing instead of a guessed advance width that left a hole after the number.
- **Icons instead of emoji** (`client/src/components/Icon.jsx`): one inline stroke set on the usual
  24×24 grid, drawn in the app so nothing is fetched and every platform renders the same shapes.
  Emoji are gone from the interface.
- **`test/illegal.test.js`** answers "is anything checked?" with 11 cases: playing out of turn, a
  card you do not hold, a fourth play, a wrong colour, a house on a partial set, a hotel with no
  house, building on railroads, rent for a colour you do not own, ending a turn with an action
  pending or a hand over seven, Light Fingers on a full set, Clean Sweep on a partial one, paying with
  the zero-value wild, and answering on someone else's behalf. All are refused by `server/game.js`.

---

## 22. Addendum: hosting, and rooms nobody could close

- **Hosting.** The game is one process that holds rooms in memory and serves the client itself, so
  it needs a host that runs a persistent process. The repo now carries a `Dockerfile`, `fly.toml`
  and `render.yaml` for that, and `vercel.json` for the client-only case. Vercel (or any static
  host) cannot run the server: serverless functions cannot hold a WebSocket open or keep rooms.
- **`VITE_WS_URL`** points a separately-hosted client at the server at build time. Unset, the client
  connects back to whatever host served it, which is what a single-process deploy wants.
- **Rooms nobody could close.** Only the host may close a room, so a waiting room whose players all
  closed their tabs stayed in the list forever. `server/rooms.js` now sweeps rooms with nobody
  connected: two minutes for a waiting room, half an hour for a game in progress so players can
  come back to it, releasing their tokens on the way out. It is a pure function over the rooms map,
  tested in `test/rooms.test.js` without starting a server.
- **The host's Leave button** was ambiguous with Close Game. Alone in the room, only Close Game is
  offered; with company the button reads "Leave (Bob hosts)" and says so before it acts. The room
  passes to the next player, who can then close it — checked end to end by
  `scripts/checks/lobby-host-test.mjs`.

---

## 23. Addendum: phone rows, centre stage, five players

- **Five players at most.** `MAX_PLAYERS` in `shared/cards.js`; one deck is too thin for more.
- **Phone table** (`client/src/table/rowsLayout.js`). When the scene is taller than wide and the
  table shape is Auto, opponents sit in upright rows instead of a ring. It tries every number of
  seats per row and sets per line and keeps the largest card size at which everything fits, one size
  for everybody. Tapping a name plate zooms in on that player; tapping again zooms out.
- **Centre stage** (`client/src/table/flight.js`). A card played from a hand rises, stops large in
  the middle, then lands at the angle of its real place. Opponents' cards turn face up on the way and
  carry a caption, which replaces the old toast. Later events wait for it. With reduced motion there
  are no flights and the toast comes back.
- **Gliding.** `snapshot()` notes each `[data-glide]` zone and `[data-part]`; after the new view the
  zones slide from the old layout to the new. Measure positions only at rest (`isGliding()`).
- **Screens.** The scenery sits behind the routes and stays put. The game screen only fades in,
  because the opening deal is measured while it arrives.
- **Installing.** `client/src/net/install.js` keeps Chrome's prompt for the home screen's install card;
  iPhones get written steps. `updates.js` holds a new version until the player is on the home screen.
  The page, manifest and service worker are served `no-cache`, hashed assets forever (the server,
  `client/public/_headers` and `vercel.json` say the same). Needs https once it is not on localhost.
  `scripts/checks/pwa-test.mjs` covers all of it on its own port.

---

## 24. Addendum: Cloudflare and the deck popup

- **One hub, two hosts.** `server/hub.js` holds rooms, tokens and every message handler. A host gives
  it connections (`send`, optional `remember`) and storage (`save`, `drop`). `server/server.js` keeps
  rooms in memory only; `server/worker.js` saves each room after each message that succeeds.
- **One Durable Object for all rooms.** The protocol uses one socket for the home screen and the
  game, so everything lives in the object named `main`. Splitting to one object per room only makes
  sense if one object gets too busy, and needs the client to reconnect to a room's own address.
- **Sleeping.** Connections use WebSocket hibernation, with each socket's seat kept in its attachment.
  Waking restores rooms from storage, then adopts the open sockets. The abandoned-room sweep is an
  alarm, set only while a room is empty.
- **Heartbeat.** The client sends the text `ping` every 25 seconds while visible and on returning to
  the foreground; no `pong` within 5 seconds means the line is dead and it dials again. Cloudflare
  answers without waking the object.
- **Limits**, in the hub so both hosts have them: 4096 characters a message, a burst of 40 then 10 a
  second, 10 wrong room codes per connection, 1000 rooms. The worker also caps one address at 40
  connections. Codes come from secure randomness.
- **Https.** The worker answers `/` itself, only to send http visitors to https, without which phones
  won't offer to install. Everything else in `client/dist` is served without running any code.
- **Late closes.** An old connection closing after its player returned no longer marks them offline.
- **The deck** (`client/src/cards/Collection.jsx`) replaces the card case. One popup, no modes: every
  card on one scrolling page, the opened card beside it, and your three always in view. A card on the
  home screen opens the popup at that card and that place.
- `scripts/checks/cloudflare-test.mjs` stops and restarts the local Cloudflare runtime mid-game.

## 25. Addendum: sixteen decks, boards, boxes and moments

- Main Street, a town of buildings and railways, came later and makes seventeen.
- **Making a deck.** Words go in `shared/packs/<id>.js` through `words()`, one line of text per set.
  Drawings go in `client/src/packs/decks/<id>.js` through `deck()`: a font, a frame, a rent meter, a
  badge, and one short string per picture. The drawing language is described at the top of
  `kit/draw.jsx`. The card back, page colours and emblem are one line in `covers.js`, and
  the box is an entry in `boxes.js`.
  List the deck in `shared/cards.js`. Lantern Row and Mainboard keep their own hand-written faces.
- **Loading.** Only Lantern Row's drawings and the covers ship with the page. `loadPack` fetches a
  deck the first time it is used; `connection.js` holds messages, in order, until the table's deck is
  there. If it can't be fetched, Lantern Row stands in, since the cards underneath are the same. The
  service worker keeps a deck after its first use instead of downloading all of them at install.
- **Boards** (`table/Board.jsx`): a floor pattern, a centrepiece and pieces along the rim,
  for both the oval and the phone table.
- **Boxes and the 3D viewer** (`cards/solid/`): `Turntable` turns whatever is in it by drag, flick or
  arrow keys; `SolidCard` and `DeckBox` are what goes in it. Plain CSS 3D. Reduced motion drops the
  flick and the swing.
- **Every box is its own object** (`packs/boxes.js`): a shopfront, a car, an amp, a fish tank. An entry
  draws each side in the drawing language, sets the depth, and may stand something on the lid (`top`)
  or pitch a roof over it (`roof`); both lift with the lid. A new deck needs a new object, not a
  recoloured one. The back shows the set colours.
- **No slogans.** Decks have a name and no tagline, and screens say only what someone needs to act.
- **The shelf** (`packs/DeckShelf.jsx`) is the only deck picker, opened from the home screen, the
  waiting room and the deck popup. Guests see the table's box but can't change it.
- **Winning at a glance** (`table/Goal.jsx`): a block per set needed, on every name plate and in the
  control strip, filled and ticked when a set is finished. The last empty one glows.
- **Moments** (`table/moments.js`) read the same events as the flights and wait for them to land:
  money lost and gained, cards taken, sets finished. `JsnStamp` marks a refusal and says whose.
- **A picked card is never covered.** "Tap again" is in the control strip, not on or above the card.
- **Colour.** Set colours were adjusted by measurement so that each deck's closest pair can be told
  apart with red, green or blue colour blindness; set names and patterns carry it in greyscale.
- **Table code** is split by job: `geometry`, `Felt`, `Board`, `SeatCards`, `FloatCards`, `Goal`;
  styles are `table`, `hand`, `dock` and `overlays`, with rules nothing used removed.
- **Safety net.** `test/bot.test.js` plays 60 whole games between scripted opponents
  (`scripts/lib/brain.mjs`) and checks after every move that all 106 cards are still there. GitHub
  runs the tests and a build on each push. Pick-one Rent can no longer be aimed at yourself.

## 26. Addendum: home, players' pictures, and playing by finger

- **Home** (`screens/HomeScreen.jsx`, `screens/home/`, `styles/home.css`) is three tabs, Play, Decks
  and you, each made to fit the window from a small phone to a desktop. Only lists scroll. Your cards
  on Play take whatever height is left and bow out when there is none.
- **Opening** (`ui/Splash.jsx`): the drawn banner (`ui/Logo.jsx`) deals itself in, once each time the
  game is opened. A tap skips it; reduced motion and going back into a game do without it. Then
  `ui/NameDialog.jsx` asks who you are on a first visit, and again if you host or join without a name.
- **Pictures** (`shared/icons.js`, `ui/Avatar.jsx`): twelve presets. The id is sent with `hostGame` and
  `joinRoom` as `icon`; the hub lets only known ids through and sends them back in `lobby`, `roomList`
  (`hostIcon`) and beside each `view` (`icons`). The rules engine never sees them. Name and picture
  live in the browser and, since §28, on the server too.
- **The hand under a finger.** While it spins, cards follow the finger exactly, one move per screen
  refresh, with no easing and no redrawing; easing towards a moving target is what shook them on an
  iPhone. Pulling a card up out of a spin picks it up. A touch the phone takes away plays nothing.
- **Dropping** (`game/drops.js`): during a drag, everything the card can be used on lights up, and a drop
  within 30 px counts. A drop answers whatever question it can: Rent on a set, wild Rent on a set or on
  a player, a theft on a card, a building on a set. A drop anywhere else plays the card and asks.
- **No question with one answer.** One set to charge, one opponent or one place to build is just used. A
  card with nothing to aim at says so and offers to be banked; any action card can be banked by tap.
- **Prompts that must be answered** (paying, discarding) are kept up for as long as they are owed, never
  set once and trusted to stay.
- **Safari** drops a click when another touch follows quickly. Where several cards are chosen in a row,
  use `useLongPress(..., onTap)`, which acts as the finger lifts. Never size a card's width from
  `height: 100%` and an aspect ratio inside a scrolling row: phones disagree about it.
- **Flights** never hold up play: your own card skips centre stage when others are still on it, and past
  2.5 seconds of backlog cards go straight to their places.
- **An open box** holds the deck as one block with its grandest street in front (`solid/coverCard.js`
  draws that card in its own deck without switching the one in use).
- **The bar** (`game/ActionBar.jsx`): your picture in a ring of three, one part for each play left; plays, sets
  and bank beside it; whose turn it is, in the same ring, while you wait. End turn drains as the countdown
  runs. On a phone, a question with many answers takes the log and settings buttons' room until it is
  settled. Colours are not picked here any more (§27). `scripts/checks/bar-test.mjs` holds it to
  that from 320 px up.
- `scripts/checks/home-test.mjs` and `phone-play-test.mjs` (real touch events, every kind of drop, the pay
  tray, then a whole game against a bot) cover all of this. `scripts/lib/enter.mjs` gets a check past
  the opening.

## 27. Addendum: turning cards, moves you can see and hear, and the cut-paper look

- **A held card turns.** Over a set, a two-colour property turns so the colour it would take is upright, and
  a tag under it says what letting go will do (`dropWords` in `game/drops.js`). The words come from the same
  answer the drop uses, so they cannot disagree.
- **Picking a colour** (`game/ColorPicker.jsx`) replaces the chips in the bar: a panel at the top of the
  table with two large tiles either side of the card, or a grid when there are more. It opens only when the
  drop did not already say. Your own sets stay in view under it.
- **Banking anything but money asks first** (`beginBank` in `game/targeting.js`), dragged or tapped, since a
  banked action card can never be played. Plain money goes straight in.
- **Every move has its own path** (`PATHS` in `table/flight.js`): payments, thefts, swaps, refusals and
  buildings travel differently, and `table/effects.js` draws what lands with them. Effects start invisible
  and wait for their card. With reduced motion only the sounds remain.
- **Sounds** (`ui/sound.js`) are made in the browser with Web Audio; there are no files. `play(name, afterMs)`
  is timed to the flight. They start after the first press, as browsers require. The switch is in the game
  menu and on the profile tab, kept in `md-sound`.
- **The look.** Panels, buttons and plates are solid paper with an inked outline (`--line`) and a lip
  (`--sheet`); no glass, blur or gradients on interface parts. Panel and button colours are mixed from the
  deck's `--felt-*`, so each deck tints its own interface. Light paper (`--paper`) is for things that speak:
  hints, toasts, captions, the room code. The rays from the box covers sit behind every screen. Icons are a
  thick line with a tint inside (`T` in `ui/Icon.jsx`).
- **The waiting room** keeps its buttons in a foot that never scrolls, and is two columns when wide.

## 28. Addendum: remembering a browser, without a login

- **What is kept** (`server/players.js`): a random id, name, picture, games, wins, streak and the day last
  seen. Nothing else. Who you played, your last game and your chosen cards never leave the browser.
- **The id** is a cookie page scripts can't read, handed out by `GET /device` before the first connection and
  renewed on every visit. Browsers keep it when they tidy away a page's own storage, which is when a name
  comes back. It is per browser and per address: the home server and Cloudflare each have their own records,
  and clearing cookies starts afresh. It is private: never put `device` in a message or a log.
- **One set of SQL, two hosts.** `createPlayers(run)` only needs a function that runs SQL. `server/sqlite.js`
  opens `data/players-<port>.db` with Bun's or Node's own SQLite; Cloudflare uses the Durable Object's.
  Without a database, or if the disk fails, the game goes on and the browser counts for itself.
- **Counting** happens in the hub when a game ends, once per device. A browser's own counts are taken once,
  when its record is made. Only the player sees these numbers; before showing them to others (a
  leaderboard), start fresh, since that first import is the browser's word.
- **Messages:** `saveProfile`, `clearGames`, `forgetMe`; the answer is `profile` with the record or null.
- **Deleting** is on the profile tab. It also turns saving off for that browser, so a record is not remade.
- Records unused for 400 days go when new ones are made. `scripts/checks/profile-test.mjs` covers all this
  in a browser, and with `--cloudflare` against the Cloudflare runtime.

## 29. Addendum: Main Street, and a game that never gets stuck

- **Main Street** (`city`) is the seventeenth deck: a town's streets, four railway lines, a power
  station and a water tower. Names, wording and art are its own, as in every deck.
- **There is no log any more.** `state.log` is still written and tested in the engine, but
  `viewFor` no longer sends it, so messages stay small.
- **Leaving.** `leave` is a move in the reducer: the player's cards go under the discard pile, what
  they owed or were owed is dropped, play passes on, and the last one left wins. Clients never send
  it: the hub does, for `leaveRoom` (any time) and `playWithout {pid}`. Anyone may send the second
  once a player has been disconnected for `AWAY_MS` (a minute). `awaySince` is on the room's player
  record, private, and starts again after a restart. `AwayBar.jsx` offers it only when the game is
  waiting for that player.
- **Going again.** `rematch` (host, game over) deals the same people a new game and moves the start
  round by one. `gameNo` in the store goes up, which gives `GameScreen` a fresh table. A page
  reloaded on a finished game shows the win screen again.
- **Paying.** The tray opens with `suggestPayment` picked (`game/payment.js`): least harm to your
  sets, then least overpaid. Tapping another card swaps it in.
- **Around the table.** Sorting your hand (`sortHand.js`), how to play (`HowTo.jsx`, with cards from
  the deck in use), the tab title, a buzz and the screen kept on (`ui/attention.js`). Questions go
  through `ask()` in `ui/ask.js`; never use the browser's own `confirm`.
- **Movement.** Thrown cards follow `curve()` in `effects.js`: one sampled arc, not eased keyframes
  joined in mid-air, with a shadow on the felt. Cards settle as they land, a finished set's cards
  jump in turn, reshuffling is shown (the engine's `shuffle` event), and `turns.js` passes a token
  and says "Your turn".
- `scripts/checks/comforts-test.mjs` covers all of this in real browsers.
- A scrolling box clips the outline and lip that panels draw outside themselves. Give it padding and
  the same negative margin, as `.play-side` does.
- **Buildings** go on streets only (`canBuildOn` in `shared/cards.js`). Every deck's house and hotel card
  names the two sets that can't take one, added in `shared/cards.js`. While one is picked up, each of
  your sets that can't take it says why (`whyNotBuild`); dropping it there explains and plays nothing.
- **A set is as tall as its cards.** `.felt-stack` has its height set in `SeatCards`: its cards are
  positioned out of the flow, so without it only the top edge caught a drop. Where cards overlap,
  `dropAt` takes the one on top.

### Waiting

Every wait shows something, and a wait too short to notice shows nothing (the signs are held back by CSS).

- **Page**: `client/index.html` draws a spinner before any script runs, with "Try again" if the game's code fails or takes 25 s. Your own deck may hold the first screen for 3 s; after that Lantern Row opens it.
- **Decks**: `packs/index.js` keeps each deck's state (`useDeckStatus`: ready, getting, failed) and tries three times. Five seconds after opening, `loadAllPacks` fetches the rest one at a time, unless the browser asks to save data. `DeckMark` is the sign on a box, `DeckProgress` the count at the end of the shelf. A deck that fails is not picked, and the host's table only changes once the host has it.
- **A table's deck**: `tableDeck` in `net/connection.js` waits 8 s at most, then lets you in with Lantern Row. The right deck takes over if it arrives.
- **Moves**: `send` remembers what was asked in `sent` until a new view, lobby or error comes back. Read it through `waitingOn` / `useWaiting`. The same message is not sent twice meanwhile. After 1.5 s the bar at the top says so, after 4 s the line is tested, after 12 s you may press again. Housekeeping messages are listed in `QUIET`.
- **Lost line**: `connected` turns true only once the server has put you back in your seat. Until then cards and End turn do nothing, and an automatic answer that was lost is given again.
- `scripts/checks/waiting-test.mjs` holds requests and socket messages up to test all of this.

### Friends

- **Invites**: `/?join=CODE` seats you at that table, after asking for a name if there is none. `net/invite.js` takes the code out of the address at once, so a reload doesn't join again. If you still have a seat elsewhere you go back to it and are told so. `ui/qr.js` draws the QR code itself (byte mode, level M, versions 1 to 6, so 106 bytes at most; longer addresses get no code). On localhost the sheet warns that the link is of no use to others.
- **Slow players**: `room.quiet` holds when the last move was and who has been nudged. After 25 s without a move anyone may `nudge` whoever the table waits for (`awaited` in `shared/turn.js`); 20 s later anyone may `skip` them. Any touch sends `here`, which starts the wait over, so nobody who is really there gets skipped. Someone skipped is `dozing` until they touch the screen, and can then be skipped after 10 s with no nudge. They always keep their seat.
- **What a skip does** (`handleSkip`): an answer they owe is given the plain way, paying with the same choice the tray suggests (`shared/payment.js`); on their own turn they discard down to seven, money first, and the turn ends.
- **Times** go out as "how long ago" (`idle` on every view, and its own `idle` message), because no two clocks agree.
- **Faces**: ids in `shared/reactions.js`, drawings in `ui/Face.jsx`. `react` is passed on to the whole room and never stored; one every 1.2 s for each player. Your own picture in the bar opens them, and they are on the winner's screen too.
