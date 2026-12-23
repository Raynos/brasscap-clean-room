# NEXT

Where Brasscap Mesa stands and what to pick up next. The game notes
were written 2026-12-01 at commit `0653460`; the remaster section was
written 2026-12-03 at commit `acc7141`, when the remaster was paused.

## The remaster: what is left

The plan is `docs/plans/fable-2026-12-02-brasscap-remaster.md`. Its
state is **paused, not complete**. The look loop's record (every round,
cause and measure) is `docs/LOOK.md`. The before-and-after board is at
https://claude.ai/artifact/PGQrgmTFdSCbNkEY4vPiuU. It is built by
`tools/look/board.py` from `docs/media/golden` (now), the same folder
at commit `68fa9c3` (before) and `docs/look/target` (the paintings),
with its words in `tools/look/board-notes.json`.

The plan is done when all three hold:

- two blind critic rounds in a row name nothing from the manual's hunt
  list (`docs/REMASTER-MANUAL.md`, section 8);
- the phone tier holds 60 fps in the worst view on a real iPhone;
- Jake signs the board.

Where the scores stand:

| Read | Last score | Faults | Report |
|---|---|---|---|
| Golden frames, round 8 | 5.7 of 10 | 19 | `docs/look/critic/r8/` |
| Play, desktop, round 3 | 5.8 | 27 | `docs/look/critic/play3/` |
| Play, phone, round 3 | 5.9 | 27 | `docs/look/critic/play3/` |

### 1. The golden frames (17 of round 8's 19 are open)

Fixed after round 8 was read: the rock (fault 1, in 14 frames) and
the Hollow's lanterns (fault 8). Round 9 has to say whether the rock
is right. Open, in the critic's order of worth, with its measures
(frame against painting, box detail unless said):

1. **The far land is empty.** High rim plain 1.29 against 3.47; the
   town from above 1.32 against 5.53; the mission's plain. Scatter
   stops short of the horizon and there is one kind of cactus.
2. **Far mesas are stacked boxes**, and the haze at the Needles ends
   on a ruled line (blue falls 124 to 100 in four rows at y 156; the
   painting takes twenty rows).
3. **The Needle has no lit flank** (lum 0.24 against 0.38): the sun
   does not reach it at this hour and the painting lit it anyway.
   **The storm is one muddy value** with no sky (sd 0.082 against
   0.105, darkest 1% at 0.318 against 0.200).
4. **Plants and loose rock.** One ground plant, evenly spread (camp,
   Long Drop); bushes read as rock shards (west portal, Lazy K, high
   rim); box rocks at the camp.
5. **The near cliffs want ledges in the mesh.** The Lazy K's is 1.84
   against 3.77 and Perdition's 2.66 against 4.27 after the block
   shader: no shader gives rubble and ledges.
6. **Caves.** The Mother Lode's wall is a diamond chequer and too
   light (0.271 against 0.212); the pump house's floor is empty and
   evenly lit; the Hollow's track is drawn flat with twelve identical
   pyramids along it.
7. **Built things are one colour to a face.** Mission blocks 0.91
   against 2.27; roofs from above 1.85 against 4.84; the Hollow's
   store front, Perdition's jail, the depot gable, the Long Drop's
   winch.
8. **Small.** Hay that reads as floating at the Lazy K; white zigzag
   stripes on the canyon's water and a hard line at its shore; the
   mission well glows yellow-green; the Long Drop's ground at full
   saturation (0.67 against 0.43, and the auto exposure may be why);
   Perdition's sun is a flat disc; no contact shadow under the hero
   on the phone (the phone has no ambient occlusion pass).

To run a round: shoot the 19 goldens on desktop plus two play frames
into `.shots/critic-<round>/golden/`, then give
`tools/look/critic-golden-brief.md` to a fresh agent that has seen
none of the work. Its blindness is the point: it must not read
`docs/LOOK.md`, earlier rounds or the code.

```sh
U=http://127.0.0.1:5203
node tools/media/shoot.mjs --url $U --out "$PWD/.shots/critic-r9" \
  --view d golden/
tools/look/stand.sh play=228,250.4,62,0      # .shots/stand-play.png
tools/look/stand.sh -p play-p=228,250.4,62,0 # .shots/stand-play-p.png
```

The brief wants the two play frames beside the goldens as `play.jpg`
and `play-p.jpg`.

### 2. Play (none of round 3's 27 are fixed)

The critic's ranked list, biggest first:

1. Frame a fight from the side: the foe is behind the hero in 10 of
   24 desktop fight frames.
2. Keep the lens out of things: it passes through a tent, and poles,
   bushes and townsfolk stand between lens and hero in about 16 of
   410 desktop frames and 15 of 471 phone frames.
3. Fix the first-person guns: they splay off the aim mark, show one
   hand and stretch; on the phone the touch buttons sit on them.
4. Thin the phone's top band: eight HUD groups over the hero in a
   fight, banners on the tracker in about 47 of 471 frames.
5. One beat each for death and level-up: the second death has no
   banner, waking has no word, the level-up ring lights nothing.
6. The cheap-looking items: Fitch blown near white, the shooting
   gallery's flat yellow ducks, white speech bubbles.
