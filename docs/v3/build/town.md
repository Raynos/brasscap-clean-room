# Town: the buildings
## What works
- **Main Street.** Porches with real posts, beams, rafters and boards.
  Fronts with set-back doors and windows, casings, cornices and louvred
  shutters. Rooms behind the glass, and eight you walk into.
- **The guns' shutters** open and shut for the scenes:
  `world.dresser.hinges.close('guns-shutters', 0..1)`.
- **Homesteads and ranches.** The Lazy K, Pruitt and Hollis stand on one
  house kit: log or lapped walls, shaken roofs, stone chimneys, barns.
- **Candlewick, Underhalt, the Pump House.** Shanties and a timber staging;
  a framed platform with a telegraph office; one beam engine with its boiler.
- **The Hanging Houses.** Mud walls with depth, a round tower, hung decks.
- **Perdition.** Lapped walls with boards gone, shingle roofs in holes. No
  gap looks open that a body cannot pass.
- **The mission's well, both ends.** A rubble well-head under a timber frame
  in the cloister, a dressed ring over the Cistern, one shaft between them
  with the sky at its head. Both ends break:
  `setWellBroken(world.dresser.hinges, true)`. The garth has its tree,
  graves and beds. Church and tower are another lane's.
- **Rims.** Rope, rocks and fence where a runner went over unwarned
  (`rails-hand.ts`, `rails.world.test.ts`), and rails on the gallows. One
  can still jump them all. The draw road's rocks lean with the bank.
- **Rooms with things in use.** Telegraph office, sheriff's cell, company
  store, lamp room, bunkhouses, chapel, gunsmith and mercantile: beds slept
  in, coats and hats, prices on strings. The orchard bears apples; the
  Pruitt root cellar lies under cut sods.
- **The stair to the Mission Gate** has a rail on every open side. A test
  walks a body down and up it (`gatestair.world.test.ts`).
- **Roofs** are solid where they are drawn (0.15 m), with no way up by
  jumping (`roofs.world.test.ts`).

- What moves in the town's cells (hinges.ts, retire.ts) rewrites its own
  corners in one list that the blocks share. Where they begin is
  `firstCorner(geometry)` (blocks.ts), never the index at `drawRange.start`:
  that range is moved at every look. Read from it, the Cistern's bell was
  written past the end of the list and the picture stood still for good.
- A list that cannot be sent to the card is named on the console and counted
  in `renderer.unsent.times` (render/lean.ts); the picture goes on.

## Rooms off Main Street (v3.1)
- Five were always open: the Brass Bell, the sheriff, Fitch's, Quint's and the
  telegraph (places/rooms.ts). Three were held for debt: Mesa House, the bank
  and the Assay Office (places/held-rooms.ts, held-looks.ts).
