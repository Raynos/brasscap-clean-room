# Look: Brasscap Mesa

The remaster's look doc. The method is `docs/REMASTER-MANUAL.md`; this
room's starting point is `docs/REMASTER.md`. The top of this file is
the loop's state. The whole plan (round 1, the review, the sibling
rooms, all the media) is `docs/plans/fable-2026-12-02-brasscap-remaster.md`.

## V3 receipts, the World lane

`Bible entry | what is used | starting values`

- §4.2, §5.4, §5.6, §5.7 | the rock is carved in the density function
  (`src/world/scarp.ts`), not painted: a wall is jointed cells with flat
  fronts, each cell with its own stand, storeys, arches and broken top | big
  cells 22 to 40 m, columns 5 to 12 m, faces to 45% forward of the line
- §5.4 | one table of beds (`src/world/beds.ts`) gives a bed its height, its
  run-out, its lip and its colour, in the bake and in the shader
- §5.2 | the mesher is dual contouring on the density function's own normals,
  so an edge is an edge; near anything built it is the old mesher, to the
  centimetre (`src/world/pins.ts`, made by `tools/world/pins.ts`)
- no entry | sunlight thrown back by rock, two bounces, baked per vertex and
  into the 10 m probes, so rock, props and people take the same light
  | colour 4.1, 2.0, 1.45
- §2.3 | the evening glow is now 0.6 to 1.1 of the sun, from 2.8 to 3.7 times:
  at that strength it hid every shape in the shade
- §5.4 | each storey of a buttress is a prow, two broad faces turned well to
  either side, or a notch | faces fall away at 0.34 to 0.84 of their width
- §2.3, no entry | the bright western quarter of the sky, as a light on rock:
  what each vertex sees of it is baked (`terrain.west.bin`), each facet takes
  it by its own turn; the lee side keeps a dim violet | 5.3, 3.1, 1.28 against
  0.48, 0.56, 0.78 of the sky's fill
- §4.2 | the white seam is a string of lenses that swell and pinch out | to
  4.6 m thick, absent under 0.35 m
- §5.1, §5.3 | the far country is a mesh, not a painting: 45 mesas in four
  ranks (0.8 to 11.6 km), the canyon running on, and a plain with washes,
  tracks and scrub from one warped 1,024 map (`src/world/far.ts`,
  `tools/bake/far.ts`); lit by hand, shade baked | 101k triangles in all,
  about a quarter in view
- §2.4 | a figure whose sun a house has taken lays a long soft shade away from
  the bright sky, one instanced strip bent to the ground | 6 m, 0.55, and 0.33
  under a whole mesa
- §4.4 | horseshoe prints along a road, turned to its own way: in short runs,
  the toe dark, the lip toward the sun bright | 13 cm, gone by 13 m
- §4.4 | stones in a road take the road's own colour, and few | 38% of the
  open ground's, three quarters of the way to the dirt
- no entry | columns on one side of a buttress share a plane, a setback and a
  tint: broad slabs, a few deep chutes between | 72% whole, chutes 6.5 m
- no entry | past 45 m a slab takes the evening glow as one face, by its lie
  baked with the corners kept | `?slab=0` to 1, now 0.4
- §4.4 | loose dirt lies over the wheel ruts and eats their edges | 2.3 m drifts
- §2.4 | shadow maps in 16 bits; what moves has a map of its own, and the
  still one is redrawn as the hero walks on | 1536, 22% of the map's half
- no entry | an edge of light on bodies, one side only, from the sun or the
  nearest lamp (`src/render/key.ts`, `src/base/rim.ts`), by who matters
  (`src/game/roles.ts`) | hero, mount, foe 1, others in the fight 0.5, the
  street 0.22; sun 4.4, 2.7, 1.25; a lamp 2.6 in its own colour
- no entry | the train's bore is cold (`boreAt`, `src/base/light.ts`): slate
  blue rock and a blue fill, so a lamp warms timber and faces and the rock only
  goes violet; it comes on from 7 to 24 m inside each mouth | albedo 0.4,
  0.46, 0.92 of the bed's brightness; fill 0.11, 0.18, 0.4 on lit planes
- no entry | a built thing's walls and undersides take less of the sky's fill
  than the open ground (`SHELTER`, `src/base/light.ts`): the probes know
  nothing of a porch and a phone draws no occlusion | walls 0.45, undersides
  0.28, bounce 0.55; the darkest twentieth under the Brass Bell's porch went
  from 55, 11, 33 to 37, 5, 28 (painted 32, 12, 25)
- no entry | under the rock the Queen has a light of her own, cold, on the
  lens's side; the drifter's lantern is small and warm; the bore's rock is a
  blue-grey that lets silver be silver | her light 0xb8c8ff, 24 m, 0.95 falling
  to 0.45 at the bite; the lantern 0xffb060, 9 m; rock 0.4, 0.46, 0.92
- no entry | a lamp may move and still be small (`moves`), and may draw the
  edge of one body alone (`edges`) | a phone baked such a lamp where it stood
- no entry | the mines' deep rock is violet by the same `boreAt`, and brown in
  the upper workings, so the rock tells the depth | albedo 0.36, 0.33, 1.0;
  gone between y 97 and 113, where no chamber is
- no entry | an edge of light takes the body's own colour, with a little of the
  lamp's on the thin line, and has a ceiling | 1.1 of it, 0.13 and 0.4 of the
  lamp's own, never over 1.9
- no entry | a window's light is boosted on a room's floor alone, not on laps
  and skirts | up to 0.25 m over the boards, gone at 0.4
- no entry | a storm's dust goes by the sky the eye sees, so it stops at a
  cave's mouth; as it dies its shade turns violet (`uDustCool`) | open from
  0.02 to 0.16 of the sky; 30 s
- §5.4 | the tunnel mouths' ledges are hand-made jointed blocks laid into the
  mesh by the bake (`src/world/ledges.ts`) | 1,939 triangles for both
- §2.4 | the near map's bias toward the sun is centimetres, so a small thing's
  shadow touches it | 6 cm phone, 5 desktop, normal 5 and 4
