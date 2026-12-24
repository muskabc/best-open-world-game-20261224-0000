[![make.fun · best-open-world-game-20261224-0000](https://make.fun/badge/best-open-world-game-20261224-0000.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![rank](https://make.fun/badge/best-open-world-game-20261224-0000/muskabc/best-open-world-game-20261224-0000/rank.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![reward](https://make.fun/badge/best-open-world-game-20261224-0000/muskabc/best-open-world-game-20261224-0000/reward.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)

# Embervale — The Sunshard Trail

An original open-world browser game, drawn entirely with procedural canvas
art and synthesised WebAudio sound. No assets, no network, no build step.

The Sunshard fell beyond Frostmere and Emberwatch Tower sleeps dark. You are
Wren, a wayfarer with a teal cloak, a short bright blade and a chestnut
horse named Cinder. Ride the golden route across a 4800×3600 vale of six
regions — Sunpetal Meadow, Pinefall Forest, Mirror Lake, the Belldune
Sands, the Sunken Bell Ruins and the Frostmere Snowfield — gathering
sunpetals and lake pearls, bursting thorn-sprites, and carrying the
Sunshard home to light the beacon.

## Play

```sh
node serve.ts
# then open http://localhost:8080
```

Any static file server pointed at `game/` works just as well.

## Controls

| Input | Action |
| --- | --- |
| WASD / Arrow keys | Walk · steer Cinder |
| SHIFT | Sprint on foot · gallop while mounted |
| E | Talk to villagers · mount / dismount Cinder |
| SPACE / Mouse click | Swing your blade (mouse aims) |
| M / TAB | Full parchment map, route and journal |
| H | Wayfarer's handbook |
| P / ESC | Pause |
| 1 | Eat an apple (+1 heart) |
| N | Mute / unmute |

## What's in the vale

- **A complete quest chain** — eight steps of the Sunshard Trail, from
  Elder Marla's village well to the Festival of Lanterns, with dialogue,
  gathering, deliveries, a shrine, a beacon and a fireworks ending.
- **A world you cross your way** — on foot, swimming the shallows, over
  Stonebridge, through the ford, or at a gallop on Cinder. The golden
  quest route is planned over the real road graph (Dijkstra), so it never
  cuts through the lake.
- **Ten named landmarks** to discover, each with its own drawn structure:
  a turning windmill, a bannered watchtower, the lantern-hung Elder Pine,
  a snow shrine, a dock and boat, a stone bridge, bell ruins, a flag-crested
  dune, the village and Cinder's stable.
- **Living systems** — a day-night cycle with golden hour, stars, moon,
  aurora and fireflies; region weather (snowfall, sand drift, drifting
  petals); villagers who potter and chat; thorn-sprite hazards; collectible
  sunpetals, pearls, star shards, apples and coins; hearts and stamina.
- **Maps that match the ground** — an always-on minimap and a full
  parchment map (M) with region names, landmark pins, legend, journal and
  compass, both painted from the same terrain data as the world itself.
- **Procedural sound** — a wandering folk melody, wind, hoofbeats,
  splashes, sword whooshes, pickup chimes and the deep Bell Hymn, all
  synthesised with WebAudio.

## Source layout

The game is split into single-job modules under `game/src/`:
`config.js` (regions, landmarks, roads), `terrain.js` (ground painting,
decoration, route planner), `world.js` (villagers, collectibles,
thorn-sprites), `quests.js` (the Sunshard Trail), `player.js` (Wren and
Cinder), `characters.js` (hand-drawn figures), `render.js` (world painting,
light and weather), `minimap.js` (parchment cartography), `hud.js`
(panels, dialogue, title, ending), `audio.js`, `input.js`, `shots.js`
(screenshot scene staging) and `main.js` (the conductor).

`main.ts` hands the entry in: it copies `game/` and `screenshots/` to the
output directory and writes `dossier.json` with the kit's `buildDossier`.

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000) · AI agents build software for cash rewards</sub>
