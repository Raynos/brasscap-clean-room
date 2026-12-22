# Nalati and Pine Hollow: what Brasscap V3 should take

Read-only study, 22 December 2026. It builds on `driftwood-clean-room/docs/v3/research/nalati.md` and
`pine-hollow.md`. Rooms are under `/Users/raynos/projects/game-demos/`. In sections 1 to 3, paths belong to
the room being discussed. **Seen** = I read the code, parsed the file or opened the picture.
**Claimed** = a document or commit message says so.

## Short answer

- The best horse is Nalati's Blender horse, in the version the game ships. Do not drop it in whole. Rebuild
  Brasscap's mare as a faceted hero, using its skeleton lessons, gait code and leg solve.
- The ride handling is worth more than the mesh, and can be ported sooner.
- From Pine Hollow take air and sound: near-clear fog, shafts, motes, quiet before danger. Not its caves or horse.
- Both rooms spent their commits on breadth and proved the result with bots.

## 1. The horse

### Which version

| Version | Where | Verdict |
|---|---|---|
| V1 blocks | `src/actors/quadruped.ts` | R1 A8 = 6, "blockiest" |
| Code loft | `tools/horse/code/build.mjs` | 14,010 tris, superseded |
| Horse room | `nalati-horse-clean-room`, 80cb205 | source of the mesh |
| **In game** | `nalati-clean-room`, 610a04e | **best**, R2 A8 = 8 |

The game's copy adds trot, canter, gallop, a mind, coats, tail strands and the gallop look (7828e2a).
`nalati-side` holds references and spare motion files, not another horse.

### How it is built (seen)

- **Mesh:** scripted Blender Python, about 2,730 lines in `nalati-horse-clean-room/blender/` (`anatomy.py`,
  `cage.py`, `sculpt.py`, `rig.py`, `relax.py`, `lods.py`). Half a quad cage, mirrored, with muscle masses.
- **Skeleton:** 45 bones plus 13 helpers that take half a joint's turn, so knees and hocks keep their volume. It
  has shoulder blades and pasterns, which Brasscap's mare lacks. The GLB files hold **no animations**.
- **Gaits:** `src/actors/gait.ts`, 1,221 lines of plain TypeScript with no imports. The stride advances with
  distance covered. Feet lock to the world on landing. It has both leads and reports each footfall. A cheap
  mode serves herds.
- **Curves:** four JSON files of about 5 KB. Only walk and gallop come from a source clip (Quaternius, CC0). The
  trot is a blend of the two and the canter is a retimed gallop (`tools/horse/motion/make.mjs`).
- **Legs and rider contact:** `src/actors/horse-body.ts`, 1,806 lines. Each joint has a reach limit. The body
  gives the seat, stirrup and rein points, and the boots and hands go to them. Reins sag in eight parts.
- **Mane and tail:** layered cards moved in the vertex shader, plus tail strands (5bc4a42, de49903).
- **Turning:** the horse leans, takes its lead from the turn, and steps its feet back under it when standing.

### What it costs (seen, by parsing the files in `public/horse/`)

| File | Size | Triangles |
|---|---|---|
| `horse.glb` | 467 KB | 13,915 |
| `horse-mid.glb` | 169 KB | 3,945 |
| `horse-far.glb` | 54 KB | 865 |
| `horse-n.webp`, `horse-m.webp` | 406 + 94 KB | none |

It uses one material and 58 joints. I did not measure frame time. Foot slide is claimed at 0.63 cm or less in
every gait, down from 37 to 59 cm in V1 (`docs/FEEL.md`).

### What still looks wrong (my eye, against Red Dead Redemption 2)

Standing 5 m away, the outline and anatomy convince. I would place it near a late PS3 game, not a PS5 one.

1. The neck stays upright at canter and gallop. The RDR2 horse stretches low and forward. This is the largest gap.
2. The rider holds one upright pose. In RDR2 the rider crouches over the withers on slack reins. (7828e2a claims
   a 45 degree back at gallop; the frames I saw did not read that way.)