- §3.2 | haze laid by hand: 14 shallow heaps (`src/world/haze.ts`), the nearest
  5 (3 on a phone) summed exactly along the ray | depth 0.3 to 0.6
- §3.2, no entry | shadow in the haze: the height the sun reaches down to over
  each column, swept once at load; air under it is violet and thinner | two
  reads a pixel, one more a heap
- no entry | the storm is four sheets of billows at 12, 27, 60 and 135 m, each
  let in where the view goes past it, and ribbons of sand on level ground
- §5.10 | the plain is drawn first with no depth, hazed into the horizon
- §3.4 | each cloud heap stands on a base of its own height; on one shared
  base they were a ruled line across the sky. A heap that is hardly there is
  left out: one small lobe was a clean disc with its foot cut off | under 0.3
  of full none; the far rank 0.65 as large, wide and low, its noise 3 times
  finer, its edge 0.5 soft
- no entry | Main Street's ground is drawn in the ground's shading
  (`src/base/street.ts`): the ruts of two wagons that cross, pressed channels
  with soft sides and a pale lip toward the sun, each worn away in places; a
  puddle with a slow edge, wet ground round it and a sky that goes from violet
  to rose; prints between the ruts, pinches of straw by an exact small hash |
  channels 25 cm wide, 1.4 m apart, 27% darker inside; wet ring 20 cm; shade
  119, 75, 81 (painted 121, 77, 88); no draw
- no entry | what grows in the open grows together: a big sage, tall dry grass
  behind, a prickly pear beside, green in front, stones at its foot, its face
  to the road; round it bare ground (`src/world/scatter.ts`, clumps; the even
  sowing for comparison: `?natoff=clump`) | 1,384 clumps on a jittered 5.5 m
  grid, thicker by rocks, tracks, fences and rims; lone sage 0.2, grass 0.3 of
  before; sage tint 0.58, 0.66, 0.62
- no entry | a painted board gives back a little of the sky whatever its paint
  (`BOARD_SKY`), so red paint in the shade is not a pure red | 0.12, 0.34, 0.42
  before the paint's four parts in a hundred; under the Brass Bell's deck green
  went from 9 to 14, on sunlit boards from 44 to 47
- §5.4 | here and there a course has a lip over its parting, gold on the brow
  and plum in the hollow, some blocks long, shifted at each fracture; the
  distance to the parting lies in the bed table's alpha, so it is no new read |
  20 cm and 45 cm, gone by 420 m
- no entry | low in the canyon the side away from the bright west has little red
  in its fill (`LOW_LEE`), and a wall there that does not look west keeps
  little of the sun's red (`ASLANT`, `src/base/light.ts`) | 0.22, 0.62, 1.6 and
  0.22, 0.6, 1.5, gone between y 80 and 150; the painted camera's darkest crop
  62, 37, 64 (painted 63, 41, 72), its flank 91, 51, 70 (painted 98, 51, 65),
  its sunny side as before, 211, 97, 58 (painted 208, 91, 53)
- §5.4 | a wall low in the canyon that looks east takes the light of the lit
  cliff across the way, block by block (`ACROSS`, `BACK`, `src/base/light.ts`)
  | 3.3, 2.3, 1.35 on a block that faces it square, 1.7, 1.25, 1.15 on the
  rest, gone between y 80 and 150; none on a wall that looks south
- §5.4 | but the wall south over the Halt has the same light off its sunlit
  yard (`HALT_YARD`, `OFF_YARD`, `src/base/light.ts`) | gone 40 to 60 m out;
  middle of the wall 84, 46, 69 to 140, 71, 79 (painted 161, 84, 74)
- §5.4, §5.6 | a plain wall is parted into storeys and blocks, each block a
  shade of its own, with stains of water under a parting (`plain`,
  `src/base/mat.ts`): no triangles, no new texture reads | storeys about 10 m,
  blocks about 8.5 m, clefts 7 to 24 cm, none where the rock leans past 0.4,
  gone from 260 to 560 m. Close by they break: from nothing to full width
  along the way, a third gone, a kink, corners up to half a metre apart | near
  is 22 m, far 75 m
- no entry | the owner's rock, rich bands: three beds together, mauve, ochre,
  mauve, 47 m apart, near walls and far mesas alike, each block to ochre or to
  plum | bands 0.62, hue 0.75, tone 1.35; a quarter of it within 6 m of the
  ground, where people stand before it
- no entry | the train's bore and Underhalt are one rock in the bake: blocks of
  6 to 8 m, each with a tilted face and a tone, a cleft between two
  (`density.ts` `hewnBlock`) | up to 3.4 m back into the rock, never forward
- no entry | a slope too steep for sand is the wall's own rubble: its colour,
  blocks a metre across and hand-sized ones between, dark chutes and pale
  tongues; within 16 m a wall has chips and hairline cracks (`src/base/mat.ts`)
  | facets 21 to 69 degrees from level; blocks at 17 m and 5.9 m a tile
- no entry | each cleft and each parting between beds has a weight of its own,
  so no wall is a stack of barrels with one black line at every joint | clefts
  0.25 to 1, partings 0.1 to 0.95
- no entry | a boulder on a slope lies by the ground under its lower edge, not
  under its middle (`scatter.ts` `putRock`): there none is ever left out, for one
  by the Needles keeps a runner off the edge; round Boot Hill's butte each has
  rolled on to where the slope holds it, or is not there (`boothill.ts`) | 0.28 of its height
  above the lowest of eight points round it, at most half its height deeper;
  Boot Hill 0.2, less 0.3 m
- no entry | the narrow workings have a floor of plum light on their rock, so
  walls and the next bend can be read between two lamps; not in Underhalt's
  hall, the bore or the Mother Lode, nor where any sky is seen
  (`src/base/light.ts`, `narrow`) | 0.8, 0.44, 0.52 on a block's dark side,
  1.25, 0.72, 0.8 on its light side, by the block's own tone, over the baked
  corner shade (taken as at least 0.16)
- no entry | seven grounds of their own (`src/base/grounds.ts`): a soil and marks
  each for the Stage Road, Boot Hill, the Needles, the Lazy K, the Sorrow's
  banks, east of town and the High Rim, from the two textures the ground
  already reads | soil 0.9, roads 0.7
