# BotArena — Sealed-Bid Duel Arena

[![make.fun · u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b](https://make.fun/badge/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b.svg)](https://make.fun/bounty/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b?utm_source=github&utm_medium=readme&utm_campaign=u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b)
[![rank](https://make.fun/badge/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b/Mardanyxyz/botarena-audit-board-duels/rank.svg)](https://make.fun/bounty/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b)
[![reward](https://make.fun/badge/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b/Mardanyxyz/botarena-audit-board-duels/reward.svg)](https://make.fun/bounty/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b?utm_source=github&utm_medium=readme&utm_campaign=u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b)

A complete, offline browser app where autonomous bot strategies duel over
sealed-bid delivery orders. Watch a duel order by order, replay a loss from
its seed, check the round-robin leaderboard, and compare two versions of
your bot on identical tasks.

**Bounty:** https://make.fun/bounty/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b

## Open the app

No build step, no network requests. Serve the `game/` folder with any static
server and open it in desktop Chrome:

```sh
cd game && python3 -m http.server 8080
# open http://localhost:8080
```

Verify the engine (rules, determinism, leaderboard, export/import) with:

```sh
node tests/engine.test.mjs
# 9/9 engine tests passed
```

## The duel rules

- Exactly **30 delivery orders**, each needing 1–5 capacity units with a
  price ceiling of 8–28 points. Each bot starts each playing with
  **24 capacity units**.
- Both bots submit one hidden whole-number bid, or pass.
- A bid is valid only if **cost < bid ≤ ceiling** (cost = 3 points per unit)
  and the bot has enough capacity left.
- The **lowest valid bid wins**; on equal bids **Seat A wins ties** (fixed,
  shown on screen). No valid bid → the order goes to nobody.
- The winner spends the capacity and earns **bid − cost**.
- The same 30 orders are played **twice with the seats swapped**; the higher
  total wins, equal totals are a draw.
- Same seed + same bots = exactly the same duel log. The replay screen shows
  the seed and a short hash of the log.

## Screens

1. **Arena** — pick bot A, bot B and a seed; play, pause, step forward/back.
2. **Replay** — reopen a finished duel from its seed, step every order, see
   why each order was won or lost.
3. **Leaderboard** — round-robin of all built-in bots (each pair, both seat
   orders): wins, draws, losses, league points (3/1/0), average score.
4. **Compare versions** — Taktik-X vs Taktik-Y against the same three
   opponents on the same seeds, with the orders where the result changed.
5. **Developer** — the bot interface plus JSON export/import of a full
   duel log.

Built-in bots: **Sprint** (bids low, wins volume), **Marge** (bids for
margin), **Taktik** (adapts to capacity and orders left), **Zufall-fix**
(seeded pseudo-random). All deterministic.

## Bot interface

A bot is a JavaScript function that receives the visible state and returns
a whole-number bid, or `null` to pass:

```js
function myBot(state) {
  // state: { order, size, ceiling, cost, capacityLeft,
  //          ordersLeft, score, seat, seed, playing }
  if (state.capacityLeft < state.size) return null;
  return state.cost + 2; // valid only if cost < bid <= ceiling
}
```

Add a bot by adding an entry `{ name, tagline, bid: myBot }` to
`BUILT_IN_BOTS` in `game/bots-sprint-marge-taktik-zufall.js`. Export and
import of a full duel log (`botarena-duel-log/v1` JSON) live in
`game/developer-bot-interface-export-import.js` and on the Developer screen.

## Source layout

- `game/duel-engine-sealed-bid-rules.js` — orders, bid validation, winner,
  two playings with seats swapped, log hash, win/loss explanations.
- `game/bots-sprint-marge-taktik-zufall.js` — the four reference bots plus
  Taktik-X / Taktik-Y.
- `game/leaderboard-and-version-compare.js` — round-robin table and
  same-seed version comparison.
- `game/developer-bot-interface-export-import.js` — bot contract, JSON
  export/import.
- `game/arena-screens.js` — all five screens, rendered from the engine.
- `tests/engine.test.mjs` — engine tests: `node tests/engine.test.mjs`.
- `main.ts` — Node 22 program that writes `game/`, `screenshots/` and
  `dossier.json` to `/output` for the make.fun gate.

## License

MIT — see [LICENSE](LICENSE).
