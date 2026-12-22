# Signal Dunes and Sky Reach: what Brasscap V3 should take

A study for the V3 plan, 22 December 2026. Paths starting `dunes:` are in
`/Users/raynos/projects/game-demos/signal-dunes-clean-room`, `reach:` in `sky-reach-clean-room` beside it,
and the rest in this repo. It builds on `signal-dunes.md` and `sky-reach.md` in
`driftwood-clean-room/docs/v3/research/`.

**How to read it.** *Seen* means I read the code, viewed the picture or ran the numbers. *Claimed* means a
document says so. *Proposed* means my design, which nobody has built. The last section lists what I did not
check.

## 1. The short answer
- Neither room is at 9. Neither has a merged row above 8 (both R2 reviews).
- Signal Dunes's rock is not good enough to copy. Take its far ranges and its creature method.
- The best rock in the two rooms is Sky Reach's ledge slabs, 147 lines in `reach:src/world/scarps.ts`.
- Brasscap's flagstones are drawn by its own shader, on purpose.
- The first job in `docs/REMASTER.md`, new ledge numbers in the bake, made the one cliff I tested flatter
  (section 3).

## 2. How Signal Dunes makes its land
### Rock, strata and ledges (seen)
`buildMassifGeometry` in `dunes:src/world/rocks.ts` (759 lines) wraps a grid round each mesa and moves the
points in and out. It runs at load, on the CPU.

| Part         | Value                                                 |
|--------------|-------------------------------------------------------|
| Grid         | a point each 0.85 m round, 0.8 m up; 90-320 by 20-90  |
| Beds         | 7.5 m bands, each with a random hardness              |
| Ledge        | out `max(0, hard-.6)*4.2` m                           |
| Undercut     | in `max(0, .3-hard)*1.6` m                            |
| Second beds  | 10.6 m apart, with recesses                           |
| Columns      | 4.6 m wide, offset 2.4 + 1.5 m, groove 1.3 m          |
| Extras       | 3.2 m chimneys, caprock out 1.5 m, scree to 5 m       |
| Dip of beds  | 0.034 and 0.019 per metre, so nearly level            |
| Close detail | one 512 px sheet, 21 m wide, 11 courses by 13 joints  |

- `dunes:src/render/ledge.ts` (43 lines) scans the horizon in 8 directions and stores hollow and edge light
  on each point.
- `dunes:src/render/geology.ts` (90 lines) makes far copies with errors of 0.12 and 0.32 m, and never uses
  them within 52 m.

Cost, from running the builders in Node: ten massifs are 227,000 triangles and 4.8 MB. The largest is 51,000
triangles. History: `be2b448` first rock, `ade4299`, `f376990` summit, `dd4f198` ledge light and north range, `a9c920e`
salt range, `21f0f36` arch, `522cde4` long shadows.

### Is the rock good? No, not near the camera
My judgement of the frames in `dunes:docs/media`:
- **Good:** silhouettes at 100 m and more, and the gorge at eye level behind Captain Rusk, where long beds
  run unbroken.
- **Bad:** The Pulpit is quilted. Its blocks are even, puffy and outlined by the repeating joint sheet. It
  is a close cousin of Brasscap's flagstones.
- **Bad:** The Narrows is dark, with a net of cracks over soft wax folds.
- **Mixed:** Red Gate has the best bed relief, but shows stretched triangles and smeared texture.

A shipped PS5 game would accept the far shapes and reject the near walls. The room's review gives G1 and G5
an 8. I would credit that to the whole view, not the rock.

### Far land, sand and scale (seen)
- **Far ranges are real meshes.** `northRange.ts` (72 lines, 34,076 triangles) and `saltRange.ts` (82 lines,
  21,268), in `dunes:src/world/`, sit just outside the zone, one draw each. Heights come from a short
  hand-set list of ribs and faults, with ridged flutes and shelf steps.
- **Sand** is rings of grid that follow the camera, in `terrainMesh.ts` (808 lines), plus a 384 px height
  map out to 1,536 m. The rippled sand is the best ground in either room.
