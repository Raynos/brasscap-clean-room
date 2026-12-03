# Blind critic, round 7

A fresh read of 21 golden frames against their target paintings.
Mean score: **5.5 of 10**. Faults listed as broken: **24**.

## 1. What I read, and how the numbers were made

**Read.**

- `docs/REMASTER-MANUAL.md`: only the blind critic step (step 6 of the
  loop) and section 8, the hunt list.
- The 21 frames in `.shots/critic-r7/golden/`. Copies sit beside this
  report under the same names.
- The targets in `docs/look/target/`, one per view. `play.jpg` was judged
  against `main-street-d.jpg`. `play-p.jpg` was judged against
  `exploring-p.jpg`.

**Not read.** `docs/LOOK.md`, earlier critic rounds, `docs/look/play/`,
`docs/plans/`, `docs/round-1/`, `docs/ROUND-1.md`, any diff, any source
code, any other folder under `.shots/`. I did not run the game.

**Seen by accident.** The session opened with the subject lines of the
five newest commits already on screen. They mention the pump house's
rising main and pump rod, lit windows, far mesas, HUD cards and a media
fix. I did not open the log or any diff. I judged from the pixels. Where
a fault below touches one of those subjects, the frame is the evidence,
not the commit line.

**How I looked.** Each frame was set beside its painting (frame on top,
painting below) and read whole. Then I cut crops wherever something
looked wrong. Every box cited below was cropped and looked at, so the
coordinates are checked. Stills only: nothing here judges motion.

**How the numbers were made.** All with ImageMagick.

- Whole-frame numbers: the image is scaled to 720 wide first.
- **Detail** = mean of |grey minus its own Gaussian blur, sigma 3|,
  times 100.
- **Lum** and **sd** = mean and standard deviation of grey, 0 to 1.
- **Sat** = mean HSL saturation.
- **Colours** = mean RGB (0 to 255) of a named box.
- Boxes are `x range, y range` in the full frame: 1440x900 for desktop
  frames, 804x1748 for `play-p.jpg`. Box detail is measured on the box
  at half size, which is the same scale as 720 wide.
- "f" means frame, "t" means target painting.

Two times the measure corrected my eye. The canyon walls looked purple
beside red paintings, but their mean colour matches. The saloon trim
looked too yellow, but it matches too. Both are noted where they come up.

## 2. Scores

10 is "could hang beside the painting". 5 is "the same place, plainly a
lesser picture".

| Frame                    | Score | Why                                  |
|--------------------------|-------|--------------------------------------|
| saloon-d                 | 7.0   | Closest. Cloud discs, flat windows   |
| main-street-d            | 6.5   | Right light. Flat sky, bare street   |
| lazy-k-d                 | 6.5   | Good cliff and barn. Grey fence      |
| needles-d                | 6.5   | Rich strata. Slab mesas behind       |
| play                     | 6.5   | Holds with HUD on. Bare street       |
| depot-d                  | 6.0   | Good mesa and sign. Pale flat walls  |
| mission-from-boot-hill-d | 6.0   | Good sky. Dull butte, weak sun       |
| town-from-above-d        | 6.0   | Reads as the town. Bare, big shingles|
| play-p                   | 6.0   | Holds. Stair-step edges, flat sky    |
| hollow-d                 | 5.5   | Lovely strings. Lamps clip yellow    |
| pump-house-d             | 5.5   | Good engine. Black wall, tan pipe    |
| widows-needle-d          | 5.5   | Needle sits in flat shade            |
| high-rim-d               | 5.0   | Empty plain, slab mesas, pale wall   |
| long-drop-d              | 5.0   | Ground too yellow. Black cactus      |
| mission-d                | 5.0   | Blank orange stone. Slab mesas       |
| perdition-d              | 5.0   | Wood-grain cliff, blank jail         |
| storm-d                  | 5.0   | One even veil. No bright point       |
| west-portal-d            | 5.0   | Flat dark wall, glowing rocks        |
| camp-d                   | 4.5   | Flat walls, cloud discs, toy props   |
| canyon-d                 | 4.5   | Blank timber, squared foam           |
| mother-lode-d            | 4.0   | A void with lines and pastel shards  |

**Mean: 5.5** (116.5 over 21 frames).

