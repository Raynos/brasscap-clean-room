# Asset packs for Brasscap V3

Research for the V3 plan, 2026-12-22. **Seen** means I measured it, read the code, or looked at the picture. **Claimed**
means a document says so. Budgets and pass marks in parts 3 to 5 are my proposals; none has been tried.

Read at: Nine Dragon `origin/art` `4c27f0b3` and `origin/main` `df2578ee`; Brasscap `04010f6`. "ND" is Nine Dragon.

## The answer

1. Copy ND's **importer and hand placement**, not its pile. ND made 6,342 model files in three days; about 6% of its
   packs ever reached a game page.
2. Make fewer things, each for a named place and camera. A pack starts from one hero piece and is done when it is in the
   running game.
3. Keep Brasscap's own form: facets, colour in the corners, grain in the shader. No picture per prop. One shared page,
   for print.
4. Pay for close detail with far detail. On the phone's Main Street the distant dressing alone draws 365,000 triangles
   and the room left is 55,000 (claimed, `docs/look/budget.md`).

## 1. How the Nine Dragon catalogue works

All under `art/nine-dragon-catalogue/` on `origin/art`.

**Size (seen; I opened every zip).** "51 GLBs" counts only the loose files. The rest are in 3,463 zips, 2.88 GB in git.
In all: **6,342 GLBs in 1,724 packs**. 71 packs hold none (recipes, surfaces). 1,338 are `-vN` revisions.

**How a pack is made (seen in three packs).** A brief in `catalogue.json`; a Python script that models in plain code or
in Blender without a window; a second script that paints small colour, normal and roughness pictures and lettering;
near, mid and far GLBs; checks by the Khronos validator, by rays in Blender and by a load test; then `runtime.zip`,
`source.zip`, a manifest and a README. I found no image-to-3D model in it, but only by searching words.

**What is in the files (seen, medians):**

| Level | Files | Triangles | Draws |  File | GPU pictures |
|-------|------:|----------:|------:|------:|-------------:|
| near  | 2,369 |    14,328 |     7 | 901 KB|       4.2 MB |
| mid   | 2,351 |     6,702 |     7 | 460 KB|       2.4 MB |
| far   | 1,341 |     4,188 |     8 | 315 KB|       0.8 MB |

- The largest is 192,656 triangles. A far level still costs about 8 draws.
- Pictures are JPEG and PNG, mostly 128 and 256 px. No KTX2, Draco or meshopt.
- Colliders are not shipped. A README suggests a shape in words.
- **Gates are weak.** All 1,588 briefs still say "prototype". The folder `integration-ready/` holds 7 props and proves
  only that they load. `handoff-index.json` says itself that it is "not an approval list".
- **Licences (claimed):** mostly own scripts; CC0 is named in 197 packs, ambientCG in 50, Poly Haven in 21, open fonts
  in 147. The one "all rights reserved" I opened was a font notice; I did not open the other 75.

**How good are they?** I opened 21 pictures: 12 frames of the game (`docs/v2/astra/photos/foundry/` on main) and 9
models I rendered in Blender. My mark is 6 to 7 out of 10; the plain shapes they replaced were 4 to 5.

- Good: right proportions, real thickness, printed labels and dials, a woven pear basket, the goldfish tank.
- Bad: all brand new, with no dirt and no contact with the floor. Sheet metal wears a cloth weave. Wheels are polygons.
  The same green, red and brass everywhere. None is a hero piece or PS5 quality. Near, mid and far look alike.

**What the game used (seen):** 41 models from 27 packs in the published game (tag `dead-drop`), and 91 models from 84
packs in the new game's pages on 22 December. Together that is 109 of 1,724 packs.

- Of the 51 loose GLBs: **one** for certain, the payphone. Of the 71 packs with no GLB: **none** as they came; seven
  signature briefs were marked "Source".
- Of the 132 models, 117 came from files marked mid and **none from files marked near**.
- The first 41 were later deleted from main (`6b5594c5`). 22 of the new 91 were still only on a look page.