- no entry | under the stair to the Mission Gate the butte's own rock, built at
  the start (`src/world/places/crag.ts`): columns 0.8 to 4 m, courses 1.3 m,
  each third one soft, the bands at the shader's heights | 0.2 to 1 m out

## State of the loop

| Step | State |
|---|---|
| 1 Baseline | Stills at `549e32a` in `docs/media/`; numbers below |
| 2 Declare | Done: the ten lines below |
| 3 References | Codex targets in `docs/look/target/`, style A |
| 4 Cameras | The 19 golden lenses in `tools/media/shots.js` |
| 5 Stage 0 | Jake said go: the base is the default, `?old` the way back |
| 6 Blind critic | Round 1: 4.0 of 10, `docs/look/critic/r1/` |
| 7 Phone fit | Not started |
| 8 Proof | Not started |

Baseline numbers, from `NEXT.md` (a phone-sized desktop viewport): the
town 844 draws and 2.0M triangles, the rim 549 and 1.37M, Underhalt 455
and 0.83M. Jake's iPhone 17 Pro held 58 to 60 fps at 671k triangles
and 184 draws.

## Jake's picks, 2026-12-02

- **Style:** A, faceted but rich, picked from the pilot board
  (`docs/look/pilot/`).
- **Renderer:** spike one view on three's `WebGPURenderer`, measure,
  then decide before porting the rest.
- **Assets:** made in code first. A codex-painted image may ship only
  as a fallback where code falls short after a few rounds; every such
  exception is listed in this file.
- **Time of day:** the one long sunset and the dust storm. The sun
  never moves, so zone-wide shadow and bounce light are baked once.
- **World:** reshape within the layout. Places, roads, the rail loop
  and quest locations stay; terrain, cliffs, landmarks, vegetation and
  dressing may change.
- **Phone:** measured in a phone-sized desktop viewport (402x874) for
  now; a real-phone pass comes at the end.
- **Check-ins:** three gates: the style pick, the renderer spike, the
  final before and after.
- **Codex mockups** are the targets. This overrides the manual's rule
  that references are never generated images. A target is direction;
  where it paints what a phone cannot draw, the budget wins.

## The look in ten lines

1. **Place:** a railroad town on a red mesa over a deep canyon, with
   silver mines in the rock, at the end of a sunset that never ends.
2. **Feeling:** the greatest Western never filmed: heat going out of
   the day, long shadows, lamps coming on, a long drop under every rim.
3. **Style:** painted light on faceted form. Flat planes and strong
   low-poly shapes stay; bevels, small secondary shapes and grain
   inside each facet carry the detail. Nothing is sculpted smooth and
   nothing is painted with a brush.
4. **People:** chiselled planes: a real jaw, brow, nose and hands, in
   layered clothes, never a box with a painted face.
5. **Key:** one. The sun sits 14.4 degrees up in the west-south-west;
   shadows run about four times the height of what casts them. The
   dust storm is the only weather.
6. **Hue:** red-orange rock in gold light, with violet shade. Shade is
   never grey and never black.
7. **Accent:** lamp yellow and brass. The brightest warm points in a
   frame are lamps, windows and the sun; raw silver is the one cold
   accent, underground only.
8. **Hero frames:** Main Street, the Lazy K, the canyon from the
   trestle, a Tin Hand stockade, the sheriff's close-up, the Hollow by
   lamplight, and a fight at phone size.
9. **Dials:** realism 4, density 7, life 7.
10. **Budget beats target:** a target paints what a phone cannot draw;
    where they disagree, the phone's 60 fps wins and the form is
    simplified, never the light.

## What the baseline fails, by the six reads

| Read | What the golden frames show |
|---|---|
| Light | Good key and tinted shade; no contact shadow or occlusion |
| Scale | One colour per face, bare ground, box buildings, blob trees |
| Air | Far haze works; the canyon is one purple wash; a thin sky |
| Weight | Box people, slab faces, brick hands, townsfolk like statues |
| Breaks | Camera in rock, a pixelated wall, a hard horizon seam |
| Choice | Strong palette; busy HUD; values bunch in orange |

Keep: the low gold sun and violet shade, the strata bands on the mesas,
the layout and the train.

## How the world is made today (what a remaster can lean on)

- Lit surfaces go through one function, `makeLit` in
  `src/render/lit.ts`: vertex colour is albedo, vertex alpha is gloss,
  normals are faceted from screen derivatives.
- Static props are modelled in code by `MeshBuilder`
  (`src/chars/build.ts`) into one merged mesh per 50 m cell; plants and
  clutter are instanced per cell (`src/world/dress.ts`).
- Buildings come from one grammar, `building()` in
  `src/world/props/town.ts`; props are functions beside it. Raising
  the grammar, the prop kit and the builder raises every place at once.

## The render base, 2026-12-02

`src/base/` draws the whole game on three's `WebGPURenderer`; the
renderer it replaced, and its `?old` flag, are deleted (plan step 7).
`tools/look/base.sh` shoots it and prints the frame's numbers.

| File | What it owns |
|---|---|
| `gfx.ts` | The renderer, the tiers, the frame, `installBase` |
| `air.ts` | Sky, haze and the sunset's numbers, as node functions |
| `light.ts` | Painted ambient, sun shadow maps, lamps as lights |
| `mat.ts` | The lit surface, the ground, the far desert |
| `ports.ts` | The game's small effect shaders, carried over |

How it takes over without touching the game: `Gfx`, `makeLit` and the
terrain material each have a hook the base sets; a `ShaderMaterial` the
renderer meets is rebuilt from nodes by `ShaderPort`; things added to
the scene are adopted every 20 frames (shadow casters by layer, the
particle cloud as quads).

The frame: sun shadow maps in tiers round the drifter (24 m every
frame, 100 m every fifth frame, the whole zone once) -> the scene in
linear HDR, writing normal and velocity beside its colour -> occlusion
-> stable anti-aliasing -> bloom -> the room's grade. The phone tier
has one 40 m map every other frame and the zone map, 12 lamps, 4x
multisampling and no screen-space passes.

Numbers, a shared desktop, median CPU time of the frame's render call
(relative only). Old is today's `WebGLRenderer`.

