# Blind critic, round 6: the goldens

A fresh critic judged 21 frames against the target paintings. The critic
had not seen the game, its code, its history or any earlier round.

- Frames: the 21 JPEGs in this folder (19 views, `play.jpg`,
  `play-p.jpg`).
- Targets: `docs/look/target/<name>-d.jpg`. `play.jpg` was judged against
  `main-street-d.jpg`, `play-p.jpg` against `exploring-p.jpg`.
- The paintings set palette, light, material and depth. Layout was not
  judged. A cave is not marked down for being a cave.
- Stills only. Motion, shimmer and pop cannot be judged here.

How the numbers were made. Each image was scaled to 720 wide. *Detail* is
the mean of the grey image minus its own blur (radius 3), times 100.
*Lum* and *sd* are the mean and standard deviation of grey, 0 to 1. *Sat*
is mean HSL saturation. Colours are mean RGB of the named box. Boxes are
x range by y range in the full frame.

## 1. Scores

| Frame | Score | Why |
|---|---|---|
| camp | 5.5 | Walls purple, stakes smooth, sky flat |
| canyon | 5.5 | Wall magenta and soft, timber flat ochre |
| depot | 6.5 | Palette right; walls flat, ground bare |
| high-rim | 6.5 | Good vista; chasm wall milky, plain bare |
| hollow | 6 | Lanterns rich; cave walls blank brown |
| lazy-k | 7 | Warm and full; rock smooth, bale in cliff |
| long-drop | 5.5 | Ground a third too bright, tufts even |
| main-street | 7.5 | Closest match; sky and ground plain |
| mission | 5.5 | Adobe one flat cream colour per face |
| mission-from-boot-hill | 7.5 | Sky and butte hue right; butte smooth |
| mother-lode | 4.5 | Matte crystals, no dark, no rock form |
| needles | 7 | Strata strong; chasm washed pale pink |
| perdition | 5.5 | Bleached timber, banded flat fog slab |
| pump-house | 4.5 | Walls crushed, machine flat, rod glows |
| saloon | 7 | Colours right; windows flat yellow panes |
| storm | 5 | One salmon tone; spire dull and flat |
| town-from-above | 7 | Roofs and lamps good; ground is bare |
| west-portal | 5 | Purple cliff, sunlit rocks in shade |
| widows-needle | 5.5 | Needle all in shade; bands near white |
| play | 6.5 | HUD quiet and readable; hero back plain |
| play-p | 6 | Grade greyer than target; two text boxes |

**Mean: 6.0 of 10** (126.5 over 21 frames).

The open-air town views sit near 7. The caves and the shaded canyon
views sit near 5. The whole-frame colour is close to the paintings almost
everywhere. The gap is in the surfaces: detail is lower than the painting
in 19 of 21 frames.

| Frame | Detail, frame | Detail, target | Lum, frame | Lum, target |
|---|---|---|---|---|
| camp | 3.32 | 4.06 | 0.36 | 0.35 |
| canyon | 3.97 | 4.93 | 0.28 | 0.30 |
| depot | 2.94 | 3.67 | 0.46 | 0.43 |
| high-rim | 2.28 | 3.92 | 0.46 | 0.43 |
| hollow | 2.22 | 3.48 | 0.26 | 0.30 |
| lazy-k | 3.08 | 4.56 | 0.38 | 0.40 |
| long-drop | 3.18 | 3.26 | 0.51 | 0.39 |
| main-street | 3.47 | 4.07 | 0.42 | 0.43 |
| mission | 2.40 | 3.39 | 0.44 | 0.46 |
| mission-from-boot-hill | 1.40 | 1.01 | 0.51 | 0.52 |
| mother-lode | 3.14 | 4.15 | 0.27 | 0.24 |
| needles | 2.89 | 2.92 | 0.50 | 0.45 |
| perdition | 3.08 | 4.58 | 0.50 | 0.46 |
| pump-house | 2.09 | 2.41 | 0.23 | 0.24 |
| saloon | 2.97 | 4.04 | 0.43 | 0.43 |
| storm | 1.07 | 1.58 | 0.55 | 0.59 |
| town-from-above | 2.89 | 4.96 | 0.40 | 0.42 |
| west-portal | 3.02 | 3.64 | 0.33 | 0.37 |
| widows-needle | 3.57 | 3.34 | 0.37 | 0.33 |
| play | 3.63 | 4.07 | 0.40 | 0.43 |
| play-p | 2.58 | 3.64 | 0.41 | 0.49 |

## 2. Broken

Fifteen things are plainly wrong. Each names the read that fails.

1. **perdition, x 60-330 by y 345-480. Banded flat fog (Air).** The view
   behind the gallows is one orange slab with hard horizontal steps. Down
   the column at x 200 the grey level holds 182 for 30 rows, steps to
   178, holds 170 for 20 rows, jumps back up to 176 at y 408, then holds
   149 from y 438 to 475. Cause, a guess: the far side is fully fogged to
   one colour and the fog or far layers are drawn in a few flat steps
   with no dither.
