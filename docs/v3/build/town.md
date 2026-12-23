# Town: the buildings

## What works

- **Main Street.** Porches with real posts, beams, rafters and boards.
  Fronts with set-back doors and windows, casings, cornices and louvred
  shutters. Rooms behind the glass, and three you walk into.
- **The guns' shutters** open and shut for the scenes:
  `world.dresser.hinges.close('guns-shutters', 0..1)`.
- **Homesteads and ranches.** The Lazy K, Pruitt and Hollis stand on one
  house kit: log or lapped walls, shaken roofs, stone chimneys, barns.
- **Candlewick, Underhalt, the Pump House.** Boarded shanties and a timber
  staging; a framed platform with a gabled telegraph office; one engine
  with its beam, flywheel, boiler and main.
- **The Hanging Houses.** Mud walls with depth, a round tower, hung decks.
- **Perdition.** Lapped walls with boards gone, shingle roofs in holes. No
  gap looks open that a body cannot pass.
- **The mission's well, both ends.** A rubble well-head under a timber frame
  in the cloister, a dressed ring over the Cistern, one shaft between them
  with the sky at its head. Both ends break:
  `setWellBroken(world.dresser.hinges, true)`. The garth has its tree,
  graves and beds. Church and tower are another lane's.
- **Rims.** Rope, rocks and fence where a runner went over unwarned
  (`rails-hand.ts`), each piece lapping the next. The hand rails of the
  gallows at Perdition stop a body too. One can still jump them all.
  `rails.world.test.ts` runs every fifth degree from every post (720 runs);
  `tools/world/rims.ts` does the same from the roads, on demand.
- **Roofs** are solid where they are drawn (0.15 m), with no way up by
  jumping (`roofs.world.test.ts`).

## Measured

Phone figures are simulated (402 x 874 at 3x, `?tier=phone`).

| Lens, simulated phone | Triangles before | After | Draws |
|---|---:|---:|---:|
| Main Street, steps 1 to 3 | 687,235 | 694,670 | 298, 287 |
| Main Street, 23 Dec 04:00 | | 715,148 | 293 |
| The same, v3/eleventh | | 622,308 | 276 |
| Candlewick | 207,898 | 204,668 | 129, 114 |
| Pump House | 125,791 | 143,774 | 107 |
| Underhalt, east | 298,542 | 300,746 | same |
| Cistern | 345,410 | 358,936 | 172 |
| Mission, cloister | not taken | 274,542 | 124 |
| Hanging Houses, street | 299,660 | 345,320 | 152 |
| Perdition, the post | 324,170 | 392,670 | 143 |
| Perdition, the hotel | 520,566 | 569,514 | same |

Main Street is under its goal of 700,000 since World stopped drawing the
mine under it (a4c124c1). On the desktop: 985,711 triangles, 373 draws.

## Still wrong

- Nothing is solid on the bell that falls into the Cistern.
- The mare still stops on two headings out of all: at the Needles (7
  degrees) and inside the Lazy K's smithy (142). The limit is two.
- The Draw's edge from (102.8, 178.5) to (96.8, 170.2) has one short guard.
  Nobody has run over it yet.
- The landings of the stair towers can be vaulted with the stick held.
- The red wall of the Last Drop shows little grain from 2 m.
- Each step on Main Street rises 11 cm, not 16: the walk is 34 cm up.
- Left whole to a bullet: the saloon's inside balustrade, the outside
  stairs behind Main Street. Every bullet passes the rails in
  props/guards.ts, closed fences too.

## Hooks in other lanes' files

physics.ts, fence.ts, dress.ts, placement.ts, headless.node.ts, lit.ts,
light.ts, mat.ts, world.ts, logic.ts, combat.ts, mob.ts, mobs.ts,
lariat.ts, rail.ts, rails-data.ts, rails-hand.ts, shopWorkers.ts,
bell-front.ts, props/town.ts, props/backs.ts, props/prints.ts,
extras/common.ts, extras/reopened.ts, extras/activities.ts,
data/activities.ts, scatter.ts, runs.node.ts, runs.world.test.ts,
rails.world.test.ts.

Next: close what the road fan goes through, and no more than that.
Pictures: `docs/v3/build/choices/town/`.