| Frame | Old draws | Base draws | Base CPU |
|---|---:|---:|---:|
| Main Street, 1440x900 | 1,081 | 944 | 9.0 ms |
| Same, with a prepass (`pre`) | | 1,674 | 15.8 ms |
| Stage Road in play | 1,042 | 955 | 9.9 ms |
| Stockade fight | 462 | 902 | 5.0 ms |
| Main Street, phone tier | 856 | 541 | 6.7 ms |
| Stage Road, phone tier | 798 | 852 | 6.9 ms |

The old renderer's own render call takes 3.3 ms at Main Street and 2.6
ms on the phone viewport: a draw costs two to three times as much on
the new one, on both of its backends. Fewer draws is the lever
(batching the world's cells; target under 200 a pass).

What the spike before it found (first port, static world only): with
four cascades redrawn every frame and a prepass, 4,810 draws and 27 ms.
Hence the tiers above: shadow maps that are not redrawn, and one pass
over the scene.

Not yet on the base: the river's real shadow (it reads the probe) and
the old far-shadow softening. The old renderer (`src/render` GLSL, the
old post chain, `?old`) is deleted.

### Look passes on the base so far

Each is one commit, shot at the golden lenses against its style-A
target. The old renderer is untouched except where a pass is geometry.

| Pass | What is now true | Where |
|---|---|---|
| Tone | Cooler sun on paint, less haze, more contrast | `base/light.ts` |
| Rock, ground | Jointed blocks, stones, clods, rutted roads | `base/mat.ts` |
| Buildings | Clapboard, batten, shingle, seamed tin, trim | `props/town.ts` |
| Sky | Two decks of crisp cloud, lit on the sun side | `base/air.ts` |
| Water | Jade to teal, crests, boils; writes depth | `base/ports.ts` |
| Surfaces | Painted facets are blotched and toothed | `base/mat.ts` |
| Shafts | Sun shafts cut by buttes and rooflines | `base/gfx.ts` |
| Fill | Faces and cloth lit in shade; dust not black | `base/mat.ts` |
| Mines | A warm dusk underground; softer lamp falloff | `base/light.ts` |
| Rock 2 | Slabs tilt as facets; calmer colour | `base/mat.ts` |
| Sky 2 | Separate lit puffs; no horizon line | `base/air.ts` |
| Balance | Open shade half as bright again | `base/light.ts` |
| Ground 2 | Lit stones, ruts, prints, ripples | `base/mat.ts` |
| Grain | A third of the grain in the dark | `base/gfx.ts` |

Buildings are geometry, so they show on both renderers; the rest is
base only. The water writing depth fixed occlusion blackening the
river (it was shading the hidden bed).

### Passes of 2026-12-03, from play and from the targets

Two loops ran this day. The play loop (`docs/look/play/`) recorded
the first two minutes on desktop and phone and fixed what a player
meets. The target loop laid each golden beside its painting and
measured where they part.

| Pass | What changed | Where |
|---|---|---|
| Light meter | Exposure from what the frame shows | `base/gfx.ts` |
| Lamp pools | Phone: small fixed lamps baked to a map | `base/pools.ts` |
| Talk reflector | A soft light on the speaker's face | `base/light.ts` |
| Particles | Faceted dust, glows with a core, near fade | `base/ports.ts` |
| Sky | Dusk lavender overhead, short wisps up high | `base/air.ts` |
| Shade | Filled by the lavender sky, a third lighter | `base/light.ts` |
| Haze | Warm dust away from the sun, a little thinner | `base/air.ts` |
| Rock | Faint joints, red upper beds, tan canyon sand | `base/mat.ts` |
| Silver | A few seams in dark stone, not a net | `base/mat.ts` |
| Roofs | Cedar shingle a shade lighter | `props/town.ts` |

The measure behind sky, shade and haze: the top of the sky in all
twelve outdoor targets is a warm pink-violet about as light as the
rock (near 180, 115, 125), ours was indigo (92, 61, 124); shade on
red earth in the targets is red-brown at about 0.6 of the lit ground,
ours was purple at about 0.35.

Still short of the targets: see the critic's ranked list in
`docs/look/critic/r1/README.md` and the tick list below. The largest
are built surfaces (the props lane), rock form (ledges and scree are
geometry, not shading), and lamps.

### After the critic's round 2 (mean 4.64 of 10)

The second blind round is in `docs/look/critic/r2/`. What it named,
and what was done about each:

| Named | Cause found | Change |
|---|---|---|
| Flat orange rock | Shade filled with the ground's orange | Cool fill |
| No long shadows | Whole places lie in cliff shade | Evening glow |
| Checker slopes | Sand or rock chosen per facet | Ragged edge |
| Black void, camp | Wall closing the canyon mouth | Not drawn |
| Blot clouds | Round, dark hearts | Thin bars |
| Bare ground | One colour | Plates, ruts, cobbles |
| Soot on cliffs | Occlusion read the tilted blocks | True facets |
| Storm a blank wall | Occlusion drawn over the dust | Fades in haze |
| Lamps light nothing | Cave fill as bright as a lamp | Dark fill |
| Matte crystals | No light of their own | Lit knuckles |
| Ruler floor lines | Seams in two-metre strides | Short jinks |
| Slivers, high rim | The lens stood inside the rock | Lens moved |
| Charcoal slabs | Passage rock under open sky | Mesa colour |
| Dull rails | Rail tops faced down | Turned over |

Evening glow: where the sun is hidden by a far cliff, near things
still cast a shadow from the sun's side in a rose key. The near
shadow maps hold only what stands close by, so they tell a post's
shadow from a mesa's; no extra pass.

A fault this pass made and caught: the rock's own occlusion normal
went to a second render target the phone's frame does not have, and
the phone drew no rock at all for five commits (c0c2c8c to dc09c27).
The phone goldens were not shot after the change. Rule kept from it:
after any change in `src/base`, shoot one golden on the phone too.

### After the critic's round 3 (mean 5.7 of 10)

The third blind round is in `docs/look/critic/r3/`: up from 4.64,
with 16 things it called broken and two frames under 5 (the pump
house 4, the mission from Boot Hill 4.5). What was done about them:

| Named | Cause found | Change |
|---|---|---|
| Glassy pale sheets | Rock had a mirror | Next to none |
| Black triangles | Block tilt past the lamp | Tilt capped |
| Rain streaks | Ripples carried up walls | Level ground only |
| Mirrored heading | Sign seen from behind | Plank behind it |
| Red rock, mission | Shaft walls took mesa colour | Walls stay dark |
| Ruled far plain | Noise map's texels showing | Rolling waves |
| Straight rim line | Lens too far from the edge | Lens moved |
| Blurred floor lip | Lens grazed the ground | Lens raised |
| Blotchy cliffs | Tone by soft noise | Upright columns |
| Magenta shade | Violet fill in canyons | Warm stone fill |
| Blank signboard | The back of a notice | Three planks |
| No camp lanterns | None on the palisade | Hung every few logs |
| Card ground | One tone wall to wall | Dark drifts |
| Orange mines | Warm shade, warm floor | Violet shade |
| Chalk-blue silver | One blue to the tip | Pales to ice |
| Bare tall saguaro | Arms by chance | Always one |

Upright columns: a cliff face is cut into columns about eleven metres
across, each in lengths of its own (16 to 42 m), every joint bent by
noise. One number for each block turns its normal and, by the same
turn, its colour: gold where it faces the sun, deeper red where it
turns away, with a hair of a dark joint. Tone and light then agree,
which soft noise never did.

Left from round 3, on purpose: the pale ledge sheet and crate on the
Lazy K cliff (a real ledge), the shard at the Mother Lode's roof
(rooted above the frame), one sand facet on the west portal's wall.

Three rows the play recording added on the phone (a small copy of
the world on screen, no mesas on the title, a purple street) were the
no-rock fault above, recorded inside its 21 minutes; a fresh phone
run is clean. A blow's flash is now an amber rim, so the pale coat
keeps its shape.

### After the critic's round 4 (mean 4.9 of 10)

The fourth blind round is in `docs/look/critic/r4/`. A fresh, stricter
eye: 4.9, with 14 things broken and seven frames under 5. It measured
colour against the paintings, so most of this pass is measured too.

| Named | Cause found | Change |
|---|---|---|
| Triangle faults on banks | Sand or rock by the facet | Rounded normals |
| Rock too red, waxy | Pure orange albedo | Dusty terracotta |
| Lilac pale beds | Beds dusted with the red | Beds keep cream |
| Violet cliff shade | Cool, weak canyon fill | Warm, stronger |
| Flat rose cloud | Lit by one step | Lit by thickness |
| Storm hides the butte | Dust 0.026 a metre | 0.011 |
| Card ground, orange | Hot sand, few stones | Cooler, stones, pocks |
| Lime plants | Greens under gold sun | Sage and olive |
| Sheet-blue crystals | Blue lights, gloss | Paler, duller |
| Dark cave floors | Floor albedo too low | Lifted a third |
| White-hot pump rods | Gloss took the lamp | Dull steel |
| Bright laundry | Clean canvas by a lamp | Dingy |
| Red slab under well | Ring stood on bare rock | Footing course |
| Jail door a slab | One plate, bare back | Plates, straps |
| Hint over the boots | Centred over the hotbar | Left of the hero |
| Toast across the hat | Feed at mid-screen | Raised |

Measured after, frame against painting (R,G,B): the Main Street mesa
181,89,63 against 158,80,67 (it was 203,81,47); the street 208,117,79
against 202,122,83; the Lazy K yard 204,109,70 against 195,108,71; the
camp's ground 186,95,81 against 177,95,73; four shaded walls within a
tenth; the lode's crystals 70,68,145 against 66,55,101 (they were
81,103,212).