2. **west-portal, x 155-400 by y 290-450 and x 1060-1300 by y 290-420.
   Sunlit boulders on a shaded slope (Light, Breaks).** The boulders are
   180,92,56. The slope they sit on is 98,42,68. They cast no shadow. The
   one at x 345-393 by y 415-448 hangs with a gap under it. Cause, a
   guess: the scatter does not receive the cliff's shadow, and it is
   placed on a coarser height than the slope that is drawn.
3. **west-portal, x 494-512 by y 330-535. Signal post glows (Light).**
   The post is 222,184,151 with a halo, in a shaded cut. The sunlit
   ground beside the track is 132,79,60. Cause, a guess: white paint
   with no shadow on it, or an emissive term, then bloom.
4. **pump-house, x 995-1015 by y 190-470. Pump rod glows (Light).** The
   rod is 237,172,87. The beam it hangs from is 107,95,74. The wall
   beside it is 69,31,35. No lamp is near its top. Cause, a guess: an
   emissive or unlit material on the rod.
5. **pump-house, x 0-500 by y 0-300. Crushed wall (Light).** The box is
   32,8,27 with sd 0.016. 7.5% of the frame is below 6% grey; the
   painting has 0.35%. The painting shows ledges there. Cause, a guess:
   no fill or bounce in the cave and lamps with a short reach.
6. **mother-lode, x 1345-1358 by y 93-106; x 1280-1288 by y 32-38;
   x 780-800 by y 95-105; x 1200-1215 by y 315-325. White quads in the
   air (Breaks).** Hard-edged white squares hang in the dark with no
   glow around them. Cause, a guess: spark sprites drawn as plain quads.
7. **mother-lode, x 0-1440 by y 480-900. No dark, no rock (Light,
   Scale).** 0.03% of the frame is below 6% grey; the painting has 13%.
   Floor and wall are one violet grey (80,62,96) and meet with no line.
   The crystals are matte pastel, with no bright edge and no depth.
   Cause, a guess: ambient too high in this cave, crystals on a plain
   lit material.
8. **needles, x 1305-1335 by y 775-830. Yellow blocks hang in the chasm
   (Breaks, Air).** Bright yellow lumps sit beside a dark shape in the
   middle of the gap, as saturated as the foreground. The pale green
   huts under them (x 1220-1320 by y 850-900) are also unhazed. Cause,
   a guess: props of a place on the chasm floor drawn without fog.
9. **lazy-k, x 415-470 by y 293-338. Bale in the cliff (Breaks).** A
   pale yellow block is half sunk in the steep rock face. A second sits
   at x 238-275 by y 428-462. Cause, a guess: scatter with no slope
   test.
10. **long-drop, x 0-1440 by y 380-900. Washed ground (Light).** The box
    x 100-600 by y 600-850 is 219,129,79; the painting is 153,69,58.
    Whole-frame lum is 0.51 against 0.39. The path does not read apart
    from the ground. Cause, a guess: ground colour too light under this
    sun, with no darker dirt or path layer.
11. **mission, x 400-580 by y 640-880. Flat adobe (Scale).** The wall
    has detail 0.84; the painting has 2.32. It is 207,120,54, yellower
    and paler than the painting's 203,91,43. The one crack, x 565-580 by
    y 660-830, is a single drawn stroke. Every wall in the frame is the
    same. Cause, a guess: the adobe has no plaster or block layer and
    cracks are single lines.
12. **storm, x 640-840 by y 250-550. Spire flat (Air, Light).** The box
    has sd 0.012; the painting has 0.039. It is 172,109,88, duller than
    the painting's 207,108,77. Whole-frame sd is 0.073 against 0.105 and
    sat 0.44 against 0.60. No light side, no dark side. Cause, a guess:
    the dust fog swallows the sun, and the spire has no facets to catch
    it.
13. **hollow, x 0-1440 by y 0-120. Blank cave roof (Scale).** The strip
    is 68,26,30 with sd 0.04. Only soft blotches, no ledges. Cause, a
    guess: cave walls are a smooth shell with a low-contrast texture.
14. **widows-needle, x 0-610 by y 55-200 and x 830-1440 by y 160-235.
    Washed pale band (Light).** The band is 198,133,110 with grey
    smears. The painting's bands are 163,59,59 where they are in shade.
    Frame sd is 0.161 against 0.109. The needle (x 640-840 by
    y 250-550) is all in shade, 111,45,58, with no lit side. Cause, a
    guess: the band colour is set for sun and is not darkened by shade.
15. **camp, x 225-300 by y 350-390. Pale block in shade (Light).** A
    flat block of 240,175,155 (sd 0.046) stands in the shaded canyon.
    The sunlit ground near it is 181,106,89. The rocks at x 400-530 by
    y 555-650 are also pale (219,138,111). Cause, a guess: a canvas or
    stone colour that is near white before lighting.

