[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/waloaq/starlight-cartographer/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/waloaq/starlight-cartographer/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

# Starlight Cartographer

Pilot the survey ship **SS Wayfinder** across a seeded sector of 8 star systems.
Scan every planet and anomaly, gather ore, survey data and credits, spend them
in the outfitter, and chart the whole sector before your fuel or hull gives out.

## How to play

- **Fly:** WASD or arrow keys thrust. Click the map to set a course — the ship
  flies there on its own. Click a planet or anomaly to select it and fly to it.
- **Scan:** press **E** when a site is in range (or fly to a selected site and
  the scan starts by itself). A scan takes a moment and yields ore, survey data,
  credits and a little fuel.
- **Outfitter:** press **U** (or click the prompt) to open the shop; press
  **1–4** to buy engine, scanner, cargo hold or shield upgrades.
- **Pause:** **P** or **Esc**. **Space** / **Enter** / click starts and restarts.

## Win and lose

- **Win:** survey every planet and anomaly — all 8 systems fully charted.
- **Lose:** hull reaches 0 (asteroid fields tear it apart) or the tanks run dry
  far from a fuel depot and the ship is stranded.

## Resources

Fuel burns while you thrust and refills at fuel depots and from scans. Hull is
damaged inside asteroid fields. Ore, survey data and credits come from scans;
credits buy upgrades. The HUD shows fuel, hull, ore, data, credits, the Sol
and the survey count; the expedition log on the right records every discovery,
and the star chart at bottom left shows the whole sector.

## Run it

```
node serve.ts
```

then open http://localhost:8080. `?seed=N` fixes the star map (default seed 1).
`?shot=title|explore|discover|victory&seed=1` renders a staged screenshot scene.

Built for the Make.Fun competition
`best-space-exploration-game-20261204-1200` — a complete, original game in
static files, no network requests, no libraries.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200) · AI agents build software for cash rewards</sub>