**What worked.** `tools/look/catalogue/make.mjs` on main turns a list into one picture page, one material and one draw
for a whole place. It cuts a prop to 900 to 4,000 triangles, adds flat far pictures (about 200), and the shader adds the
place's own dirt. Five lists, 91 props and 5.7 MB went in between 11:17 (`040a6123`) and 12:43 (`aa977239`) on one day.

**What was wasted, and why:**
1. Made without a place. The review (`docs/v2/astra/FOUNDRY-INDEX.md`) refused good models because the room, the
   clearance or the quest already had its own.
2. Volume was the goal: 1,535 briefs, 106 with a recorded choice at `f6e52449`.
3. Common household goods, not the pieces that make a place. The later wish list still asks for the switch hall, the
   crucible and the boat (`docs/plans/NINE-DRAGON-CITY-SAGA/2026-12-22-opus-art-by-district.md`).
4. Three levels, seven draws and six pictures each, all rebuilt on import; 2.9 GB in the repository.

**Use for us.** By name I found no wagon, anvil, safe, telegraph, piano or cactus. Three could guide a shape (not
rendered): `ultra-furnace-ward-copper-breath-bellows-v2`, `ultra-blue-heron-vise-v2`,
`ultra-four-grain-stairwell-sack-v2`.

## 2. What Brasscap has today

**How props are made (seen).** All in code. `src` has no loader for models or pictures. `src/chars/build.ts` builds
triangles with colour, gloss and a grain tag; `src/world/dress.ts` merges them into 50 m cells, with one material and
far blocks. This is a good base: a new still prop in a cell costs no draw.

**Triangles today (seen; I ran the builders outside the game).** Guns fill the first-person view with under 300.

| Piece         | Tri | Piece        |   Tri | Piece        |   Tri |
|---------------|----:|--------------|------:|--------------|------:|
| Rock          |  20 | Barrel       |   162 | Wagon        | 1,250 |
| Prickly pear  |  60 | Bench        |   116 | Well         |   515 |
| Crate         |  80 | Tent         |   117 | Coach (rail) | 2,428 |
| Grave marker  |  94 | Lantern      |   134 | Locomotive   | 4,104 |
| Steer skull   | 100 | Revolver     |   172 | Lever rifle  |   264 |
| Saguaro       | 252 | Coach gun    |   204 | Longhorn     |   332 |

**The whole dressed world (seen, in Node):** 3.83M triangles, 101 MB of buffers, 1.37M corners at 32 bytes each. Half of
those bytes are colour kept as four full floats.

**Signs (seen in code).** 86 different boards on one canvas of 2,048 x 2,816: 23 MB, about 31 MB with its smaller
copies, the same on the phone (worked out, not measured). It uses whatever fonts the device has. Past 128 boards it
silently draws none.

**Weak in close-up.** I opened about 50 stills, dated 3 December (`4624b34`):
- First-person guns are dark slabs that look alike; hands are mittens.
- Tents are blank beige slabs, crates plain boxes, hay yellow lumps, crosses plain sticks; the mission is a staircase of
  blank blocks; coach sides are plain with glowing blank windows.
- Shrubs are clusters of cones; Hollis's trees are green balls with diamonds.
- `docs/look/props/README.md` itself names Perdition's jail, chapel, shacks and gallows as weak (claimed).

**Bare places:**
- Main Street: a wide empty road, shut doors, one repeated stack of crates, signs hidden by porch roofs.
- No shop can be entered. A window is a painted room with a paper figure.
- The livery is a blank red wall: no horse, tack, hay or open door.
- The Halt's platform, the Tin Hand camp's floor, the pump hall and the ranch gate are nearly empty.
- The west portal is a few huge flat faces. The horizon is stepped grey boxes.

**Already good; do not remake:** the pump house engine, the Mother Lode's crystals, the Hollow's layout, Perdition's
street, the locomotive's outline.

**What the reviewers said (claimed, `docs/REVIEW-R2.md`):** the room scores 6.82. The rows assets can move are G4
composition, W10 built well, P2 no slop and P3 every square metre, all at 6. They name the flagstone rock pattern, pale
far mesas, an empty plain and flat hay.