- **Scale** comes from layers of depth, a long mountain shadow (`dunes:src/render/sunDepth.ts`, 229 lines)
  and a creature on the skyline.
- **Fault:** the far ranges carry the same joint net as near rock, so in the dusk frame they read as small.

### The giant creature against the Silver Queen
The Singer is a 90 m sand creature the player rides (seen):
- `dunes:src/render/singerShell.ts` (about 235 lines) builds one straight animal from `panel()` and `tine()`
  parts: muscle under the plates, a back keel, overlapping side plates each tied to one bone, crests and
  jaws.
- `singerSkin.ts` (85 lines) makes a near and a far body. I counted 72,288 and 22,068 triangles. It has 28
  spine bones and 4 jaw hinges.
- `dunes:src/mounts/singer.ts` (1,923 lines) lays the spine along the head's trail at fixed spacing, so the
  body follows like a train.
- Commits `8a24f42`, `118f760`, `797d4c6`, `a2ac4e9`, `90a8779`.

It is far better than the Silver Queen, though thin open plate edges and stretched texture show close up. Review row A8 is 8.

The Silver Queen is the common wyrm scaled up. `boss_silver_queen` in `src/chars/creatures.ts` (line 759)
uses the shared `Wyrm` class: 9 bones, an 8-sided tube, tapered belly boxes, 8 horns. In the picture she has
no face I can read. Paint and light will not fix that. She needs her own body.

## 3. Bringing ledges into Brasscap's bake
### What Brasscap has now (seen)
- `ledge(y)` in `src/world/density.ts` already pushes beds out. It mixes beds of 9.5, 3.1 and 1.1 m and
  spans about -3 to +3.2 m.
- The bake grid is 2 m, so the 3.1 and 1.1 m beds are too fine for it.
- `blockOf` in `src/base/mat.ts` (line 40) draws columns 11 m wide cut into courses 5 to 13 m deep, with
  dark joints (line 350) and a lean on each block (line 532). **That is the flagstone.** Commit `ef0a4fe`
  says it laid rock in courses and raised a butte's detail score from 2.87 to 3.85, against the painting's
  3.80. The score rose and the rock became paving.
- `joint()` in the bake cuts a second grid, 8.5 m wide, that does not match.
- The form wanders by one noise (about 4 m) and the bed colour by another (about 8 m), so colour bands need
  not sit on the ledges.
- The bake holds 761,538 triangles in 12 MB.

### The test (seen)
The graphics bible (5.13) and `docs/REMASTER.md` advise the Signal Dunes ledge formula. I ran scratch copies
of `density.ts` on one wall, the high rim's north face, 60 m wide, with today's table and with that formula.

| Ledge table | Cell  | Triangles | Slope | Overhang | Shelf |
|-------------|------:|----------:|------:|---------:|------:|
| Current     | 2 m   |     3,552 |  0.25 |     6.2% |  1.2% |
| Current     | 1 m   |    15,726 |  0.29 |     6.9% |  2.4% |
| Bible       | 2 m   |     3,212 |  0.12 |     1.2% |  0.1% |
| Bible       | 1 m   |    13,976 |  0.13 |     1.8% |  1.5% |

Slope is metres in or out per metre up. Overhang leans out by more than 27 degrees. Shelf is flatter than 45
degrees.

- The advised formula halves the relief on this wall.
- A 1 m grid costs 4.4 times the triangles and adds few ledges. At 0.5 m the story is the same, at 67,170
  and 60,082 triangles.
- Limits: one wall, one seed, and only the formula. I did not add the Signal Dunes second beds, chimneys or
  caprock.

### The better source: Sky Reach's slabs (seen)
`cutCliffs` in `reach:src/world/scarps.ts` lays separate stone slabs along the beds of a finished cliff:
1. `strike(x,z)` in `reach:src/world/geology.ts` (191 lines) gives one dipping, warped bed surface. Shape
   and colour both use it.
2. `layerPoint` halves the search 9 times to find where a bed meets the wall.
3. `ledgestone` builds a slab there: 24 points, 44 triangles near, 20 far. Its top lies on the bed and its
   back is buried in the wall.
