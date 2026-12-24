# V3 build status

**V3.1, 24 December 2026.** Built on `v31/next`, released to `main`. What is
in it: `docs/RELEASE-3.md`. Every goal with its proof, and the known faults:
`docs/v3.1-DONE.md`. What is left and how to go on: `NEXT.md`. V2 stays the
live game until Jake says otherwise. Everything below is V3's own history.

Progress page, with Jake's picks: https://claude.ai/artifact/1rM5uYmi8Zd9AXtA7MAU78
(slug `06e3d281-fd50-4f53-9f8d-bd293a7ace57`).

**The wrap-up Jake chose on 23 December 2026:** V3 is finished on `main` when
nothing is broken, and every point still under 7 is written down for a later
version. V2 stays the live game until Jake has played V3.

| Phase                          | State                        |
|--------------------------------|------------------------------|
| 0 The truth                    | done                         |
| 1 Solid, whole road in grey    | done                         |
| 2 One perfect piece            | done, short of its bar       |
| 3 The zone                     | done, short of its bar       |
| 4 Freeze                       | done, 23 December 2026       |
| 5 Judge, ship, go again        | judged; Jake decides on V2   |

"Short of its bar": the plan wanted 7 on every point and 9 on five. Jake chose
the clock over the bar. What is under 7 is in `judge/twelfth.md`.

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

**Seventh merge** (23 December 2026):

- Your arms, cloth sleeves and a hand that holds the gun; the Navy pair in
  three looks (Train). Painted items in bag, shop, loot and rewards (Screens).
- The Silver Queen's new head and silver ledges, at a sixth of the triangles;
  rattler, scorpion, vulture, cougar, longhorns, new coats (Mare).
- Three bosses warn with the whole body before a hazard (Motion). Raid in
  three waves of four (Beasts).
- The Halt and the Lazy K rebuilt (Town); the ride up the wall as a scene,
  with a lever in the hand (Scenes, Props); eight new plants (Props).
- Ada, Sam, Wen and Amos in their new bodies; the strap's red flash: 0 of 2,000
  frames (People). Underhalt in violet rock; the storm dies over 30 s (World).
- A scene that crashes three times is told in words and the quest goes on
  (Story). What a quest asks for always fits in the bags.
- Camera: whoever you fight never fades; a foe overhead stays in the picture,
  vultures 56 of 56 looks on the simulated phone, 28 before (Solid).
- **The first tap starts the sound** (Sound; on `main` since 3570af68). Before,
  a new game was silent until the second tap. Desktop Chrome only, no iPhone.
- **The land bake is the same for any number of threads** (Review, e69e3d1).
  Every older bake differs from it: bake again after this merge.
