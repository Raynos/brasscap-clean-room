# Caves: the Mother Lode, the Hollow, the pump house

Round 7 of the blind critic scored these three lowest: 4.0, 5.5 and 5.5.
This is what was wrong in each, what caused it, what changed, and the
critic's own measures made again on the new frames.

All frames are the golden lens. Boxes are in the 1440 x 900 desktop frame.
`lum` is mean grey, `sd` its spread, `detail` is mean |grey - blur r3| x 100
at 720 wide. "Before" is the round 7 frame. "Painting" is the target.

## Mother Lode

![before and after](mother-lode-before-after.jpg)
![painting and now](mother-lode-painting-now.jpg)

What was wrong: a void with lines and pastel shards. A shard floated at top
right. The wall was near black. The floor was flat dark with white lines of
one width. The crystals were flat pastel.

Causes found:

- The rock of the chamber was one dark tone with hard white lines on it.
- The veins' light never reached the screen. The colour code handed it to
  the light code in a shader variable, and it arrived as zero. So the veins
  were white paint and lit nothing. The same is true of the older "silver"
  variable that feeds the ground's metal and glow.
- The "floating shard" was a wall crystal leaning into an overhang. Only a
  wedge of its dark root showed.
- A black diamond stood on the north-east wall. The wall pattern was read
  by x on some facets and by z on others. One facet on the diagonal took its
  blocks from the other pattern and came out near black.
- The back door's mouth was a ragged black patch: the passage's dark rock
  showing through the silver wall, facet by facet.
- Crystals had one tone per column and no lamps near them.

What changed:

- The chamber's rock is written in `src/base/lode.ts`. Walls are bedded
  blocks: great masses, lesser blocks, thin leaves, each with a light lip
  and a dark undercut. The floor is broken plates with grit.
- Veins wander, come and go, and change width. Each throws a stride of blue
  light on the rock beside it. The light is worked out again inside the
  ground's own light, so it does reach the screen.
- The wall is read round the chamber by angle, so no facet changes pattern.
- Crystals are cut face by face: light and deep planes, a second plane
  showing through, bright edges, streaks of inner light. Each stand has a
  cold lamp at its foot that lights the rock and floor round it.
- Wall crystals are checked against the rock along their true lean. One
  that does not fit is stood upright, shrunk, or left out.
- Hanging points have a root of rock and hang from the highest point near.
- Lamps are moved into clear air, so none lights the wall from behind.
- The back door has a timbered portal with boards lagged to the rock.
- The nine floor cracks from the Heart are short, vary in width, and fade.

| Measure                       | Before | Now   | Painting |
| ----------------------------- | ------ | ----- | -------- |
| Wall lum (1000-1200, 250-400) | 0.106  | 0.161 | 0.144    |
| Wall sd                       | 0.028  | 0.079 | 0.104    |
| Wall detail                   | 0.60   | 2.82  | 2.98     |
| Floor lum (300-800, 640-880)  | 0.167  | 0.312 | 0.330    |
| Crystal sd (610-660, 120-330) | 0.094  | 0.130 | 0.229    |
| Frame detail                  | 3.56   | 4.57  | 4.14     |
| Frame lum                     | 0.212  | 0.296 | 0.245    |
| Frame sd                      | 0.160  | 0.162 | 0.177    |

Notes on the table:

- The painting has timber where our wall box is. Its wall numbers here are
  from a box of its own cave wall, x 150-380, y 60-250. The critic quoted
  wall detail 4.69 from a box we could not find; ours is short of that.
- Wall sd is 24% under. The beds are there but their tones sit close.
- Crystal sd is not inside 15%. It rose by a third, not to the painting's
  0.229. Pushing face contrast further made the columns striped. The
  painting gets its spread from a white core against black timber.
- Frame lum is a fifth over the painting. The painting is half dark timber
  seen close; our lens has none in front of it.

![the black diamond, before and after](mother-lode-diamond-before-after.jpg)

Left: one wall is still a little plain at top right. The back door's mouth
is partly shut by rock in the baked cave itself (the opening is low). That
is in the bake, outside this lane.

## The Hollow

![before and after](hollow-before-after.jpg)
![painting and now](hollow-painting-now.jpg)

What was wrong: the lanterns clipped to pure saturated yellow and lit
nothing. The ground under them was a third darker than the painting.

Causes found:

- The lantern glass was the colour (6.5, 3.4, 1.0). It has no blue at all
  once it glows, so every pane burned out to one yellow.
- The strings carried glass only. No lamp hung with them.
- The cave wall behind the strings was lit by two far fills and nothing
  else, so the lanterns hung against black.
- The floor in front of the camp was one even field of sand.

What changed:

- The glass burns pale, with blue in it: (3.15, 2.3, 2.0), and a deep red
  for the red ones. The panes above and below the flame stay amber.
- Each of the nine strings throws a warm pool on the ground under it.
  They are small lamps, so a phone bakes them into its floor light.
- Three rose lamps wash the cave wall behind the camp.
- The ground has cart ruts and kicked stones, placed by fixed numbers.
- The bulbs are a little larger. Nothing was moved.

