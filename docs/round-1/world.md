# World design, round 1: drops, sight lines, dead ground

Measured, not judged by eye. Everything here comes from one scan of what the
game itself collides with, read in the running game (`tools/scan/run.sh`),
and the code that turns it into data:

- `src/world/rails-data.ts`: the guards along deadly drops (colliders only;
  `dress.ts` adds them, the art lane dresses them by kind).
- `src/world/design-notes.ts`: every finding below as `{id, place, kind,
  at, radius, note}`, with its fix.

Re-run with `tools/scan/run.sh` (needs a no-reload server, see its header).
`-n` reuses the last scan. Measured on 2026-12-02 at commit 7c36813 and
after.

## How it was measured

The scan is a layered map, 0.5 m a cell, of every surface the game
collides with: all the rock (mesa, benches, mines), and every fixed prop
collider. Walkable ground is found by a flood fill from every named place
and road. It uses the drifter's 54 degree slope, his 0.46 m step onto props
and 1.72 m of headroom.

A **brink** is reached ground with a fall of more than 8 m within 4 m past
it. That is more than fall damage begins (6.2 m) and short of the kill
height (28 m).

The other measures:

- **Views:** rays at eye height (1.6 m) from where the drifter stands: the
  golden lenses' park points and the vistas' stands, a fan of 9 rays across
  the view. A view counts as blocked when a third of the rays stop short of
  15 m, short of the subject itself.
- **Roads:** the road ahead, both ways, every 6 m.
- **Rail loop:** both sides from a car.
- **Flats:** 2 m cells of walkable top ground, not steeper than about 30
  degrees, with nothing on them a metre high or 1.5 m across, and not road
  or track. The measure is the widest empty circle.
- **Backs:** the door-less, window-less back of each building-sized box,
  where a road, path or the track passes within 30 m in plain sight. In
  `town.ts` the sides of a building carry one window each and the back
  none.
- **Mine runs:** each gallery and the loop's tunnels, a metre at a time:
  lamps within reach, and landmarks (a chamber, a shaft, a junction, a
  portal, a named place).

## Counts

| measure                         | count | of                    |
|---------------------------------|------:|-----------------------|
| guard segments                  |  1014 | 1985 m, 15 places     |
| brinks guarded                  |  5342 | 9434 measured         |
| brinks open on far rim          |  3600 | left as the land is   |
| pieces left out                 |    41 | listed below          |
| lens/vista views blocked < 15 m |     7 | 18 lenses, 12 vistas  |
| road stretches into a prop      |     1 | all 25 roads          |
| flats over 25 m bare            |     0 | widest is 21 m        |
| blank backs facing a way        |    16 | 43 buildings          |
| mine runs > 30 m, no light      |     0 | 12 galleries, tunnels |
| mine runs > 30 m, no landmark   |    10 | same                  |

Why the brinks that are not guarded are left:

- **Riverbank (214):** the fall into the Sorrow hurts, it does not kill.
- **Gaps (14):** these are the intended ways down, kept open:
  - the Long Drop cage door;
  - the cage doors of the three shafts at every stop;
  - the top and foot of every Hanging Houses ladder;
  - Rosa's Bluff lariat anchor;
  - the Longrope and Old Wire zipline launches.

  The test fails if a guard comes within the gap's radius.
- **Open rim (3600):** rim far from any road, place, course or lookout. The
  player only gets there by leaving every route. The five worst:

| fall (m) | near                    |
|---------:|-------------------------|
|       95 | Perdition (36 m)        |
|       93 | Rim Run course, east    |
|       88 | Mother Lode rim (18 m)  |
|       87 | Hollis Homestead (62 m) |
|       85 | The Sisters (24 m)      |

- Perdition's east lip: (216, 118, 248)
- North rim east of town: (316, 250, 130)
- Over the Mother Lode: (384.5, 249, 406.5)
- South mesa rim: (258, 249, 386)
- The Sisters: (426, 248, 382)

## Deadly drops: the guards

Every segment is at most 6 m long, set 0.3 to 0.9 m back from the lip, on
ground the game collides with. Each is a box 1.05 m high, 0.2 m thick and
sunk 0.45 m, in the RAIL group: it stops the drifter and the horse, never
the camera or a bullet.

The drifter's jump (1.52 m) and the horse's (1.43 m) clear it on purpose.
His autostep (0.46 m) and hers (0.5 m) do not, at any pace.

The checks:

- `rails.test.ts` sprints a capsule at every segment and checks that a jump
  still clears it.
- In the game, a capsule was swept at all 1014 from both sides, and every
  one was hit.
