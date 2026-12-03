# Blind critic, round 5: the goldens

I judged 21 frames against the target paintings. I had not seen the game
before. I did not read the look doc, earlier critics, the plans, the git
log or the code. I did not run the game.

The frames are in this folder: 19 views (`<name>-d.jpg`, 1440x900),
`play.jpg` (desktop play, 1440x900) and `play-p.jpg` (phone play,
804x1748). The paintings are in `docs/look/target/`. For the two play
frames I used `main-street-d.jpg`, `main-street-p.jpg` and
`exploring-p.jpg`.

The paintings set the palette, light, material richness and depth. They
do not set the layout. I did not mark a frame down because a butte or a
building stands somewhere else.

All boxes are x range by y range in the full frame, in pixels. Colours
are mean red, green, blue of a box, 0 to 255. "Detail" is the standard
deviation of grey in a box, 0 to 255. "Fine detail" is the standard
deviation of the Laplacian of the whole frame.

The six reads from the manual are Light, Scale, Air, Weight, Breaks and
Choice. Weight needs motion, so stills cannot judge it.

## 1. Scores

A 10 is the painting.

| Frame                  | Score | Why                                      |
|------------------------|-------|------------------------------------------|
| camp                   | 6     | Saw-tooth ground seam; nothing casts shade |
| canyon                 | 5     | Triangle shards and smears on the far wall |
| depot                  | 7     | Near the painting; streak clouds, flat wall |
| high-rim               | 6     | Far plain is dark, streaked and has no air |
| hollow                 | 5.5   | Top third crushed; figures cast no shadow |
| lazy-k                 | 6     | White band torn to saw teeth; cliff flat |
| long-drop              | 6.5   | Good depth; one grass, evenly spaced     |
| main-street            | 7     | Near the painting; ruts read as shadows  |
| mission                | 6.5   | Clean forms; one colour per face         |
| mission-from-boot-hill | 7     | Sky and sun work; butte is smeared paint |
| mother-lode            | 5     | Cave wall has no form; crystals are matte |
| needles                | 6.5   | Grand strata; near cliff paler than far  |
| perdition              | 5.5   | Sun in view, no shadows; white cliff foot |
| pump-house             | 5     | Top crushed; wall streaked; floor flat-lit |
| saloon                 | 7     | Near the painting; flat windows and walls |
| storm                  | 5.5   | Haze is muddy and flat; spire lost in it |
| town-from-above        | 6.5   | Town reads well; bare ground, dark plain |
| west-portal            | 5.5   | Magenta cliff, hard sand edge, odd bush  |
| widows-needle          | 5.5   | Band shattered; spire dark, not lit      |
| play                   | 6.5   | HUD quiet and clear; dark strip at bottom |
| play-p                 | 6.5   | HUD clear of the hero; same dark strip   |

**Mean: 6.1 of 10** (127.5 over 21 frames).

The best four are the town views in open sun: depot, main-street,
saloon, mission-from-boot-hill. The worst are the caves and the canyon
floor, where the rock is in shade.

## 2. Broken

These are plainly wrong. Each is a hunt-list item. There are 16.

1. **canyon, 150–450 by 20–330** (and 560–640 by 0–60). Breaks. The far
   wall is covered in small dark triangles, many in bow-tie pairs. They
   are hard-edged and darker than the rock around them. Guess: sun
   shadow tested per triangle, or shadow-map acne, on a coarse
   flat-shaded cliff mesh at a grazing sun angle.
2. **widows-needle, 830–1440 by 120–220**. Breaks. The wide white band
   on the right wall is shattered into pale and dark shards. The
   painting has a clean stepped band there. Dark shards also sit on the
   wall at 880–960 by 380–560. Guess: the same cause as item 1.
3. **lazy-k, 380–600 by 240–340**. Breaks. The white band on the left
   cliff is torn into saw teeth, with dark triangles cutting through
   it. A pale block sits in the gap at 420–470 by 290–330. Guess: band
   colour and shadow are picked per large triangle on the sloped apron.
4. **camp, 60–390 by 430–520**. Breaks. Pale sand meets red ground along
   a zigzag of large triangles, four teeth wide. Guess: ground material
   is picked per vertex with a hard cut, so the terrain mesh shows.
