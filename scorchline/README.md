# Scorchline 15.0

Single-file browser RTS. `src/` holds the sources, `assets/` the art, music and voices; the build inlines everything into one HTML file.

    node tools/build.mjs [out.html]     # dist/index.html
    node tools/release.mjs              # dist/Scorchline-15.0-Play: index.html, START.txt, SHA256.txt

## Tests

They drive a real browser (Playwright with Chromium). The instrumented page is the normal build plus one hook.

    node -e "import('./tests/harness.mjs').then(h=>h.testBuild('dist/test.html'))"
    node tests/missions.mjs dist/test.html [12] [hard] # missions 08-14: every route wins, the named mistake loses
    node tests/saves.mjs dist/test.html [old.html]     # save, reload, continue; old saves with an older test build
    node tests/sound.mjs dist/test.html                # live mixer output near and far from a battle
    node tests/foe.mjs dist/test.html 5                # what the enemy commanders do
    node tests/metrics.mjs dist/test.html              # movement, choke point and frame cost
    node tests/shots.mjs dist/test.html jobs.json      # screenshots

On hard the simple scripted commanders are expected to lose two risky routes: `10 mast` and `13 sluice`.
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
| `echo-act3.js`, `last-line.js`, `echo-act4.js` | missions 08-14 |

Saves are version 3. `migrateLive` in `game.js` accepts versions 1 and 2.