- Main Street on the simulated phone: 675,240 triangles, 301 draws, 182 MB.
- Tests. Whole suite on 124bfbea: 1,628 passed, 2 skipped, 1 failed ("on
  foot: eighty start", 32 walks with no way past against a limit of 31). The
  cause was a scattered boulder that the new bake had rolled across the way
  out of the Needles camp. Cured in 90241526 (Town, two spots kept clear; no
  bake). After it: tsc clean, runs, unstuck and camera 26 of 26. Town counted
  30 walks. The whole suite has not been run again since.

**Eighth merge** (23 December 2026):

- **Starting is faster** (Review): the land is laid by a worker, all 24 colour
  shaders are ready before the first frame, and the title page's longest
  freeze went from 847 ms to about 100 ms. Tap to first frame at 4x slower
  CPU, no line limit, single runs: 9.2 and 10.1 s on a calmer Mac, 12.6 and
  16.9 s on a busy one. At 1.6 Mbit/s after 15 s on the title: 30.2 s. The
  five-run median on a quiet Mac is still owed.
- **Amos's last scene** (Scenes, People): table, hat, a shot nobody sees,
  the street, then the duel. His hat now comes off.
- New bodies: Bess, Sato, courier and Wen with hats that come off (People).
- **The hand-drawn map** with pencil places that turn to ink, and a walker
  that followed only the marker to 87 marks in 13 quests, twice (Screens).
- The Silver Queen in cold light, wet and drying; Old Thunder; the town dog;
  the Lazy K's herd (World, Mare).
- Guns that move and throw brass; three gang camps (Train).
- Hits, falls, the gang's cover and reloads, townspeople who run from shots,
  a courier's hat that slips in a roll (Motion).
- Shade under porches is dark: the sky's fill ignored the roofs (World).
- Lifts, station carts, mail cranes and lantern posts; near level of all packs
  a quarter lighter (Props). The Brass Bell, the Lazy K and the slope at the
  Widow's Bend after their paintings (Paint).
- Bullets pass between a fence's rails (Town).
- The lens: a mark at a lip for foes below, and a mouse at rest gets help
  (Solid). Desktop still loses the vultures in 23 of 56 looks.
- **Two side quests nobody could finish** are mended (Story): Old Thunder lay
  on a shelf without a way up, and a splice post stood on a spire. A test now
  asks whether every place a quest sends you to can be reached.
- The worker had lost two meshes, the herd and the slope; the test that
  compares both worlds byte by byte caught it before the merge.
- Whole suite on 6e6ace82, new bake, quiet Mac: 1,792 passed, 2 skipped, none
  failed, in 58 s; type check and build clean. On the way seven were red: Old
  Thunder had no height after his move, two tests were behind the game, the
  drifter stopped 0.3 m from a guard he could not feel (cured in stride.ts), and
  the walking tests left their runners standing in each other's way.
- A new game's first second showed the inside of a coat at 30 frames a second:
  the lens now goes along with the cars (bbde275b).
- Start, for the ninth (v3/fixes 538d90b5; simulated phone, processor 4x slower,
  median of five): 4.5 s from the choice without a line limit, worker threads
  not slowed, so a best case; 24.8 s at 1.6 Mbit/s after 15 s on the title.
  Not to be compared with the older 16.0 s: another build, on a busy Mac. The
  61.6 s and 69.8 s figures came from a server that sent code unpacked, which
  no real host does. A quick tap on a slow line is not measured yet (Judge).

**Ninth merge** (23 December 2026): eleven lanes. No new bake: the eighth's
land holds.

- Start: the first download is 1.6 MB lighter, the train slows until there is
  ground ahead, and a builder that adds a mesh to the worker's group fails
  loudly (Review).
- Eight new scenes: the Deacon, Bess, Hobb, the wall with scales, Crowe, She
  wakes, She rises, She falls. The mine drains when the wheel is fitted, not
  after the tags are picked up.
- First picture of a new game: the drifter from close behind. The arrival by
  lift goes on up over the crest to the town.
- Main Street: ground with ruts and plum shade, treads at the porches, shutters
  that can close, roofs as solid as they are drawn. Candlewick after its
  painting. The mission, its graves, the saloon in walnut, Perdition's pier and
  street, the livery, the mine's timber sets, twenty prints.
- The mine stair has solid rails: 216 runs at its sides, no fall.
- The duel: Jim stands on both feet, and the man who is hit is the man who
  stood there.
- The character page: rider and mare turn while things are tried on. The desktop
  bar hides when nothing needs it.
- All packs together: 2.69 MB of the 3 MB allowed.
- Not in it: Beasts' new fights and Mare's Queen, the nine Tin Hand, Jim's new
  body, drifters two and three, the voices recorded today.
- Whole suite on 81aab260, busy Mac: 1,945 passed, 2 skipped, none failed. After
  it one change, quest 2's rim scene: 169 story tests, type check and build
  clean; the whole suite was not run again.
- Found on the way and mended: on the phone things close by in town kept their
  far shapes, for the store was full of far ones (1b839a8b: the shortening of
  reach went from 0.14 to 1.0 at five places); a boulder with a flat lid
  (10e2fb96); a loot stack in the gate at the Widow's Bend (1b615ad2); Amos's
  talk at the rim that began in Hester's garden (Judge).
- Known and not mended: on a desktop the mouse no longer turns the view after a
  talk until one clicks; the siege of the Lazy K is no siege; a foe that breaks
  off cannot be hurt; Bess strikes unseen in her own entrance (mended in the
  tenth).

**Tenth merge** (23 December 2026): fifteen lanes. No new bake.

- After the ninth, on main by itself (e20ed7cb): a quest's card never lists a
  step not reached. Quest 4's offer said who dies in it.
- The other two drifters, the spike driver and the surveyor, in bodies of their
  own. A new game asks for 503 to 554 kB of body before its first picture.
- Start: the packs' first part is 536 kB smaller. The sound device opens at the
  title, not at the first tap (57 to 0.3 ms in the tap, quiet Mac, 4x slower,
  simulated; the 694 ms measured before was mostly this Mac's load).
- Voices of quests 1 to 4 and the raid: 112 files, none at the start. Sounds of
  the eight scenes: 47 cues, none missing or late. Measured, not heard.
- Scenes: the river, the bell, the empty chain, Daylight; live lamps on the
  phone; the Deacon's hands; Wen seen between the bars.
- Movement: riders come off the saddle, landing from a roof on the run, getting
  up, walks with the coat, shutters that close when shots fall.
- Rules: a foe that breaks off can be hurt; a camp a quest counted stays dead;
  nobody starts a fight with a player who is talking; a boss waits for the end
  of his entrance. The raid on the town, the duel's words.
- The mouse turns the view again after a talk. Climb up has its own picture. A
  person one faces wins over a cart (263 of 263 talks). Loading is a ticket.
- Places: silver in the Mother Lode, three gang camps, Brasscap Halt, ruts and
  puddle, clumps of plants, plum shade at the canyon, more light in the saloon.
- The saloon's dearest view: 695,759 to 549,550 triangles, same picture.
- Guards that lean have one hull; the lens on the back stair; nobody fades but
  who stands between lens and drifter.
- All packs together: 2.88 MB of the 3 MB allowed.
- Not in it: Beasts' new boss fights and Mare's Queen, the nine Tin Hand, Jim's
  new body, worn gear, the siege of the Lazy K, the end of the chase, Town's new
  places, the eight rockfalls, the mines hidden behind rock, the bake that drops
  loose rock.
- Whole suite: 2,111 passed, 2 skipped, 1 failed: it asked for the word IMMUNE,
  taken away on purpose. Now it asks that iron rings, and it passed with the
  other 6 of its file; the whole suite was not run again after that. Type check
  and build are clean. Daylight: 10 plays of 10 end where they should. Five
  places looked at on the simulated phone; dearest view, Main Street, 694,142
  triangles.

**After the tenth**, on main by itself (23 December 2026): quest 2 could hang at
the rim. Amos took no step while more than 100 m from the player, so after a
reload there, or a trip there by the map, he never came. It was on main since
the ninth. 5 cases tested, 209 story and quest tests passed; the whole suite was
not run for it.

**Eleventh merge** (23 December 2026): sixteen lanes, a new bake (05:23).

- Fights: the bosses' new moves and lengths; Bess on her tender (205 s in one
  bot run), Old Thunder one creature that slams, the Queen fought from the train
  on the river. At most four foes at once on the first roads. Foes come out from
  under a stair; a surfaced wyrm lies still. The siege of the Lazy K, and the
  end of the chase.
- Falls: nobody runs off a rim beside the ten travel posts any more (720 runs,
  every fifth degree). One 8 m gap by Boot Hill let him over in that fan; it was
  shut after it. A fall that would kill sets him back in from the edge, a
  quarter of his health gone.
- Places: Cistern, Underhalt, the Pump House, the Hanging Houses, Perdition, the
  ranches, the mission's well-head and garth; the Halt's block signals; eight
  rockfalls of real rubble; a plain rock wall has storeys and blocks.
- Bake: loose rock in the air is dropped. One flake past the south rim still
  hangs; its cause is found and mended for the twelfth (843c4c1b), because it
  needs a new bake. World's test for hanging rock is not in the eleventh: it
  went out with the first try at that flake, and is in the twelfth.
- People: nineteen townsfolk at work, nobody's hand in a face, Jim's body,
  Agnes, Wicks and the stranger. Old bodies still: the Deacon, Ma Hobb and
  others; Heroes and People have them.
- Camera: under a porch the lens stays under the roof; what he stands on is
  never faded; hands and boots hold the moving ladder.
- Scenes: seven filmed again (Deacon, Hobb, Bess, the knock, the scales, She
  rises, She falls), the count of the dead, the lift. The hand's face was white
  from the brakeman's lantern, not from the sun.
- Voices: every line of the scenes, fetched before it is wanted; nothing lies
  over a voice. Quests 5 to 13 have no voices in their talks yet.
- Screens: the choice of drifter in three looks (cabinet cards by default,
  `?title&cards=tintype|cameo`), the way to the lift. A newcomer (agents only)
  was at the lift's lever after 3:28; it was 5:44.
- Packs together 2.23 MB of the 3 MB allowed, every byte the same unpacked.
- Whole suite, the long walks on the land included: 2,419 passed, 2 skipped,
  none failed. Type check and build are clean. Two floors in the test of runs
  were lowered on purpose (2,000 to 1,950 and 2,500 to 2,440 m): they counted
  metres of people flying off a rim, and nobody does that now.
- Start (Review; simulated, page and workers 4x slower, one core of this Mac
  busy with music, middle of three): 8.4 s from the choice on a fast line, 8.9 s
  from opening; 39.5 s from opening at 1.6 Mbit/s; 7.59 MB. The ninth's 7.5 s
  was held differently: with the same hold the ninth, eleventh and twelfth come
  to 7.5, 7.4 and 7.4 s, computed and not run again. No gain on a fast line.
- Known: the Queen's spit and breath look poor, Old Thunder's trunk hides the
  drifter in part of his slam, the plain by the west canyon lets one see through
  it. All three are being mended for the twelfth.

**Twelfth merge** (23 December 2026): a new bake (10:43), Jake's four picks.

- Jake's picks: rich bands in the rock, "Iron" as the main theme, walnut and old
  brass guns, Fish Audio voices with a credit on screen.
- People: the three drifters and the named people have new bodies and faces, all
  but Old Jubal. He, the coach's passengers and most street walkers are still the
  old faceted ones.
- Land: far mesas in the same bands, five grounds of their own (Stage Road,
  Boot Hill, the Needles, the Lazy K, the Sorrow's banks), every known gap in the
  rims shut, no loose rock in the air, light in the tunnels by Underhalt.
- Fights: the Deacon goes down the well with the bell and is followed there;
  Crowe and the Queen have one more phase each. By the figures both last 3 to 4
  minutes for a person. Nobody has played them at that length yet.
- Story: 49 people board the train at Underhalt; nothing can break into the
  finale; Crowe stays dead.
- Screen: overlaps on the HUD gone, soft gun smoke and dust, a blow's mark on the
  ground without hard edges, a black hat stays black against the sun.
- The well's bell was pulling every land builder into the running game. The
  build refuses that now, and passes.
- Whole suite: 2,666 passed, 2 skipped, none failed. Type check and build are
  clean. The floor for the mare's runs went from 2,440 to 2,420 m: of her 80
  runs three changed, and one of those no longer ends 27 m down.

**V3 finished on `main`** (23 December 2026), as agreed with Jake: nothing known
is left that stops a player, and what is still weak is written down here. V2
stays the live game until Jake has played V3.

What the last merge holds, over the twelfth:

- A way out of the Sorrow. On foot one ran along its bottom, four metres under;
  now it bears a wader at the chest and slows them, and the lens stays over the
  water. For 200 m either side of Rosa's nobody could climb out: fourteen
  ladders, each with a lantern at its head.
- Dead ends found by playing, all mended: the rustlers and Amos in quest 2, the
  riders in quest 7, the way back aboard in quests 8 and 13, a death in the
  Queen's hunt, the shut gate at the powder hoist in quest 9, and five wyrms in
  the mines that slept on in a sloping floor, where nothing could reach them
  (quests 11 and 12).
- Fights: the four below were each beaten by a bot at a person's pace, at the
  level of their quest. Crowe, the Queen and the Deacon have music of their own.
  A death at Crowe wakes one on the ledge.
- Voices: every line of the main story, the shouts and the side quests.
- Land: slopes read as rubble, tunnels can be read on a phone, sand has ripples
  and not height lines, no traveller rides up a Needle.
- `/chapters/index.html` opens the story at seventeen places. For looking, with
  a save made for it; it takes the place of the save in that browser.

| Boss         | Level | Time      | Tonics | Deaths |
|--------------|------:|-----------|-------:|-------:|
| The Deacon   |     7 | 80 + 47 s |      1 |      0 |
| Ma Hobb      |    12 | 125 s     |      3 |      0 |
| Crowe        |    16 | 182 s     |      5 |      0 |
| Silver Queen |    18 | 211 s     |      2 |      0 |

The Deacon's are two runs at a little more health than he has now; by the
figures he lasts 119 s.

What bots played on 23 December, each quest from its own chapter's save except
where it says otherwise. Nobody, bot or person, has gone from 1 to 13 in one
run, and builds changed through the day.

| Quest | Result                              | Time    | Deaths |
|-------|-------------------------------------|---------|-------:|
| 1–6   | done, one run from an empty save    | 2,314 s |      1 |
| 7     | done, helped over the river         | 826 s   |      0 |
| 8     | done                                | 466 s   |      0 |
| 9     | steps done, hand-in not seen        | 839 s   |      0 |
| 10    | done                                | 249 s   |      0 |
| 11    | done                                | 699 s   |      0 |
| 12    | done, in two parts on two builds    | 1,180 s |      0 |
| 13    | done, one of the deaths on purpose  | 762 s   |      4 |

The help in quest 7 was for the bot: its map was older than the ladders.

**Checks on the last code, 61fda076:** 2,718 tests passed, 2 skipped, none
failed; the types are clean, the production build is made, the land is up to
date with its sources. On the simulated phone Main Street, the Halt, the Needles
and the Sorrow draw 260,000 to 374,000 triangles; the ceiling is 700,000.

**The Judge's 56 marks:** 7 rows at 6, 33 at 7, 12 at 8, 4 without a mark, none
at 9. Under 7: P7 really done, P3 every square metre, P2 no slop, G2 detail,
M11 world and return, W9 density and flow, M10 audio. The marks were made before
the last mends.

**After the finish, 23 December 2026.** Jake opened `npm run dev` and it was
black. Then everything was gone through again: a new game, all 17 chapters and
all 56 places on desktop and on the simulated phone, and every menu and shop.
No errors. What was found and mended:

- `npm run dev` had two copies of `three` and drew nothing. The build was fine.
- In a small room with a wall at his back, the camera was outside and the hole
  in the wall did not reach him, so nobody was in the picture.
- Ma Hobb and Old Thunder stood again, in full health, for whoever loaded a
  save between the fight and the hand-in.
- Wen stayed in her cage until the hand-in, while Rosa told how she had left.

What is left, and where to start, is in `NEXT.md`.

**For a later version.** The rows under 7 are in `judge/twelfth.md`. Besides:

- Nobody has listened to a voice or a piece of music; levels and words were
  measured.
- Everybody speaks through Fish Audio now. Much small talk and most of the lines
  in the houses are still only words on the screen (`sound.md`).
- No real iPhone. Everything "on the phone" is simulated. Safari in the iOS
  simulator has no WebGPU and runs the WebGL2 fallback, so only a real iPhone
  can give a true frame rate.
- `unstuck.world.test.ts`, "every cage, at every stop", failed once on a busy
  machine on an older build and never since. Cause not found.
- First download about 5.6 MB; the aim was 4. Memory on desktop is 64 MB over
  the plan.
- Old faceted bodies still: Old Jubal, the coach's passengers, most street
  walkers. Hair through collars on some of the new ones (`people.md`).
- Not played: Old Thunder at his present health, a jump off the train in quest
  13. A silverback that comes up in a shaft may poke through its roof.
- In quest 8, whoever falls off the train waits up to 74 s for it at the Halt.
- Mended (7453db48) and seen in the picture on 24 December: one could stand up
  to 2 m beside a car, in the air, while the train curves. The boots stand on
  the drawn roof and are held at its edge: boxcar, coach, flat car and caboose
  looked at, all eight cars tested on both sides. The earlier mend's test
  measured from the solid car and never looked at the drawn roof.
- Mended with it: off a crate on a flat car one hung half a metre over the deck.
  Left: at a crate that stands by the very edge one hangs on its lip, some 10 cm
  past the deck and up to half a metre over it.
- Nothing in the shops ever has to be bought, and money piles up later on.
- Main Street looks the same at level 2 and at level 20; one cleared camp has
  visibly changed hands.
- A ditch under the Halt's side track near (267, 218), an orange drop in the
  camp near (262, 262), smooth slopes at Hobb's still and at the buttes' feet.
- The roof on the way to the Mother Lode and the drain's right wall are dark.
- Quest 13's fight begins with a passenger's head by the gun. The Queen has not
  been fought with her new music playing.
- Crowe takes 210 s at level 16 and 142 s at level 20 to the browser's plain
  bot (one run each; it was 182 s and 52 s). The plan wants 3 to 4 minutes.
- Lines 28.01 and 33.20 may be mispronounced.
- The camps' paths look like a cloth laid on the ground; one stone of the draw
  road stands over the slope; the Cistern's bell is not solid and its well neck
  is bare; the running landing slips 9 cm.
- The mare still stops on some headings (14 of 240 runs).
- Silver armour glows white at Underhalt. Amos's face burns out by the porch
  lamp in his last scene, on desktop.
- Line 51.02 is no longer said, 51.12 is said twice.
- People on the loading pictures fade at the edges.

## Open

Everything open is in "For a later version" above, and in `judge/twelfth.md`.

## Waiting

- `tmp/wt/integrate` (branch `v3/integrate`, port 5300) is where merges are
  tested before they reach `main`.
