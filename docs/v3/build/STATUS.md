# V3 build status

Progress page, with Jake's choices: https://claude.ai/artifact/84vJYeJ3W6k4KZbUTDSXcw
(slug `393c0cff-2e07-4f28-9c02-1c2edd800504`). Jake's picks are in its `picks`
collection: read them before each merge. Update `lanes`, `phases`, `wall`,
`choices` and `log` there with `db_write`.

| Phase                          | State       |
|--------------------------------|-------------|
| 0 The truth                    | started     |
| 1 Solid, whole road in grey    | started     |
| 2 One perfect piece            | not started |
| 3 The zone                     | not started |
| 4 Freeze                       | not started |
| 5 Judge, ship, go again        | not started |

**Ten lanes since the evening of 22 December 2026**: Town, Props, Scenes, Sound
and Judge joined the five of wave 1. Codex Astra runs Motion, Mare, Screens,
Fixes, Train and the paintings beside them (see `LANES.md`).

**Wave 1**, started 22 December 2026. Worktrees in `tmp/wt/<lane>`, branches
`v3/<lane>`: Solid, World, People, Beasts, Story. World's three.js upgrade
merges first, alone.

## Merged to main

- three.js 0.188 (World).
- Fair fights, honest skill cards, hit reactions, parry, perfect dodge
  (Beasts, first part).
- Walking that slides, rounds and vaults, proved by 80 runs; Talk beats Mount
  (Solid, first part).
- Hand-keyed gun draw, barrels on the mark, reload round by round (Beasts).
- One camera director with ranks (Solid); the body's own gun draw (Beasts).
- The Count, all 13 quests in data, with the playable roof opening, three
  drifters, scene director, voice auditions and a safe Long Drop (Story). A
  bot with only player controls went from an empty save to quest 1 done in
  133 s with no deaths, on desktop; Story did it on a simulated iPhone too.
  Quests 2 to 13 are not yet proved end to end.
- Camera sight lines fixed (Solid).
- The carved rock with bounced light, and hidden-rock culling (World). Main
  Street on the simulated phone: 626,943 triangles, 269 draws, measured in the
  combined build; ceiling 1,039,000.
- People build tools and the `?people=` page (People). No new person is in the
  game itself yet.
- Talks, views, rides, ladders, the train, duels and aim all ask the one
  camera director (Solid).
- The mare runs along walls: 0 of 80 straight runs snag, 6 of 160 on other
  headings, limit now 8. Whistle to saddle in under four seconds from 30 m
  (Beasts).
- Gold and violet walls, a horizon of real mesas, long shadows for people,
  hoof prints, the ranch track, a bridge that reads (World). Main Street on
  the simulated phone: 655,392 triangles, 277 draws.
- The phone screen: four buttons, seven with guns, a row for each kind of
  message; hud-2 and hud-3 behind `?hud=` (Solid). Less garbage per step.
- The V3 courier in the player's place behind `?courier`, and Ada's second
  round (People).
- The bot plays the bottle shoot and has finished quest 2 (Story).
- The Silver Queen's new body in her fight, with the tunnel bite (Beasts).
- The courier with braid, bag and one-piece coat, still behind `?courier`;
  Ada's second round, behind `?people=` (People).
- Weapons go away in talks and scenes; a voice channel and one-line voice
  switch, no recordings in yet (Story).
- Shadow maps in half the memory (World); shared body shaders (Solid).
- **The courier is the first drifter's body**; `?oldbody` gives V2's (People).
- The porch bay on every Main Street building (Town).
- The crack at (342, 112) closed, and the bake closes others like it; quieter
  hoof prints; a pole that wedged horses moved (World).
- The Queen stays in the tunnel to the last and has half as much health again
  (Beasts). Her new length is not yet reported.
- MiniMax-Music3 and MOSS-SoundEffect licences read: both free to use here,
  with a credit (Sound).
- Main Street on the simulated phone: 680,093 triangles, 282 draws, 193 MB as
  the renderer counts it.
- Whoever is up against the lens fades, talks stand side by side, a set
  piece's order takes the job slot, `?aim=third` with both guns (Solid).
- Windows, doors, cornices and false fronts with real depth (Town).
- People at a tenth of the memory: hero 1.8 MB, five named 8 MB, added up
  from measured parts on a simulated phone (People).
- Quests 6 to 13 numbered, timed and paid (Story). First pass of the opening's
  re-staging and the film tool (Scenes). The Judge's test tools.
- Main Street on the simulated phone: 688,261 triangles, 285 draws, 184 MB as
  the renderer counts it.
- The bot went from an empty save into quest 2 with no deaths on a built copy.
- 1,021 tests pass, 2 skipped. `npm test` allows 60 s a test, because ten
  lanes make the machine slow.

**Third merge of 22 December, evening**

- Every blow from every foe gives a full second's warning, with no credit for
  flight; vultures come down to 3.4 m in a fight; an immune foe cannot be cut
  and every kill pays once; Dodge never jumps on a moving train; Sato hauls a
  fallen player back aboard (Beasts).
- A train, a canyon that answers, ground under the boots and hooves, one wind
  in the storm (Sound). Measured only, never heard by a person.
- Boots hold the ground through turns and braking; four street walks (Motion).
- Crates, a rail, a trough and the open wagon are made models, through a new
  importer (Props).
- No sign is wider than its board, and a test checks each one (Town).
- Laid haze with the mesas' shadow in it, a storm with depth, softer shade on
  people, wires clear of the roofs (World).
- A lost graphics device saves, says so, and comes back to the same spot
  (Solid). The Judge's evidence for its first findings.
- Main Street on the simulated phone: 664,134 triangles, 282 draws, 187 MB as
  the renderer counts it.
- All 1,098 tests: 1,096 pass, 2 skipped, and the build works. Two files, the
  fair fights and the camera, ran again alone after their time limits were
  mended; the code was the same. `npm test` allows 300 s a test, 900 s to set up.

## Open

- `unstuck.world.test.ts`, "every cage, at every stop", failed once in a full
  run on a busy machine, then passed in two full runs and three alone. Cause
  not found. Solid owns it.


- The Queen may die too fast: a touch bot took 56% of her health in 40 s, and
  the plan asks for 2 to 4 minutes. Beasts is timing every boss.
- **Foes that die stay in memory**, found by the Judge on 9f7101b. Measured on
  a simulated phone over two tours of seven camps, letting go at once ends at
  276.7 MiB with 238 loose objects, a 25 s sweep at 278.0 with 509, both
  together at 275.7 with 216. Letting go at once stays (branch v3/fixes); the
  sweep, which is in this merge, becomes a warning in development only.

## Waiting

- **Voices.** Fish Audio Drama 3 is allowed for a free game with a credit, but
  only Jake can say whether the game serves a business
  (`docs/v3/build/licences.md`). Asked on the page. Until then both sets are
  recorded and only VoxCPM2's may ship.

- `tmp/wt/integrate` (branch `v3/integrate`, port 5300) is where merges are
  tested before they reach `main`.