4. Slabs come in runs of 3 to 6. They are 1.2 to 3.8 m tall and 1.1 to 2.9 m deep, before scale. 11% are
   left out; 37% get a second course below.
5. Slabs join the solid collider, so feet can stand on them.

Commits `c958c73`, `be2419e`, `dfd8fd7`. In the Old Mossback frame the islands behind show crisp slabs with
true shadows. It is the nearest thing in either room to Brasscap's faceted style. The Galespine frame is
weaker: smooth boulders and plain slabs.

### The route for Brasscap (proposed)
1. Take the joint lines and block lean out of `mat.ts` for cliffs.
2. Add `strike(x,z)`, and use it in `density.ts`, the strata colour lookup and the slabs. Weaken or bend
   `joint()`.
3. Add `tools/bake/slabs.ts`, run after the surface is built. Find each bed by halving through
   `densityColumn`, then write slabs into the 64 m chunks with the same light and material bytes.
4. Shade them with the bake's own light pass, so undersides go dark.
5. Lay fallen slabs and scree at the foot of each wall.
6. Keep slabs off roads, rails, the Longrope and climbs. Bake any slab in reach of play into the collider
   (`src/physics/rock.ts`).

**Cost.** 6,000 slabs are 264,000 near triangles or 120,000 far across the zone, so chunks must cull and
swap. `docs/look/budget.md` puts phone Main Street at 1.02M of a 1.075M cap, so that street has about 55,000
to spare. Cut something there first.

**Gate.** Do one wall at the high rim. Compare it blind with today's wall and the painting, near, at 60 m
and at 300 m, before touching the zone.

### Far mesas (proposed)
`mesaRank` in `src/base/air.ts` (line 135) paints flat trapezoids into the sky. They have no form to catch
light or shift as the player moves. Replace them with real ranges outside the 110 m apron, built like
`northRange.ts` but with mesa, butte and needle outlines. Aim for 20,000 to 35,000 triangles and one or two
draws in all. Give them broad beds and no joint net.

## 4. The best rows and how they were made
Merged R2 scores. My views come from pictures and code, not from play.

### Signal Dunes (7.10, was 5.94; R2 at `2cbb10a`)
Rows at 8: G1, G5 (six regions, each with its own land and light), G3 (seven named moods), W5, A4 (Uzur-Tor,
3,000 lines; the Cantor, 760), W7, W12 (a skyline mountain stands up and walks), A1, A8 (robe, camels, Singer),
M4, M9 (first person only for the bow), U2 (was 0), W2, W3, W4, M3, U1, U5, U7. How the best were made:
- **Best boss design:** the Cantor (`dunes:src/boss/cantor.ts`). Mask, four arms and a clear outline.
  Uzur-Tor has scale but reads as loose boulders.
- **Attack turns:** `dunes:src/enemies/tokens.ts` (114 lines) allows two melee and one ranged attacker. A
  token is held until the shot lands. Yet M7 is still low, so tokens alone do not make fights fun.
- **Plates that break:** `dunes:src/render/creatures/shedPlate.ts` (131 lines) throws off the real plate
  that broke (`e43f6f0`).
- **Storm:** near dark, far bright, one warm gap. Better than Brasscap's single orange veil.
- **Weak:** the rifle view. A blocky gun, mitten hands, washed white.

### Sky Reach (6.82, was 5.8; R2 at `e932bcd`)
Rows at 8: G1, G5 (slab cliffs, plum shade, peach cloud; earned), W5 (bosses of many clear parts), W7, M8 (wind
rivers, hoverboard), W12, M3 (Kitewick, the best town frame I saw, and it flies), A1, A8 (strong hero shape; a
whale with an island on its back), W2, W3, W4, U1, U7. How the best were made:
- **Traversal:** `reach:src/world/flow.ts` (240 lines) uses one curve for the push, the ribbons and the
  guidance, so what you see is what carries you.
- **Feel:** `reach:src/player/boardHandling.ts` (37 lines, `6453af1`) holds named tunes to try side by side.
  Jake chose Deep Carve that way.