- A held house has one room mesh for each of the town's four stages. Its front
  is nailed up at stage 1 (the bank's at 2 too); its back door never is.
- The five old rooms have a thin layer for each stage (places/old-rooms.ts),
  without solids.
- `WHOLE` in data/town-stages.ts says which of them are open. A house left out
  is a solid front again.
- Who is there, what is sold and what is found: extras/rooms.ts, data/doors.ts,
  story/door-talk.ts (script 95 to 98). Each place is a `mark` its builder sets.
- Anything new that is solid in a room: run held-rooms.world.test.ts. It looks
  for places a loaded save could be shut in, and has found three.

## The town grows with the story (v3.1)
- Four stages, from the quests alone, so any save shows its own: 1 Held, 2 The
  bell is down (quest 5 done), 3 The line is ours (8), 4 They come home (13).
  `stageOf` and `STANDS` are in game/data/town-stages.ts; game/town-stage.ts
  changes them. The Hanging Houses and the Mission have only held and won.
- Still pieces: `d.staged(key, build)` in the builders. They join the blocks. A
  fire inside is lit and put out with its stage. The change waits until nobody
  is looking; for the Houses and the Mission the eye must be turned away too.
- People: `PARTS` in game/data/town-people.ts. At most 30 to a place at stage 4.
  They stand clear of all that is solid: town-stages.world.test.ts.
- The Houses' gang come back until the story sends them away, so what they
  carry lies where they fall (game/payout.ts). They are not one-time foes.
- **The first sight**, from the head of the lift (story/sets/street.ts). The
  picture is narrow and three things hide others in it: Amos in the middle, the
  trunks by the wagon, whoever stands within 7 m of the lens. On the phone the
  Company's board and the quarrel are outside it. While it lasts
  `town.keepOff` holds two spots, the drifter's and the lens's: a passer-by
  whose way comes within 6.5 m of either stays in.

| First sight, draws        | With | Without |
|---------------------------|-----:|--------:|
| Desktop, median           |  197 |     185 |
| Desktop, 95th percentile  |  271 |     253 |
| Phone, median             |   95 |      92 |
| Phone, 95th percentile    |  120 |     112 |

With and without its five new people, 96 frames of each, in turn. The trunks
are in both. Short counts one after the other said 30 to 40 more: wrong.

### For release 4
- The sixteen named and the rest of the 48 the train brings home: the ending
  lane places them. By its count the street has 28 of its 30; the Halt has room.
- Nobody has yet measured the Halt on the phone with more people than now.
- Not seen in play, only in tests: the moment the Houses change over.
- Not listened to: the Mission's small bell (`gate_bell`).
- Lines 101.13 and 101.14: ask the sound lane whether they are recorded.

## Measured
Phone figures are simulated (402 x 874 at 3x, `?tier=phone`). Main Street's
goal is 700,000 triangles. The draw road's rocks came later: not measured.

| Lens, simulated phone | Triangles before | After | Draws |
|---|---:|---:|---:|
| Main Street, steps 1 to 3 | 687,235 | 694,670 | 298, 287 |
| Main Street, 23 Dec 11:35 | | 616,203 | 280 |
| Candlewick | 207,898 | 204,668 | 129, 114 |
| Pump House | 125,791 | 143,774 | 107 |
| Underhalt, east | 298,542 | 300,746 | same |
| Cistern | 345,410 | 358,936 | 172 |
| Mission, cloister | not taken | 274,542 | 124 |
| Hanging Houses, street | 299,660 | 345,320 | 152 |
| Perdition, the post | 324,170 | 392,670 | 143 |
| Perdition, the hotel | 520,566 | 569,514 | same |

## Still wrong
- Nothing is solid on the bell that falls into the Cistern.
- The mare still stops on two headings out of all: at the Needles (7
  degrees) and inside the Lazy K's smithy (142). The limit is two.
- The Draw's edge by (100, 174) has one short guard; nobody ran over it.
- The camps' trodden paths still lie on the cracked mud like a cloth: the
  colour fits now, but they hide the cracks under them.
- Draw road, by (55, 60): one guard rock hangs partly over the slope.
- Never looked at in a picture: the last hand-set guards at Boot Hill, the
  Draw, the Needles, Perdition and its gallows (8a0082dd, 8504e3e5, 959c4a0b,
  10a68e1d, 62759275); Candlewick's shoring (15fcdc24); the railway points on
  the simulated phone (on the desktop they were seen and good).
- The red wall of the Last Drop shows little grain from 2 m. The store's
  dress form is faceted, Rosa's rope coils look like single hoops from the
  front, the gunsmith's side wall is dark, the cloister's drums are plain.
- Each step on Main Street rises 11 cm, not 16: the walk is 34 cm up.
- Left whole to a bullet: the saloon's inside balustrade, the outside
  stairs behind Main Street. Every bullet passes the rails in
  props/guards.ts, closed fences too.

## Hooks in other lanes' files
physics.ts, fence.ts, dress.ts, hinges.ts, placement.ts, headless.node.ts,
lit.ts, light.ts, mat.ts, world.ts, logic.ts, combat.ts, mob.ts, mobs.ts,
lariat.ts, rail.ts, rails-data.ts, rails-hand.ts, shopWorkers.ts,
bell-front.ts, props/town.ts, props/backs.ts, props/prints.ts, extras/common.ts,
extras/reopened.ts, extras/activities.ts, data/activities.ts, scatter.ts,
runs.node.ts, runs.world.test.ts, rails.world.test.ts, props/dressing.ts, and
the tests of placement, scatter and sort-rock.

Next: a path for the camps that lets the mud's cracks through. Pictures:
`docs/v3/build/choices/town/`.
