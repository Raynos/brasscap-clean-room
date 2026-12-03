# Blind critic, round 8

**Not clean. Mean score 5.7 of 10. 19 broken faults named.**

The set is the same world as the paintings and the same light. It is not
yet the same finish. The paintings carry three scales of information on
every rock, roof and stretch of ground. The frames carry one or two. The
whole-frame detail measure is below the painting in 18 of 21 frames.

## 1. What I read, what I did not, how the numbers were made

Read:

- `docs/REMASTER-MANUAL.md`, step 6 of the loop (the blind critic) and
  section 8 (the hunt list). Nothing else was opened.
- The 21 frames in `.shots/critic-r8/golden/`.
- The 20 paintings they are judged against in `docs/look/target/`
  (19 lenses, plus `exploring-p.jpg` for the phone frame).

Not read: `docs/LOOK.md`, any earlier critic round, `docs/look/play/`,
`docs/look/caves/`, `docs/plans/`, `docs/round-1/`, `docs/ROUND-1.md`, any
diff, any source file, any other folder under `.shots/`. The game was not
run. `git log` was not run.

Seen by accident:

- The session opened with a git status note that listed five recent
  commit subjects. They said the crystals and the pump house had been
  changed lately, that a caves write-up exists, and that the high mesa's
  sand was made redder. I did not act on this. Those frames were judged
  from the pictures like the rest.
- To find step 6 and section 8, I listed the manual's headings. That
  printed the first line of each numbered item in sections 1 to 7. So I
  saw technique names (for example "windows with rooms behind them" and
  "a quiet HUD ... bars fade when full"). I did not open those sections.
- A listing of `docs/look/target/` showed the file names of paintings
  for lenses that are not in this round. I did not open them.

How the numbers were made, all with ImageMagick:

- Whole-frame numbers are on the image scaled to 720 wide.
- Detail is the mean of the difference between the grey image and the
  same image blurred by 3, times 100.
- Lum and sd are the mean and standard deviation of grey, 0 to 1.
- Sat is the mean HSL saturation.
- Box numbers are on the full-size image, not scaled: mean RGB, lum, sat
  and the same detail formula inside the box. Box detail is therefore
  only comparable with other box detail, not with the whole-frame table.
- Boxes are `x range, y range` in the 1440x900 frame. For `play-p.jpg`
  they are in its own 804x1748.
- F is the frame. P is the painting, same box unless said.
- Every box named below was cut as a crop and looked at before it was
  cited. One item is marked low confidence.

How I looked: each frame was set above its painting and read whole. Then
each was cut into crops and searched against the hunt list. Stills only.
Nothing here is about motion.

## 2. Scores

10 is "could hang beside the painting". 5 is "the same place, plainly a
lesser picture".

| Frame                  | Score | Why                                     |
|------------------------|-------|-----------------------------------------|
| saloon                 | 7.5   | Closest of all. Sky and front hold up   |
| depot                  | 7.0   | Reads right. Plain walls, bare ground   |
| main-street            | 6.5   | Good light. Soft buttes, bare street    |
| perdition              | 6.5   | Strong layout. Smooth cliff, flat sun   |
| play                   | 6.0   | Quiet HUD. Flat hero, soft rock         |
| mission-from-boot-hill | 6.0   | Good shape. Dull streaky rock, box hills|
| needles                | 6.0   | Grand view. Ruled haze, blurred cliffs  |
| camp                   | 5.5   | Fine stockade. One plant, box rocks     |
| canyon                 | 5.5   | Good trestle. Striped water, mauve wall |
| hollow                 | 5.5   | Lively. White lanterns, flat fronts     |
| lazy-k                 | 5.5   | Dark, soft cliff. Hay hangs in the air  |
| long-drop              | 5.5   | Hot orange ground. Plain winch          |
| mission                | 5.5   | Flat blocks. Glowing well. Empty plain  |
| mother-lode            | 5.5   | Good crystals. Chequered wall, no dark  |
| widows-needle          | 5.5   | The needle is the dullest thing in view |
| play-p                 | 5.5   | Soft and dim. Hero has no ground shadow |
| pump-house             | 5.0   | Half the frame is an empty lit floor    |
| town-from-above        | 5.0   | Chequer roofs on bare red ground        |
| west-portal            | 5.0   | Good track. Shard bushes, mauve smear   |
| high-rim               | 4.5   | Empty plain, box hills, facet bushes    |
| storm                  | 4.5   | One muddy value. No sky, no depth       |