- **Clouds:** `reach:src/render/cloudField.ts` and `cloudLight.ts` (406 lines, `c12d110`) store lobes in a
  3D texture with sunlight baked for a sun that never moves. Up to 51 steps a ray, in two passes. Lovely,
  but I expect it is too dear for Brasscap's phone. Dither dots show.
- **Whale:** `reach:src/world/leviathan/` (2,627 lines, `2e1dd89`). A real eye and character, plastic skin.
- **Viewmodel:** `reach:src/entities/armament/crossbows.ts` (299 lines, `2b5f1e1`) is the best of both
  rooms: dial, limbs, bellows, worn edges. It fills too much of the screen and hides the foe.
- **Moving set piece:** Kitewick sails on a hull you can play on (`a832fb3`). That is the bar for Brasscap's
  train.

## 5. What Brasscap should port, best first
Both rooms draw with WebGL shaders. Geometry code moves over nearly as it is; every shader must be rewritten
in TSL.

| #  | Port                | Source lines | Needs                       |
|---:|---------------------|-------------:|-----------------------------|
|  1 | Drop flagstones     |     our edit | Nothing. Do it first        |
|  2 | One dipping bed     |  part of 191 | `density.ts`, strata colour |
|  3 | Ledge slabs in bake |          147 | 1, 2, chunk far copies      |
|  4 | Real far ranges     |          154 | Remove `mesaRank`           |
|  5 | Queen's new body    |    about 320 | Trail spine, TSL skin       |
|  6 | Plates that break   |          131 | 5, boss hit zones           |
|  7 | Attack tokens       |          114 | Compare `slots-logic.ts`    |
|  8 | Storm depth bands   |  values only | `src/base/air.ts`           |
|  9 | Gun viewmodels      |  method, 299 | Kit parts, screen limit     |
| 10 | Tunes side by side  |           37 | Horse and gun feel          |
| 11 | Baked-sun clouds    |          406 | TSL; desktop first          |

Sources, in order: `src/base/mat.ts`; `reach:src/world/geology.ts`; `reach:src/world/scarps.ts`;
`dunes:src/world/northRange.ts` and `saltRange.ts`; `dunes:src/render/singerSkin.ts` and `singerShell.ts`;
the storm in `dunes:src/render/atmosphere.ts`; the rest are named in section 4.

For the Queen, aim for 40,000 to 70,000 triangles near and 20,000 far, about 28 bones, a real head with eyes
and jaws, and plates that show her health.

## 6. What failed, and what not to repeat
| Failure                           | Where       | Rule for Brasscap      |
|-----------------------------------|-------------|------------------------|
| Built well, physics at 5          | Both        | Fix snags before art   |
| Camera inside rock, ribs, props   | Both        | A failing test, daily  |
| One repeating joint sheet         | Dunes       | No drawn block grids   |
| 4M triangles, 3.4M portrait       | Reach       | Keep our caps          |
| Harrow, 8,712 health, spongy      | Reach       | Time the boss first    |
| Three attackers on the first road | Dunes       | One foe at levels 1-3  |
| Thin crowd                        | Reach       | One street, done fully |
| No day or weather (M11 is 5)      | Reach       | Make ours change play  |
| HUD noise                         | Both        | One line at a time     |
| Phone never tested (U4, P6 `?`)   | Both        | Real phone each week   |
| No unaided finish on record       | Dunes       | Unaided finish first   |

- **Score pattern.** Broad remakes added about 1 point in each room and lifted many rows to 7 or 8. None
  reached 9. V3 needs a few things finished completely more than it needs a longer list.
- **Measure trap.** Brasscap already bought flagstones with a detail score. Use such numbers to find faults,
  never to pass a picture.

## 7. What I did not check
- I ran no browser, server or build, and played nothing. All frames were stills chosen by each room's
  makers. I heard no sound.
- Frame rates, Sky Reach's triangle peaks, Harrow's health and all play faults are claimed by the rooms' own
  documents.
- I read the R1 score tables but not the full R1 text, and only parts of the long remake plans.
- I found but did not read the crowd code (`dunes:src/render/crowd.ts`). I read only the start of the
  crossbow file.
- Triangles per slab come from reading `ledgestone`. No port was tried. The routes in section 3 and the Queen targets are mine.
