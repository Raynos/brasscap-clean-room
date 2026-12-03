# Blind critic, round 4

I read 21 frames from `.shots/critic-r4/golden/` at full size.
I read the 19 target paintings in `docs/look/target/` with the same names.
`play` and `play-p` have no target. I judged them against the main-street
and saloon paintings.
I made crops at 2x to 12x and measured colours and contrast with ImageMagick.

I did not open rounds 1, 2 or 3, `docs/LOOK.md`, `docs/plans/`, any source
file, or the git log. I saw no earlier scores.

One thing I saw by accident. The session opened with five recent commit
subject lines already on screen. They name plants, guard stones, the Mother
Lode columns and a hit flash, and one says "critic round 3". They hold no
scores. I did not use them.

Three lenses were re-framed after their paintings (high-rim, pump-house,
mother-lode). I judged those on light, material and mood only.

Numbers below: `sat` is mean HSL saturation (0 to 100). `lum` is mean grey
(0 to 255). `sd` is grey standard deviation (0 to 255). `detail` is the sd
of the frame minus a 6 px blur of itself, so it counts fine texture only.
Positions are x,y in the frame's own pixels.

Two calls I made by eye were wrong when measured, and I dropped them. The
Mother Lode hero looked orange; he is 130,59,79. The Perdition church window
looked green; it is 239,194,142.

## Scores

10 = could not tell which is the painting. 5 = clearly a game, pleasant,
well short. 3 = looks unfinished or has a visible fault.

| Frame                  | Score | Why                                       |
|------------------------|-------|-------------------------------------------|
| camp                   | 4.5   | Flat sky; orange ground; sawtooth seam    |
| canyon                 | 4.0   | Dark bow-tie facets on wall; smeared rock |
| depot                  | 5.5   | Close match; cliff is wax; ground bare    |
| high-rim               | 5.0   | Far plain and near sand are blank         |
| hollow                 | 5.0   | Lanterns work; ground dark; white laundry |
| lazy-k                 | 4.5   | Left cliff raw triangles, saw-tooth band  |
| long-drop              | 5.0   | Carpet of one tuft; ground too orange     |
| main-street            | 5.5   | Close match; sky and street are flat      |
| mission                | 5.0   | Good stone; red slab under the well       |
| mission-from-boot-hill | 5.0   | Good butte; ghost flank; heavy clouds     |
| mother-lode            | 5.0   | Blank lilac walls; crystals one flat blue |
| needles                | 5.5   | Strong shapes; wax strata; blank plain    |
| perdition              | 4.5   | Church fades out; cloth cliff; blank jail |
| pump-house             | 4.5   | Scribble wall; white-hot rods; bare floor |
| saloon                 | 6.0   | Best frame; trim is cream, not gold       |
| storm                  | 4.0   | Fog eats the butte; no cloud, no depth    |
| town-from-above        | 5.0   | Bare ground; striped plain; stray disc    |
| west-portal            | 4.0   | Harlequin scree; paper ledges; lime bush  |
| widows-needle          | 5.5   | Good scale; needle flat; lime trees       |
| play                   | 5.0   | Reads well; tooltip sits on the boots     |
| play-p                 | 5.0   | Reads well; toast crosses the hat         |

Mean: 4.9 of 10 (103 over 21 frames).

Seven frames are under 5: camp, canyon, lazy-k, perdition, pump-house,
storm, west-portal. No frame with a Broken entry scores above 5.

## Broken

Each one was zoomed and looked at. Confidence is high unless I say so.

1. canyon, 270-310 x 265-300, also 20-70 x 120-190 and 380-400 x 255-275.
   Hard dark triangles and bow-tie pairs sit on the lit wall. Dark facet
   119,31,58 beside 148,41,64. Guess: the sun's shadow edge falls on flat
   facets, or pairs of near-flat triangles flip between lit and unlit.
2. canyon, 1130-1440 x 680-900. The near rock has diagonal smeared streaks
   across three huge triangles. Guess: a texture projected along one axis,
   stretched on a steep face, on a mesh that is too coarse this close.
3. camp, 130-330 x 430-510. A sawtooth row of pale triangles on the ground
   by the trestle. Pale 218,114,69 beside 178,95,62. Guess: path and sand
   colours are picked per vertex on a coarse ground mesh.
4. west-portal, 100-700 x 300-520. The scree is a harlequin of light and
   dark triangles. Light 197,89,62 beside 147,58,59. Guess: sand or rock is
   picked per face by slope, so neighbours alternate.
