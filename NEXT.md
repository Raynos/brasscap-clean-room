# NEXT

Written 24 December 2026, at the end of V3.1; brought up to date on the 26th.
V3.1 is live on the showcase site, which plays a pinned commit of `main`. The
page this replaces, of V3, is in git: `ccebc9c8:NEXT.md`.

- What is new and where to click: `docs/RELEASE-3.md`
- The 68 goals with their evidence, every known fault, and the list for the
  next version: `docs/v3.1-DONE.md`
- What each part is and how it was built: `docs/v3/build/*.md`
- The marks, point by point: `docs/v3/build/judge/`

## Play it

```sh
npm run dev -- --port 5330     # then http://localhost:5330/
```

`/chapters/index.html` opens any chapter or boss. Your own game is put aside,
and one button there brings it back.

## Where it was left

- **V3.1 is finished and on `main`.** After it, on 26 December, from its owner
  playing it:
  - The Deacon's flood comes once and can be left: three pulls of the bell, or
    the stair. He is fought on wherever they meet. `docs/v3/checks/deacon-out.mjs`
  - Pictures asked for from the top of the site were broken on the showcase,
    where the game lives in a folder. `docs/v3/checks/pictures.mjs`
  - Foes keep up with better arms: `docs/v3/build/toughness.md`
  - The crank gun, and guns that run while held: `docs/v3/build/guns.md`
  - A 45 s trailer: `docs/media/trailer/`
- The code was last tested at `e7cdf985` (GitHub, all six groups).
- Nothing is running or half done. The next version is only a list: it has not
  been ordered, so do not start it without a yes.

On the Mac it was built on:

- **http://localhost:5359/ is V3.1.** It stops when the Mac restarts. To start
  it again, from `tmp/wt/twelfth`:

  ```sh
  JUDGE_PORT=5359 JUDGE_DIST=.shots/dist-v31 node docs/v3/checks/lib/serve.mjs
  ```

- **http://localhost:5330/ is older.** It is the main folder's own dev server,
  still at `2fcc406e`, from before V3.1. Nobody changes that folder until its
  owner says "go", because they play from it. Then: save the game first, and
  in the main folder run `git pull --ff-only origin main`, `npm install`, and
  start the dev server again. It moves forward cleanly; nothing there is
  unsaved.
- Work in `tmp/wt/eleventh`, which is `v31/next` and the same as `main`.
- Before a heavy run, ask whether another project is measuring on the same
  Mac: two at once spoil each other's frame rates.

## How the work is done

- Small choices are made without asking. Only the big ones go to the owner, in
  plain words.
- No new spending. What is not proven stays switched off. No limit is raised
  to make a test pass.
- This repository is public: no secrets, and never commit `tmp/`.
- Commits end with `Assisted-by: Claude:<exact model id>`, and never with a
  Co-Authored-By for an AI.
- Browsers started by a script get `--use-mock-keychain
  --password-store=basic --mute-audio`. Stop a process by its number, never
  with `pkill -f`.

## 1. Only a person can do these

1. **Play the crank gun** and say if it is too strong or too weak: Fitch sells
   the first one from level 7.
2. **Listen.** Ten minutes, ten entries: `docs/v3/build/listen.md`. Nobody has
   heard the voices or the music, nor the crank gun.
3. **Try it on a real iPhone:** frames a second, heat, touch, sound. All phone
   numbers here come from a simulated one.
4. **Say whose name stands in the credits.** Until then nobody's does.

## 2. What to do first in the next version

1. **The phone at 60 frames a second.** About 32 now, walking down Main
   Street.
2. **Old Thunder and Crowe.** Both have a new fight that is finished and
   switched off in `src/game/boss-on.ts`, because the bot lost it with weak
   gear. What must change first is in `beasts.md` and `fights.md`.
3. **One whole run from a new game to the end on one version,** by a bot, and
   then by a person who has never seen the game.
4. **A slow line waits 42 seconds.** `v31/opening` brings it to 20 and is
   nearly done; see section 3.
5. **The mare, the ordinary gunfights, the rock and the light.** Three pieces
   of work planned for 24 December and not begun.

## 3. Work that is not in the game

All on GitHub.

| Branch          | What it holds                                         |
|-----------------|-------------------------------------------------------|
| `v31/opening`   | A slow line starts in 20 s, not 42 (16d3a9db)         |
| `v31/road-herd` | Real longhorns for the stampede, not finished         |
| `v31/june`      | June beside you in her own race, not finished         |
| `v3/fps-crowd`  | A crowd drawn in fewer calls, not finished            |
| `v3/fps-stutter`| Unpacking in a worker; its `stutter.md` says the rest |
| `v3/phone-script`| What is left for the phone's speed: its `script.md`  |

The other `v3/*-wip*`, `v31/*` and trial branches are older drafts, saved so
that nothing exists only on one computer.

`v31/opening` is the one most worth finishing. It was left out because of one
frame of 1.1 s on a quick line that nobody could explain. What must be proved
is at the end of `docs/v3/build/quiet-start.md` on that branch.

## 4. Tidying up, when somebody says so

- The finished worktrees and old builds were deleted on 24 December. Every
  branch is on GitHub: `git worktree add <path> <branch>` brings one back.
- `tmp/wt/` still holds five, on purpose: `eleventh` (work here), `twelfth`
  (serves 5359), `sound` and `p-sound` (the first takes of the voices and
  music, in `.shots/audio`, which are nowhere else), and `judge12` (a small
  uncommitted change to `docs/v3/checks/first-frame.mjs`).
- The local branch `pr-1` has two commits, about where monsters walk, that
  are only on that Mac.
- The tools that people were built with are gone too (14 GB).
  `tools/people/fetch.sh` downloads and rebuilds them.
- `docs/media` shows V3.1, shot on 25 December from `5244717b`. To shoot
  it again, see `docs/media/README.md` (about an hour).

## Tests on GitHub

Every push to `main` and `v31/next` runs all tests in six parts
(`.github/workflows/tests.yml`). "[skip ci]" in the last commit's message
skips it.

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