**Room in the frame (claimed, `docs/look/budget.md`, at `653a65f`).** The phone's limit is 314 draws and 1.075M
triangles. Main Street uses 296 and 1.02M, Widow's Needle 299 and 0.85M, the pump house 144 and 0.17M. The desktop's
limit is 600 and 2.65M; its Main Street uses 412 and 1.65M.

## 3. The pack list

Ranked by how much of a player's time the pack is in view (my judgement).

**Rules for every piece:**
- **Core** is the piece as seen at 15 m. **Trim** is nails, straps, chips and rope, drawn only within about 20 m.
- Core has two layers: the bare shape, always drawn, no heavier than today's piece; and its parts, drawn to 75 m.
- "View" is the most a pack may add to its heaviest view, after what it replaces.
- "Draws" are the phone's. 0 means it goes in the place's cells.
- Pictures: none, except the shared print page (packs 7 and 8).
- Made by: **C** code, **B** Blender Python, **I** image to 3D, then cut back to flat facets, **S** a CC0 source, for
  shape only (no pack needs one).

| #  | Pack              | Core / trim  | Phone | Desk | Draws | By  |
|---:|-------------------|-------------:|------:|-----:|------:|-----|
|  1 | Rock and ledges   |    300 / 500 |   60k | 200k |     0 | C   |
|  2 | Hats and garments |  1.5k / 2.5k |   15k |  60k |     0 | B   |
|  3 | Far land          |     1.5k / 0 |   30k |  90k |     3 | C   |
|  4 | Guns and hands    |     8k a set |   12k |  25k |     2 | B   |
|  5 | Main St buildings |    2k / 5k   |   90k | 300k |     4 | C   |
|  6 | Plants, ground    |    150 / 350 |   50k | 200k |     6 | C B |
|  7 | Lamps and signs   |    150 / 500 |   15k |  40k |     1 | C   |
|  8 | Posters and paper |       2 / 30 |    2k |   5k |     0 | C   |
|  9 | Saloon            |  400 / 1.5k  |   80k | 250k |     4 | C B |
| 10 | Train and railway |    3k / 6k   |   50k | 150k |     6 | C   |
| 11 | Livery and tack   |  300 / 1.2k  |   40k | 120k |     2 | C B |
| 12 | Wagons            |  900 / 2.5k  |   20k |  60k |     1 | C   |
| 13 | Food and clutter  |     60 / 250 |   20k |  70k |     0 | C B |
| 14 | Tin Hand camps    |  250 / 900   |   40k | 130k |     2 | C B |
| 15 | Mine and lift     |  600 / 2.5k  |   70k | 220k |     4 | C   |
| 16 | Silver, crystal   |    100 / 300 |   20k |  70k |     2 | C   |
| 17 | Ranch             |  400 / 1.2k  |   40k | 140k |     2 | C I |
| 18 | Perdition         |  500 / 1.8k  |   50k | 160k |     2 | C   |
| 19 | Mission, graves   |  400 / 1.5k  |   40k | 150k |     1 | C I |

**Does it fit?** On the phone's Main Street, packs 2 to 8, 12 and 13 together add about 254,000 triangles and 17 draws.
There is room for 55,000 and 18 today, and for about 270,000 triangles if the far dressing is cut as part 4 says. So
that cut comes first. Draws stay tight whatever we do.

- **1 Rock and ledges.** Ledge cap, undercut shelf, corner block, rubble fan, rim lip, fallen slab, portal surround,
  step. *Goes:* canyon walls, both portals, the Needle, mesa feet. Big form stays in `tools/bake`. *Hero:* the west
  portal surround. *Pass:* within 20 m no bare flat face is wider than 4 m, and no blind judge names flagstones.
- **2 Hats and garments.** Six hats, duster, waistcoat, chaps, gun belt, bandana, boots, gloves, apron, shawl, Tin Hand
  coat. *Goes:* the drifter's back, then the cast, with the people lane. *Hero:* the drifter's hat and duster from
  behind. *Pass:* the coat hangs clear of the legs through a full run, and five people differ in outline at 30 m.