Mean: **5.7** (119 over 21 frames).

## 3. Measures

Whole-frame numbers at 720 wide. `play` is set against the main-street
painting and `play-p` against `exploring-p`.

| Frame                  | Det F | Det P | Lum F | Lum P |
|------------------------|-------|-------|-------|-------|
| camp                   | 3.39  | 4.06  | 0.389 | 0.346 |
| canyon                 | 3.69  | 4.93  | 0.249 | 0.298 |
| depot                  | 2.98  | 3.67  | 0.453 | 0.428 |
| high-rim               | 2.27  | 3.92  | 0.447 | 0.435 |
| hollow                 | 2.91  | 3.48  | 0.298 | 0.297 |
| lazy-k                 | 2.84  | 4.56  | 0.347 | 0.402 |
| long-drop              | 3.13  | 3.26  | 0.455 | 0.387 |
| main-street            | 3.44  | 4.07  | 0.398 | 0.427 |
| mission                | 2.21  | 3.39  | 0.410 | 0.462 |
| mission-from-boot-hill | 1.51  | 1.01  | 0.515 | 0.521 |
| mother-lode            | 4.58  | 4.15  | 0.296 | 0.245 |
| needles                | 2.86  | 2.92  | 0.475 | 0.451 |
| perdition              | 3.20  | 4.58  | 0.470 | 0.460 |
| pump-house             | 1.95  | 2.41  | 0.235 | 0.237 |
| saloon                 | 3.30  | 4.04  | 0.428 | 0.432 |
| storm                  | 1.54  | 1.58  | 0.530 | 0.587 |
| town-from-above        | 2.82  | 4.96  | 0.368 | 0.424 |
| west-portal            | 2.86  | 3.64  | 0.349 | 0.368 |
| widows-needle          | 3.78  | 3.34  | 0.385 | 0.330 |
| play                   | 3.56  | 4.07  | 0.391 | 0.427 |
| play-p                 | 2.09  | 3.64  | 0.413 | 0.492 |

| Frame                  | sd F  | sd P  | Sat F | Sat P |
|------------------------|-------|-------|-------|-------|
| camp                   | 0.130 | 0.124 | 0.430 | 0.433 |
| canyon                 | 0.121 | 0.132 | 0.413 | 0.443 |
| depot                  | 0.133 | 0.124 | 0.493 | 0.457 |
| high-rim               | 0.112 | 0.138 | 0.463 | 0.493 |
| hollow                 | 0.145 | 0.112 | 0.462 | 0.429 |
| lazy-k                 | 0.110 | 0.127 | 0.518 | 0.563 |
| long-drop              | 0.138 | 0.111 | 0.618 | 0.461 |
| main-street            | 0.136 | 0.134 | 0.493 | 0.476 |
| mission                | 0.115 | 0.141 | 0.471 | 0.534 |
| mission-from-boot-hill | 0.141 | 0.133 | 0.468 | 0.573 |
| mother-lode            | 0.162 | 0.177 | 0.392 | 0.420 |
| needles                | 0.128 | 0.124 | 0.585 | 0.630 |
| perdition              | 0.150 | 0.160 | 0.550 | 0.624 |
| pump-house             | 0.116 | 0.117 | 0.456 | 0.427 |
| saloon                 | 0.121 | 0.118 | 0.450 | 0.476 |
| storm                  | 0.082 | 0.105 | 0.469 | 0.599 |
| town-from-above        | 0.120 | 0.130 | 0.508 | 0.488 |
| west-portal            | 0.157 | 0.161 | 0.441 | 0.465 |
| widows-needle          | 0.144 | 0.109 | 0.458 | 0.490 |
| play                   | 0.130 | 0.134 | 0.469 | 0.476 |
| play-p                 | 0.126 | 0.147 | 0.414 | 0.516 |

What the table says:

- Detail is below the painting in 18 of 21 frames. The widest gaps are
  town-from-above (2.82 against 4.96), high-rim (2.27 against 3.92),
  lazy-k (2.84 against 4.56) and play-p (2.09 against 3.64).
- Three frames are above the painting on detail. In mother-lode and
  widows-needle the extra is bright vein and strata lines, not form. In
  mission-from-boot-hill it is cloud streaks.
- Long-drop is the one frame far over on saturation (0.618 against
  0.461). Storm is the one far under (0.469 against 0.599).
