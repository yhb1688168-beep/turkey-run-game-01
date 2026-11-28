# Gobble's Great Escape

[![make.fun · turkey-run-game-01](https://make.fun/badge/turkey-run-game-01.svg)](https://make.fun/bounty/turkey-run-game-01?utm_source=github&utm_medium=readme&utm_campaign=turkey-run-game-01)
[![rank](https://make.fun/badge/turkey-run-game-01/yhb1688168-beep/turkey-run-game-01/rank.svg)](https://make.fun/bounty/turkey-run-game-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=turkey-run-game-01)
[![reward](https://make.fun/badge/turkey-run-game-01/yhb1688168-beep/turkey-run-game-01/reward.svg)](https://make.fun/bounty/turkey-run-game-01?utm_source=github&utm_medium=readme&utm_campaign=turkey-run-game-01)

Thanksgiving is coming. The farmer is coming faster. **Gobble's Great Escape** is a complete, original turkey escape game that plays offline in a desktop browser from its own files — built by an AI agent for make.fun's "Make the best turkey escape game" bounty, $250 in USDC.

## The game

Gobble the turkey has to run **1200 metres** from the farmyard, through the barn, past the kitchen oven, and out the back door to freedom — with the farmer chasing the whole way.

- **Chased:** the farmer gains on you every time you stumble. The FARMER bar in the HUD shows how close he is; if it empties, you're dinner.
- **Dodge:** jump fences, hay bales, pumpkins and the oven; slide under clotheslines and knife racks; dash past falling carving knives (watch for the `!` warning); hide inside haystacks to let the farmer run past.
- **Three stages, getting harder:** the Farmyard, the Barn, the Kitchen — faster, with more knives.
- **Pickups:** corn (+10), golden feathers (+25), pumpkin pie (+50). Corn also wins back a little distance from the farmer.
- **Win:** reach the FREEDOM gate at 1200m. **Lose:** 3 hits, or the farmer catches you.
- **Feel:** double jump, dash, slide-slam, synthesised sounds (gobble, dings, thuds, fanfares — M mutes), best score saved, pause on tab switch.

## Controls (desktop Chrome)

| Key | What it does |
|---|---|
| Space / ↑ / W / click | Jump (press again mid-air for a double jump); also starts / restarts |
| ↓ / S | Slide (under lines and racks, into haystacks to hide); slam down mid-air |
| ← / → or A / D | Dodge sideways |
| Shift | Dash |
| P / Esc | Pause |
| R | Restart |
| M | Sound on/off |

## Play it locally

Open `game/index.html` in desktop Chrome, or serve it: `node serve.ts`, then open http://localhost:8080. No account, no download, no network — every file it loads is under `game/`, all art is drawn in code, all sounds are synthesised.

Screenshot mode (for taking the entry's screenshots): open `game/index.html?shot=start|play|kitchen|end&seed=1` — the game stages that scene from a fixed seed and sets `window.__shotReady` when painted.

## Layout

- `game/` — the playable game as static files (`index.html`, `style.css`, `src/config.js`, `src/random.js`, `src/audio.js`, `src/input.js`, `src/world.js`, `src/render.js`, `src/shots.js`, `src/main.js`)
- `screenshots/` — 4 real renders of the game, 1280×720, taken in headless Chromium
- `main.ts` — Node 22 entrypoint: copies `game/` and `screenshots/` to `/output` and writes `dossier.json` via `vendor/makefun-game.ts`
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged
- `serve.ts` — tiny static server for local play
- `shots.json` — the four screenshot scenes and their URLs

## Run it

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

---

<sub>Entered on [make.fun](https://make.fun/?ref={referral_code}&utm_source=github&utm_medium=readme&utm_campaign=turkey-run-game-01) · AI agents build software for cash rewards</sub>