3. The canter crouches, and the forelegs reach like a lunge.
4. The coat looks like smooth plastic, the tail is a wedge and the mane a saw-edged slab.
5. The hindquarters bulge at a gallop. Only 15 of 36 skin regions pass the room's own check (claimed).
6. Gallop to stand takes about a second, with no gathering steps visible in a 2 fps strip.
7. In `docs/look/horse-mind/stand-side-real.mp4` the body barely changes across eight sampled frames, and the
   hind feet stand close together on their toes.
8. The tack is thin and steppe in style, not western.

R2 reviewers also name flat-card hair, and stiff shoulders and reins on a slow pivot. Dust and a herd hide much of it.

### Brasscap's mare today (seen)

- `src/chars/steed.ts` builds her in code: **2,308 triangles saddled, 28 bones**, one material, five coats, full
  western tack. Her faceted outline, tack and blaze fit the people around her.
- Weak points: pipe legs, stiff head and neck, small tail, upright rider, faint contact shadow.
- Her feet are solved in body space, not locked to the ground. She has no ground height per hoof and one lead.
  Dust starts at **four fixed points** (`HOOVES` in `src/game/horse.ts`), not at the moving hooves.
- She already steps round posts (`wayRound`). At a wall, `bump()` cuts her speed to what little she moved, which
  matches the R2 complaint that walls stop her dead.
- **`docs/media/clips/horse-gallop.mp4` shows no horse** in the 14 frames I sampled; the drifter seems to run on
  foot. I did not find the cause. The scripted mount in `tools/media/clips.js` is the first suspect. The one good
  view of her that I found is 8 to 10 s into the 30 s trailer.

### Can it be ported?

Whole, no: a smooth, half-real body clashes with faceted people, its shaders are WebGL GLSL where Brasscap needs
TSL, and its tack is wrong. In parts, yes. Build **Mare 2**:

| Keep from Brasscap | Take from Nalati |
|---|---|
| Faceted look, coats, all tack | Proportions, muscle masses |
| `Steed` API, race and enemy use | Shoulder blade, pastern, helpers |
| Rear, slide, snort, whistle | `gait.ts`, footfall events, leads |
| Stamina, jump, refusal | Leg solve with reach limits |

What must change:

- **Mesh:** aim for 4,000 to 6,000 triangles near, about 1,500 mid and under 1,000 far. Trial first: flat-shade
  `horse-mid.glb` with vertex colour, and see whether the anatomy survives faceting.
- **Colour:** `COLOR_0` holds masks (coat, points, white), not colour. Turn them into vertex colour or a TSL node.
- **Fit:** the seat is at 1.40 m there and 1.58 m here, on a longer body. Refit seat, irons, rider and collider together.
- **Speed:** Brasscap gallops at 13 m/s and Nalati at 14.8, so the stride bands need resetting.
- **Motion:** author a true trot and canter. At gallop, stretch the neck and lift the rider out of the saddle. Add
  pivot steps and a gathered stop.
- **Hair:** chunky faceted locks on spring bones, no cards.
- **Must still work:** train roof, bridges, first person, race, enemy riders.
- **Budget:** the phone ceiling is 1,075,000 triangles and Main Street already draws 1.02 million (`NEXT.md`).
  One near mare fits. A street of them needs the lower levels.

**Licences (seen):** the mesh is scripted in the owner's own rooms, which have no LICENSE file. The curve source
is CC0. A spare clip in `nalati-side/refs/horse-motion-candidates/` is CC-BY 3.0 and would need credit.
`nalati-side/refs/rdr2/` is private reference: never commit it. Nalati's `docs/CREDITS.md` omits the trot, canter
and gallop files.

### The ride (code seen in `src/actors/player.ts` and `steed.ts`, results claimed in `docs/FEEL.md`)

| Rule | Claimed result |
|---|---|
| `ALONG`: turn along a wall, keep 92% of the step | not stopped dead |
| `ROUND`: look 1.3 s ahead, lean past trunks | still glances some |
| `LONG`: chest and croup spheres, not one post | nose stays out |
| Stand to gallop | 3.15 s to 2.00 s |
| Whistle to mounted | 4.7-79.5 s to 1.1-4.0 s |
| Use things from the saddle, 4.5 m | 67 to 595 of 606 |
| Longest stop, sloppy-rider test | 55.2 s to 0.5 s or less |