Looked for and not found: seams in the terrain, crawling edges on wires
(depot, x 800-980 by y 180-360, is clean), banding in the skies, text
that cannot be read, HUD over the hero.

## 3. Ranked

The ten changes that would raise the set most.

1. **Give the cliffs facets and a warm lit side.** The paintings show
   blocky ledges that catch the sun. The frames show strata painted on a
   smooth skin, and shade that goes magenta. Wall boxes, frame against
   painting: canyon detail 1.38 against 2.38, colour 106,42,58 against
   123,52,61; west-portal 0.87 against 1.79, 70,26,46 against 101,42,51;
   camp 1.51 against 2.40. Shows in canyon, camp, west-portal,
   widows-needle, storm, perdition, lazy-k.
2. **Put grain, gaps and wear on wood and adobe.** One colour per face
   is the most common giveaway. Camp palisade box (x 560-1060 by
   y 400-600): detail 3.25 against 5.40, and 173,96,62 against
   114,57,44. Canyon post (x 885-955 by y 330-590): 141,78,53 against
   77,38,38. Lazy-k fence strip: 2.08 against 4.87. Mission wall: 0.84
   against 2.32. Timber should be darker and redder.
3. **Build the cave walls.** Rock form, ledges, and a cool fill against
   the warm lamps. Hollow roof sd 0.04. Hollow mean blue 35 against 55.
   Pump-house wall 32,8,27 against 70,25,41. Shows in hollow,
   pump-house, mother-lode.
4. **Dress the ground.** Ruts, hoof marks, stones, and shrubs of more
   than one kind, unevenly spaced. Town-from-above far plain: detail
   1.02 against 4.97. Long-drop has one kind of tuft at even spacing
   (x 0-900 by y 400-900). Shows in town-from-above, depot, main-street,
   saloon, high-rim, long-drop.
5. **Pull the sunlit ground and chasm walls down.** Long-drop ground
   219,129,79 against 153,69,58. Needles chasm wall (x 700-1300 by
   y 520-850) 206,105,69 against 202,89,55. High-rim chasm wall
   (x 700-1300 by y 480-760) is cream. Needles lum 0.50 against 0.45.
6. **Give the clouds body and the horizon a warm band.** Clouds are
   thin cream wisps with no lit edge. Sky boxes: main-street detail 0.50
   against 1.10; depot 0.51 against 0.77; high-rim top strip 0.49
   against 1.57 and 175,117,138 against 206,136,124. Camp and saloon
   skies are flat violet.
7. **Remake the mother-lode crystals.** Bright edges, some see-through
   depth, dark rock behind, light cast on the floor. Sat 0.32 against
   0.42. This frame and pump-house are the two lowest.
8. **Make the windows look into rooms.** They are flat yellow panes.
   Saloon window (x 588-618 by y 530-570): 249,181,90 with sd 0.077; the
   painting is 224,130,44 with sd 0.125. Also depot x 0-110 by
   y 510-610, and main-street.
9. **Sort the air into planes.** Storm is one tone. Perdition's far side
   is a slab. Far mesas are flat cut-outs in one tone with sharp edges:
   high-rim x 450-880 by y 100-180; mission x 0-340 by y 210-295;
   needles x 870-1000 by y 130-225. Give them a faint lit face and
   strata.
10. **Lift the phone grade and stagger the text.** Play-p sat is 0.38
    against 0.52 and lum 0.41 against 0.49. A hint (x 25-480 by
    y 135-190) and a toast (x 20-370 by y 690-730) show at once, and the
    toast sits across the street at eye height. The hero's back is a
    flat cream (x 300-420 by y 900-1100) with little of the painting's
    scarf, rifle and coat folds.

## 4. Holding up

Do not touch these.

- **The colour script.** Whole-frame mean colour is within a few points
  of the painting in the town views: main-street 166,93,72 against
  166,96,74; saloon 163,95,87 against 168,94,90; camp 148,81,75 against
  144,74,69.
- **Low sun and long shadows** across main-street, depot, saloon and
  town-from-above. Sun rays in the saloon and boot-hill skies. The
  skies are smooth, with no banding.
- **Mesa silhouettes and white strata** in depot, main-street, needles
  and lazy-k. The shapes on the skyline are right.
- **Lantern light in hollow.** The string lights, the red lanterns and
  the lit shelves are the richest thing in the set.
- **Lamp pools at dusk** in town-from-above, and the shingle roofs there.
- **The water in canyon**: teal, with foam lines, a clean shore.
- **Signs.** BRASSCAP DEPOT, THE BRASS BELL, RIM RACE, THE LONG DROP are
  crisp and in one style.
- **Thin geometry.** Cables, trestles and lattice towers are clean at
  this size.
- **The HUD.** One visual language, readable text, quiet corners on the
  desktop, the hero never covered.
- **The hero's silhouette.** Hat, coat and rifle read at every distance.
- **The barn and bunting** at lazy-k, and the saloon front.
