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

## Open

- A red glow on the courier's back at the satchel strap, in the fixed Main
  Street view and while riding. With People.
- Dynamite lands on its mark now (it bounced 1.2 m past it, and 5 of 47 sticks
  hurt a player who had got clear); on v3/beasts, for the next merge.
- First load: New Game is within its limit. The ride starts at 65.5 s at
  1.6 Mbps; the limit of 60 s for it is not met yet.
- Straight runs on foot are at 32 stops, the limit. Props is moving clutter to
  bring it to 28 or lower; the limit stays 32.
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
