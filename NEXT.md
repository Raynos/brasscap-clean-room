# NEXT

Written 23 December 2026, when V3 was finished on `main`. V2 is still the live
game. The file this replaces (the V2 remaster) is in git: `e8efc7cf:NEXT.md`.

- The state of the build: `docs/v3/build/STATUS.md`
- The marks, point by point: `docs/v3/build/judge/twelfth.md`
- The plan: `docs/V3-MASTER-PLAN.md`
- Pictures and the picks made:
  https://claude.ai/artifact/1rM5uYmi8Zd9AXtA7MAU78

## Play it

```sh
npm run dev -- --port 5330     # then http://localhost:5330/
```

`/chapters/index.html` opens any chapter or boss, and replaces the saved game
in that browser. After a change to `vite.config.ts` or to `three`, reload.

## 1. Only a person can do these

1. **Play V3 and say whether it replaces V2.** Everything else waits for this.
   No host or deploy for V3 is set up in this repository.
2. **Listen.** No one has heard the voices or the music. Lines 28.01 and 33.20
   may be mispronounced.
3. **Try it on a real iPhone:** 60 frames a second, heat, touch, sound. It has
   only ever run on a simulated phone, and the simulator has no WebGPU.
4. **Watch somebody new play the first ten minutes.**

## 2. Not proved yet

Played by bots without cheats on 23 December 2026. "Final" is the code on
`main` now, or that code without its last two small mends (bosses, Wen).

| Quests  | How it was played                                       |
|---------|---------------------------------------------------------|
| 1 to 6  | One run, 39 minutes, one death, on an earlier build     |
| 7, 8    | One at a time, earlier build; helped over a river in 7  |
| 9       | Earlier build; final from Ma Hobb to Rosa's reward      |
| 10      | Earlier build                                           |
| 11      | Final, whole, 12 minutes, no deaths                     |
| 12      | In two parts                                            |
| 13      | Final from the hunt to the hand-in, one death           |

- **All 13 in one run has never been done,** by a bot or a person.
- Dying in Bess's fight and jumping off the train in quest 13 are covered by
  tests only. Old Thunder has not been fought at his present health.
- No boss has been judged by a person playing with their own hands.

## 3. The marks still under 7

The plan asks for 7 on every point; the bar set for V3 was 9, and nothing has
a 9. Of 56 points, 12 are at 8, 33 at 7, 7 at 6, and 4 have no mark (W8, M6,
M12, P6), because only people can give one.

| Row | What holds it at 6                                       |
|-----|----------------------------------------------------------|
| P7  | Nobody, bot or person, has gone from 1 to 13 in one run  |
| P3  | Smeared slopes, bare feet of the buttes, hanging ties    |
| P2  | Every close look still finds something overlapping       |
| G2  | The same slopes, and the saloon is plain at 2 m          |
| M11 | One camp resettled; the street never changes             |
| W9  | Gaps of 100 to 186 s with nothing new                    |
| M10 | Unheard, and some tunes are still made in code           |

## 4. Worth doing first in a later version

1. **Fish Audio for everybody met before quest 5.** They still speak with
   VoxCPM2. Small talk without a number in the script is silent.
2. **Recorded music for the mine, the canyon and Boot Hill.**
3. **The ground close up:** slopes, the feet of the buttes, the camps' paths.
4. **Crowe against a strong player.** 182 s at level 16, about a minute at 19
   or 20; the plan wants 3 to 4 minutes.
5. **Faces and bodies:** Old Jubal, the coach's passengers and most street
   walkers are still the old faceted ones.
6. **The first download:** 5.6 MB, the aim was 4. The best start is the branch
   `v3/fixes` (`22c15ab1`), which sends faces and hair in two steps. It clashes
   with the new faces and has to be fitted to them by hand.
7. **A street that changes with the story,** and something to spend money on
   late in the game.

The small faults are listed one by one in `STATUS.md`, "For a later version".

## 5. Work that was started and is not in the game

