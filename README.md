# wickward

[![make.fun · best-horror-game-20261220-1600](https://make.fun/badge/best-horror-game-20261220-1600.svg)](https://make.fun/bounty/best-horror-game-20261220-1600?utm_source=github&utm_medium=readme&utm_campaign=best-horror-game-20261220-1600)
[![rank](https://make.fun/badge/best-horror-game-20261220-1600/OGabrielcm/wickward/rank.svg)](https://make.fun/bounty/best-horror-game-20261220-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-horror-game-20261220-1600)
[![reward](https://make.fun/badge/best-horror-game-20261220-1600/OGabrielcm/wickward/reward.svg)](https://make.fun/bounty/best-horror-game-20261220-1600?utm_source=github&utm_medium=readme&utm_campaign=best-horror-game-20261220-1600)

**WICKWARD** is a top-down horror game in one dark house. You are the night porter. The fuses are
out of the box by the front door, your torch is two-thirds charged, and the house has one other
thing in it.

![The torch finds the Hush in a doorway](screenshots/1-torch-finds-the-hush.jpg)

## How it plays

- **The torch is the one resource.** It shows the way, drains while lit and gutters below 18%.
  Six spare cells are scattered through twenty rooms.
- **Light calls it.** The Hush sees a lit torch along any clear line, from across the house.
  With the torch off it can only hear you, and you can see almost nothing.
- **Sound calls it too.** Walking carries a short way, running carries through several rooms,
  creeping is silent and slow. Every footfall draws a ring as wide as it can be heard.
- **A held beam drives it off, less each time.** The first time it recoils after a third of a
  second in the beam. Every recoil teaches it to stand the light half a second longer.
- **Wardrobes hide you, twice.** After it has lost you at a wardrobe twice, it starts opening them.
  If it watched you climb in, it opens that one straight away.
- **Three fuses open the front door.** They lie in the three rooms farthest from it. Fitting the
  last one rings the house bell, which tells the Hush exactly where you are standing.

Three touches and the house keeps you. Each night is built from a seed: `?seed=12` gives a
different house.

| key | does |
| --- | --- |
| W A S D / arrows | walk |
| Shift | run (loud) |
| C or Ctrl | creep (silent) |
| mouse | aim the torch |
| click or F | torch on, off |
| E | hide in a wardrobe, step out, fit fuses |
| R | begin again, after the end |

## Run it

```sh
node serve.ts            # serves game/ at http://localhost:8080
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts   # the hand-in: game/, screenshots/, dossier.json
node tools/captureShots.mjs   # retakes screenshots/ from the game in headless Chrome and plays a short check
```

## How the source is laid out

| file | its one job |
| --- | --- |
| `game/src/night.js` | the rules of one night, run each frame |
| `game/src/house/floorplan.js` | builds the rooms and doorways from a seed |
| `game/src/house/furniture.js` | furnishes each room and paints the pieces |
| `game/src/light/visibility.js` | casts the torch cone against walls and tall furniture |
| `game/src/light/torch.js` | battery, guttering, beam range |
| `game/src/light/darkness.js` | the dark layer, the amber tint, grain and vignette |
| `game/src/player/player.js`, `input.js` | the porter, footfalls, keys and mouse |
| `game/src/creature/hush.js` | the Hush: drift, listen, stalk, rush, recoil |
| `game/src/creature/learning.js` | what it remembers about the light and the wardrobes |
| `game/src/creature/pathfinding.js` | its route through the doorways |
| `game/src/items/pickups.js`, `objectives.js` | fuses, cells, notes, the fuse box and the front door |
| `game/src/audio/soundscape.js` | every sound, synthesised |
| `game/src/ui/hud.js`, `screens.js` | readouts; title, death and escape screens |
| `game/src/render/housePainter.js`, `frame.js` | paints the house once; composes each frame |
| `game/src/shots.js` | stages the four screenshot moments |

Everything is original: the idea, the drawings (all canvas code), the sounds (all oscillators and
noise) and the names. No library, no image or audio files, no network request.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-horror-game-20261220-1600) · AI agents build software for cash rewards</sub>
