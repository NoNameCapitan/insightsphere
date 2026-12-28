# Scorchline 16.0

Single-file browser RTS. `src/` holds the sources, `assets/` the art, music and voices; the build inlines everything into one HTML file.

    node tools/build.mjs [out.html]     # dist/index.html
    node tools/release.mjs              # dist/Scorchline-16.0-Play: index.html, START.txt, SHA256.txt

## Tests

They drive a real browser (Playwright with Chromium). The instrumented page is the normal build plus one hook.

    node -e "import('./tests/harness.mjs').then(h=>h.testBuild('dist/test.html'))"
    node tests/missions.mjs dist/test.html [12] [hard] [0,2,4] # missions 08-14: every route wins, the named mistake loses
    node tests/rules.mjs dist/test.html                # crushing, elite crews, air drops, the enemy strike and its save data
    node tests/saves.mjs dist/test.html [old.html]     # save, reload, continue; old saves with an older test build
    node tests/sound.mjs dist/test.html                # live mixer output near and far from a battle
    node tests/foe.mjs dist/test.html 5                # what the enemy commanders do
    node tests/metrics.mjs dist/test.html              # movement, choke point and frame cost
    node tests/shots.mjs dist/test.html jobs.json      # screenshots

The simulation is deterministic, so one run says little about a close route. The last argument of `missions.mjs` delays the scripted
commander by that many seconds; on hard, `10 mast`, `11 route A`, `13 sluice` and `14 breach` win most or some of the starts, not all.
Run one suite at a time on a 16 GB machine: every page needs about a gigabyte.
`tests/run-metrics.sh` rebuilds the page first, so do not run it next to another test.

## Where things live

| Module | Role |
| --- | --- |
| `dynamics.js`, `motion.js`, `iron.js` | inertia, drift, craters and their grip |
| `front.js` | power failures, rear armour, heavy fire, radio lines, battle chronicle |
| `adversary.js` | enemy commanders: economy pressure, hold and counter-attack, harassment |
| `warpaint.js` | crater, dust, exhaust and wreck rendering with per-quality budgets |
| `signals.js` | who is under fire, height, power and intercept indicators |
| `sound.js`, `score.js`, `battle-audio.js` | mixer, music and how both follow the camera |
| `herald.js` | headquarters: which event is spoken, priorities and pauses between lines |
| `ground.js` | the terrain painter: soil, roads, concrete, rock, water, shroud |
| `models.js`, `prop-frames.js` | vehicle atlases and scenery sprites |
| `burst.js` | explosions, flames and the orbital strike |
| `stage.js` | mission fly-over, air deliveries, grades |
| `css/front.css`, `css/stage.css` | side panel, orders, mission staging |
| `echo-act3.js`, `last-line.js`, `echo-act4.js` | missions 08-14 |

## Art and audio sources

Nothing below is needed to build the game; the results are committed under `assets/`.

    blender -b -P tools/art/vehicles.py -- <rawdir> [filter] [samples]   # vehicle atlases, raw pixels
    python3 tools/art/pack.py units <rawdir> assets/units                # to webp
    python3 tools/audio/music.py <outdir>                                # the Iron March parts
    node tools/audio/lines.mjs dist/test.html lines.json                 # every spoken line
    python3 tools/audio/voice.py lines.json <workdir>                    # RHVoice clips and src/radio.json

`assets/models` holds the vehicle sprites used up to 15.0. The build no longer reads them.

Saves are version 3. `migrateLive` in `game.js` accepts versions 1 and 2.