### Detail and lum, frame against target

| Frame                    | Det f | Det t | Lum f | Lum t |
|--------------------------|-------|-------|-------|-------|
| camp-d                   | 3.43  | 4.06  | 0.378 | 0.346 |
| canyon-d                 | 3.68  | 4.93  | 0.247 | 0.298 |
| depot-d                  | 2.96  | 3.67  | 0.474 | 0.428 |
| high-rim-d               | 2.42  | 3.92  | 0.456 | 0.435 |
| hollow-d                 | 2.23  | 3.48  | 0.261 | 0.297 |
| lazy-k-d                 | 2.99  | 4.56  | 0.365 | 0.402 |
| long-drop-d              | 3.07  | 3.26  | 0.484 | 0.387 |
| main-street-d            | 3.47  | 4.07  | 0.416 | 0.427 |
| mission-d                | 2.31  | 3.39  | 0.422 | 0.462 |
| mission-from-boot-hill-d | 1.44  | 1.01  | 0.510 | 0.521 |
| mother-lode-d            | 3.57  | 4.15  | 0.212 | 0.245 |
| needles-d                | 2.96  | 2.92  | 0.477 | 0.451 |
| perdition-d              | 3.20  | 4.58  | 0.470 | 0.460 |
| play-p                   | 2.28  | 3.64  | 0.426 | 0.492 |
| play                     | 3.50  | 4.07  | 0.405 | 0.427 |
| pump-house-d             | 2.10  | 2.41  | 0.227 | 0.237 |
| saloon-d                 | 3.27  | 4.04  | 0.445 | 0.432 |
| storm-d                  | 1.47  | 1.58  | 0.532 | 0.587 |
| town-from-above-d        | 2.90  | 4.96  | 0.413 | 0.424 |
| west-portal-d            | 2.92  | 3.64  | 0.328 | 0.368 |
| widows-needle-d          | 3.74  | 3.34  | 0.377 | 0.330 |
| **Mean**                 | 2.85  | 3.60  | 0.396 | 0.403 |

The set is as bright as the paintings (0.396 against 0.403). It carries
79% of their detail. Three frames carry more detail than their painting:
`mission-from-boot-hill-d`, `needles-d` and `widows-needle-d`. The
furthest behind are `town-from-above-d`, `high-rim-d`, `lazy-k-d` and
`play-p`.

### Contrast and saturation, frame against target

| Frame                    | Sd f  | Sd t  | Sat f | Sat t |
|--------------------------|-------|-------|-------|-------|
| camp-d                   | 0.135 | 0.124 | 0.427 | 0.433 |
| canyon-d                 | 0.115 | 0.132 | 0.408 | 0.443 |
| depot-d                  | 0.138 | 0.124 | 0.509 | 0.457 |
| high-rim-d               | 0.117 | 0.138 | 0.475 | 0.493 |
| hollow-d                 | 0.129 | 0.112 | 0.526 | 0.429 |
| lazy-k-d                 | 0.117 | 0.127 | 0.523 | 0.563 |
| long-drop-d              | 0.155 | 0.111 | 0.630 | 0.461 |
| main-street-d            | 0.135 | 0.134 | 0.502 | 0.476 |
| mission-d                | 0.121 | 0.141 | 0.485 | 0.534 |
| mission-from-boot-hill-d | 0.136 | 0.133 | 0.463 | 0.573 |
| mother-lode-d            | 0.160 | 0.177 | 0.400 | 0.420 |
| needles-d                | 0.128 | 0.124 | 0.586 | 0.630 |
| perdition-d              | 0.148 | 0.160 | 0.547 | 0.624 |
| play-p                   | 0.122 | 0.147 | 0.421 | 0.516 |
| play                     | 0.129 | 0.134 | 0.475 | 0.476 |
| pump-house-d             | 0.144 | 0.117 | 0.416 | 0.427 |
| saloon-d                 | 0.123 | 0.118 | 0.463 | 0.476 |
| storm-d                  | 0.081 | 0.105 | 0.465 | 0.599 |
| town-from-above-d        | 0.125 | 0.130 | 0.525 | 0.488 |
| west-portal-d            | 0.167 | 0.161 | 0.448 | 0.465 |
| widows-needle-d          | 0.149 | 0.109 | 0.456 | 0.490 |

