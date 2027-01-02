# Scorchline 23.0

Single-file browser RTS. `src/` holds the sources, `assets/` the art, music and voices; the build inlines everything into one HTML file.

    node tools/build.mjs [out.html]     # dist/index.html
    node tools/release.mjs              # dist/Scorchline-23.0-Play: index.html, START.txt, SHA256.txt

## Tests

They drive a real browser (Playwright with Chromium). The instrumented page is the normal build plus one hook.

    node -e "import('./tests/harness.mjs').then(h=>h.testBuild('dist/test.html'))"
    node tests/campaign.mjs dist/test.html [02] [hard]    # missions 01-04 and the first operation, played from the first order to victory
    node tests/ops.mjs dist/test.html ['12 '] [hard] [0,2,4]  # missions 05-17: every advertised route wins, doing nothing loses
    node tests/rush.mjs dist/test.html ['12 '] [normal] [0,3]  # the same missions led as one crowd: it is supposed to lose
    MIND=care node tests/skirmish.mjs dist/test.html [14] [6] [hard]  # skirmish against a careful commander; without MIND, a crowd
    node tests/twenty.mjs dist/test.html [filter]      # lanes of fire, crossfire, heights, crews, supply, pickets, reserve, battery, maps, saves
    node tests/states.mjs dist/test.html [filter]      # infantry states, own machines, fire, silence, smoke, repairs, studies, rivals, saves, words
    node tests/lessons.mjs dist/test.html [shots-dir]  # a newcomer who reads only the card gets through the training with a real mouse; skipping it
    node tests/moments.mjs dist/test.html              # missions 01-04: the situation is won with the state of the infantry and lost without it
    node tests/corridor.mjs dist/test.html             # footholds: held, lost, carried over, the three endings, saves
    node tests/presets.mjs dist/test.html [shots-dir]  # the skirmish page: every card starts what it promises; code, record, play again
    node tests/room.mjs dist/test.html                 # room to manoeuvre: separate approaches and open ground on every map
    PRESET=economy node tests/skirmish.mjs dist/test.html 42 2 normal  # a ready battle played to the end; quick and defence work the same way
    CORRIDOR=lost node tests/ops.mjs dist/test.html    # the same routes with an enemy post on the foothold that was lost; held: with our people there
    node tests/armies.mjs dist/test.html [seeds]       # army against army for equal money
    node tests/crowd.mjs dist/test.html                # one heap, a line and a pincer against the same defence
    node tests/rules.mjs dist/test.html                # crushing, elite crews, air drops, the enemy strike and its save data
    node tests/battle.mjs dist/test.html               # armour sides, pressure, cover, fire, rams, clutter, incidents, crews
    node tests/nineteen.mjs dist/test.html [filter]    # army traits, enemy command under losses, energy, supply, craters, radio words, old saves
    GPU=1 node tests/contrast.mjs dist/test.html [level]  # colour step across unit outlines in smoke, outline pass off and on
    node tests/saves.mjs dist/test.html [old.html]     # save, reload, continue; old saves with an older test build
    node tests/sound.mjs dist/test.html                # live mixer output near and far from a battle
    node tests/optics.mjs dist/test.html [levels]       # GPU stage: every level and theatre, no effect on the simulation, settings, fallbacks
    node tests/umbra.mjs dist/test.html [kept]         # shadows, fog and map edge: every shortcut gives the same picture as the long way, budgets per level
    node tests/foe.mjs dist/test.html 5                # what the enemy commanders do
    node tests/access.mjs dist/test.html [keys|layout] # the player's settings: keys, size, colours, flashes, mono; no small or pale text
    node tests/steady.mjs dist/test.html [old.html]    # equal orders give equal battles, with or without a picture and settings
    node tests/duels.mjs dist/test.html [3900] [3] [dawn]  # what a credit buys: every unit against every other for equal money
    node tests/monkey.mjs dist/test.html [steps] [seeds]   # a random player clicks everywhere and looks for crashes
    node tests/fuzz.mjs dist/test.html [300]           # damaged saves are refused or load into a battle that runs
    node tests/metrics.mjs dist/test.html              # movement, choke point and frame cost
    node tests/shots.mjs dist/test.html jobs.json      # screenshots