- Every one stands on the game's ground at both ends and the middle.
- Every one has a real fall of more than 4 m beside it in the game.

| place          | segs | place          | segs |
|----------------|-----:|----------------|-----:|
| sorrow         |  180 | needles        |   53 |
| lazy_k         |  134 | brasscap       |   54 |
| draw           |  124 | hanging_houses |   54 |
| mission        |  107 | gulch          |   39 |
| high_rim       |   84 | perdition      |   35 |
| telegraph_hill |   77 | mother_lode    |    6 |
| boot_hill      |   63 | underhalt      |    3 |
|                |      | hollow         |    1 |

By kind: rocks 518 (a rim with no work near it), rail 390 (decks, lookouts,
the workings), fence 92 (town and the Lazy K yard), rope 14 (the Hanging
Houses).

The five worst falls now guarded:

| fall (m) | segment           | what                         |
|---------:|-------------------|------------------------------|
|      191 | hanging_houses-39 | lookout edge, the houses rim |
|      128 | boot_hill-10      | rim of the Preacher's top    |
|      111 | sorrow-90         | rim of the Widow's top       |
|      107 | high_rim-62       | rim of the Sentinel's top    |
|      103 | draw-116          | edge by Stagecoach Draw      |

- hanging_houses-39: (103.8, 255.2, 281.8)
- boot_hill-10: (32.3, 401.0, 292.2)
- sorrow-90: (299.8, 167.4, 244.8)
- high_rim-62: (466.2, 491.0, 478.3)
- draw-116: (223.7, 126.5, 218.0)

### Left out: rail these by hand

41 short pieces found no footing in the game, or no fall beside them, and
are not in the data. Most of those with no fall lie on the trestle decks at
the canyon floor. There the scan missed the deck boards, so they are not
drops, and nothing is needed:

- sorrow-2, 4, 6, 54, 100, 110, 118, 122, near y 20.4.

The rest have a real fall and no ground a straight guard can stand on. They
need a hand-placed rail, one modelled with the deck it guards:

| where                     | fall (m) | what                       |
|---------------------------|---------:|----------------------------|
| Longrope top station deck |    13-14 | 6 deck edges round it      |
| Perdition east deck       |    81-89 | 6 deck edges, x 215-217    |
| Rim Run, north rim        |    28-71 | 5 pieces beside the course |
| Mission Butte top         |    60-61 | 4 pieces on the rim        |
| Lazy K yard rim           |    39-48 | 2 pieces                   |

- Longrope top deck: (371.2-378.3, 262.4, 70.2-78.7), needles-27 to 43.
  Leave the launch (376, 263.9, 77.9) open.
- Perdition east deck: (215.1-217.3, 122.3-127.0, 230.8-247.3), draw-98 to
  100 and perdition-38 to 40.
- Rim Run: (308.3, 250.8, 128.8) to (329.8, 250.3, 116.3), brasscap-37 to
  51; and needles-1 at (341, 250.2, 112.2).
- Mission Butte top: (67.2, 335.5, 229.7), (77.7, 334.6, 259.8),
  (87.2, 334.5, 208.2), (117.8, 335.3, 231.8).
- Lazy K yard: (402.2, 248.1, 254.2), (455.7, 247.2, 217.2).
- Single pieces:
  - boot_hill-43 at (148.8, 250.2, 207.7);
  - draw-57 at (103.8, 250.0, 174.2);
  - draw-114 at (221.7, 127.5, 210.0);
  - needles-40 at (374.8, 215.5, 89.8);
  - perdition-3 at (118.0, 126.2, 274.1);
  - mother_lode-2 at (371.7, 33.7, 425.5);
  - sorrow-73 at (244.8, 18.5, 288.8);
  - sorrow-85 at (292.2, 166.1, 251.8);
  - sorrow-149 at (353.7, 42.8, 124.8).

Eight brinks fell "to nothing": the scan's rays slipped through a seam in
the rock. The game's rays find the floor at every one of them, so they are
not holes in the world, and no guard stands there:

- the Underhalt floor at (332-335, 20.4, 457-460);
- (150, 164.6, 198);
- (342, 52.2, 105).

## Brasscap

| finding                     | dist (m) | fix                           |
|-----------------------------|---------:|-------------------------------|
| livery lane into Doc's back |        3 | bend the lane round the corner|
| west-row backs on lanes     |     3-12 | back doors, lean-tos, stairs  |
| east-row backs on east lane |    12-29 | the same, woodpiles, privies  |
| town-from-above park        |      5.5 | move the park point           |
| depot lens park             |        9 | move the park point           |