5. **west-portal, 1030–1100 by 580–700**, running on to 990, 800.
   Breaks. The sand bed ends in a straight folded edge with a corner,
   like a plate laid on the red ground. Guess: the same cause as item 4.
6. **canyon, 1040–1440 by 680–900**. Breaks. The near rock is covered
   in long blurred streaks. Guess: a texture projected from above onto
   a steep face, so it stretches.
7. **pump-house, 0–520 by 290–560** (and 1060–1300 by 400–470). Breaks.
   The cave wall is hatched with diagonal streaks that look like rain.
   Guess: the same stretch as item 6, with the pebble ground texture.
8. **canyon, 200–700 by 80–190** and **widows-needle, 250–560 by
   510–560 and 900–1130 by 540–570**. Breaks. Pale wisps lie flat on the
   rock like smears of paint. They have no depth and end abruptly.
   Guess: dust cards that sit on or cut through the wall.
9. **perdition, 590–700 by 395–470**. Light. The foot of the cliff is
   washed to near white: (221,173,148). The painting has (226,128,76)
   there. Guess: a pale band colour or a fog sheet blown out at the
   base.
10. **perdition, 560–1000 by 540–790**. Light. The sun disc is in the
    frame at (225,150). The ground is lit full orange, (211,107,50).
    Yet the hero at 695–745 by 630–780, the cart at 570–720 by 560–640
    and the jail at 925–1260 by 470–820 cast no shadow. The jail door
    at 870–935 by 560–690 has no dark line at the ground. Guess: this
    spot is outside the shadow range, or the sun shadow is off here.
11. **camp, 540–1120 by 560–650**. Light. The palisade, the loose stakes
    and the hero meet the ground with no shadow and no dark line. The
    painting has long shadows running right from all three. Guess: the
    camp is in cliff shade and nothing adds contact shade there.
12. **hollow, 700–840 by 480–650**. Light. The hero and the man beside
    him cast no shadow, though lanterns hang all round them. The
    painting gives both a long shadow. Guess: the lanterns cast no
    shadows and nothing adds contact shade.
13. **hollow, 0–1440 by 0–120** and **pump-house, 0–1440 by 0–200**.
    Light. The top of each cave frame is crushed. Hollow reads
    (65,19,44) with detail 9. The painting reads (143,81,90) with
    detail 39. Pump-house reads (37,7,43) with detail 4 against
    (66,23,41) with detail 10. No rock form shows. Guess: no fill
    light reaches the upper wall and the fog there is near black.
14. **needles, 60–640 by 640–900**. Air. The cliff nearest the camera is
    paler than the wall behind it: (193,113,76) against (203,94,60) at
    900–1200 by 600–750. The painting has the near cliff darkest and
    richest, (172,68,52). Guess: haze is set by height in the chasm,
    not by distance from the camera.
15. **main-street, 690–760 by 450–650** and **play, 440–520 and
    740–800 by 430–900**. Light. Two dark parallel streaks run straight
    up the street beside the figures. They are as dark as the cast
    shadows, but the real shadows fall to the lower left. They read as
    shadows going the wrong way. Guess: wheel ruts drawn as dark as
    shade.
16. **play, 0–1440 by 895–899** and **play-p, 0–804 by 1742–1747**.
    Choice. A strip along the bottom edge is at 45% brightness, full
    width. The still views do not have it. Guess: an empty bar track in
    the HUD, or a dark overlay pinned to the bottom edge.

Checked and found fine: thin cables and rails are clean, with no
stair-steps (depot 760–1060 by 190–390). HUD text is readable at full
size. No HUD element covers the hero in either play frame. I found no
banding in any sky.

## 3. Ranked

The ten changes that would raise the set most. Most valuable first.

1. **Give the cliffs form.** The paintings build rock from ledges and
   faceted blocks, each with a lit top and a dark underside. The frames
   have smooth faces with soft blotches painted on. Fine detail is
   about half the painting in every view: 0.013 to 0.023 against 0.024
   to 0.044. West-portal's cliff has detail 8 against 20. Shows in
   lazy-k, needles, widows-needle, canyon, west-portal, main-street,
   mission-from-boot-hill. This is form, not colour.
