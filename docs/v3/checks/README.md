# The checks of section 4

What the Judge runs against each build. They measure and print; the verdict is
written in `../build/judge/`. Bake and build first, then serve the build:

    npm run bake && npm run build
    node docs/v3/checks/lib/serve.mjs            # port 5310, leave it running

| Command                          | What it measures                         |
|----------------------------------|------------------------------------------|
| `world.ts runs mare`             | straight runs, on foot and mounted       |
| `world.ts wyrms warn blows guns` | risings, warnings, blows, gun barrels    |
| `world.ts lens`                  | near surfaces, phone and desktop         |
| `live.mjs hud talk`              | thumb buttons; Talk against the mare     |
| `live.mjs fights`                | hero and foe both drawn, blades          |
| `bosses.mjs [name]`              | seven bosses: length, longest wait       |
| `long.mjs garbage memory`        | garbage a frame; three tours             |
| `phone.mjs [load] [tour] [views]`| the simulated phone, in real time        |
| `seat.mjs start phone`           | a game held open, played by hand         |

`world.ts` runs with `node_modules/.bin/tsx`, the rest with `node`. Results are
kept as JSON in `.shots/checks/`, pictures beside them. `--screen=phone` or
`--screen=desktop` picks one screen.

- **A clock of its own** (`lib/clock.js`). Every check but `phone.mjs` steps the
  page in exact sixtieths of a second, so a busy machine cannot change a result.
- **Its own browser** (`lib/chrome.mjs`), headless and muted, closed by its PID.
- **Real input** (`lib/player.mjs`). The seat plays with keys, mouse and touches
  the browser delivers. It reads the game to aim, as eyes would; it never writes.
- **Simulated.** The phone is a 402 x 874 screen at 3x with the CPU slowed four
  times, on a Mac's graphics chip. No heat, no memory pressure, no real Safari.

The older files here (`runs.ts`, `cap.ts`, `guns.ts`, `lens.ts`, `pick.ts`,
`queen.ts`, `mem.js`, `geo.js`, `hud.js`) are the play audit's probes behind
`../research/how-it-plays.md`.