`long-drop-d` and `hollow-d` are far more saturated than their
paintings. `storm-d`, `mission-from-boot-hill-d` and `play-p` are far
less.

## 3. Broken

Each is something I can point to. Causes are guesses and are marked so.

1. **Clouds are made of visible discs.** `camp-d`, x 830-1050, y 20-250.
   `saloon-d`, x 0-620, y 40-400. Hard circular rims show inside and at
   the edge of each cloud. Camp sky box detail 1.08 against 5.10 in the
   painting's sky. Hunt list: a flat sky. Guess: each puff is a round
   sprite whose rim does not fade to nothing.

2. **Far mesas are flat slabs from one mould.** `depot-d`, x 60-360,
   y 270-350. `high-rim-d`, x 420-1180, y 90-220. `mission-d`, x 0-560,
   y 180-340. `needles-d`, x 840-1440, y 100-230.
   `mission-from-boot-hill-d`, x 30-190, y 715-800. `long-drop-d`,
   x 150-200, y 70-125. `play-p`, x 500-600, y 690-730. Each is a
   trapezoid with a ruler-straight top and the same one or two pale
   stripes at the same heights. Sd inside a slab: 0.041 (`high-rim-d`,
   x 760-870, y 125-170), 0.025 (`mission-from-boot-hill-d`, x 60-180,
   y 740-800), 0.005 (`play-p`, x 520-560, y 705-726). Hunt list:
   perfect symmetry, even spacing. Guess: one extruded shape with a
   vertical gradient, with no broken skyline and no talus.

3. **Haze of a colour the sky does not have, with a hard top edge.**
   `perdition-d`, x 0-420, y 335-470: the haze is (216,153,75). The sky
   right above it, x 60-360, y 150-290, is (230,178,134). The line
   between them is straight. `mission-from-boot-hill-d`, x 0-420,
   y 745-810: (200,134,64) under a sky of about (224,166,124). Hunt
   list: fog of a colour the sky does not have. Guess: the far layer is
   tinted by one fixed yellow, not by the sky at the horizon.

4. **A black cactus and grey plants in full sun.** `long-drop-d`,
   x 1320-1375, y 220-350. Trunk box x 1340-1357, y 273-313 is
   (44,29,31), lum 0.128. The ground it stands on is lum 0.555. The
   sage and the flat-topped tree at x 940-1280, y 220-420 are grey.
   Hunt list: grey or black shadows. Guess: the plant material has a
   very dark base colour, or its faces point away from the sun and get
   no fill.

5. **Rocks glow on a shaded slope.** `west-portal-d`, x 0-440,
   y 280-500. Rock box x 288-312, y 397-409 is (175,95,61), lum 0.431.
   The slope beside it, x 200-270, y 380-420, is (54,22,40), lum 0.118.
   The rocks are 3.7 times brighter than the ground under them. Hunt
   list: everything glowing. Guess: the slope's darkness is painted
   into the ground and is not a cast shadow, so the rocks stay sunlit.

6. **Squared foam lines on the river.** `canyon-d`, x 880-1010,
   y 660-800. The white lines turn at right angles and form
   rectangular spirals. Hunt list: visible tiling. Guess: a foam or
   flow pattern built from a stepped function, seen at a low angle.

7. **Timber is one colour per face, with pale strips on the edges.**
   `canyon-d`. Beam face x 960-1190, y 277-293: sd 0.007, detail 0.22.
   The painting's beam, x 985-1190, y 277-295: sd 0.056, detail 2.54.
   Pale yellow strips run down the posts at x 890-960, y 200-500. The
   beam's mean colour is close to the painting, (80,31,37) against
   (92,38,30). Hunt list: one colour per face; razor edges. Guess: no
   grain on the timber, and an edge highlight drawn at one fixed
   colour.

8. **A shard floats in a void.** `mother-lode-d`, x 1230-1310, y 45-215.
   Nothing holds it. The wall behind, x 1000-1200, y 250-400, is lum
   0.106, sd 0.028, detail 0.60. The painting's cave wall measures
   detail 4.69. Hunt list: a floating part. Guess: it hangs from a
   ceiling that is not lit or not drawn.