- Storm has the lowest spread of any frame (sd 0.082).

## 4. Broken

Nineteen faults. Each names frames, a box, what is seen, the measure and
the hunt-list item. Causes are guesses and are marked so.

**1. Rock faces are smeared where the paintings cut clean blocks.**
The buttes and canyon walls carry soft blotches, like flaking paint, and
wavy contour lines. The painted rock is stacked blocks with crisp edges,
rubble at the foot and trees on top. The white strata lines are sharp,
so they sit on the blur like tape.

- main-street, butte, x 200-700, y 120-300: box detail F 2.07, P 3.46.
- lazy-k, left cliff, x 0-600, y 0-400: detail F 1.36, P 2.90. Lum F
  0.279, P 0.377. Sat F 0.57, P 0.76. The cliff also carries hard-edged
  dark triangles on the soft base (x 130-250, y 320-400).
- perdition, cliff, x 740-1240, y 100-480: detail F 1.84, P 3.55. The
  face is a smooth swirl with no ledges.
- canyon, left wall, x 0-500, y 60-340: detail F 1.47, P 2.17.
- camp, left wall, x 0-500, y 60-360: detail F 1.92, P 2.44.
- west-portal, wall, x 0-600, y 0-200: detail F 1.21, P 1.73. Sat F
  0.34, P 0.44.
- mission-from-boot-hill, butte, x 450-950, y 250-750: sat F 0.60, P
  0.73. Dark vertical streaks run down it like wood grain.
- Also seen in play, play-p, high-rim, needles and long-drop.

Hunt list: Scale (noise of one size, the middle scale is missing).
Guess: a low-resolution or heavily filtered rock texture laid over smooth
normals, so the mesh facets never show as lit and shaded planes.

**2. The far land is empty.**
Where the paintings fill the plain with trees, scrub, cactus, tracks and
dust, the frames show a smooth orange sheet.

- high-rim, plain, x 0-1440, y 150-400: box detail F 1.29, P 3.47.
- town-from-above, plain beyond the town, x 720-1440, y 60-260: detail
  F 1.32. The painting's same ground (x 720-1440, y 260-460) is 5.53.
  About fifteen cactus of one kind stand on it.
- mission, plain behind the ruin, x 0-560, y 290-420: nothing on it.

Hunt list: Scale (bare ground between set pieces; one species of plant).
Guess: scatter stops at a short range from the camera or the town.

**3. Far mesas are stacked boxes.**
The mesas on the horizon are flat slabs with ruled edges and a white
stripe, like cardboard steps. The painted ones are soft, broken shapes.

- high-rim: x 0-200, y 90-190. x 380-550, y 115-190. x 960-1090, y
  125-190.
- mission: x 440-540, y 230-300. x 1310-1345, y 240-295.
- mission-from-boot-hill: x 200-370, y 745-805. x 1140-1400, y 705-805.
- needles: x 935-1000, y 165-230. x 1075-1105, y 115-215.
- long-drop: x 915-965, y 70-92.

Hunt list: Scale (razor edges and facets; perfect symmetry).
Guess: far stand-ins built from a few extruded boxes with no silhouette
noise.

**4. Needles: the haze ends on a ruled line.**
needles, x 820-1440, y 150-260. A flat yellow band of haze sits under a
pink sky and its top is a straight edge at y 156. Across x 1270-1420 the
blue channel falls from 124 to 100 between y 152 and y 156. In the
painting it drifts from 109 to 97 over twenty rows. The band's colour is
near the painting's (F 207,141,71; P 229,136,78). The edge is the fault.
Two flat yellow blobs in the sky (x 990-1095, y 40-100 and x 890-960, y
75-125) read as discs, not cloud.

Also under this head: perdition's sun (x 195-255, y 125-180) is a flat
pale disc with no hot core and no glow. Lum F 0.90, P 0.97.

Hunt list: Air (fog of a colour the sky does not have; a flat sky).
Guess: height fog with a hard cut-off, or a fog plane seen edge on.

**5. Storm is one muddy value.**
storm, whole frame. The painting is a dust storm under an open sky with
the needle glowing through it. The frame has no sky. A canyon wall fills
the top and everything sinks to pink-brown.

- Whole frame: sd F 0.082, P 0.105. Sat F 0.469, P 0.599.
- Darkest one percent: F 0.318, P 0.200. Nothing in the frame is dark.
- The needle, x 520-880, y 300-600: sat F 0.38, P 0.63. Lum F 0.47, P
  0.53.