The livery lane runs from (214, 99) to (205.1, 107) and cuts the north-west
corner of Doc Halloran's (body x 209.4-217.4, z 103-111) by about 1.5 m of
its width. On foot or mounted it snags on the corner.

- Fix: in the layout, move the lane's point (214, 99) about 3 m west, or
  add a point at (208, 101) so it bends round the corner. This is a change
  to `roads.ts`, which is not this lane's file: it is an ask.

The blank backs are the false-front town's whole backside. The west row
faces the cross street, the mine road and the livery lane. The east row
faces the east lane. 13 of the 16 backs found are here. Each back wall, its
width, and the way it faces:

- (208.4, 251, 58): Sheriff, 9 m, faces the cross street at 12 m.
- (206.4, 251, 78): Mesa House, 11 m, faces the cross street at 12 m.
- (208.4, 251, 89.5): Fitch's Guns, 8 m, faces the mine road at 11 m.
- (209.4, 251, 107): Doc Halloran, 8 m, faces the livery lane at 3 m.
- (208.4, 251, 118.5): Undertaker, 9 m, faces the livery lane at 11 m.
- (248.6, 251, 61.8): Cattlemens Bank, 9 m, faces the east lane at 29 m.
- (251.6, 251, 75.2): The Brass Bell, 14 m, faces the east lane at 15 m.
- (249.6, 251, 98): Quint Mercantile, 11 m, faces the east lane at 12 m.
- (246.6, 251, 109.6): Assay Office, 8 m, faces the east lane at 26 m.
- (189, 251, 110): livery, 12 m, faces the coach road at 29 m.
- (192, 251, 80): 8 m, faces the draw road at 15 m.
- (268, 251, 62): 6 m, faces the east lane at 23 m.
- (208, 251, 126): 6 m, faces the livery lane at 17 m.

The fix is in the layout: a back door with two steps on each back that a
lane passes within 15 m. The Brass Bell's back (the widest, 14 m) gets an
outside stair to the balcony. Between them go woodpiles, a privy, a rain
barrel and a lean-to. That is an ask for the art lane: `town.ts` builds the
building, and `brasscap.ts` places what stands behind it.

The views:

- **town-from-above:** the park point (236, 250.4, 110) is 5.5 m from
  something in the street at (234.4, 251.9, 104.5). It hides half the fan
  toward the town. The lens is shot from 40 m up, so the photograph is
  fine; the drifter's own view is not. Fix: park 6 m further south-east.
- **depot:** the park point (229.6, 250.4, 119.6) has a prop 9 m off at
  (243.6, 252.5, 121.6), across 44% of the look to the depot. Fix: park
  4 m south, so the depot clears it.
- **saloon:** left as is. The saloon's own porch is the subject.

## Perdition and the Draw

- **Perdition lens:** the park point (185, 122.8, 279) has a prop at
  (173.9, 124.5, 273.1), 9 m off, across 44% of the street view. Fix: move
  it 3 m off the street's centre line, or park 4 m north.
- **East deck:** unguarded, a fall of 81-89 m. See "Left out" above.
- **Open ground (16 m across)** below the Draw at (184, 144.5, 204). Fix: a
  wreck or a rock group.
- **Open ground (18 m across)** on the Draw's west end at (24, 235.8, 64),
  22 m from the road. Fix: a dead tree or a cairn.

## The canyon floor (sorrow) and the Hanging Houses

| finding                      | dist (m) | fix                          |
|------------------------------|---------:|------------------------------|
| camp lens: stockade at 2.5 m |      2.5 | park inside the gate         |
| Long Drop foot vista stand   |      0.5 | stand 3 m clear of the cage  |
| Widow's Needle vista stand   |      0.5 | stand 3 m clear of the wagon |
| Houses landing vista         |      3.5 | stand 3 m east of the post   |
| open floor 21 m across       |        - | a wreck or rock group        |

- **Camp lens:** the park point (376, 18, 196) is 2.5 m from the stockade
  at (378.5, 19.6, 196.1), which hides 89% of the look toward the tower.
  Fix: park 5 m north-east, inside the gate, or move the stockade's west
  run 3 m.
- **Long Drop foot:** the vista's stand (258, 22.6, 187) is inside the
  cage's own collider at (258, 23.3, 187). The arrival radius is 3 m, so it
  still triggers. Fix: move the stand to (259, 22.6, 191), on the look side
  (`vistas.ts` data: an ask).
- **Widow's Needle:** the stand (336, 16.8, 300) is inside Rosa's wagon
  collider at (334.8, 18.6, 301.3). Fix: move the stand to (338, 16.8,
  297), toward the look.