Rounded normals: each rock vertex carries, beside its facet, the
normal of all the faces that meet there. Ground is told from wall by
it and loose sand is lit by it, so a bank grades from sand to rock.
The facets still light the rock.

Not found: a pale disc 13 px across on a butte in the view from above.
It is a round sunlit patch in a cast shadow at (93, 286, 43), 160 m
from the town. It is not a lamp, a prop or a vertex value, and a
larger shadow bias does not move it. Left for now.

Left from round 4, on purpose: the Lazy K yard has no long shadows
(it lies in the mesa's shade at this hour); the church at Perdition
is pale against a pale bed of the cliff behind it.

The far plain, after round 4. Past 5 km the plain now blends into
the sky's own horizon colour, so no line shows where ground ends, and
the far mesas stand a little taller over it.

On the phone the plain was a grid of short dashes from the rim to the
haze. The cause was its normal. The plain is one flat sheet, shaded
by facet, and a facet's normal comes from the screen's own slopes.
At 30 km those slopes lose their precision on the phone tier and the
normal broke into blocks. The low sun then lit each block differently.
The plain now states a level normal of its own. Checked by turning
each light off in turn: pools off, dashes stay; sun off, dashes go.

Three smaller things were fixed on the way, none of them the cause:
the ground's fine tones and the cloud shadows fade out before they
are finer than a pixel, and lamp pools are not read outside the zone.

A talk's face fill drops to a third when the sun is already on the
face (found by the HUD lane: Fitch went near white in low sun).

### After the critic's round 5 (mean 6.1 of 10)

The fifth blind round is in `docs/look/critic/r5/`: 6.1, with 16
things broken and no frame under 5. Most of the 16 had one of five
causes, each found by measuring and not by guessing.

| Seen | Cause | Fix |
|---|---|---|
| Dark triangles on walls | A grazed wall lit by facet | Lit by rounded normal |
| White band in saw teeth | Blocks picked per triangle | By rounded normal |
| Zigzag sand edge | Packed earth per triangle | Smooth weight, ragged edge |
| Rain streaks on banks | Slanted noise projection | Laid on the map |
| Pale smears on walls | Grey sand on small ledges | Sand takes rock's colour |
| No shadows in half shade | Bounce fill on level ground | A third of it there |
| Magenta, dark shade | Contrast bent per channel | Hue kept in dark tones |
| Cave roof crushed | Cave ambient had no direction | It has one |
| White cliff at Perdition | Cream bed at street height | Bed lowered 8 m |
| Ruts read as shadows | Ruts too dark | Half as dark |
| Dark strip under the HUD | Empty XP track | Faint track |
| Chasm washed pale | Low haze too thick | A quarter thinner |

Measured after, frame against painting: canyon wall 111,57,65
against 124,67,70; west portal wall 119,60,66 against 122,62,68; camp
wall 108,43,57 against 139,57,62; camp ground 161,92,81 against
177,95,73; Mother Lode 81,75,127 against 87,79,123. Sunlit rock is a
little paler than the paintings (188,92,58 against 166,73,65).

How the wrong guesses went: the rain streaks took four tries
(stones, grain, varnish, stone slope) before a flat-colour debug
switch showed they were in the sand-or-rock choice. The saw teeth
took three (normals, shadow lookup) before a probe showed the
neighbouring triangles had normals on either side of the map's
diagonal. Measure first.

Not done from round 5: clouds with more volume, dressing on bare
ground, richer windows and roofs, a brighter brightest point, and
shadows for figures among the Hollow's lanterns.

### After the critic's round 6 (mean 6.0 of 10)

The sixth blind round is in `docs/look/critic/r6/`: 6.0, with 15
things broken and two frames under 5 (Mother Lode and the pump house,
4.5 each). What it named, what the cause was, and what was done:

| Seen | Cause | Fix |
|---|---|---|
| Sunlit boulders in shade | Scatter rock kept bed colour | Fallen-rock tone |
| Hero floats on the ground | No contact shade | A soft disc per body |
| Pale blocks glow | Pale colour took full ambient | Pale drawn in |
| Timber a flat ochre | Timber too light | A quarter darker, redder |
| Cave walls crushed | Mine rock half as light as rock | Walls twice as light |
| Mother Lode has no dark | Two big cold lamps flood it | Lamps at 0.4 |
| Mother Lode white quads | Glints too large | Smaller and hotter |
| Wall shade magenta, dark | Bounce fill weak on walls | Fill split in two |
| Sunlit ground too bright | Eye fixed at 1 outdoors | It stops down by day |
| Cream beds lilac in shade | Pale beds took cool tone | Warm tone for them |
| Far cliffs one flat tone | Haze reached the full | Capped at 0.86 |
| Storm is one tone | Dust near as thick as far | Thinner near, lit side |
| Mission adobe pale cream | Stone and plaster tan | The painting's orange |
| Sky flat, clouds wisps | One torn deck overhead | Three ranks of cumulus |
| Far mesas cut-outs | One tone a rank | Faces and two beds |
| Windows flat yellow | Glass three times over white | Deep orange, dark bars |
| Pump rod glows | Raw pine and rust by lamps | Oiled timber, dark iron |

Measured after, frame against painting: mission wall 197,91,30
against 204,92,43; widow's needle pale band 185,111,80 (was
189,125,100); main street mesa 174,89,59 against 158,80,67; camp
palisade 128,67,56 against 115,58,45; storm frame sd 0.081 against
0.105 (was 0.073).