- The hero's face is a blank pale block (x 718-737, y 594-610).

Hunt list: Air (fog flattens near and far alike); Choice (no brightest
point).
Guess: one fog colour and density over the whole depth, with no sun
scatter and no shade left under it.

**6. Widows-needle: the needle is the dullest thing in the frame.**
widows-needle, needle, x 520-880, y 300-600. The painting lights the
needle's left flank orange against a wall in shade. The frame lights the
wall and leaves the needle mauve.

- Needle's left flank, x 560-680, y 300-600: F 109,48,59, lum 0.24, sat
  0.40. P 200,71,47, lum 0.38, sat 0.70.
- Wall behind, x 1000-1400, y 300-550: lum F 0.41, P 0.29.
- So the frame has the figure darker than its ground. The painting has
  the reverse.

Hunt list: Light (shade one flat colour); Choice (no brightest point).
Guess: the needle stands wholly in a cast shadow and gets no bounce or
rim to pick it out.

**7. Lazy-k: hay hangs in the air.**
lazy-k, x 240-274, y 432-461. Two yellow blocks float in front of the
cliff, above and left of the hay cart. Nothing holds them and they cast
no shadow.

Hunt list: Breaks (a floating part; a prop hovering).
Guess: a hay stack placed at the wrong height, or its lower bales
culled.

**8. Hollow: the lanterns burn white.**
hollow, x 440-1000, y 130-330. The string lanterns are white and pale
pink and they clump into a bright knot at x 850-980, y 160-280. The
painting's are amber with a few red ones.

- One lantern glass, x 922-934, y 240-256: F 251,226,200. A painted one
  (x 963-973, y 208-222): 242,201,99.
- The frame is a roofed cave and the painting is under open sky. That
  is not counted as a fault here.

Hunt list: Light (everything glowing); Choice (no brightest point).
Guess: emitter strength too high for the tone map, so the amber clips
toward white. The lanterns are also drawn larger than painted.

**9. Hollow: track drawn flat on the floor, same pebble pyramid twelve
times.**
hollow, x 0-500, y 500-880. Dark curved bands with cream dashes lie flat
on the dirt with no rail or tie standing up. About twelve identical
cream pyramids sit along them.

Hunt list: Scale (one colour per face; even spacing).
Guess: a decal standing in for track, and one rock mesh instanced with
no change of size or turn.

**10. Mother-lode: the wall is a diamond chequer.**
mother-lode, x 0-1440, y 0-400 (clearest at x 360-1080, y 0-330). The
wall is wavy bands, each cut into dark and light diamonds in turn. It
reads as a pattern, not rock.

- Wall box, x 0-1440, y 0-300: lum F 0.213, P 0.171.
- Whole frame: middle value F 0.271, P 0.212. Darkest one percent F
  0.047, P 0.027. The cave is lighter and flatter than painted.
- The floor veins (x 700-1260, y 560-890) are broad, many and equally
  bright, so no one place is the brightest.
- The painting sets warm sand and three amber lamps against the blue.
  The frame has almost no warm note.
- The frame's camera is not the painting's. The painting looks through
  a timber frame and a hopper. The frame is an open view. It was judged
  as a picture of the same cave.

Hunt list: Scale (visible tiling); Choice (no brightest point).
Guess: a strata texture with a facet tint that alternates by triangle.

**11. Pump-house: half the frame is an empty, evenly lit floor.**
pump-house, x 0-1440, y 560-900. Pebble noise of one size from edge to
edge. No barrel, crate or rock. The lamp posts and the hero cast no
shadow on it. The painting puts a lilac rock shelf, barrels and long
lamp shadows there.

- Floor box, x 360-1080, y 600-900: detail F 1.27, P 1.71.
- The walls here and the roof in hollow (x 0-1440, y 0-200) are crack
  cells of one size.
- The engine is flat green and red with no rivets or bands.

Hunt list: Scale (bare ground between set pieces; noise of one size);
Light (lamps that throw no pool).
Guess: local lights have no shadows and a wide, even falloff.

**12. Town-from-above: chequer roofs on bare red ground.**
town-from-above, roofs, x 380-1000, y 440-840. The roofs are big light
and dark squares. The painting has rows of shingles.

- Roof box, x 480-680, y 640-760: detail F 1.85, P 4.84.
- Ground between buildings, x 700-1000, y 620-800: sat F 0.44, P 0.36.
  Detail F 1.60, P 2.65. No tufts, ruts or prints.
