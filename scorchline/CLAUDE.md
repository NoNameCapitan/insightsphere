# Scorchline

Single-file browser RTS: three armies, 17 campaign missions, skirmish. `README.md` holds the build and
test commands and says which module does what: read it first. `design/game-brief.md` is the design record.

This folder also carries **Claude Code Game Studios** 1.3.0 (MIT, github.com/Donchitos/Claude-Code-Game-Studios):
49 specialist agents in `.claude/agents` and 78 skills in `.claude/skills`. Start Claude Code in this folder,
not in its parent, or they are not loaded. Settings are in `project.yaml`.

## Technology

- **Engine**: none. Plain JavaScript modules on `window.*`, Canvas 2D plus a WebGL2 stage that switches itself off
- **Build**: `node tools/build.mjs` inlines `src/` and `assets/` into one HTML file; `node tools/release.mjs` packs it
- **Tests**: `tests/*.mjs`, Playwright with Chromium, run by hand one suite at a time
- **Not used**: npm packages, bundlers, TypeScript, network requests. Skills that propose Vite, Vitest or
  TypeScript describe the template's own web project: do not migrate this game to them

@.claude/docs/coordination-rules.md

## Rules that hold for every change

- The game stays one HTML file that opens from disk without a server or a network
- Fixed step 1/30 s and the seeded `rng()`: nothing drawn or heard may change the simulation
- Every text exists in Ukrainian, English and Russian (`src/js/locale-uk.js`, `locale-en.js`, `locale-ru.js`)
- Saves are version 3; saves from 15.0 on must load. A changed format needs a step in `migrateLive` (`src/js/game.js`)
- Every new effect has a budget and three levels: high, balanced, low. The automatic fallback of graphics stays
- No hero units and no abilities to spam: a system is made more tangible, not more complicated. One key, `J`, changes the state of infantry or
  works the one action of an army's own machine (`design/states-and-field.md`); nothing gets a second action. Lists of unit types go through `Roster`
- One sun for everything: models are lit by `SUN` in `tools/art/forge.py`, shadows fall along `Umbra.LEAN`. A new picture needs its `-cast` sheet
  or a shadow baked with `ground_shadow()`, never a soft blob of its own
- The stake of the campaign lives in `corridor.js`, a situation of missions 01-04 in `moments.js`, ready battles in `skirmish.js`
  (`design/first-hour.md`). Every spoken line is collected by `tools/audio/lines.mjs`; run `voice.py` only with its full list, it removes the rest
- The player keeps separate control of music, surroundings and crew voices
- Player settings live in `src/js/access.js`, in the browser and never in a save. A key in a text is written `{key_a}`, a side's colour
  comes from `Access.tone`, a panel size in `vh` or `vw` is divided by `var(--ui)` (`design/accessibility-requirements.md`)
- Equal orders give equal battles: run `tests/steady.mjs` after any change to drawing, sound or settings
- A crowd sent straight at the enemy should lose; a planned route should win (`tests/rush.mjs`, `tests/ops.mjs`)

## Where the template and this project differ

The template expects unit tests per system, values in config files and code in `src/core`, `src/gameplay`, `src/ui`.
Scorchline keeps modules flat in `src/js` and its values next to the code that uses them. Do not move files to fit
the template. Its rules in `.claude/rules` are bound to those paths, so only the test rules apply here by themselves.

## Working together

- A skill asks before it writes, as set by `modes.automation` in `project.yaml` (default: collaborative)
- Commit and push only when asked
- A skipped question is not an answer: ask again in plain text
- `production/session-state/active.md` is the checkpoint of a long task: read it first after a restart
- Reports of the studio's checks go to `production/`
- The scripts in `.claude/hooks` are installed but **not switched on**: there is no `.claude/settings.json`.
  The original file is `.claude/settings.json` in the template's repository