- **Houses landing:** the stand (86, 18.2, 340) has a post or crate at
  (87.5, 19.4, 336.5), 3.5 m off, across two-thirds of the look up at the
  houses. Fix: move it 3 m west, or the stand 3 m east.
- **Open floor under the Hanging Houses:**
  - (112, 18, 304), 21 m across, 80 m from a road;
  - (82, 18, 318), 19 m;
  - (130, 18, 300), 16 m.

  Fix: a fall of rock from the wall, a broken wagon, or a cairn.
- **Open floor south of the trestle** at (206, 18, 364), 16 m across.
- **Line shacks with blank backs to the loop:**
  - (254.5, 18.4, 277.6), 4 m wide, 15 m off;
  - (123.4, 19.6, 389.4), 4 m wide, 30 m off.

  Fix: turn each shack so a side window faces the line, or set a woodpile
  on the back.

On the rail loop, seven sample points have a prop within 15 m beside a car.
Each is a landmark the train passes, not a block:

- the Long Drop foot (259, 23, 200);
- the trestle (228-230, 24-35, 271-276);
- the West Portal yard (88-107, 23, 409-416).

## Boot Hill, Telegraph Hill and the west

- **Telegraph Hill:** a back wall at (134.6, 253.1, 66.5), 8 m wide, faces
  the draw road 18 m off. Fix: a back door, or a lean-to over a water
  barrel.
- **Boot Hill:** open ground 17 m across at (20, 247.4, 270), 19 m from the
  road. Fix: a lone grave marker, or a dead tree.
- **coach_west:** the road ends at the zone-edge gate (3.7, 249.5, 250.5).
  That is meant.

## The east: Needles, the Lazy K, the High Rim

- **Longrope top deck:** unguarded deck edges with a 13-14 m fall. See
  "Left out" above. The path to the station ends at it, which is meant.
- **Lazy K:** open ground 16 m across at (438, 250.6, 244), 174 m from the
  nearest mapped road. Fix: a stock tank or a hay rick in the yard.
- **High Rim:** open ground 18 m across at (242, 249.3, 442), 157 m from a
  road. Fix: a cairn or a survey post.

## The mines

No gallery and no tunnel goes more than 30 m without a lamp in reach.
Light is not the problem. A landmark is: these stretches are lit by the
same lamp, over and over.

| run                      | m   | from          | to            |
|--------------------------|----:|---------------|---------------|
| ore line (Hollow side)   |  90 | 164.9,118,38  | 234.5,92,41   |
| ore line (Pump side)     |  60 | 261.5,80,49   | 301.2,62,34   |
| long gallery             |  34 | 254.2,60,88   | 282.8,60,70   |
| drain                    |  66 | 323.5,58,74   | 359,42,127    |
| sump winze               |  67 | 177,56,110    | 139.2,26,87   |
| winze 1                  |  70 | 380.9,157,445 | 351.7,127,460 |
| winze 3                  |  62 | 375.6,76,443  | 354.3,48,460  |
| rail tunnel, west        | 213 | 99.7,21,432   | 299.9,21,479  |
| rail tunnel, south-east  | 245 | 349.7,21,475  | 479.1,21,304  |
| rail tunnel, east        |  65 | 478.9,21,287  | 468.3,21,224  |

The fix, in the layout, is one thing at the middle of each run that tells
this stretch from the next:

- On the ore line's 90 m: a side stope with a timbered chute at about
  (200, 105, 40), and a cart on a siding at about (281, 71, 42).
- On the winzes: a landing with a rest bench and a painted level board
  ("100 LEVEL") at the middle.
- The rail tunnels are ridden at speed, so a landmark there is a lit
  refuge niche or a mile board every 80 m or so.

## Asks for the art and layout lanes

1. **Model the guards** of `rails-data.ts` by kind:
   - fence in town and the Lazy K yard;
   - rail on decks, lookouts and in the workings;
   - rope at the Hanging Houses;
   - rocks: a broken line of boulders on far rims.

   The collider is fixed: 1.05 m high along a to b.
2. **Hand-place rails** on the Longrope top deck and Perdition's east deck
   (falls of 13-89 m), and along the four other groups in "Left out".
3. **Brasscap backs:** a back door and steps, a lean-to or a stair on the
   13 backs listed, Doc Halloran's and the Brass Bell's first.
4. **The livery lane:** bend it round Doc Halloran's corner (`roads.ts`).
5. **Vista stands** inside colliders: long_drop_foot and widows_needle
   (`vistas.ts`). Move the stand 3 m toward the look.
6. **Mine landmarks:** one at the middle of each of the 7 gallery runs.
7. **Open ground:** a landmark at each of the 9 flats in
   `design-notes.ts`. None is over 25 m; these are the widest.