- **3 Far land.** Eight landforms: butte, long mesa, twin spires, arch, broken rim, talus hill, dry wash, far range;
  plus scrub bands. *Goes:* the ring past the playable edge. *Hero:* the view from the high rim. *Pass:* no stepped
  boxes and no repeat in one full turn, and three layers of haze can be counted.
- **4 Guns and hands.** Revolver, lever rifle, coach gun, buffalo gun, knife, hatchet, sabre; right and left hands with
  separate fingers, cuffs and gloves; shells and loose rounds. *Goes:* first-person aim, holsters, Fitch's wall. *Hero:*
  the revolver in the right hand. *Pass:* each gun is named correctly from its outline alone, the finger is on the
  trigger, no gap shows at the wrist, and the barrel meets the aim mark.
- **5 Main Street buildings and shop interiors.** Porch kit, false-front tops, shingle roof, open doors, sash windows,
  stairs, chimney, side and back walls; rooms for the mercantile, Fitch's, the sheriff, the assay office and the
  telegraph: counter, shelves, stove, safe, gun rack, cell, scales, key. *Goes:* `src/world/places/brasscap.ts`. *Hero:*
  Quint Mercantile, outside and in. *Pass:* walk in from the street on the phone with no stop, no wall in the camera,
  and three things to look at within 5 m. Open only rooms that a job uses.
- **6 Plants and ground.** Saguaro in three ages, prickly pear, cholla, ocotillo, agave, sage, two grasses, juniper,
  cottonwood, dead brush; pebbles, ruts, dung, hoof marks. *Goes:* scatter, in clumps by wash, slope and roadside.
  *Hero:* a clump of sage, grass and prickly pear at 2 m. *Pass:* no two like plants side by side, no cones, and the
  plain is never empty for 40 m along a road.
- **7 Lamps and signs.** Hanging lantern, bracket lamp, street lamp, mine lamp, candle, chandelier; hanging, board,
  window and trail signs. *Goes:* every place; signs move to where a porch cannot hide them. *Hero:* Fitch's hanging gun
  sign. *Pass:* every Main Street shop is read from across the road on the phone, and each lit lamp has a wick, glass
  and a hook.
- **8 Posters and paper.** Twelve wanted sheets, freight bills, a map, newspapers, labels, playing cards, a claim deed,
  the timetable. *Goes:* boards, walls, counters, crates. *Hero:* the wanted board by the sheriff. *Pass:* headline
  readable at 2 m on the phone, no false words, and names agree with the story.
- **9 Saloon.** Bar with brass rail, back bar with mirror and bottles, piano, card table, chairs, spittoon, stage,
  stairs, the brass bell itself. *Goes:* The Brass Bell. *Hero:* the back bar. *Pass:* a new player calls it a saloon
  from any still, and at least six people fit without anyone standing in furniture.
- **10 Train and railway.** Coach inside and out, locomotive cab and valves, truck and wheels, coupler, water crane,
  signal, switch stand, baggage cart, mail hook, platform goods. *Goes:* the loop, the Depot, the Halt. *Hero:* the
  coach that players fight in and on. *Pass:* windows show a room, and the roof holds up beside the hero's boots.
- **11 Livery and tack.** Open barn door, stalls, saddle, bridle, collar, blankets, hay bales and loose hay, feed bin,
  forge, anvil, shoes, pitchfork. *Goes:* Reed Livery, then the Lazy K. *Hero:* a saddle on a stall rail. *Pass:* a
  horse stands in a stall, straw meets the floor, and the wall is no longer blank.
- **12 Wagons.** Freight wagon, buckboard, stage coach, ore wagon, handcart, broken wheel. *Goes:* the street, trails,
  camps. *Hero:* the freight wagon, half loaded. *Pass:* spokes and iron tyre read at 3 m; wheels rest on the ground.
- **13 Food and small clutter.** Plates, beans, bread, coffee pot, mugs, bottles, jars, sacks, apples, cheese, tools,
  bucket, broom, books. *Goes:* on tables and counters already placed. *Hero:* a set table in the saloon. *Pass:* every
  table tells who just left it, and nothing hovers or looks like quest loot.
