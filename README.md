[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/davidfrancis-bit/makefun-space-survey-entry/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/davidfrancis-bit/makefun-space-survey-entry/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

# Starlight Survey

A complete, original space exploration game, built for the
[make.fun bounty "Make the best space exploration game"](https://make.fun/bounty/best-space-exploration-game-20261204-1200).

Pilot the survey ship **Wayfinder** across a seeded star chart of the
Halcyon Reach. Thrust costs fuel, so every route is a decision: scan
uncharted worlds to reveal samples and hidden anomalies, land and harvest
to fill the discovery log, and reach **Vela Prime** — the far survey
target — to bring its core home before fuel or the four-minute survey
window runs out. Anomalies refuel the ship and pay bonus samples, so a
scan can change your next move.

## How to play

Serve `game/` with any static server and open `game/index.html` in
desktop Chrome. No install, no network request.

- **WASD / arrow keys** — thrust (fuel burns while you burn)
- **E** — scan the nearest world in range
- **Space** — land on a scanned world and collect its samples
- **Click a world** — scan/land it when in range, or set it as your nav
  target (the nav line shows distance and the fuel the leg will cost)
- **Enter** — launch · **R** — fly again after the expedition ends

The HUD shows fuel, mission time, samples, credits, worlds charted and
anomalies found; the discovery log records everything you find. Your
best expedition score is saved locally.

## Layout

- `game/index.html` — the page; `game/src/main.js` runs the loop
- `game/src/config.js` — every tuning number in one place
- `game/src/random.js` — the seeded random source (same seed, same map)
- `game/src/world.js` — the expedition: map, flight, fuel, scans, landings
- `game/src/render.js` — everything drawn on the canvas
- `game/src/input.js` — keyboard and mouse
- `game/src/shots.js` — the fixed `?shot=start|play|end` demo scenes
- `tests/` — rule tests, run with `node --test tests/world.test.js`
- `screenshots/` — real renders of the game in headless Chrome
- `main.ts` — the hand-in program (Node 22, standard library only)

## License

MIT — see [LICENSE](LICENSE).