9. **The cave floor is flat dark with white lines of one width.**
   `mother-lode-d`, x 0-1440, y 560-900. Floor box x 300-800, y 640-880
   is lum 0.167 against 0.330 in the painting. The veins are hard
   polylines with no falloff and no glow on the rock. The crystals are
   flat pastel: crystal box x 610-660, y 120-330 has sd 0.094 against
   0.229 in the painting. Hunt list: one colour per face; noise of one
   size. Guess: veins drawn as constant-width bright lines on a floor
   with no rock surface; crystals with no inner light.

10. **Lanterns clip to pure yellow and light nothing.** `hollow-d`,
    x 700-960, y 150-290, mean (175,104,14). The painting's lamps in
    the same place are (138,78,71). Pixels of saturated yellow
    (r over 0.94, b under 0.25): 1.14% of the frame against 0.22%. The
    ground below, x 100-600, y 560-860, is lum 0.182 against 0.257,
    detail 0.84 against 1.77. Hunt list: everything glowing. Guess:
    strong glow and bloom on the lamp, with no light cast on the
    ground.

11. **The cave wall is close to black.** `pump-house-d`, x 0-500,
    y 0-300: (33,9,28), lum 0.060, sd 0.016, detail 0.61. Painting:
    (70,26,41), lum 0.143, sd 0.053, detail 1.41. Hunt list: grey or
    black shadows. Guess: no fill light on the wall and no relief in
    it.

12. **The pipes are flat tan.** `pump-house-d`. The long pipe,
    x 1040-1440, y 270-320: box x 1080-1180, y 293-301 is (201,127,81).
    The painting's pipe is dark red, (106,30,34). The upright bar at
    x 997-1012, y 220-420 is (188,114,62), sd 0.042. They are the
    brightest large shapes in a dark cave. Hunt list: one colour per
    face. Guess: these parts carry a plain pale timber colour.

13. **Masonry is blank.** `mission-d`, block x 400-560, y 620-880:
    detail 0.97 against 2.67. Its colour is right, (193,89,31) against
    (198,83,37). `perdition-d`, jail x 960-1240, y 540-800: detail 1.82
    against 3.28, and paler, (189,128,77) against (181,97,67). No
    cracks, no plaster, no wear. Hunt list: one colour per face. Guess:
    stone has a base colour and drawn joints, and nothing else.

14. **The cliff reads as wood grain.** `perdition-d`, x 420-1040,
    y 0-420. Swirling bands of one width cover a smooth face with no
    ledges and no planes. Hunt list: noise of one size. Guess: one
    scale of warped strata on an unfaceted wall.

15. **Shade is one flat colour.** `canyon-d`, wall x 0-680, y 0-330:
    mean (118,51,61), the same as the painting's (118,49,60), but sd
    0.079 against 0.095 and detail 2.08 against 2.97. `west-portal-d`,
    wall x 0-640, y 0-250: (84,38,52) against (102,43,52), detail 1.34
    against 2.03. `widows-needle-d`, needle x 600-860, y 200-640:
    (122,54,62) against (150,50,54). The needle is the subject and has
    no lit face. Hunt list: shade one flat colour. Guess: no warm
    bounce from the lit rim into the shaded rock, and no planes that
    catch it.

16. **Sunlit ground is too bright and too yellow, with one plant
    evenly spread.** `long-drop-d`, x 0-700, y 500-880: (216,128,62),
    lum 0.555. Painting: (149,69,59), lum 0.335. Frame sat 0.630
    against 0.461. The tufts are one species at even spacing.
    `depot-d`, x 700-1300, y 500-640: (237,161,101) against about
    (205,115,78). Hunt list: every hue at full strength; one species of
    plant; even spacing. Guess: ground colour is too light and the low
    sun has no long shadows to break it here.

17. **No brightest point.** In 17 of the 19 views the brightest pixel
    is grey 0.85 to 0.91. The paintings reach 0.92 to 1.0. Share of
    pixels above grey 0.8, frame against painting: `mission-d` 0.01%
    against 0.35%; `needles-d` 0.01% against 0.37%; `lazy-k-d` 0.005%
    against 0.30%; `high-rim-d` 0.006% against 0.24%; `saloon-d` 0.03%
    against 0.23%; `main-street-d` 0.01% against 0.16%;
    `town-from-above-d` 0.004% against 0.15%. Lamps, windows and sunlit
    rims never reach the top of the range. Hunt list: no brightest
    point. Guess: the tone curve's shoulder or the exposure caps the
    highlights.