5. west-portal, 1180-1440 x 10-190, and camp, 0-650 x 110-260. Pale slivers
   stick out of the wall like torn paper. They have no thickness and no
   shadow. Guess: the pale strata band is pushed out as bare triangles.
6. lazy-k, 400-560 x 250-330. The pale band on the left cliff has saw teeth
   30 to 60 px tall. One grey facet at 425-445 x 290-325 belongs to nothing.
   Guess: band colour chosen per triangle on a very coarse cliff.
7. mission, 700-775 x 705-752. A red crackled slab with ruler-straight
   right and bottom edges lies under the well. Slab 176,55,36 on sand
   202,122,81. Guess: a cliff-rock skirt or a hole in the ground under the
   well shows through.
8. mission-from-boot-hill, 470-530 x 470-800. A pale see-through strip runs
   down the butte's left flank, with a hard inner edge. Strip 231,99,44,
   rock beside it 222,70,31. Guess: the sun's glow is added over the rock,
   or a rim-light band. Confidence: medium.
9. perdition, 700-800 x 440-520. The church's lower walls fade until the
   ground shows through. Its base never lands. The nearer shack's posts
   stay solid. Guess: a haze or dust layer at the cliff foot is drawn over
   the wall. Confidence: medium.
10. pump-house, 680-712 x 222-335 and 617-622 x 285-350. The piston rods
    are 254,230,200. They are the brightest pixels in the frame and no lamp
    is near them. The wall behind is lum 26. Guess: an unlit or emissive
    steel material.
11. hollow, 476-519 x 169-197, 406-429 x 171-199 and 377-400 x 240-262. The
    laundry sheets are flat 239,191,120 rectangles. The lamp-lit wall
    beside them is 136,57,54. They read as lit windows. Guess: the cloth
    ignores the cave's light.
12. town-from-above, 281,29. A pale round disc, 13 px wide, sits on the
    butte face. Guess: the sun disc or a flare drawn with no depth test.
13. play, 607-832 x 737-766. The "W A S D to walk" tooltip covers the
    hero's boots.
14. play-p, 25-420 x 812-852. The "Discovered" toast crosses the hero's hat
    at 330-420 x 815-850.

## Ranked

Biggest lift first.

1. Rock faces: paint blocks, not wax, and cool the red. The cliffs carry
   wavy vertical blobs and squiggle lines. The paintings carry stacked
   blocks with a lit top and a dark side. Frames: depot, main-street,
   needles, lazy-k, saloon, long-drop, perdition, widows-needle, high-rim,
   town-from-above, play, play-p.
   Cliff sat, frame vs target: depot 71 vs 49, main-street 69 vs 46,
   saloon spires 82 vs 58, lazy-k back wall 74 vs 56, widows wall 62 vs 44.
   Perdition cliff detail 4.9 vs 14.5. Lazy-k left cliff sd 22.5 vs 35.5.
2. Ground: break it up and mute it. It is one bright orange sheet. The
   paintings have wheel ruts, hoof prints, stones and long shadows.
   Frames: every outdoor frame; most on camp, high-rim, lazy-k, long-drop,
   town-from-above, west-portal.
   Detail, frame vs target: depot 5.7 vs 12.4, main-street 6.1 vs 14.1,
   lazy-k 4.6 vs 15.4, camp 6.9 vs 16.1, high-rim 4.9 vs 21.6, town 6.4
   vs 19.0, west-portal 5.6 vs 12.7.
   Colour: camp 211,116,70 vs 163,87,66. Long-drop 207,105,69 vs
   150,68,58. High-rim 214,132,85 vs 154,93,69.
3. Sky: give the clouds form and gold light. The sky is a flat violet with
   pink cut-out flecks. Frames: camp, depot, high-rim, main-street,
   mission, needles, perdition, saloon, play, play-p.
   Sd, frame vs target: camp 8.0 vs 29.9, depot 8.1 vs 16.9, high-rim 9.3
   vs 22.7, main-street 7.5 vs 15.8, mission 7.5 vs 14.7, needles 9.4 vs
   16.9. Depot cloud 196,123,139 (sat 40) vs 241,168,132 (sat 82).
   Boot hill is the reverse: its painting has a clean sky (detail 1.2) and
   the frame has heavy flecks (detail 4.2).