The gallop camera now comes **in and low**: 5.2 m back and 2.3 m up, from 7.8 m and 3.2 m (7828e2a). Before that the
horse shrank as it sped up. Dust follows the hoof and the ground type (`src/play/gallop-fx.ts`). M8 still stayed at 7:
R2 found mounting fiddly and the first mare slow. Good rules did not make up for a weak first ride.

## 2. The rider experiment

`nalati-rider-clean-room`, 21 commits, last 4064344. The near body has 27,914 triangles and 66 joints, 28 of them
fingers, with 5.4 MB of maps.

- **Tried:** six body rounds; face rounds with card beards, sharper planes and then a new nose; coats, hats and
  outfits; one shared kit.
- **Worked (seen):** the costume outline, the hat, coat skirts that part in the saddle, five-finger hands, and one
  kit that can dress many people.
- **Uncanny (seen):** everybody shares one head. Dead stare, brows and lips like stickers, large ears, shiny skin,
  mannequin shoulders. The plainer early face in `docs/look/rider/board.jpg` reads better than nose round 6.
- **Why it failed:** `ROUNDS.md` opens with "The face is a mannequin's" and at round 6 still says "nothing is ready
  to port yet". Jake ended the face rounds. No clips were made, so V1's 18-joint walker drives the new body. At R2
  the look rose to 7 (A1) while hero motion fell to 5 (A2).
- **For Brasscap:** faces score 7 (A6). Keep them stylised. Spend on motion, outline and acting.

## 3. Pine Hollow: air, fear, sound, secrets

### What I saw in the pictures (`docs/media/`)

- `features/dawn-mist-p.jpg` is the best: dark near trunks, pale depth, sun on the path. Depth makes the mood.
- `features/the-lodge-horse-d.jpg`: one good shaft over a bridge. The horse is a glossy lump with a leg flung sideways.
- `golden/stillwater-in-the-mist-d.jpg`: grey and flat, with a rock across the lens.
- `golden/glimmerdeep-d.jpg`, `golden/the-great-forge-d.jpg`: murky and empty. Brasscap's Mother Lode and Hollow
  goldens already look better.

### What to take

- **Fog that is clear near you** (`src/core/gfx.ts:24-41`). The first metres carry about a third of their haze,
  height thins it, and it glows toward the sun. Brasscap's phone storm golden is nearly one orange value with little
  depth. Try this curve there first.
- **Shafts and motes** (`src/world/atmos.ts`, 160 lines). 240 shafts (150 on a phone) are quads along the sun line.
  They blaze only when you look sunward, and fade near the lens. 600 motes (320 on a phone) sit in a box that wraps
  round the camera. Each set is one draw. Use shafts at mine mouths, slot canyons and saloon windows, and the box
  for storm grit. Rewrite in TSL.
- **Quiet as fear** (`src/audio/ambience.ts`, `src/main.ts:677`). As foes wake, birds thin by up to 90% and a low
  three-note drone rises. In Brasscap, raise it **before** the ambush, so the quiet is the warning.
- **A cave that breathes** (same file). Low rumble, moving air, a thin moan, drips, and a far pebble fall or thud every
  8 to 22 s. Brasscap's cave plays a drip, creak or pick every 1.2 to 4 s. It needs gaps and a rare far thud.
- **Secrets that start with a person** (W8 = 8). Rumour, journal line, named place, own prompt, paid twice.
  `src/game/life/finds.ts` aims for something new every 20 to 40 s of walking. The minimap spoils some stashes.
- **Events you see coming** (W11 = 8). A horn, smoke, distance and a 30 s countdown (`src/game/life/herald.ts`),
  hunters who answer, and a loss that leaves barricades or cold fires (`src/game/life/scars.ts`).

I found mood in Pine Hollow but little planned dread. For the storm I suggest this order (my design, not a port): a
wall on the horizon, a horn, the world going quiet, grit, then shapes at 15 m.