| Where                         | What it holds                            |
|-------------------------------|------------------------------------------|
| `v3/fixes`, 22c15ab1          | Faces and hair in two downloads          |
| `v3/props`, 352d7d2a          | Campfires, livery and mine. Not run      |
| `v3/heroes-quest-cuts`        | Rosa's blanket, Odalys's skirt and braid |
| `v3/heroes-layer-work`        | Layers for the same people               |
| stash 0, "train roof"         | Train roof and tender, unproved          |
| stash 1, "powder smoke"       | Far smoke in the siege                   |
| stash 4, "hook idea"          | Mine cells out of sight are not drawn    |

These branches exist only on this Mac; none of them is on GitHub. The other
`-wip` branches and stashes are older than what is on `main`, or were dropped.

## 6. Tidying up, when somebody says so

- `tmp/wt/` holds about 30 worktrees, 40 GB. Nothing in the game needs them.
  Look for unsaved work before removing one, and use
  `git worktree remove <path>`: it refuses if there is any.
- `tmp/wt/judge12` has one staged file and an old build, `dist-tip/`.
- `docs/media` shows the look of early December. To shoot it again, see
  `docs/media/README.md` (about 40 minutes).
- `docs/v3/build/story.md` still says DRAFT at the top.

## How to test

```sh
npx tsc --noEmit
npm run bake                   # first: some tests pass silently without it
npx vitest run --shard=1/2 --testTimeout 900000 --hookTimeout 900000
npx vitest run --shard=2/2 --testTimeout 900000 --hookTimeout 900000
npm run build
```

- **Look at a new game in `npm run dev` as well as in the build.** The two pack
  `three` differently. On 23 December the build was right and `npm run dev` was
  black, because it had two copies of `three` in it. `optimizeDeps.exclude` in
  `vite.config.ts` and `tools/vite.nohmr.mjs` keeps it to one.
- `tools/bots/player.sh [minutes] [query]` plays the quests from a new game
  with no cheats. `PL_SAVE=public/chapters/11.json` starts at a chapter,
  `PL_PHONE=1` plays by touch. The log is `.shots/player.log`.
- `docs/v3/checks/README.md` lists the checks for menus, camera, horse, wyrms,
  guns and frame rate.
- `tools/look.sh` and `tools/play.sh` take pictures. Flags: `-s` short phone,
  `-l` landscape, `-d` desktop. For long runs use
  `npx vite --config tools/vite.nohmr.mjs`, which never reloads, and restart it
  after an edit.
- URL words: `new`, `touch`, `peace`, `unlock`, `gear`, `queen`, `lvl=N`,
  `at=x,y,z,yaw`, `train=m`, `fly=x,y,z&look=x,y,z`.
- On a server that is not `tools/bots/serve.sh`, the bot needs its tables:
  `npx esbuild tools/bots/data.ts --bundle --format=esm --outfile=.shots/data.js`
- Bots miss what a thumb and an ear would notice. They never test whether it
  is fun.

## Traps

- **Most of `src/base/` is `// @ts-nocheck`.** A missing import passes `tsc`
  and fails only in the browser.
- **The land is baked.** After a change to the ground, the rails, the mines or
  the houses in `src/world/`, run `npm run bake` before trusting any test.
- **Scatter draws from one random stream.** One draw more or less in
  `src/world/` moves everything after it. Colours are safe.
- **Do not raise the limits.** 700,000 triangles on the phone, and
  `npm run budget:check` for the rest.
- **After a change to the look, check the phone too.** It has no ambient
  occlusion, no bloom and fewer lamps.
- **Nothing the running game loads may import from `src/world/places/`.**
  That is only for the bake.
- **An error while the game runs makes a picture script hang without a word.**
  Read the browser's console first.
- **Spawns keep 14 m from a hitching post** (`spawn-sites.ts`), and nothing
  notices the drifter within 9 m of one (`POST_SHELTER` in `mobs.ts`).
- **A kill quest needs its quarry where its marker points**
  (`src/game/data/hunts.test.ts`).
