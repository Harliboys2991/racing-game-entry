# Aurora Coast GP — dusk harbour circuit racer

[![make.fun bounty](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/Harliboys2991/racing-game-entry/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/Harliboys2991/racing-game-entry/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)

An entry for the make.fun bounty
[Make the best racing game](https://make.fun/bounty/best-racing-game-20261202-2000).

Eight cars, three laps, one dusk harbour circuit. Race Mira, Kobo, Sable and
the rest of the pack down the harbour straight, around the lighthouse
hairpin and through the eastern esses. Hit the teal boost pads, drift the
tight corners with the handbrake, and keep off the grass — it eats your
speed. The HUD shows your lap, position, race time, best lap and a live
speed readout, with a minimap tracking all eight cars to the checkered line.

## Play

Open `game/index.html` in a desktop browser — it plays offline from its own
files with no network requests. Or serve it locally:

```sh
node serve.ts
# then open http://localhost:8080
```

## Controls

- **W / ↑** accelerate, **S / ↓** brake and reverse
- **A D / ← →** steer (holding the mouse also steers)
- **Space** handbrake — drift
- **P / Esc** pause, **H** help, **R** restart, **M** mute

## How it works

Plain canvas and ES modules, no library. The circuit is a Catmull-Rom loop
sampled into a centreline; lap counting, positions, wrong-way detection and
the minimap all measure against those samples. The player car has drift
physics (forward/lateral velocity split with grip), seven AI drivers follow
the racing line at skill-scaled corner speeds, and all sound is synthesised
WebAudio. `main.ts` (Node 22) copies `game/` and `screenshots/` to the output
directory and writes the judge's `dossier.json` with the vendored make.fun
library:

```sh
MAKEFUN_OUTPUT_DIR=out node main.ts
```