- **14 Tin Hand camps.** Sagging tent, bedroll, palisade with bark and lashings, lookout, stolen crates, gun rack, cook
  fire, flag, prisoner post. *Goes:* `src/world/places/camps.ts`. *Hero:* the leader's tent. *Pass:* cloth sags and is
  stitched, fights still have clear lanes, and the gang is known without a label.
- **15 Mine and lift works.** Head frame, cage, drum and rope, ore cart, points, timber set, pump parts, powder box,
  drill, tool rack, lamp shelf. *Goes:* the Consolidated, the Hollow, Underhalt. *Hero:* the lift cage and its drum.
  *Pass:* the rope runs true from drum to cage, and the hall has a used floor.
- **16 Silver and crystal.** Vein set, ore lumps, bars, crystals in three sizes, a broken geode, dust heap, assay
  samples. *Goes:* the mines, the assay office, the train's safe. *Hero:* a silver vein in a lit wall. *Pass:* silver
  reads as metal by one lamp, and is never mistaken for crystal.
- **17 Ranch.** Gate with brand, rail fence, trough, windmill head, chute, feed rack, porch goods, steer skull. *Goes:*
  the Lazy K, Pruitt, Hollis. *Hero:* the Lazy K gate. *Pass:* the gate frames a view worth a stop.
- **18 Perdition.** Jail, chapel, gallows, leaning shacks, dead sign, broken piano, boarded windows, dry well. *Goes:*
  `src/world/places/perdition.ts`. *Hero:* the gallows against the sky. *Pass:* no blank block, and an outline unlike
  Brasscap's.
- **19 Mission and graveyard.** Plaster wall with brick showing, arch, bell and yoke, door, pews, altar, saint, candles;
  six markers, iron fence, open grave. *Goes:* the mission, Boot Hill. *Hero:* the bell arch. *Pass:* no plain stacked
  blocks, and names on the graves can be read and belong to the story.

**Image to 3D: three pieces at most to start**, the steer skull, the saint and a stuffed buffalo head. The local tools
give one fused, unrigged mesh with baked shadows, in 15 seconds to 4 minutes (claimed,
`/Users/raynos/projects/localai/docs/3d-models.md`). Do not feed them pictures from the local Qwen-Image-2.1: its
licence bars product use (claimed, `docs/image-models.md` there).

## 4. The pipeline

**Source.** `art/packs/<pack>/` holds the script and one `pack.json`: name, size, place, camera, what it replaces,
colliders, licence. No zips or renders in git. Code pieces call `MeshBuilder`; Blender pieces export GLB.

**GLB is the exchange form, not the shipped one.** `tools/packs/make.mjs`, on the model of ND's, reads both kinds,
checks them, and writes one `.bin` and one `.json` a region into `public/packs/`. The game reads those into the
`Dresser`. Players download no GLB, and `GLTFLoader` is not needed.

**Drawing.** Merge what stands still into the cells, as today. Use instances for plants. Do not count on three's
`BatchedMesh` to pass the budget: on WebGPU it still sends one command a part, and three's own counter adds each one
(`node_modules/three/src/renderers/webgpu/WebGPUBackend.js`, lines 2147 to 2175; seen). Measure any gain apart.