2. **Clear the breaks on the rock and ground.** Broken items 1 to 8:
   triangle shards, saw-tooth seams, stretched textures, pasted wisps.
   They sit in six frames and they are the first thing the eye finds.
3. **Make everything cast and touch.** Broken items 10 to 12. Every
   painting has long shadows from every post, figure and building. Camp,
   perdition, hollow and pump-house have none on the ground.
4. **Fix the colour of shade.** Shaded rock is darker and more magenta
   than the paintings. West-portal cliff (77,27,57) against (101,42,51).
   Canyon wall (98,35,64) against (117,50,61). Camp left cliff
   (113,41,67) against (132,57,67). The widow's needle itself is in
   shade, (106,36,63), where the painting lights it, (144,45,53). Lift
   the cave tops too (item 13).
5. **Paint the sky.** The clouds are thin pale streaks with no volume.
   The paintings have heaped clouds with orange lit edges, and a sky
   that warms toward the horizon. Camp sky is flat violet, (143,105,166)
   against (229,125,91). Depot sky has detail 16 against 22. Shows in
   camp, depot, mission, saloon, main-street, needles.
6. **Put air on the far plain.** The plain gets darker and redder with
   distance. It should get lighter and pinker. High-rim: near ground
   (202,111,71), mid plain (161,68,63); the painting's mid plain is
   (175,107,100). Town-from-above: far plain (161,65,54) against
   (180,106,92). The plain is also one size of horizontal streak, with
   no washes, dunes or far buttes with form.
7. **Dress the ground.** Bare ground lies between set pieces in depot,
   main-street, saloon and town-from-above. The town painting has trees,
   scrub and cactus across the whole frame; the frame has a few cactus
   at 540–940 by 170–300 and little else. Long-drop has one grass
   species at even spacing, 0–1440 by 420–900.
8. **Enrich the buildings.** Walls are flat colour with faint lines.
   Roofs are a flat checker (town roof detail 14 against 19). Windows
   are flat orange panes with nothing inside (main-street 285–325 by
   530–590; saloon 500–920 by 400–600). The paintings have plank edges,
   raised shingles, rim light and a lamp-lit room behind each window.
9. **Add a brightest point.** No frame reaches white. Peak brightness
   is 225 to 232 of 255 in hollow, main-street and depot, and no pixel
   is above 92%. The paintings peak at 251 or more. The sun in
   perdition is a dull disc, (237,214,173) against (252,251,222). Let
   lamp cores and the sun clip a little.
10. **Light the caves like the paintings.** Mother-lode's wall is flat
    violet with detail 19 against 42; the crystals are matte and do not
    glow from inside; the floor veins read as a decal. Pump-house's
    floor is one even orange, (176,111,78), where the painting has
    pools of lamp light and a cool purple foreground, (144,68,95).

## 4. Holding up

Do not touch these.

- **The cameras.** Every view frames the same subject as its painting,
  with the hero in the same place.
- **The key palette.** Warm orange ground under a violet sky. Sunlit
  rock matches: mission butte (190,72,44) against (198,72,33); needles
  mid cliff (203,94,60) against (204,89,55). Sunlit ground matches:
  main-street (206,116,77) against (194,113,81); lazy-k (204,108,71)
  against (196,109,72). Saloon sky (140,99,161) against (146,102,163).
- **Long shadows in the town.** Depot, main-street, saloon and
  long-drop have long low-sun shadows from posts and buildings.
- **Timber and cable work.** The canyon trestle and stairs, the
  long-drop headframe and its cables, the camp palisade and tower. Thin
  lines are clean.
- **The lantern strings in the hollow.** Every glow has a visible
  lantern. The layout matches the painting closely.
- **Signs.** "Brasscap Depot", "The Brass Bell", "Rim Race" and the
  water tower read clearly and match the paintings.
- **White strata on sunlit buttes.** Depot, saloon and needles carry the
  white band motif well where the mesh does not tear it.
- **Far mesas in haze** in mission and high-rim. They sit in the sky's
  own colour.
- **The sun glow behind the butte** in mission-from-boot-hill, and the
  sky gradient there.
- **The canyon river.** Its colour and its pale shore line match.
- **The HUD.** One visual language, small, readable, clear of the hero.
  The phone layout matches the phone painting button for button.
