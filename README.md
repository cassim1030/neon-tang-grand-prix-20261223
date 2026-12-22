# 霓虹唐城大獎賽 NEON TANG GRAND PRIX

[![make.fun](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/c/best-kart-racer-game-20261222-1600)
[![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/cassim1030/neon-tang-grand-prix-20261223/rank.svg)](https://make.fun/c/best-kart-racer-game-20261222-1600)
[![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/cassim1030/neon-tang-grand-prix-20261223/reward.svg)](https://make.fun/c/best-kart-racer-game-20261222-1600)

**雨夜霓虹唐城，鯊魚車手駕紅卡丁衝過牌坊終點！**
Race the cream shark in its red kart through a rain-slick Tang-dynasty
street of red lanterns and jade neon: drift-charge three spark tiers,
grab glowing item boxes, outrun seven animal rivals over 3 laps, and
cross the checkered paifang arch first.

▶ **Play / 試玩:** https://cassim1030.github.io/neon-tang-grand-prix-20261223/game/

![Starting grid under the arch](screenshots/1-grid.jpg)

## How to play 玩法

- **Goal:** 8 karts on the grid, 3 laps, first across the arch finish
  wins. Live position, lap counter, race clock, best lap and minimap.
- **Drive:** `W A S D` / arrow keys; mouse hold left/right to steer,
  centre for gas; touch buttons on phones (portrait & landscape).
- **Drift boost:** hold `Shift`/`Space` while steering at speed —
  sparks charge blue → jade → gold; release to boost. Brake for the
  arch and lion hairpins; the wet market has low grip.
- **Items:** hit a glowing `?` box, press `E` — ⚡ boost, 🍌 banana
  peel (spins a rival exactly once), 🛡 shield (blocks one hit).
  Trailing racers draw more boosts, so comebacks are always live.
- **Track:** grid straight → lantern bends → arch hairpin → pagoda
  descent → S-curves → wet market → boost alley → lion hairpin →
  finish sprint. Walls slow you but never trap you; `R` resets.
- `P`/`Esc` pause, `M` mute, `H` bilingual manual. Best lap saved
  locally (sandbox-safe storage fallback).

## Attraction point 吸引點

First glance is the concept come alive: chibi shark kart, panda /
fox / cat rivals, lantern street, wet reflections, pagoda moon —
then drift sparks and item-box comebacks keep every lap undecided
until the arch. Easy to start, readable at a glance, built to share.

## Tech

Static files under `game/`, no build step, no network requests:
vanilla Canvas pseudo-3D segment projection, procedural kart and
scenery art in palette V2-05 (HERO #FFF5E4 · JADE #00F5D4 ·
MID #1D2D44 · GROUND #0B0F19 · ACCENT #E63946), procedural WebAudio
BGM/SFX. Source split one job per file: `src/track.js` (segment data
model + strategy library), `src/race.js` (physics, drift, items, AI
rubber-banding, laps), `src/render.js` (projection + HUD),
`src/kart-art.js`, `src/scenery.js`, `src/audio.js`, `src/input.js`,
`src/main.js` (screen flow). Skills used: phaser (engine evaluation —
vanilla Canvas chosen for offline reliability), game_level_design
(eight-step track method, scaled), game-lighting-palettes V2-05.

Run locally: `node serve.ts` → http://localhost:8080
Hand in: `mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts`

MIT licensed. Original names, art, music and track.