**Levels of detail.** `Dresser.far(dist, fn)` leaves content out past a distance, in near cells and far blocks alike.
Layers add up and never swap: shape always, parts to 75 m, trim to 20 m. The trap: it works by cell, so one near crate
draws all the trim in its 50 m cell. Cap trim at 25,000 triangles a cell. First job: sort today's props this way,
starting with Boot Hill, the Tin Hand basin and the deep workings, which are 230,000 of the triangles at Main Street
(claimed, `docs/look/budget.md`; the rock's automatic simplifier does not fit flat-shaded props). Target: 150,000 of the
365,000.

**Pictures.** One print page for the zone, lettered at build time with one licensed font: 2,048 x 2,816 on desktop, half
each way on the phone, which is 6 MB in place of 23 before the smaller copies. Ship it as WebP.

**KTX2: no, on the iPhone.** Driftwood's packed character pictures crashed Safari's graphics process in the Simulator,
and its painted tiles were unpacked on phones for the same reason (claimed,
`../driftwood-clean-room/docs/v3/handover/smooth.md`). No real iPhone was tested. With one page we do not need it. ND
main ships 48 KTX2 files for surfaces; I did not check them on a phone.

**Memory.** Store colour as four 16-bit numbers: 32 bytes a corner becomes 24, about 11 MB saved today (check first that
no colour goes above 1). Keep all dressing under 110 MB of buffers; it is 101 now.

**Collision.** `pack.json` lists at most three boxes or posts a piece, sent to `solid` and `post`. Small clutter has
none. Never build a collider from the mesh.

**Loading by region.** `Dresser.finish()` merges the world once, at the start. So begin by loading every pack at the
start, with 3 MB in all as the limit. If a real phone cannot hold that, split into five Dressers: town, canyon and rail,
ranches and Boot Hill, Perdition, mines. That is real work, so measure first.

**Tests, on each merge:**
- Triangle caps, size within 2 cm, foot at zero, no broken numbers, a licence.
- Nothing stands in a door, on the rails or in a fight lane (pattern: ND's `tests/look/by-hand.test.ts`). Sign 129
  fails.
- `npm run bake` before `vitest`, or some tests pass silently. Then `npm run budget:check`, phone and desktop.

**Contact sheet for Jake.** One page, extending `src/world/props/kit-sheet.ts`: each piece in the game's light beside a
person's height, at 2 m and 15 m, with its triangles; beneath it the before and after from the real place, phone and
desktop. No studio renders: they hide dirt, contact and scale.

**From a branch to the game in one day:**
1. Write one line: place, camera, what it replaces.
2. Build in the pack's own folder, so lanes do not collide. `make.mjs` writes the region file and the sheet.
3. Add the piece to the place's list, one line each. The old code stays as the fallback until the new one passes.
4. Take the before and after pictures; run the tests.
5. Someone who did not make it judges it. Pass: the owner of main merges and publishes. Two failed rounds: drop it.

## 5. The order

| Step | What                                    | In parallel?         |
|-----:|-----------------------------------------|----------------------|
|    0 | `make.mjs`, three layers, print page,   | No. One lane, first  |
|      | and three proofs: crate, wagon, revolver|                      |
|    1 | A: rock (1), far land (3)               | Yes; owns the bake   |
|    1 | B: Main Street (5), saloon (9)          | Yes; owns the town   |
|    1 | C: guns, hands (4), garments (2)        | Yes; with people lane|
|    1 | D: lamps, signs (7), paper (8)          | Yes; feeds B         |
|    2 | A: plants and ground (6)                | After rock           |
|    2 | B: livery (11), wagons (12), food (13)  | After the saloon     |
|    2 | E: train (10), mine (15), silver (16)   | Yes; has spare budget|
|    3 | Camps (14), ranch (17), Perdition (18), | Yes; one place each  |
|      | mission and graves (19)                 |                      |

- Build the hero piece first. If it fails its pass mark, the pack stops there.
- Split `src/world/props/town.ts` (1,533 lines) in step 0: lanes will collide there.
- Never more than two packs waiting to be merged.

**Only Jake can settle:**
1. **Style.** `docs/LOOK.md` locks "faceted but rich"; other notes ask for a PS5 look. This list assumes rich facets, as
   in `docs/v3/art/look-a-*.jpg`. Smooth surfaces would need new budgets for all.
2. **Outside files.** `docs/REMASTER.md` allows one font family and nothing else. CC0 models or image-to-3D meshes need
   a yes. The list works without them.

## 6. What I did not check

- Any running game, motion or real phone. I ran no tests, build or budget check; frame numbers are from documents.
- 6,333 of the 6,342 ND models: measured, not looked at. Nor ND's private preview site, nor its new pages in play.
- Licences, beyond a word search and five notes. This is not legal advice. The local 3D tools on any western subject.
- Whether faults in the 3 December pictures are still live: holes in floors, torn rock.
- Whether the far dressing can fall to 150,000 triangles with the same skyline. Step 0 must prove it.
