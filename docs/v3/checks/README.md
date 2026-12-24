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
| `phone.mjs load`                 | start at 4x, no line limit, three times  |
| `phone.mjs load --net=1.6`       | the same on a 1.6 Mbit/s line            |
| `phone.mjs load --workers`       | the same, worker threads slowed as well  |
| `phone.mjs load --wait=15`       | the same, 15 s on the title first        |
| `workers-proof.mjs`              | that `--workers` slows a worker by four  |
| `quiet.mjs`                      | all the start times in one table         |
| `first-lit.mjs`                  | when the screen is black and lit again   |
| `phone.mjs [tour] [views]`       | the simulated phone, in real time        |
| `sound.mjs [--slow=4]`           | the first tap starts the sound, both ways|
| `stops.mjs`                      | pictures of where a straight run stopped |
| `leak.mjs [--tours=2]`           | what holds bodies after a tour, by chain |
| `gallery.mjs [people] [foes] ..` | every face, foe, place and panel         |
| `unbreak.mjs [card] [reload] ..` | breaks it on purpose: is he back?         |
| `sound-leak.mjs [loops] ..`      | which sound does the browser never drop   |
| `menus.mjs [title] [shops] ..`   | menus on 3 screens: words cut, clashes   |
| `seat.mjs start phone new`       | a game held open, played by hand         |
| `seat.mjs do - < lib/lanes.js`   | seven lanes over the gap on the train    |

`world.ts` runs with `node_modules/.bin/tsx`, the rest with `node`. Results are
kept as JSON in `.shots/checks/`, pictures beside them. `--screen=phone` or
`--screen=desktop` picks one screen.

- **The first line is the build**: the commit, what was changed and not
  committed, when it was built, and the folder. A number without that line is
  of nobody knows what. Say where the game is served with `JUDGE_URL`: without
  it, a build that is not this checkout's is refused (port 5310 is often
  somebody else's).
- **No number when he was not in play** (`P.inPlay(what, { at })`): at the
  title, dead, stopped, in a menu, or 25 m from the spot, it stops and ends 1.
- **A part that did not come about ends 1**, and so does a name it does not
  know. What each check could hide before is in `../build/honest-checks.md`.
- **A clock of its own** (`lib/clock.js`). Every check but `phone.mjs` steps the
  page in exact sixtieths of a second, so a busy machine cannot change a result.
- **Never a count on a page that runs free.** `step` refuses until the page is
  held, and a reload drops the hold. Come in by `P.front()`, or `P.open(query)`
  for a query, and it is held from the first
  frame. (A whole playthrough was once timed on a page that was not.)
- **One way in** (`P.front` in `lib/chrome.mjs`): title, New game, drifter,
  game.
- **Its own browser** (`lib/chrome.mjs`), headless and muted, closed by its PID.
- **The load runs** open a fresh browser for each sample and no second one, and
  print the load average before and after. Take them on a quiet machine, alone.
- **Finding the way** (`lib/ways.mjs`) needs a map made for the build in hand:
  `node_modules/.bin/tsx tools/bots/navmap.ts` after every merge.
- **Shared corners.** `lib/packs-shared.js`, read into a seat after a long walk,
  counts placed pieces drawn over each other. It should find none.
- **Real input** (`lib/player.mjs`). The seat plays with keys, mouse and touches
  the browser delivers. It reads the game to aim, as eyes would; it never
  writes.
  (`lib/lanes.js` does: it stands the hero on the roof and clears the men off
  it.)
- **Simulated.** The phone is a 402 x 874 screen at 3x on a Mac's graphics chip;
  where time is measured, the CPU is slowed four times. No heat, no memory
  pressure, no real Safari.

The older files here (`runs.ts`, `cap.ts`, `guns.ts`, `lens.ts`, `pick.ts`,
`queen.ts`, `mem.js`, `geo.js`, `hud.js`) are the play audit's probes behind
`../research/how-it-plays.md`.