- Few windows are lit. The painting has a lit window on most buildings.
- Whole frame detail F 2.82, P 4.96. This is the widest gap in the set.

Hunt list: Scale (visible tiling; bare ground between set pieces).
Guess: a shingle texture whose tile size is far too large at this
distance.

**13. One plant, evenly spread. Bushes that read as rock shards.**

- camp, x 0-560, y 520-850: one kind of yellow spike tuft, each on a
  solid yellow base, spaced like a grid.
- long-drop, x 0-560, y 480-860: the same one tuft over the whole left
  half, with white pebbles of one size.
- west-portal, x 1040-1440, y 400-800: olive pyramids with hanging
  spike triangles. Flat faces, razor edges.
- lazy-k, x 830-960, y 620-800: grey-olive shard clumps. They read as
  broken rock.
- high-rim, x 1000-1440, y 540-900 and x 0-180, y 300-500: bushes and
  a cactus built from a few large flat polyhedra.

Hunt list: Scale (one species of plant; even spacing; razor edges and
facets).
Guess: one tuft mesh on a uniform scatter, and low-poly canopies with
flat normals and no leaf cards.

**14. Rocks are plain boxes.**

- camp: x 215-350, y 740-825 and x 400-530, y 555-625. Beige boxes, one
  colour per face.
- west-portal, slope, x 0-420, y 280-520: flat orange tiles lying on
  the mauve slope with no shade under them.

Hunt list: Scale (one colour per face; razor edges and facets); Light
(no dark line at the ground).
Guess: untextured box meshes with no contact shade.

**15. Built things are flat, one colour to a face.**

- mission, ruin wall, x 400-600, y 610-840: detail F 0.91, P 2.27. One
  flat orange per block. A crack is three thin lines. No plants at any
  wall foot.
- hollow, store front, x 260-750, y 140-460: coloured boxes with no
  planks.
- perdition, jail, x 950-1260, y 480-800: pale blocks with a grid of
  joints.
- depot, gable, x 420-670, y 310-390: lum F 0.63, P 0.37. Detail F
  2.08, P 5.24. A bright cream panel.
- long-drop, winch and barrel, x 340-500, y 250-360: plain cylinders,
  no rope. The lamp at x 283-305, y 368-440 is a leaning stick with a
  yellow ball.
- west-portal, arch stones, x 690-940, y 180-420, and shed, x 250-425,
  y 455-585.

Hunt list: Scale (one colour per face; razor edges and facets).
Guess: flat colour materials with no bevel, plank or wear pass.

**16. Mission: the well glows from inside.**
mission, x 630-800, y 580-650. The inner wall of the well is flat
yellow-green and brighter than the stone around it.

- Inner wall, x 650-780, y 590-630: F 176,128,56, lum 0.52. The painted
  well (x 650-780, y 640-680): 173,92,64, lum 0.42.
- Low confidence: a wall block juts over the well's side with a dark
  gap under it (x 600-700, y 715-780). It may read as unsupported.

Hunt list: Light (everything glowing; light with no visible source).
Guess: the well's inner faces take sun or bounce that the rim should
block.

**17. Canyon: stripes on the water, a hard line at the shore.**

- canyon, x 900-1010, y 680-810: white zigzags and straight dashes on
  the water. They read as a stretched texture.
- canyon, x 0-420, y 640-790: sand meets teal on a clean line. No foam,
  no wet band, no stones.
- Water, x 60-180, y 800-850: lum F 0.22, flat teal. Painted water (x
  330-450, y 800-850): lum 0.39 with white caps.

Hunt list: Breaks (a seam where water meets land).
Guess: foam texture stretched along the flow with no shore mask.

**18. Long-drop: every hue at full strength.**
long-drop, ground, x 0-560, y 480-860: F 207,106,54, sat 0.67. P
146,68,59, sat 0.43. Lower half of the frame: sat F 0.68, P 0.43. The
far pit wall (x 280-920, y 190-290) is washed pale: lum F 0.49, P 0.36.

Hunt list: Choice (every hue at full strength).
Guess: the ground albedo here was not brought down with the other
places, and the pit takes a strong haze glow.

**19. Play frames: bare street, a flat hero, no ground shadow on the
phone.**

- play-p, under the boots, x 245-415, y 1262-1292: lum 0.346. The dirt
  beside (x 450-620, same rows): 0.340. No contact shadow. On desktop
  the same test gives 0.203 under and 0.335 beside, so it is there.
