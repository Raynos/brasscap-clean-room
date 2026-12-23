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

**Fourth merge of 22 December, night**

- Beaten foes leave memory at once, and a check warns in development if any are
  kept (Fixes). The Judge measured three tours on a simulated phone without
  growth, on the merge before this one.
- All 16 faults of the first code review, and the two serious ones of the
  second: a quest that could lock with full bags, and one-off prizes that could
  vanish (Fixes). The save fault is also in the live V2.
- The dead end in quest 1, the lift's mark, the script edit; every step of all
  13 quests can be reached on foot, by ladder, lift or wire (Story). The bot
  has not yet played all 13 from an empty save.
- The Queen's bite staged afresh; her last blow holds until The Count (Beasts).
- Five rooms lit like the paintings (Town). Crates, sacks and shop pieces, with
  no pocket that stops a runner (Props).
- The mare's new body, four gaits and a rider who sits, rises and leans (Mare).
- The coach, freight cars, engine, cab and station pieces (Train). Carts and
  signals beside the track are not solid yet.
- Ten jobs in town, falls and straighter knees (Motion).
- Shop, bags, skills, job board, talk window, rider page and the pocketbook
  menus (Screens). The last step, loading and death pages, is in part.
- Amos in the game (People).
- Main Street on the simulated phone: 676,527 triangles, 290 draws, 179 MB as
  the renderer counts it. Desktop: 1,058,249 and 379.
- Full run of 1,239 tests: 1,230 passed, 2 skipped, 7 failed in three files.
  Six had a stand-in save with no quests, one had a groom's brush 4 mm off the
  new mare. After the repair those three files passed, 49 of 49; the whole
  suite was not run again. The build works.

**Fifth merge of 22 December, night**

- **A fast start.** The page opens on a tiny title (120 KB): New Game can be
  tapped after 0.45 s at 1.6 Mbps. The ride starts at 65.5 s with 8.3 MB, and
  the rest of the land arrives while still aboard. Before: 113.6 s and 21.3 MB
  only to reach New Game. Simulated phone (Fixes, with the title by Scenes).
- The five smaller faults of the second review (Screens).
- The mail sack that hid Kenji Sato's face is moved, and a test checks everyone
  posted on both platforms (Train).
- Carts and signals beside the track are solid; axles turn, cars lean, brakes
  spark; bullets splinter wood, chip rock and splash water (Train).
- The mare stands, grazes and is mounted from both sides; the rider keeps both
  hands on the reins (Mare).
- Nine ways to sit in the coach, hands and looks in talks (Motion).
- Lamps and signs (Props). First theme, and its credit (Sound).
- Cars are solid to the lens; whoever the player fights never fades; a rail at
  the 73 m edge of Perdition; the player stands still in a first view (Solid).
- Main Street on the simulated phone: 679,284 triangles, 286 draws, 178 MB as
  the renderer counts it. Desktop: 1,056,668 and 376.
- Tests: 1,308 in the full run, 1,304 passed, 2 skipped, 2 failed: the coat
  through the coach bench, and the groom's brush on a shifting horse. Both were
  mended after that run (Motion), with a third that passed or failed by chance
  (the coat in a throw: 6 mm to spare now, on fixed seeds). All 152 body tests
  then passed. The whole suite was not run again. Types and build are clean.
- Known in this merge: running down from the coach roof to the flat car in the
  opening is caught as a fall, 0 of 7 across (Story is on it); the edge light
  whitens cloth and uses the sun indoors (World is on it).

**Sixth merge of 22 December, night**

- **The new opening**: the cord, Bess, the fall, the bank and the lift, staged
  and cut; 35 of 35 watched or skipped runs end right on the simulated phone.
  From the coach roof the flat car can be reached, tested with a real body at
  every gap from seven places (Scenes, Story).
- No car between lens and drifter at the Halt: 0 frames in four headings, with
  a train passing (Solid).
- The Queen's bite and the brass plates; dynamite lands on its mark; no foe
  strikes from outside the picture unannounced (Beasts).
- Coyote, canyon wyrm and deep crawler, each with its rare form (Mare).
- Ten people at work in five rooms (Motion, Town). Twelve bare sign backs
  closed; a test looks behind every board (Town).
- Six railway sites can be freed, twenty guards stay dead after a reload, and
  what never comes back pays into the bag (Screens, Fixes).
- Effects: guns, blades, dynamite, dust, steam; a near blast went from 59
  layers to 8 (Train). Desert plants in place of block trees (Props).
- The ride starts at 59.2 s and 8.4 MB at 1.6 Mbps with the CPU at full speed
  (Fixes). With the CPU 4x slower, which is nearer to a phone, the fifth merge
  took about 80 s, and 19 s with no limit on the line (Review; the Judge's own
  numbers had an idle browser beside them and are being taken again). Aim: under 12 s.
- Main Street on the simulated phone: 690,085 triangles, 299 draws, 180 MB as
  the renderer counts it. Desktop: 1,052,110 and 391.
- **Two faults that could cost a save, both on `main` until now**: one held
  Enter on the title went through the warning and wiped a level 6 save; and the
  warning itself was invisible and could not be pressed. Now a fresh press is
  needed after the warning has stood 0.4 s (Review; checked by the lead on the
  simulated phone).
- **Beams up to 163 m long across the town**, in the path of quests 1 and 2,
  because two placed pieces got the same corners (found by the Judge). Mended,
  with a test that was red before.
- By a rock the lens no longer looks down into it (Solid); at the Halt, 7 of 7
  runs with a train passing are clean on the simulated phone.
- The first full run had 5 failures of 1,408. All are mended: plant roots, hay
  bales in a lane, the lens at Rosa's camp, and two tests that lagged behind.
  The second full run, on 5f15478: 163 files, 1,409 passed, 2 skipped, none
  failed; the build is clean.

## Open

- **A new game is silent until the second tap**: the title comes up before any
  sound code listens. On `main` since the fifth merge. Sound is on it.
- The land bake depended on the order of its workers (cracks up to 1.5 m). Mended
  on v3/fixes e69e3d1, for the seventh merge.
- The edge light whitens cloth and takes the sun indoors. World, with measured
  target colours.
- A red flash on the courier's satchel strap, 11 frames of 1,000. Cured on
  v3/people (0 of 2,000), for the seventh merge. Riding is not tested yet.
- The opening's dust storm blows until the first ride up, also under rock, and
  turns the Halt and Underhalt brown. With World.
- The simulated phone's browser died twice near Underhalt: not the game but the
  browser tool, which shuts down after two minutes without its own commands. 25
  rounds there in 7 minutes held, memory flat at 185 to 193 MB (World). This
  does not show what a real phone does when memory runs short.
- Straight runs on foot: 31 stops by Props' count. The limit here is 32; it
  goes to 31 in the seventh merge.
- Safari in the iOS simulator gives no WebGPU, so it runs the WebGL2 fallback.
  Only a real iPhone can give a WebGPU number.

- `unstuck.world.test.ts`, "every cage, at every stop", failed once in a full
  run on a busy machine, then passed in two full runs and three alone. Cause
  not found. Solid owns it.


- The Queen may die too fast: a touch bot took 56% of her health in 40 s, and
  the plan asks for 2 to 4 minutes. Beasts is timing every boss.

## Waiting

- **Voices.** Fish Audio Drama 3 is allowed for a free game with a credit, but
  only Jake can say whether the game serves a business
  (`docs/v3/build/licences.md`). Asked on the page. Until then both sets are
  recorded and only VoxCPM2's may ship.

- `tmp/wt/integrate` (branch `v3/integrate`, port 5300) is where merges are
  tested before they reach `main`.