`ops.mjs`, `rush.mjs` and `campaign.mjs` share their orders through `commander.mjs`; `JOBS=n` sets how many pages run at once, `TRACE=1` prints a run step by step.
The tests pause the game in the same turn a mission starts, so equal orders give equal battles; one run therefore says little about a
close route. The last argument delays the scripted commander by that many seconds: judge a route by several delays. On 23.0, normal level,
every route of missions 05-17 wins at least two starts of three, and the crowd wins at most one start of three.
`GPU=1` runs any suite with the WebGL stage switched on. Without it, a machine that has no graphics card tests the plain canvas.
Run one suite at a time on a 16 GB machine: every page needs about a gigabyte.
`tests/run-metrics.sh` rebuilds the page first, so do not run it next to another test.

## Where things live

| Module | Role |
| --- | --- |
| `dynamics.js`, `motion.js`, `iron.js` | inertia, drift, craters and their grip |
| `lands.js`, `ridge.js`, `field-cache.js` | authored 128-cell fields: levels of height, gates, bridges, belts of cover; the relief built from them |
| `access.js`, `access.css` | the player's own settings: keys, interface size, safe colours, softer flashes, mono; kept in the browser, never in a save |
| `manual.js` | the field manual (F1): how battles are won, and the keys that work now |
| `places.js` | names of hills, gates and crossings on the field and the minimap |
| `depth.js` | why a crowd loses: lanes of fire, crossfire, height, casemates, trades of named crews, supply, extra plants |
| `ops.js`, `ops-echo.js`, `ops-return.js` | the mission kit (packs, reserve, raids, spotters and battery, radio, markers) and missions 05-11 and 12-17 built on it |
| `bastion.js` | skirmish: enemy pickets on relays and hills, the reserve sent against a column, raids on an empty base |
| `front.js` | power failures, rear armour, heavy fire, radio lines, battle chronicle |
| `adversary.js` | enemy commanders: economy pressure, hold and counter-attack, harassment |
| `arms.js` | armour angle, cover, pressure on infantry, fire, rams and thrown bodies, one trait per army |
| `roster.js` | which army a unit belongs to, its own machines and infantry, the two studies that open them, and the groups (foot, heavy, guns) every other module asks |
| `drill.js` | states of the infantry (dig in, storm, fix aim), the one action of each own machine, trenches, beacons, repair points, the enemy's use of all this, their sound, pictures and saves |
| `blaze.js` | what lies on the field: burning ground, smoke and wind, electric shock, welding; budgets and saves |
| `lesson.js`, `field-school.css` | the card with one action at a time and the marks on the field; the training before the first shift |
| `moments.js` | one situation in each of missions 01-04 that an infantry state solves, and the three places that answer once |
| `corridor.js` | the stake of the campaign: a foothold per mission, held or lost, its effect on the next map, the three endings |
| `faces.js` | portraits of Volkova, Myr and Orlov, drawn in code |
| `skirmish.js`, `skirmish.css` | the skirmish page, ready battles, their rules, records and the battle code |
| `clutter.js`, `brush-frames.js` | trees, poles, fences and drums: planted from the map hash, crushed, felled, blown up; mineral clusters |
| `incidents.js` | skirmish prizes: downed transport, abandoned column, enemy convoy |
| `crews.js` | names of ranked crews and the roster carried through the campaign |
| `warpaint.js` | crater, dust, flames and damage fitted to each hull, with per-quality budgets |
| `gpu.js` | WebGL2 context, programs, targets, shared uniforms and shader chunks (clouds, beams, lamps) |
| `optics.js` | the GPU stage over the finished canvas: surface buffer, PBR light, shadows of the terrain, volumetric haze, bloom, tone curve and colour table; three detail levels, lowers itself when frames are slow |
| `swarm.js` | particles simulated on the card by transform feedback: smoke, fire, dust, sparks, embers, mist |
| `geometry.js` | seeded solids: boulders, crystals, rubble (baked with colour and surface, work on every level), grass, gravel and flying plate drawn as instances |
| `signals.js` | who is under fire, height, power and intercept indicators |
| `sound.js`, `score.js`, `battle-audio.js` | mixer, music and how both follow the camera |
| `herald.js` | headquarters: which event is spoken, priorities and pauses between lines |
| `buildings.js`, `building-frames.js` | buildings of three armies with their stages of damage, turning heads (gun, radar dish, coil) and true shadows |
| `umbra.js` | every shadow of the frame in one layer, so that crossing shadows never add up; budget per quality level |
| `cliffs.js`, `cliff-frames.js` | blocked cells in groups of four and more become cliffs with a raised crown, smaller groups become boulders; baked into the terrain |
| `tracks.js` | tread marks behind vehicles; they fade, and their number depends on the quality level |
| `ground.js` | the terrain painter: soil, roads, concrete, rock, water, shroud; the fine grit layer for close zoom |
| `atlas.js`, `unit-frames.js` | loads trimmed sprite sheets per army, drops unused ones |
| `models.js`, `infantry.js`, `prop-frames.js` | vehicles, soldiers and scenery sprites |
| `burst.js` | explosions, flames and the orbital strike |
| `stage.js` | mission fly-over, air deliveries, grades |
| `css/front.css`, `css/stage.css` | side panel, orders, mission staging |
| `echo-act3.js`, `last-line.js`, `echo-act4.js` | missions 08-14 of 19.0: kept so that their saves can be finished |