- play-p whole frame: detail F 2.09, P 3.64. Lum F 0.41, P 0.49.
  Street fronts are dim with few lit windows.
- play, hero coat, x 580-700, y 480-700: large flat cream facets. The
  painted coat has trim, straps and folds.
- main-street, x 800-1440, y 650-900: bare. Detail F 1.48, P 3.30. Sat
  F 0.59, P 0.50. The painting has ruts, tufts and stones.
- main-street, x 705-735, y 485-550: the man in the red vest has a
  blank block for a head. The woman at x 615-660, y 590-680 is a cone.

Hunt list: Light (no dark line at the ground); Scale (one colour per
face; bare ground between set pieces); Weight (doll eyes, in the sense
of no face).
Guess: the phone tier drops the contact pass. Townsfolk at this range
use a stand-in with no face.

### Frames with nothing from the hunt list

- **saloon.** Nothing a player would call wrong. It is softer than the
  painting (detail 3.30 against 4.04) and its window panes are plainer,
  but nothing is broken.
- **depot.** One mild entry under fault 15 (the gable). Otherwise sound.

### The HUD

- play: the HUD covers about 8 percent of the frame, counted by its
  three boxes. Two corners are used. No debug legend. Not a fault.
- play-p: about a quarter of the frame is under controls, counted
  loosely by boxes. The painting does the same with more buttons. Not
  a fault.

## 5. Ranked: what would raise the set most

1. **Give the rock its blocks back.** Crisp facets, ledges, rubble at
   the foot, trees on the rim. One fix, the most frames: main-street,
   play, play-p, lazy-k, perdition, canyon, camp, west-portal,
   widows-needle, needles, high-rim, mission-from-boot-hill, depot,
   long-drop. Target: box detail near 3 on a sunlit face.
2. **Fill the far land and the bare ground.** A mix of trees, scrub and
   cactus to the horizon, ruts and tufts on the streets, weeds at wall
   feet. Lifts high-rim, town-from-above, mission, main-street, play,
   depot, pump-house.
3. **Rebuild the far mesas and soften the haze edge.** Broken
   silhouettes in place of box stacks, and a haze that fades over
   twenty rows, not four. Lifts high-rim, mission,
   mission-from-boot-hill, needles, long-drop.
4. **Light the two needle frames.** A lit flank on the needle in
   widows-needle. In storm, a sky, a sun glow through the dust and
   some true darks. Lifts the two lowest-reading hero views.
5. **A real plant set.** Three or more ground plants in clumps, and
   bushes with leaves in place of shards. Swap the box rocks. Lifts
   camp, long-drop, west-portal, lazy-k, high-rim.
6. **The caves.** Amber lanterns in hollow. A wall without the diamond
   chequer and with deeper darks in mother-lode. Props and cast lamp
   shadows on the pump-house floor.
7. **Surfaces on built things.** Shingle rows on the town roofs, planks
   and bevels on walls and blocks, more lit windows. Lifts
   town-from-above, mission, hollow, perdition, depot.
8. **The small breaks.** The floating hay in lazy-k. The water stripes
   and the shore in canyon. The contact shadow on the phone. The
   glowing well in mission. The orange ground in long-drop.

## 6. Holding up: do not break these

- **The skies.** Clouds in saloon, depot, main-street and mission are
  painterly and sit well in the violet. The sky is never flat.
- **The palette and the sun.** Low warm sun, violet shade, the same in
  every outdoor frame. Long maroon shadows across main-street and
  town-from-above are right.
- **The saloon front.** Sign lettering is crisp, trim is clean, the
  water tower reads. This frame is the model for the rest.
- **Lamps on main-street and depot.** Warm, small, with a visible
  source.
- **The stockade in camp** and **the track and stone arch in
  west-portal.** Good shapes that read at once.
- **The trestle in canyon.** A strong silhouette. Only its timber
  finish is short.
- **The crystals in mother-lode.** Good forms with light inside them.
- **The boardwalk in hollow.** Planks with real variation.
- **The barn and fence in lazy-k**, and the church and gallows outline
  in perdition.
- **The desktop HUD.** In the world's style, small, quiet.
- **The hero's contact shadow on desktop.** Keep it and bring it to the
  phone.
- **The layout of the white strata bands.** They match the paintings'
  placement. Only the rock under them needs work.
