# NEXT

Where Brasscap Mesa stands and what to pick up next. Written 2026-12-01 at
commit `0653460`.

## Where it stands

- The main quest runs from level 1 to the Silver Queen hand-in at level 20
  with no hard lock (`tools/storyrun.sh -n mq01 mq13 540`). That bot
  teleports between places and cheats most kills once it has found the
  enemies alive: it proves the quest chain, not the fighting.
- `npx tsc --noEmit` is clean, `npx vitest run` passes (528), and
  `npx vite build` succeeds.
- Everything has been judged in phone-sized browser viewports (402x874,
  375x667, landscape, desktop). **It has never run on a real phone.**

Real-play boss checks (bots that shoot, roll and drink, no damage cheats):

| Boss         | Lvl | Result                                    |
|--------------|-----|-------------------------------------------|
| Silver Queen | 20  | Killed in 167 s, no deaths, no falls      |
| Crowe        | 18  | Killed in 34 s, bot left on 127 of 605    |
| Ma Hobb      | 12  | At 15% after 2 min, bot alive             |
| The Deacon   | 8   | Bot died in 30 s; he was untouched at 15 s|
| Boiler Bess  | 11  | Not beaten: see below                     |
| Old Thunder  | 20  | Never tried                               |

## Do first

1. **Play it on a real iPhone.** Frame rate, heat, touch feel and sound
   are all unchecked on hardware. The frame-rate governor
   (`src/game/governor.ts`, real phones only) and the every-other-frame
   near shadow pass (the phone tier's `every: 2` in `src/base/gfx.ts`) have
   only run in a desktop browser.
2. **If it runs slow: chunk the world geometry.** World meshes are merged
   with bounds of about 130 m, so little is culled. Measured in a phone
   viewport: town 844 draw calls and 2.0M triangles, the rim 549 and
   1.37M, Underhalt 455 and 0.83M.
3. **Listen to it.** Audio has an integrity test but nobody has heard a
   whole session of it.

## Known gaps

- **Boiler Bess has no clean real fight.** A gun bot dropped beside her
  died in 20 s with her crew still shooting; a melee bot that never
  dodges dies after 7 of the 13 crew. Only the balance model
  (`src/game/data/balance.test.ts`) covers her.
- **The Deacon is hard on a player who stands still** (about 14 s of his
  attention). His fire is avoidable by moving, so his numbers were left
  alone and a one-time coach line was added. Worth a look with a real
  thumb: he is the first boss, fought at level 6 to 8.
- **Mission forecourt.** The ground outside the Deacon's door has an open
  edge about 5 m north of it; a blind roll goes off (about 34 m, "Hard
  landing"). Perdition's lip got a rail for the same reason
  (`rimRail` in `src/world/places/perdition.ts`).
- **Crowe may be short.** 34 s with a coach gun at point-blank and perfect
  aim; the model says 85 to 102 s.
- **Talk camera.** A conversation started from more than 6 m away, or with
  no clear line from either shoulder, gets no close-up. Wen in her cage
  is the one NPC of 17 where it fails at normal range.
- **Dying on the train** wakes you at the nearest found hitching post, and
  the train has gone on.
- **Full bags refuse a hand-in** ("Make room in your saddlebags first").
  Left as is: recoverable.
- **Late-game money has little to buy.** Shops stock gear up to level 17.
- **Small visual notes** never chased: Underhalt's south-east corner is
  dim, the east slide's colour, Gentleman Ash's tin arm.
- **Lariat onto the moving train** was never built (optional).

## How to test

- One browser at a time, always through the tools (they queue and close
  it): `tools/look.sh`, `tools/play.sh`, `tools/storyrun.sh`,
  `tools/sheet.sh`. Flags: `-s` short phone, `-l` landscape, `-d` desktop.
- For long runs use the server without hot reload, and restart it after
  every edit (it serves the code it started with):

  ```sh
  npx vite --config tools/vite.nohmr.mjs
  export LOOK_BASE=http://127.0.0.1:5199/
  tools/look.sh warm='new&peace'
  ```

- URL parameters: `new`, `touch`, `peace`, `unlock`, `gear`, `queen`,
  `lvl=N`, `at=x,y,z,yawDeg`, `train=m`, `fly=x,y,z&look=x,y,z`.
- Bots in `tools/bots/`, pasted in as a `tools/play.sh` step:

| File            | What it does                                     |
|-----------------|--------------------------------------------------|
| `queen.js`      | Rifle and rolls on the roof; status `__qs()`     |
| `boss.js`       | Shoot-and-roll; set `__BOSS__`; status `__bs()`  |
| `trainfight.js` | Melee up the train from the caboose; `__ts()`    |
| `npcsweep.js`   | Stands by each quest-giver, logs who attacks     |
| `talksweep.js`  | Talks to every NPC, logs if the close-up engages |

  Example:
  `tools/play.sh 'new&touch&lvl=20&gear&queen&train=110&at=236,251,150,0'
  "$(cat tools/bots/queen.js) ;; 30000 ;; q1" "window.__qs() ;; 100 ;; "`

- Bot caveats: `trainfight.js` steers left and right mirrored (it still
  converges); `boss.js` strafes at half speed and takes more fire than a
  player would; a destination's colliders load a frame or two after a
  teleport, so wait before reading physics there.

## Rules worth knowing before changing things

- Spawns keep 14 m clear of a hitching post
  (`src/game/data/spawn-sites.ts`), and nothing not already hunting the
  drifter notices them within 9 m of one (`POST_SHELTER` in
  `src/game/mobs/mobs.ts`).
- A kill quest needs its quarry placed where its waypoint says
  (`src/game/data/hunts.test.ts`).
- On a moving train the roof holds a walk, a swing and a roll; only a jump
  leaves. A standing train holds too when it stands on a trestle
  (`railed` in `src/game/train.ts`).
- A mob put away because the player was far stands again when they come
  back, however near they arrive; one that was killed does not pop back
  within 26 m.