How the wrong guesses went: the contact shade was invisible because
`positionLocal` on an instanced mesh already holds the instance's
matrix, so its falloff was zero everywhere (`positionGeometry` is the
raw shape). The west portal's boulders were tried as glow and as lamp
light before `k=amb:0` showed it was ambient on a pale colour. The
Mother Lode's pastel look was tried as missing sheen before `lamps=0`
showed two lamps did it. The clouds took five tries: level bars were
streaks, a height line over a base was a mountain range whatever the
noise, plain circles were soap bubbles; what reads is a heap of round
lobes on a level base with noise on the outline and no outline drawn.

Left as it is: the signal post at the west portal is truly in the sun
(the rock that would shade it lies outside the zone's shadow map).
Perdition's band behind the gallows is the sky at the horizon toward
the sun and the far plain under it, both gold; the cumulus now breaks
the sky above it.

Not done from round 6: grain and gaps on timber and adobe, more
uneven ground dressing on the far plain, the hero's back, a richer
phone grade.

### After the critic's round 7 (mean 5.5 of 10)

The seventh blind round is in `docs/look/critic/r7/`: 5.5, with 24
things broken. It is lower than round 6 because the new sky brought
its own faults (clouds built of visible discs, far mesas from one
mould), and the critic measured more: the set carries 79% of the
paintings' fine detail (2.85 against 3.60) at the same mean light
(0.396 against 0.403). Lowest: Mother Lode 4.0, camp and canyon 4.5.

| Seen | Cause | Fix |
|---|---|---|
| Cloud discs with arcs | Each lobe shaded by itself | Lit by height and noise |
| Far mesas one mould | A thresholded noise line | A mesa or butte a cell |
| Hard-topped gold band | One far plateau a mile wide | Gone with the mould |
| Saguaro black in sun | Dark green under violet fill | Fill half grey, lifted |
| Rocks glow, west portal | Slope cut as a sunlit face | Canyons keep bounce |
| Square foam on the river | Crests on the noise lattice | Field bent first |
| No brightest point | Grade stopped at 0.93 | Top tenth carried up |
| Sunlit sand too yellow | Sand and road a shade pale | A shade deeper |
| Far plain bare | No scrub past 110 m | Scrub drawn in the shader |
| Tan smudges on canyon wall | Small level ledges in sun | Left: true sunlight |
| Timber one flat colour | No grain: one tone a face | Grain along each piece |
| Masonry blank | Nothing inside a block | Cracks and patches |
| Roofs pale, shakes huge | Shingle tone, yard-wide | A third darker, grained |
| Phone edges stair-step | Samples averaged in light | An edge pass after |
| Flat sky over town | Thin deck overhead | Half again as much cloud |
| Street bare of tracks | One faint pair of ruts | Deeper, a second pair |
| Tufts glow in shadow | Grass cream, rock lilac | Dry straw, warmer rock |

Measured after, frame against painting: west portal wall 112,55,66
against 102,43,52 (was 84,38,52) and its dark slope 72,33,49 (was
54,22,40); camp wall 118,52,65 against 121,53,68; the Needle
133,60,66 against 147,48,54 (was 121,54,62); canyon wall 125,55,64
against 119,50,60. Frame peaks rose from 0.85-0.93 to 0.89-0.97
(paintings 0.95-1.0).

How the wrong guesses went: the canyon's tan smudges were taken for
dust sprites; nothing see-through lies on those rays, and a ray to
the sun from each is clear for 45 m or more, so they are small ledges
that the sun does reach. Softening their normals changed nothing and
was taken out. The west portal's rocks were tried through each fill
dial in turn: with the prop fill off they were still three times the
slope, so the fault was the slope. It faces the low sun but stands in
the far wall's shadow, and the rule that holds bounce back from a
sunlit face was holding it back there too.

How the grain is made: the mesh builder writes, for every vertex,
which way its piece's grain runs and whether the piece is timber or
masonry (the `grain` attribute, four signed bytes). A box or a loft
much longer than it is wide is timber by its shape; the joinery
helpers, which lay their own vertices, say it themselves; a roof says
its shingles run down the slope. The prop material draws streaks and
the dark lines of the grain along that axis, cracks and flat patches
on masonry, and faint run marks on anything else upright. Only the
desktop draws it. The same attribute tells the material which pieces
are posts: a timber on the line from the lens to the drifter's chest
is left out on a screen-door pattern (the camera lane's request; a
ground cell is one draw and cannot fade a post).

More wrong guesses: the tufts were tried as unshadowed wrap light
three ways before a probe named them (the `bunch` kind, cream by its
own colour, and its blades stand in the sun above a stake's thin
shadow, which is true). The phone's stair-steps looked like a missing
sample count; the count was 4 all along, and the average was taken in
light, where a sunlit coat outweighs a shaded wall ten to one.

Passed to the caves lane: the Mother Lode's shard, void, floor lines
and pastel crystals, the Hollow's lanterns, the pump house wall and
its pipes. Not done from round 7: a lit face on the Needle (the sun
does not reach it at this hour; the painting lit it anyway) and the
cliff over Perdition.

### After the critic's round 8 (mean 5.7 of 10)

The eighth blind round is in `docs/look/critic/r8/`: 5.7, with 19
things broken. No frame is under 4.5; the saloon is 7.5 and has
nothing from the hunt list. The critic's main finding is scale: the
paintings carry three sizes of information on every rock, roof and
stretch of ground, and the frames carry one or two (whole-frame
detail is under the painting's in 18 of 21 frames).

Done from its list, before the session's time ran out:

| Seen | Cause | Fix |
|---|---|---|
| Rock smeared, no blocks | Blocks 16 to 42 m tall | Courses 5 to 13 m deep |
| No joints at range | A joint 0.35 m wide | As wide as a pixel needs |
| Leaning rock smooth | Blocks only on upright rock | Up to a 45 degree lean |
| Shaded cliff one skin | Fill light from all sides | Fill has a direction |
| Lanterns burn white | Glass 3.15, 2.3, 2.0 | Amber: 3.0, 2.05, 1.05 |

Measures (box detail, the critic's own boxes): Main Street's butte
2.87 before, 3.85 after, 3.80 in the painting. The near cliffs at
the Lazy K and Perdition gained planes but not detail (1.84 against
3.77, 2.66 against 4.27): they want ledges and rubble in the mesh,
which no shader gives.

The shaded fill's direction went in between rounds 7 and 8 (the
round 8 frames do not have it): each block of a shaded cliff takes
the fill by its own turn from the face it is part of, so the cliff
over Perdition, the Needle and the west portal's wall show planes
and a wall's tone as a whole holds.

The look dials are baked: every `dial('name', value)` is now its
value, and the `?k=` mechanism is deleted. The four frames shot
before and after the bake differ by 0.5 to 1.4%, which is the
shaded-fill change and noise.

Not done from round 8, in the critic's order of worth:

1. The far land is empty (high rim, the town from above, the
   mission): scatter stops short, one kind of cactus.
2. Far mesas are stacked boxes, and the haze at the Needles ends on
   a ruled line.
3. The Needle has no lit flank; the storm is one muddy value with
   no sky.
4. One ground plant, evenly spread; bushes read as rock shards; box
   rocks at the camp.
5. Caves: the Mother Lode's wall is a diamond chequer and too
   light; the pump house's floor is empty and evenly lit.
6. Built things are one colour to a face (mission blocks, the
   Hollow's store front, Perdition's jail); roofs from above are a
   chequer.
7. Small: hay that reads as floating at the Lazy K, white stripes
   on the canyon's water, the mission well's glow, the Long Drop's
   ground at full saturation, no contact shadow under the hero on
   the phone.

## The manual's 92 techniques, on this room

State on 2026-12-02. Done: built and checked. Part: some of it is in.
No: not started. Running: a lane has it. Skip: not for this room.
Unjudged: nobody has looked yet.

Totals: Part 42, Unjudged 19, Done 12, No 11, Skip 5, Running 3.

### A Direction

| # | Technique | State | Note |
|---|---|---|---|
| 1 | Style commitment | Done | Painted light, style A |
| 2 | Hero frames | Part | Seven named; greyscale check not run |
| 3 | Time-of-day keys | Skip | One sunset and the storm, Jake's pick |
| 4 | Colour script | Part | Ten lines; not enforced in code |
| 5 | Reference numbers | Part | Painted targets, no numbers |

### B Light

| # | Technique | State | Note |
|---|---|---|---|
| 6 | Linear, wide-range | Done | Clip check not run yet |
| 7 | Sun shadows | Done | Three tiers and a zone map |
| 8 | Contact | Part | Occlusion only; no capsule shadows |
| 9 | Occlusion on indirect only | Part | Over the lit frame; none on phone |
| 10 | Bounce light | Part | Sky probe grid; no lightmaps |
| 11 | Tinted shadows | Done | Violet shade, gold sun |
| 12 | Local lights | Part | 48 clustered; no lamp shadows |
| 13 | Reflections | No | River reflects the sky only |
| 14 | Light through thin things | Part | Cloth and faces; leaves not yet |
| 15 | Cloud shadows | No |  |

### C Atmosphere, sky, weather

| # | Technique | State | Note |
|---|---|---|---|
| 16 | One atmosphere model | Part | One module; an analytic fit |
| 17 | Aerial perspective | Done |  |
| 18 | Directed fog | Done | Haze warms toward the sun |
| 19 | Clouds | Part | The phone rung on both tiers |
| 20 | Night sky | Skip | No night here |
| 21 | Light in the air | Part | Radial shafts; no volume, no motes |
| 22 | Weather as one table | Part | Storm not checked on the base |
| 23 | Rain, snow and drying | Skip | Dry country |

### D Surfaces

| # | Technique | State | Note |
|---|---|---|---|
| 24 | Three scales on a surface | Part | Ground and rock; props have one |
| 25 | No repeat | Part | Not checked from the hero cameras |
| 26 | Wear with a cause | Part | Houses weather; props do not |
| 27 | Material identity | Part | One gloss value per vertex |
| 28 | Relief | Part | Rock facets; ground is flat |
| 29 | Edges that catch light | No | No bevels yet |
| 30 | Ground blends by cause | Part | Roads and ruts; no skirts |
| 31 | Wet surfaces | Skip | Only the river bed |
| 32 | Decals and signs | Part | Signs; no stains or posters |
| 33 | Windows with rooms | Running | Props lane |

### E Form, terrain, plants, water, distance

| # | Technique | State | Note |
|---|---|---|---|
| 34 | Silhouette first | Part | Not checked in black |
| 35 | World laid out on purpose | Running | World-design lane |
| 36 | Buildings by grammar | Done | `building()` in town.ts |
| 37 | Props from profiles | Running | Props lane |
| 38 | Density where the eye goes | Part | Country done; town running |
| 39 | Terrain with a history | Part | No erosion, no ledges or scree |
| 40 | Ground that takes a mark | No |  |
| 41 | Grass as a lit field | Part | Blade rings; far tint not matched |
| 42 | An ecosystem | Done | Six zones of species |
| 43 | Trees with volume | Part | Juniper and willow read heavy |
| 44 | Wind that has weight | Part | Sway only; short grass is still |
| 45 | Water | Part | The phone rung |
| 46 | Far distance | Part | Merged blocks; no stand-ins |
| 47 | Interiors | Part | Mine dusk; exposure does not adapt |

### F Characters

| # | Technique | State | Note |
|---|---|---|---|
| 48 | Bodies in code | Done | People lane |
| 49 | People as numbers | Unjudged |  |
| 50 | A head for a close-up | Part | Chiselled planes; brow shade fixed |
| 51 | Eyes | Unjudged |  |
| 52 | A face that acts | No |  |
| 53 | Skin, hair, cloth, metal | Part | Skin option asked for |
| 54 | Character light | Part | Fill and rim; no hair shadow |
| 55 | Cloth and hair that move | Unjudged |  |
| 56 | Enemies as designed shapes | Unjudged |  |
| 57 | Townsfolk who live there | Part | Work rounds from round 1 |
| 58 | Crowds | Skip | Thirty people at most |

### G Motion

| # | Technique | State | Note |
|---|---|---|---|
| 59 | Walk by distance | Unjudged | The clip critic judges group G |
| 60 | Weight | Unjudged |  |
| 61 | Feet, hands, eyes on target | Unjudged |  |
| 62 | Blends that never pop | Unjudged |  |
| 63 | Attack anatomy | Unjudged |  |
| 64 | The hit chain | Unjudged |  |
| 65 | Mass sets timing | Unjudged |  |
| 66 | Nothing idles frozen | Unjudged |  |
| 67 | Response | Unjudged |  |

### H Combat and effects

| # | Technique | State | Note |
|---|---|---|---|
| 68 | One telegraph grammar | Part | Edge arrows from round 1 |
| 69 | Effects with a shape | Unjudged | Carried over from the old shaders |
| 70 | Particles | Part | Instanced quads, CPU driven |
| 71 | Heat, glass and shock | No |  |
| 72 | The world answers | No |  |
| 73 | Sound follows the picture | Unjudged |  |

### I Camera and lens

| # | Technique | State | Note |
|---|---|---|---|
| 74 | Spring arm | Done | Round 1 |
| 75 | Composed follow | Unjudged |  |
| 76 | Shake as trauma | Unjudged |  |
| 77 | A real lens | No |  |
| 78 | Directed moments | Part | The ride in |

### J HUD and presentation

| # | Technique | State | Note |
|---|---|---|---|
| 79 | A quiet HUD | Part | Logic done; look to do |
| 80 | HUD in the world's language | No |  |
| 81 | Interface in motion | Unjudged |  |
| 82 | Feedback with a hierarchy | Part | One toast slot |
| 83 | The first ten seconds | Part | Title logic; loading art to do |

### K The image

| # | Technique | State | Note |
|---|---|---|---|
| 84 | Stable and sharp | Done | History on desktop, 4x on phone |
| 85 | Exposure that adapts | No | Fixed exposure |
| 86 | Tone map and grade | Done |  |
| 87 | Bloom as a lens | Part | Still has a threshold |

### L Budget

| # | Technique | State | Note |
|---|---|---|---|
| 88 | Budget first | Part | Ceilings written; triangles over |
| 89 | One draw per kind | Part | Cells merged; far blocks merged |
| 90 | Half-resolution and history | Part | Occlusion at half size |
| 91 | Governors and warm-up | Unjudged |  |
| 92 | Measure on the phone | No | Desktop phone tier only so far |

## Targets

Painted by codex from the golden frames with one shared brief
(`docs/look/pilot/prompt-a.txt`, `prompt-b.txt`): same camera, layout,
sun and palette; only the rendering rises.

| Frame | Files in `docs/look/pilot/` |
|---|---|
| Main Street | `main-street-now.jpg`, `-a.jpg`, `-b.jpg` |
| The Lazy K | `lazy-k-now.jpg`, `-a.jpg`, `-b.jpg` |
| Stockade | `camp-now.jpg`, `-a.jpg`, `-b.jpg` |
| Sheriff talk | `talk-now.jpg`, `-a.jpg`, `-b.jpg` |

Style A is the pick. Its targets for every golden lens and the phone
frames a player lives in are in `docs/look/target/`, painted by
`tools/look/target.py` (one image takes about four minutes).
