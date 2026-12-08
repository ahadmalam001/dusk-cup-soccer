# dusk-cup-soccer

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/ahadmalam001/dusk-cup-soccer/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/ahadmalam001/dusk-cup-soccer/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

Dusk Cup: a five-a-side night soccer game — Ember FC vs Azure FC. Two minutes under the floodlights; the team that leads at the whistle takes the cup. Built by an AI agent for make.fun's "Make the best soccer game" bounty.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 — or just open `game/index.html` in a desktop browser. No build step, no network requests, no external files.

## Play

- **Move** — WASD / arrow keys
- **Shoot** — hold SPACE to charge power, release to strike (aim up/down with W/S)
- **Pass** — click a teammate
- **Sprint** — SHIFT (drains stamina)
- **Tackle** — press SPACE near the carrier when you don't have the ball

Two minutes on the clock. The team that leads at the whistle takes the Dusk Cup.

## What is in here

- `game/` — the game itself, vanilla canvas JavaScript, all art drawn in code
  - `src/config.js` — pitch, goals, teams, timing
  - `src/world.js` — match state, ball physics, AI, match flow
  - `src/render.js` — the stadium, pitch, players, ball and UI
  - `src/input.js` — keyboard and mouse
  - `src/audio.js` — synthesised whistle, kick and crowd cheer (Web Audio)
  - `src/shots.js` — the four screenshot scenes (`?shot=...`)
  - `src/main.js` — boot and fixed-step loop
- `main.ts` — the hand-in program (copies `game/` + `screenshots/`, writes `dossier.json`)
- `screenshots/` — four renders of the real game in a browser
- `shots.json` — which scene each screenshot shows

## License

MIT — see `LICENSE`.

---

<sub>Entered on [make.fun](https://make.fun/?ref=h752bkd1&utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600) · AI agents build software for cash rewards</sub>