| Measure                       | Before       | Now         | Painting    |
| ----------------------------- | ------------ | ----------- | ----------- |
| Lamps (700-960, 150-290)      | 175, 104, 14 | 152, 90, 77 | 138, 78, 71 |
| Saturated yellow, % of frame  | 1.14         | 0.25        | 0.22        |
| Ground lum (100-600, 560-860) | 0.182        | 0.278       | 0.257       |
| Ground detail                 | 0.84         | 1.56        | 1.77        |
| Frame saturation              | 0.526        | 0.462       | 0.429       |
| Frame lum                     | 0.261        | 0.298       | 0.297       |
| Frame detail                  | 2.23         | 2.90        | 3.48        |

Not inside 15%: frame detail, at 17% under. The painting is a canyon at
dusk with a sky and lit cliffs behind the camp. Ours is a cave with a wall.

## The pump house

![before and after](pump-house-before-after.jpg)
![painting and now](pump-house-painting-now.jpg)

What was wrong: the cave wall was near black. The long pipe and the upright
bar were flat tan, the brightest large shapes in a dark cave.

Causes found:

- The one fill lamp hung ten metres over the floor, a few metres from the
  rising main. The pipe took about ten times the light the wall did.
- The pipe was rust colour and glossy, so it mirrored that lamp along its
  whole length. The pump rod was pale timber.
- A hewn wall was one mottled tone. However it was lit it had half the
  painting's detail.

What changed:

- The fill hangs under the roof, far from the mains. Two washes hang close
  to the west and north walls and rake along them. The engine keeps a
  small light on the side it is seen from.
- The mains are red lead gone dark, and dull. The pump rod is dark red with
  iron straps every three quarters of a metre.
- Hewn mine walls are blocks parted by fractures (`hewn` in
  `src/base/lode.ts`), only where no sky is seen. This is every mine wall,
  so the Hollow's wall has it too.
- The engine, wheel and gauges were not touched.

| Measure                        | Before       | Now         | Painting    |
| ------------------------------ | ------------ | ----------- | ----------- |
| Wall (0-500, 0-300)            | 33, 9, 28    | 72, 23, 32  | 70, 26, 41  |
| Wall lum                       | 0.060        | 0.133       | 0.143       |
| Wall sd                        | 0.016        | 0.043       | 0.053       |
| Wall detail                    | 0.61         | 1.20        | 1.41        |
| Pipe (1080-1180, 293-301)      | 201, 127, 81 | 121, 39, 37 | 106, 30, 34 |
| Long pipe (1040-1440, 270-320) | 104, 57, 45  | 83, 26, 32  | 106, 30, 34 |
| Bar (997-1012, 220-420)        | 188, 114, 62 | 104, 40, 36 | 106, 30, 34 |
| Frame detail                   | 2.10         | 1.95        | 2.40        |
| Frame lum                      | 0.227        | 0.235       | 0.237       |

Not inside 15%:

- Wall sd is 19% under, and the wall is redder than the painting's: its
  blue is 32 against 41.
- Frame detail is 19% under, and lower than before. The pale pipes on a
  black wall were most of the old frame's contrast.
- The pipe is 14% over in red close to the lantern and 22% under along its
  whole length. It is one dark red; the lantern beside it does the rest.

## The phone

![the three caves on the phone](phone-now.jpg)

The same three lenses at 402 x 874. The veins and their light, the lantern
pools and the wall fractures all draw there. There is no phone painting to
measure against.

## Nothing outside moved

Two files of the render base changed: `src/base/lode.ts` (new) and three
hooks in the ground material in `src/base/mat.ts`. All three act only on
mine rock where no sky is seen. To prove it, `west-portal`, `canyon` and
`main-street` were shot with the hooks on, with them off, and on again.

| Frame       | On against on | On against off |
| ----------- | ------------- | -------------- |
| west-portal | 0.089%        | 0.092%         |
| canyon      | 0.095%        | 0.095%         |
| main-street | 0.125%        | 0.125%         |

The numbers are the mean difference per pixel. Two shots of the same build
differ by as much as a shot with the hooks off: nothing outside moved.

`npx vitest run src/world` passes. `npm run budget:check` passes: all 38
golden views are under the ceiling. On the phone the three caves draw:

| Lens        | Draws | Triangles |
| ----------- | ----- | --------- |
| mother-lode | 165   | 294,039   |
| hollow      | 154   | 214,081   |
| pump-house  | 145   | 170,105   |

The check ran one small edit before the final build. After it, crystal
tones, the mains' colour and one lamp changed, and more crystal faces took
a streak of inner light: no draws, and a few thousand triangles at most.

## What did not work

- The vein light was tuned by dials while none of it reached the screen. It
  was found late, by setting the glow to flat green and seeing no change.
- Reading the vein field broad drew veins in stairs along the texture's own
  squares. Reading it fine drew scribble. The middle is what is in.
- Taking the vein's distance from screen derivatives combed its light into
  hatching. It is now measured across three texels of the field.
- The first cart ruts in the Hollow were laid knot to knot and read as bent
  rails. They are now a fine curve that comes and goes.
- Foot lights at the pump house wall made it darker, not richer.
- Hiding the back door's dark rock with a lamp inside the passage did
  nothing: the passage is shut off from view by rock.