18. **Roofs are light with oversized shingles.** `town-from-above-d`,
    x 440-1120, y 540-900. Roof box x 480-660, y 660-760: lum 0.433,
    detail 2.33. Painting: lum 0.257, detail 4.30. Each shingle is a
    large block and the roofs read as patchwork. Hunt list: visible
    tiling. Guess: the shingle pattern is scaled for a close camera.

19. **Bare ground between set pieces.** `main-street-d`, x 300-1100,
    y 700-880: detail 1.80 against 3.49. `town-from-above-d`,
    x 900-1300, y 560-700: detail 1.91 against 4.17. The same holds in
    `play`, `depot-d` and the plain in `high-rim-d`, x 300-1300,
    y 190-400. No wheel tracks, no tufts at wall feet, no scrub. Hunt
    list: bare ground between set pieces.

20. **Stair-step edges on the phone.** `play-p`, x 320-480, y 900-1000.
    The player's shoulders and arms are cut in visible steps. In motion
    these would crawl. Hunt list: crawling edges. Guess: the phone
    draws at a low inner size with no smoothing on outlines.

21. **Tufts glow in shadow; rocks are lilac boxes.** `camp-d`, x 0-700,
    y 480-880. Tuft box x 100-140, y 700-740 is (197,142,90), lum
    0.588, inside a shadow, on ground of (165,89,73), lum 0.408. Rock
    box x 420-500, y 570-610 is (217,132,116), one tone per face. Hunt
    list: everything glowing; one species of plant; one colour per
    face. Guess: the tufts do not take cast shadow; the rocks carry a
    pale colour that belongs to no rock in the painting.

22. **A flat sky over the town.** `main-street-d`, x 760-1100, y 20-200:
    sd 0.033, detail 0.45. Painting: sd 0.060, detail 1.41. The colour
    is right, (195,123,136) against (192,126,142). `perdition-d`: the
    sun at x 150-300, y 90-200 sits in an empty sky where the painting
    has lit cloud. Hunt list: a flat sky. Guess: few clouds, and none
    lit from below by the low sun.

23. **Tan smudges float in front of the wall.** `canyon-d`, x 200-320,
    y 90-125; x 355-445, y 150-180; x 505-610, y 90-115. Soft tan blobs
    with no source. Hunt list: a floating part. Guess: dust or cloud
    sprites drawn too solid in front of a dark wall.

24. **Canyon walls bleach to cream where the sun hits.** `long-drop-d`,
    x 250-440, y 190-330: (194,118,76), lum 0.515, sd 0.180. Painting:
    (151,75,65), lum 0.355. `widows-needle-d`, x 240-620, y 60-230.
    `high-rim-d`, x 860-1240, y 520-700: (206,108,67), lum 0.495, where
    the painting's canyon wall is about (157,66,60). Hunt list:
    everything glowing. Guess: the pale bed colour is too wide and too
    light, and the lit rock has no deep red left.

## 4. Ranked

The ten changes that would raise the set most, most valuable first.

1. **Give shaded rock planes and bounce.** Frames: `canyon-d`, `camp-d`,
   `west-portal-d`, `widows-needle-d`, `storm-d`, `pump-house-d`. Mean
   colour already matches (118,51,61 against 118,49,60 in `canyon-d`).
   What is missing is spread: detail 2.08 against 2.97, 1.34 against
   2.03, and 0.61 against 1.41 in the pump house. Light one face of the
   needle. Fault 15, 11.

2. **Put a surface on built things.** Frames: `canyon-d`, `mission-d`,
   `perdition-d`, `camp-d`, `depot-d`, `hollow-d`. Timber face detail
   0.22 against 2.54. Stone 0.97 against 2.67. Jail 1.82 against 3.28.
   Grain, cracks, plaster patches, iron bands on the stakes. Colour is
   already right, so this is form and wear, not paint. Fault 7, 13, 12.