## Art and audio sources

Nothing below is needed to build the game; the results are committed under `assets/`.

    blender -b -P tools/art/fleet.py -- <vehicles> [filter] [samples]     # vehicles of three armies, raw pixels
    blender -b -P tools/art/troops.py -- <troops> [filter] [samples]      # soldiers
    python3 tools/art/pack.py fleet <vehicles> <troops>                  # assets/units and src/js/unit-frames.js
    blender -b -P tools/art/relief.py -- <rawdir>                      # surface maps (facing and material) of the same frames; RELIEF=troops for soldiers; then pack.py relief <rawdir>
    blender -b -P tools/art/brush.py -- <rawdir>                         # trees, poles, drums, minerals; then pack.py brush <rawdir>
    blender -b -P tools/art/base.py -- <rawdir>                          # buildings of three armies and their shadows; then pack.py base <rawdir>
    blender -b -P tools/art/cliff.py -- <rawdir>                         # cliff tiles, boulders, rubble; then pack.py cliff <rawdir>
    blender -b -P tools/art/turf.py -- <rawdir>                          # grass and soil tiles; then pack.py turf <rawdir>
    blender -b -P tools/art/props.py -- <rawdir>                         # large scenery
    blender -b -P tools/art/transport.py -- <rawdir>                     # transports and civil wrecks into the same rawdir; then pack.py props <rawdir>
    python3 tools/audio/music.py <outdir>                                # the Iron March parts
    node tools/audio/lines.mjs dist/test.html lines.json                 # every spoken line
    python3 tools/audio/voice.py lines.json <workdir>                    # RHVoice clips and src/radio.json

Every model stands under one sun (`SUN` in `tools/art/forge.py`, the same lamp in `kit.py`); `Umbra.LEAN` in `umbra.js` must agree with it.
`assets/models`, `assets/infantry` and `src/js/fieldkit.js` belong to versions up to 16.0. The build no longer reads them.

Saves are version 3. `migrateLive` in `game.js` accepts versions 1 and 2.

## The studio

`.claude/` holds Claude Code Game Studios 1.3.0 (MIT, github.com/Donchitos/Claude-Code-Game-Studios): 49 agents and 78 skills. Start Claude
Code in this folder to use them, for example `/next-step`, `/balance-check`, `/ux-review`, `/perf-profile`. `CLAUDE.md` says where this project
differs from the template. The template's hooks are not switched on. Reports are in `production/` and `design/`.
