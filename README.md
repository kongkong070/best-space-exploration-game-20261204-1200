# ✦ Lumen Drift — Chart the Hollow Reach

[![make.fun bounty](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/kongkong070/best-space-exploration-game-20261204-1200/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/kongkong070/best-space-exploration-game-20261204-1200/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)

A browser space-exploration game. The Umbral Front is eating the west of the
Hollow Reach, star by star. You fly the survey ship **SV Petal**: scan the
dark, survey strange worlds, scoop helium-3 from gas giants and nebulae,
light the five Lantern Beacons — each one shoves the Front back — then run
for the Gate of Dawn before the dark gets there first.

## How to play

Open `game/index.html` in a desktop browser (or serve `game/` with any static
server). No network, no build step.

- **W A S D / arrows** — thrust and drift (Newtonian; brake with **Space**)
- **Shift** — boost (thirsty) · **F or mouse click** — scan pulse
- **Hold E** — survey a world, light a Lantern (costs ◆2 data), dock
- **Mouse** — aim the survey lamp, answer findings, buy refits
- **P** pause · **M** mute

Fuel, hull, and cell charge make every route a decision: detour to a crystal
world for data, or burn east before the Front arrives? Dock at stations to
refuel, repair, and spend data cores on a deep tank, a wide scanner array,
lantern plating, or a brighter drive. Wormhole throats cut the journey short
at the price of your plating; suns recharge your cells and will slingshot —
or scorch — a careless captain. Every chart seed is a new Reach.

## Layout

- `game/` — the playable game, plain static files, split by job:
  `src/world.js` charts the sector, `src/ship.js` flies the Petal,
  `src/render.js` draws the Reach, `src/hud.js` is the chart-room interface
  (gauges, survey log, minimap), `src/audio.js` synthesises every sound,
  `src/input.js` reads keyboard and mouse, `src/main.js` runs the voyage.
- `screenshots/` — four renders of the game itself (`?shot=cover|scan|beacon|choice`).
- `main.ts` — hands `game/` and `screenshots/` in and writes the dossier.
- `vendor/makefun-game.ts` — the kit's dossier builder, unchanged.

## Hand in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

MIT licensed — see `LICENSE`.