3. **Rebuild the far mesas.** Seven frames show the same slab. Break
   the top line, vary the shape, add a talus skirt, and tint the layer
   with the sky's own horizon colour. This also removes the hard yellow
   line in `perdition-d` and `mission-from-boot-hill-d`. Fault 2, 3.

4. **Dress the ground.** Frames: `main-street-d`, `play`,
   `town-from-above-d`, `depot-d`, `high-rim-d`, `long-drop-d`. Ground
   detail 1.80 against 3.49 and 1.91 against 4.17. Wheel tracks, tufts
   at wall feet, scrub of more than one kind, uneven spacing. Bring the
   `long-drop-d` ground down from lum 0.555 toward 0.335. Fault 19, 16.

5. **Let something reach the top of the range.** All day views. Peak
   grey is 0.85 to 0.91 against 0.92 to 1.0. A lamp flame, a window
   pane or a sunlit cloud edge should be the brightest point in each
   frame. Fault 17.

6. **Make the Mother Lode a cave.** `mother-lode-d`, the lowest score.
   Rock on the wall and floor (wall detail 0.60 against 4.69). Veins
   that fade and light the rock near them. Crystals with light inside
   (sd 0.094 against 0.229). Hang or remove the shard. Fault 8, 9.

7. **Fix the sky.** Frames: `camp-d`, `saloon-d`, `main-street-d`,
   `perdition-d`, `play-p`. Remove the disc rims. Add cloud lit from
   below near the horizon. Main street sky detail 0.45 against 1.41.
   Fault 1, 22.

8. **Make lamps light the ground and stop clipping.** `hollow-d`,
   `pump-house-d`. Lamp cluster (175,104,14) against (138,78,71).
   Ground under the strings lum 0.182 against 0.257. Pools of warm
   light on the ground, lamp glass that keeps its colour. Fault 10.

9. **Light the plants.** `long-drop-d` (cactus at lum 0.128, grey sage),
   `camp-d` (tufts at lum 0.588 in shadow), `lazy-k-d` (grey fence and
   grey sage at x 740-1440, y 560-860). Plants should take sun and
   shadow like the ground they stand on. Fault 4, 21.

10. **Clear the small breaks.** Squared foam in `canyon-d` (fault 6).
    Tan smudges in `canyon-d` (fault 23). Glowing rocks in
    `west-portal-d` (fault 5). Shingle scale in `town-from-above-d`
    (fault 18). Stair-step edges in `play-p` (fault 20). Bleached wall
    patches in `long-drop-d`, `high-rim-d`, `widows-needle-d` (fault
    24). The wood-grain cliff in `perdition-d` (fault 14).

## 5. Holding up

Do not touch these.

- **The near mesas and buttes in sun.** `main-street-d`, `depot-d`,
  `lazy-k-d`, `needles-d`, `saloon-d`. Warm faces, pale beds, the right
  red. They carry the look.
- **Overall exposure.** Mean lum 0.396 against 0.403 across the set.
- **Town palette.** Main street sky (195,123,136) against (192,126,142).
  Street ground (206,118,72) against (198,117,81).
- **The saloon front.** Trim (214,116,30) against (209,108,16). The
  best building in the set.
- **Signs.** "BRASSCAP DEPOT", "THE BRASS BELL", "THE LONG DROP",
  "RIM RACE". Crisp and readable.
- **Near-ground grain.** The pebble and speckle under the camera in
  `camp-d`, `hollow-d`, `pump-house-d`, `play` and `play-p`.
- **Long shadows.** Poles, towers and figures throw long low shadows.
  Every figure and post has a dark line at the ground.
- **The Hollow's composition.** Lantern strings, laundry, shop shelves.
  Only the lamp strength is wrong.
- **The pump engine.** The wheel, beam and gauges read well.
- **The strata in `needles-d` and `widows-needle-d`.** More detail than
  the paintings (2.96 against 2.92, 3.74 against 3.34).
- **Canyon wall colour.** The mean is right; only its spread is thin.
- **The storm's haze.** It reads as weather.
- **The rails at the West Portal** and the Lazy K barn.
- **The HUD.** Small, clear of two corners on desktop, and the phone
  layout matches its painting.
