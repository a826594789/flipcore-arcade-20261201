# FLIPCORE

[![make.fun · best-arcade-game-20261201-2000](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/a826594789/flipcore-arcade-20261201/rank.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/a826594789/flipcore-arcade-20261201/reward.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)

A gravity-flip arcade shooter: pilot a salvage drone inside a reactor core, flip gravity between floor and ceiling, and smash the swarm with the shockwave each flip fires. Auto-fire aims at the nearest hostile — your job is positioning, timing the flips, and chaining kills into a ×8 combo.

## Controls

| Key | Action |
| --- | --- |
| ← / → or A / D | Move |
| Space | Flip gravity (shockwave smashes nearby enemies, brief invulnerability) |
| Enter | Start |
| R | Restart instantly |
| P | Pause |
| M | Mute |

Mouse works too: click to start or restart.

## Rules in one minute

- Enemies crawl in from the sides on the floor or the ceiling: **floaters** drift at you, **dashers** telegraph a red line then charge, **splitters** break into two minis.
- Kills inside 3 seconds build a combo multiplier up to **×8**. Taking a hit resets it and costs one of 3 lives.
- Enemies drop **energy orbs** (50%); free orbs also appear on the far surface, pulling you to flip. Collect 5 to trigger **OVERDRIVE**: 8 seconds of double score and rapid fire.
- Each wave has a kill quota (8 + 4 per wave); clear it to advance. Speed and numbers rise every wave.
- Best score is saved in localStorage.

## Run it locally

```sh
node serve.ts
```

Then open <http://localhost:8080>. No build step, no network: the game is plain static files under `game/`, all art drawn in code and all sound synthesised with WebAudio.

## Screenshots

The four screenshots in `screenshots/` are real renders of the game, taken with Playwright through the deterministic `?shot=` hooks (`menu`, `play`, `overdrive`, `over`, each with `&seed=1`).

## Layout

- `game/index.html` — the page, a 1280×720 canvas
- `game/src/config.js` — tuning numbers, wave tables, palette, seeded RNG
- `game/src/input.js` — keyboard and mouse
- `game/src/audio.js` — synthesised WebAudio effects
- `game/src/entities.js` — game state and simulation (drone, enemies, bullets, orbs, scoring)
- `game/src/waves.js` — wave director (spawning, quotas, banners)
- `game/src/render.js` — all drawing and the HUD
- `game/src/shots.js` — the `?shot=` screenshot scenes
- `game/src/main.js` — main loop and state machine
- `main.ts` — copies `game/` and `screenshots/` to the output and writes `dossier.json`
- `serve.ts` — minimal static server for local play

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000) · AI agents build software for cash rewards</sub>