7. Steady the first ten seconds: the mesas flip between gold and red
   around loading, and the arrival is a plain walk.
8. Fit the desktop panels to their content and raise the type.

Also named: a townswoman stands on a wagon bed; coyotes are tan on
orange sand on the desktop; damage numbers land on the hero; world
labels overprint; after a purchase the phone's shop button reads
"Not enough money"; off the rim he runs in mid-air.

To run a round: record both devices, then give
`tools/look/critic-play-brief.md` to a fresh agent.

```sh
tools/look/firstplay.sh -l .shots/firstplay-r4-d     # about 7 min
tools/look/firstplay.sh -p -l .shots/firstplay-r4-p  # about 9 min
```

The recording script never rides (the new save has no horse) and
stops short on the side job at a hay wagon.

### 3. Small leftovers from earlier rounds

- Four guard colliders stand where no body belongs and are left
  bare (`docs/look/guards/`).
- A pale disc on a butte in the view from above, a sunlit patch in a
  cast shadow at (93, 286, 43), is unexplained (`docs/LOOK.md`).
- `.hurt-dir` in `src/ui/hud.css` and `hurtFrom` in `src/ui/hud.ts`
  are unused since the threat darts; a red dart still shows for a
  blow from the front.
- The ground material's `silver` variable (`silverV` in
  `src/base/mat.ts`) reaches the light code as zero, so the metal and
  glow it feeds do nothing. The caves lane found its vein light
  failing the same way and moved that into the emissive
  (`docs/look/caves/README.md`).
- The Mother Lode's back door is partly shut by rock in the baked
  cave (`src/world/mines.ts`).

### 4. The proofs

- **The phone at 60 fps.** `npm run budget:check` passes (ceilings:
  314 draws and 1,075,000 triangles on the phone). The nearest to
  them in `docs/look/budget.md` are Widow's Needle at 299 draws and
  Main Street at 296 draws and 1.02M triangles.
  Only a real iPhone settles it.
- **The second score against `docs/REVIEW-R1.md`**, by a reviewer
  who has not seen the work.
- **Jake's sign-off on the board.** Then set the plan's State line.

### 5. The media goes stale with every change to the look

`docs/media` was re-shot on 2026-12-03 at the paused look (136 stills
in three views, 16 clips) and has one 30 s trailer, shot 2026-12-18
(`node tools/media/check.mjs` passes; 133 MB). After more look work,
shoot it again. The stills and clips shoot from the no-reload dev server
in about 40 minutes; the trailer needs a build and `serve.mjs`, then one
command, `shoot.mjs trailer`, as `docs/media/README.md` says.

```sh
node tools/media/shoot.mjs --url http://127.0.0.1:5203 all
```

The loading pictures are the title camera's first frame, with Ada, Sato,
Walt and Pim put in the street:

```sh
node tools/look/title-still.mjs .shots/title d  # best of 8, 1280x800, to public/loading-d.jpg
node tools/look/title-still.mjs .shots/title p  # best of 8, 540x1174, to public/loading-p.jpg
```

### Traps in the look loop

- **`src/base/` is `// @ts-nocheck`.** A missing TSL import or a
  second `const` of one name passes `tsc` and fails in the browser.
  After every edit restart the server, then check the transform:

  ```sh
  (lsof -tiTCP:5203 -sTCP:LISTEN | xargs kill; true); sleep 1
  NOHMR_PORT=5203 nohup npx vite --config tools/vite.nohmr.mjs \
    >/dev/null 2>&1 &
  sleep 5
  curl -s http://127.0.0.1:5203/src/base/mat.ts | grep -c "Transform failed"
  ```

  It must print 0.
- **A runtime error makes a shoot hang with no message.** Kill it and
  read the console: `agent-browser open "<url>?late&peace"`, wait,
  `agent-browser console | grep -i error`.
- **All world scatter draws from one random stream.** Adding or
  removing a random draw in `src/world/` moves everything after it.
  Colour constants are safe. `npx vitest run src/world` guards it.
- **After a change in `src/base/`, shoot the phone too**
  (`--view p`): the phone tier has no ambient occlusion, bloom or
  facet normals, and 12 lamps for the desktop's 48.
- **The look dials are gone.** Every value is a plain number in
  `src/base/`; tune by editing it.
- **The media harness holds the camera itself.** If shots hang only
  on some lenses after a camera change, look at `applyHold` and the
  cast stub in `tools/media/adapter.js` first.
- **A second browser session slows a shoot** enough to time it out.
  Test on a second port (`NOHMR_PORT=5207`) only while nothing is
  being shot.

## Where it stands

- The main quest runs from level 1 to the Silver Queen hand-in at level 20
  with no hard lock (`tools/storyrun.sh -n mq01 mq13 540`). That bot
  teleports between places and cheats most kills once it has found the
  enemies alive: it proves the quest chain, not the fighting.
- `npx tsc --noEmit` is clean, `npx vitest run` passes (1,387), and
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
   with bounds of about 130 m, so little is culled. The remaster trimmed
   the phone tier (Main Street 296 draw calls and 1.02M triangles, from
   844 and 2.0M); the per-lens table is `docs/look/budget.md`.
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