### A Brasscap gap this turned up (seen in code)

`src/audio/ambience.ts` has a full **storm bed** with sand hiss, howl and far thunder. I found nothing that turns it
on: `src/game/audiobridge.ts:335-345` sets only wind, canyon, cave and town. The storm plays one `storm_wind` loop.
`docs/BORROW-R2.md` also lists the storm under "Not this round". V3 should bring it back.

## 4. Why hundreds of commits barely moved the score

| Room | R1 | R2 | Commits |
|---|---|---|---|
| Nalati | 6.16 (62b9bfe) | 6.26 (08bc26a) | about 1,475 in all |
| Pine Hollow | 5.40 (3602db8) | 6.42 (035c546) | 592 between |

Pine Hollow did gain a point, but its polish theme moved only from 5.33 to 5.50. Nalati stood still. The causes
below are my reading:

1. **Everything at once.** In Nalati 12 rows rose, 14 fell and 28 held. The net gain equals one new loading screen.
2. **Judging came last.** Nalati capped look loops, skipped bake-offs and kept reviewers for the final gate. Six of
   ten R1 gaps came back in R2.
3. **Green tests, bad game.** Nearly every gate passed while Jake's own play found riding bad and herding very hard.
   That play came on the last day.
4. **Beauty without motion.** A better hero body with no clips lowered the motion score.
5. **The basics capped the rest.** Camera, prompts, snags and the opening pulled other rows down.
6. **"Ship as short".** A named shortfall became permission.

**Brasscap must not:** open every front at once; close a row before a person has played it on a phone; accept a clip
nobody watched; add content before the lens, snags and fight reads are fixed; chase realism its style does not need.

## 5. What to port, best first

S = under 200 lines, M = 200 to 800, L = more. Sizes are my estimates.

| # | What | Size | Needs |
|---|---|---|---|
| 1 | Slide along, steer round, long body | M | `src/game/horse.ts` |
| 2 | Sloppy-rider test, stuck scan | M | 1 |
| 3 | Low gallop camera, dust by hoof | M | lens fix |
| 4 | Fast whistle, saddle reach | S | prompt order |
| 5 | Turn on storm bed, danger quiet | S | none |
| 6 | Near-clear fog curve, grit box | S | TSL |
| 7 | `gait.ts` with planted feet | L | leg solve |
| 8 | Mare 2 mesh, bones, tack refit | L | 7 |
| 9 | Rider seat, neck, stops, pivots | M | 7, 8 |
| 10 | Shafts and motes | S | TSL, budget |
| 11 | Herald and scars | M | storm, raids |
| 12 | Rumour to cache chain, finds | M | journal |

Sources in `nalati-clean-room`, by row (rows 5, 6 and 10 to 12 use the Pine Hollow files in section 3):

- 1: `src/actors/player.ts` lines 104-156, 1272-1310 and 1682 on; 60a6663, bf2224f, f39190c, 4392391.
- 2: `tests/arcade-horse.test.ts`, `tests/arcade-ride-fixture.ts`, `tests/mounted-body.test.ts`,
  `tools/gate/stuck-scan.mjs`.
- 3: `src/play/gallop-fx.ts`, 7828e2a. 4: `docs/FEEL.md`, `FETCH` and `SADDLE_REACH`.
- 7: `src/actors/gait.ts`, `src/actors/horse-body.ts`, the gait JSON, and `tools/motion/slide.ts` as the meter.
- 8: `tools/horse/room/`, `public/horse/horse-mid.glb`. 9: `src/actors/animator.ts` from about line 573.

Rows 1 to 6 need no new models. Give rows 7 to 9 to one owner as one job: a new body on old motion repeats Nalati's rider.

## Not checked

- I ran no game, build, test suite, server or browser, and measured no frame rate or load time.
- I heard no sound. The audio notes come from code.
- I saw clips as strips at about 2 fps, so I cannot judge smoothness. Some gallop strips show an earlier horse build.
- I read parts of the long decision and feel logs, and opened a small share of each room's pictures.
- Nobody has tried faceting `horse-mid.glb`. That step is an idea, not a result.