4. Kill the triangle faults (Broken 1 to 6). They are one family: colour or
   shadow decided per face on a coarse mesh. Frames: canyon, camp,
   west-portal, lazy-k. These are four of the seven frames under 5.
   Tone jumps across one edge: canyon 119,31,58 to 148,41,64. Camp
   178,95,62 to 218,114,69. West-portal 147,58,59 to 197,89,62.
5. Storm: thin the fog and add cloud. The butte is a ghost. Frame: storm.
   Butte sd 3.4 vs 11.7. Sky sd 3.6 vs 7.7. Whole frame sd 19.0 vs 26.9
   and sat 47 vs 60. Butte colour 204,133,96 vs 209,110,78.
6. Wood and masonry: add planks, grain and edge wear. Walls are flat fills.
   Frames: depot, canyon, lazy-k, perdition, town-from-above, camp, play.
   Detail, frame vs target: depot wall 10.1 vs 21.1, lazy-k fence 14.1 vs
   24.8, town roofs 10.3 vs 19.6, perdition jail 3.6 vs 10.2, palisade
   16.2 vs 21.7. Canyon deck sd 10.8 vs 30.3 and lum 59 vs 86. The
   Perdition jail door at 870-940 x 560-690 is one flat 118,40,50 slab.
7. Far plain: give the horizon something. It is a blank orange band with
   screen-flat streaks (town-from-above, 600-1440 x 20-200). Frames:
   high-rim, town-from-above, needles, mission.
   High-rim plain sd 11.2 vs 32.5 and detail 3.7 vs 19.4. Town far band sd
   9.8 vs 23.6 and lum 89 vs 139. Needles plain detail 3.7 vs 6.2.
8. Caves: light the floor from the lamps and give the walls form. The
   lamps glow but pool no light. Walls are dark scribbles. Frames: hollow,
   pump-house, mother-lode. Fix Broken 10 and 11 in the same pass.
   Pump wall sd 5.7 vs 13.3, detail 2.6 vs 7.5, lum 26 vs 38. Hollow
   ground lum 40 vs 61, detail 2.7 vs 7.3. Mother Lode is the reverse: the
   wall is too light and blank (lum 49 vs 15) and the crystals too blue
   (81,103,212 sat 70 vs 66,55,101 sat 34).
9. Plants: sage, not lime, and vary the tufts. Bushes are yellow-green
   paper cones. Long-drop repeats one tuft over the whole field. The
   paintings use grey sage and bare trees. Frames: camp, west-portal,
   long-drop, widows-needle, lazy-k.
   Bush colour: west-portal 129,126,51 and camp 168,147,85 (green over red
   0.98 and 0.88). Painted sage: 127,78,57 and 116,79,63 (0.61 and 0.68).
10. Small fixes, one frame each. Move the tooltip and the toast off the
    hero (play, play-p: Broken 13, 14). Close the red slab under the well
    (mission). Stop the church fading (perdition). Hide the disc behind the
    rock (town-from-above). Clean the butte's flank (boot hill). Make the
    saloon trim gold: rail 216,152,104 vs 242,153,17.

## Holding up

Do not touch these.

- Composition. Every lens that was not re-framed lands on its painting.
  Depot, main-street, saloon, needles and widows-needle overlay almost
  line for line.
- Signs. "BRASSCAP DEPOT", "THE BRASS BELL", "BRASSCAP", "RIM RACE",
  "WANTED" and "MESA HOUSE" are sharp, upright and not mirrored.
- The hero. He reads at every distance. Cream coat, red kerchief, dark
  hat. Where I checked his shadow (lazy-k, long-drop, play) it is long and
  falls the same way as the lamp post's.
- Shadows on the ground. Depot lit to shadow is 148 to 104. The painting
  is 131 to 89. The ratio matches (0.70 vs 0.68).
- Window and lantern glow. Main-street, saloon and hollow have warm
  windows that read as lit rooms. The hollow lantern strings are the
  richest thing in the set.
- Mission stonework. Stepped blocks, arches and the bell tower match the
  painting in shape and colour (tower 194,98,53 vs 183,83,47; sd 34.6 vs
  35.7).
- Saloon front. Sd 47.1 vs 53.2. Closest material in the set.
- Rail ties in west-portal. Detail 26.5 vs 26.0.
- Canyon river colour and the trestle silhouette.
- Scale in widows-needle and needles. The walls feel huge.
- The HUD itself. Clear type, good contrast, a tidy bar. Only its
  placement over the hero is wrong.

## Verdict

Not clean: 14 Broken entries and seven frames under 5; mean 4.9 of 10.
