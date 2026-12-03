# Render budget of the golden lenses

What each golden frame (tools/media/shots.js) costs to draw, measured by
tools/budget.sh and written by tools/budget-report.mjs. Do not edit the
tables below by hand, only the ceilings.

## Ceilings

`npm run budget:check` fails when a golden view goes over these.

| view    | draws | triangles |
|---------|------:|----------:|
| phone   |   314 |   1075000 |
| desktop |   600 |   2650000 |

## How it is measured

- The golden lens is the fly camera (`?fly=x,y,z,fov&look=x,y,z`, HUD
  off), the drifter parked where the golden frame parks him, on a new
  save (the golden frames use the late save, so a few quest props and
  camps may differ). The storm lens holds the dust storm at full.
- Draws and triangles are `renderer.info` for one whole frame: the
  shadow passes, the scene and the post passes (Gfx.render resets it
  once a frame). "shadow" (shad) is the shadow passes alone. Each is
  the median over 5 s of frames, after 4 s to settle. The phone run
  has `?touch`, so it gets the phone quality, which redraws the near
  shadow map every other frame: its counts are read from the frames
  that do (the dearer half).
- Frame times are the time between frames over those 5 s, in the
  shared headless browser on a dev machine: they move with whatever
  else runs, so read them as a rough guide; draws and triangles are
  steady.
- Columns: draw(s) and tris(angles) per frame, shad(ow) the draws
  of the shadow passes within them, ms med and p95 the median and
  95th percentile frame time; "aft" is the same after the cull work.

## Baseline and after the cull work

Baseline measured at commit ba6cc08 on 2026-12-03.
"after" measured at commit 653a65f on 2026-12-03.

### Phone, 402x874 at dpr 2

| lens            | draw | aft | shad | aft |  tris |   aft |  p95 |  aft |
|-----------------|-----:|----:|-----:|----:|------:|------:|-----:|-----:|
| main-street     |  392 | 296 |    0 |   0 | 2.51M | 1.02M | 22.6 | 21.6 |
| town-from-above |  367 | 231 |    0 |   0 | 1.68M | 0.61M | 19.5 | 21.5 |
| saloon          |  363 | 231 |    0 |   0 | 1.53M | 0.52M | 21.5 | 21.7 |
| depot           |  381 | 254 |    0 |   0 | 2.14M | 0.77M | 21.5 | 22.0 |
| long-drop       |  384 | 222 |    0 |   0 | 2.26M | 0.69M | 21.3 | 22.3 |
| needles         |  307 | 209 |    0 |   0 | 1.96M | 0.46M | 22.2 | 22.1 |
| lazy-k          |  352 | 254 |    0 |   0 | 1.68M | 0.50M | 22.5 | 23.3 |
| boot-hill view  |  307 | 202 |    0 |   0 | 1.61M | 0.36M | 22.6 | 23.2 |
| mission         |  293 | 213 |    0 |   0 | 1.31M | 0.36M | 21.2 | 23.2 |
| high-rim        |  320 | 230 |    0 |   0 | 1.80M | 0.87M | 21.2 | 21.9 |
| perdition       |  311 | 189 |    0 |   0 | 1.71M | 0.49M | 20.9 | 21.2 |
| canyon          |  356 | 223 |    0 |   0 | 1.57M | 0.52M | 19.7 | 19.8 |
| widows-needle   |  444 | 299 |    0 |   0 | 2.05M | 0.85M | 20.6 | 20.2 |
| camp            |  404 | 238 |    0 |   0 | 1.68M | 0.42M | 21.2 | 20.8 |
| west-portal     |  305 | 199 |    0 |   0 | 1.11M | 0.33M | 20.2 | 20.0 |
| hollow          |  255 | 151 |    0 |   0 | 0.73M | 0.21M | 18.5 | 18.9 |
| pump-house      |  283 | 144 |    0 |   0 | 1.05M | 0.17M | 19.0 | 18.4 |
| mother-lode     |  266 | 156 |    0 |   0 | 0.84M | 0.24M | 19.6 | 18.3 |
| storm           |  444 | 299 |    0 |   0 | 2.05M | 0.85M | 18.5 | 21.4 |

All phone lenses together: 6534 draws, 31.26M triangles; after, 4240 draws,
10.25M triangles.

Every lens is under the ceiling.

### Desktop, 1440x900 at dpr 1

| lens            | draw | aft | shad | aft |  tris |   aft |  p95 |  aft |
|-----------------|-----:|----:|-----:|----:|------:|------:|-----:|-----:|
| main-street     |  439 | 412 |    0 |   0 | 2.58M | 1.65M | 22.8 | 22.6 |
| town-from-above |  407 | 292 |    0 |   0 | 1.71M | 0.71M | 22.6 | 23.0 |
| saloon          |  362 | 270 |    0 |   0 | 1.54M | 0.60M | 23.4 | 23.2 |
| depot           |  381 | 296 |    0 |   0 | 2.13M | 1.02M | 23.2 | 22.6 |
| long-drop       |  415 | 319 |    0 |   0 | 2.25M | 1.28M | 22.3 | 22.6 |
| needles         |  322 | 275 |    0 |   0 | 2.22M | 1.24M | 21.8 | 22.6 |
| lazy-k          |  373 | 297 |    0 |   0 | 2.02M | 0.68M | 22.1 | 21.6 |
| boot-hill view  |  310 | 214 |    0 |   0 | 1.52M | 0.45M | 22.2 | 21.7 |
| mission         |  322 | 255 |    0 |   0 | 1.57M | 0.63M | 22.0 | 21.8 |
| high-rim        |  389 | 310 |    0 |   0 | 1.98M | 1.52M | 22.1 | 21.5 |
| perdition       |  328 | 214 |    0 |   0 | 1.68M | 0.61M | 22.3 | 22.0 |
| canyon          |  382 | 259 |    0 |   0 | 1.71M | 0.68M | 21.3 | 22.0 |
| widows-needle   |  487 | 357 |    0 |   0 | 2.28M | 1.21M | 21.4 | 21.4 |
| camp            |  407 | 262 |    0 |   0 | 1.54M | 0.46M | 22.5 | 21.8 |
| west-portal     |  329 | 235 |    0 |   0 | 1.04M | 0.38M | 22.0 | 22.1 |
| hollow          |  241 | 149 |    0 |   0 | 0.61M | 0.21M | 22.2 | 20.0 |
| pump-house      |  273 | 153 |    0 |   0 | 0.90M | 0.20M | 21.5 | 20.9 |
| mother-lode     |  270 | 170 |    0 |   0 | 0.87M | 0.26M | 21.6 | 21.5 |
| storm           |  487 | 357 |    0 |   0 | 2.28M | 1.21M | 21.0 | 20.8 |

All desktop lenses together: 6924 draws, 32.45M triangles; after, 5096
draws, 15.00M triangles.

Every lens is under the ceiling.

## Notes

The cull work (same commit as these notes), none of it visible:

- The near sun shadow map now leaves out every static caster whose shadow
  cannot fall inside the camera's view: the shadow is followed 600 m away
  from the sun from the caster's bound, with 12 m of slack for a turn of
  the camera since the last frame (src/render/shadows.ts, `shadowSeen`).
- Dressing below the ground and out of the sky (the mines) is batched in
  cells of its own, casts no near shadow (nothing there sees the sun) and
  is drawn only within 150 m of its cell. The inside chunks of the
  terrain cast nothing for the same reason. Mesa-top cells leave the
  camera's layer when the eye is deep in the rock below them, and still
  cast (src/world/cull-logic.ts, dress.ts, terrain.ts).

Same picture, checked on the phone view: each golden lens shot before
and after with tools/look.sh, against `magick compare -metric RMSE` of
two shots of the same build (the noise: the dust, the people, the
birds). After is within that noise at all four.

| lens        | before vs before | before vs after |
|-------------|-----------------:|----------------:|
| main-street |           0.0095 |          0.0097 |
| canyon      |           0.0193 |          0.0180 |
| west-portal |           0.0281 |          0.0246 |
| hollow      |           0.0652 |          0.0344 |

### Far blocks

Later, for the render base (where a draw costs two to three times what
it does on the old renderer): the static world's pieces are also
gathered in blocks of 100, 200 and 600 m, and a block is drawn as one
piece once all of it is past 75, 150 or 350 m from the camera, if all its
pieces would show (src/world/blocks.ts). Merged meshes share one set of
buffers with their pieces, which draw their own index range of it.
Scatter that neither sways nor fades and casts (boulders, slabs, barrel
cactus) is modelled into the prop cells. At Main Street (desktop) the
scene pass draws about 206 static pieces instead of about 550.

Draws per frame, mean of 150 frames at commit 5f93ef0, before and with
the far blocks, on the base (`?base`) and the old renderer:

| lens            | view    | base | after | old  | after | tris after |
|-----------------|---------|-----:|------:|-----:|------:|-----------:|
| main-street     | desktop | 1179 |   601 | 1070 |   501 |      x1.41 |
| town-from-above | desktop |  714 |   532 |  642 |   467 |      x1.47 |
| high-rim        | desktop | 1030 |   423 | 1012 |   409 |      x1.35 |
| main-street     | phone   |  539 |   347 |  494 |   306 |      x1.75 |
| town-from-above | phone   |  376 |   307 |  334 |   277 |      x1.61 |
| high-rim        | phone   |  542 |   292 |  544 |   295 |      x1.58 |

Triangles go up (the last column, base, median frame): a far block is
drawn whole even where part of it is off screen. The picture is the same
on both renderers, phone and desktop: RMSE between a before and an after
shot is within the RMSE between two before shots at nine of the twelve.
The three main-street shots run a little over (worst: phone on the base,
0.027 against 0.021); their difference images show only the townsfolk
walking, the clouds and the trees swaying, and the horizon side by side
is the same tree for tree.

### The far blocks trimmed (2026-12-02)

The far-block merge stays; its third size (600 m blocks drawn whole past
350 m) is gone (`src/world/blocks-logic.ts`). Measured on the render base,
which is now the game's default renderer (`?old` is the one it replaced),
on the same build either way: the six lenses the merge was judged on, run
back to back with the 600 m blocks put back by hand and then taken out.

| lens            | view    | draws | after | tris (M) | after |
|-----------------|---------|------:|------:|---------:|------:|
| main-street     | phone   |   393 |   391 |     2.46 |  2.45 |
| town-from-above | phone   |   365 |   367 |     1.64 |  1.65 |
| high-rim        | phone   |   326 |   326 |     1.74 |  1.76 |
| needles         | phone   |   310 |   307 |     1.96 |  1.91 |
| long-drop       | phone   |   375 |   383 |     2.21 |  2.21 |
| widows-needle   | phone   |   440 |   444 |     2.04 |  2.00 |
| main-street     | desktop |   438 |   439 |     2.53 |  2.52 |
| town-from-above | desktop |   394 |   407 |     1.68 |  1.68 |
| high-rim        | desktop |   379 |   389 |     1.96 |  1.94 |
| needles         | desktop |   324 |   322 |     2.24 |  2.17 |
| long-drop       | desktop |   405 |   415 |     2.19 |  2.20 |
| widows-needle   | desktop |   482 |   487 |     2.28 |  2.23 |

On the base the 600 m level is close to a wash: up to 13 draws a frame
back, up to 3% of triangles saved. The triangles the merge added come from
the 100 and 200 m blocks, which are kept because they halved the draws.

The ceilings above are reset to what the whole run of 19 lenses measures
now (commit de02611, on the base) plus about 5%: phone at most 444 draws
and 2.45M triangles (main-street), desktop at most 487 draws and 2.52M
triangles (main-street). The old phone ceilings (300 draws, 900k
triangles) were set on the old renderer before the merge; every phone
lens but four was over them on draws, and all were over on triangles. The
desktop draw ceiling (600) still holds and is kept. A later run that goes
over is a real regression of about 5% or more.

`tools/budget.sh` reads the base's own frame counts (`gfx.stat`) and the
frames on which a near shadow map is redrawn (the dearer half, as on the
old renderer); the base draws its shadow passes inside the frame's one
render call, so the shadow column reads 0 on it.

### Phone fit (2026-12-03)

The tables above now hold this work: "base" is commit ba6cc08 (the
phone tier as it was, with the `?cost` meter), "after" is 653a65f. The
phone ceilings are what "after" measures plus 5%: 299 draws (widows-
needle, storm) and 1.023M triangles (main-street). The desktop ceilings
are left as they were; every desktop lens went down.

Where a frame goes, from `?cost` (read `__bc.game.gfx.cost.table()`):
thousands of triangles / draws per frame, on the phone frames that
redraw the near shadow map, "view" the camera's pass and "sun" the near
sun map (the post passes, 13 draws, are left out). rock is the terrain
near the camera, r far its far blocks, p far the dressing's far blocks,
plant the scatter kinds, folk the people and what they hold.

Before (ba6cc08):

| lens    |   rock |  r far |  props |  p far |  plant |   folk |  other |
|---------|-------:|-------:|-------:|-------:|-------:|-------:|-------:|
| main st |  38/12 | 530/10 | 173/18 | 684/11 |  94/57 |  86/61 |  15/17 |
|   sun   |  53/22 |  242/7 | 140/17 | 378/10 |  69/66 |  86/60 |   7/11 |
| lazy-k  |  50/14 |  168/5 | 130/23 |  112/6 | 109/81 |  68/60 |   9/10 |
|   sun   |  44/16 |  334/9 | 119/16 | 498/11 |  27/25 |  68/59 |    1/5 |
| camp    |   29/7 |   73/4 | 120/13 |   58/5 |  70/69 | 104/89 |  14/10 |
|   sun   |  85/23 | 338/10 | 238/19 | 471/11 |  24/39 | 103/88 |    5/4 |
| canyon  |   36/8 |   60/2 | 195/19 |  110/5 |  52/56 |  90/76 |  11/11 |
|   sun   |  96/27 |  318/8 | 251/19 | 343/12 |  25/22 |  90/75 |    2/6 |
| depot   |   25/9 | 388/12 | 110/11 | 475/10 |  78/55 |  91/63 |  15/13 |
|   sun   |  54/16 |  226/9 | 138/14 | 423/12 |  73/73 |  90/62 |    6/8 |
| hollow  |    7/4 |   13/3 |   80/9 |      - |  35/18 |  81/83 |    9/6 |
|   sun   |   12/3 |  237/8 |   99/7 |   69/4 |  41/15 |  81/82 |    0/1 |

After:

| lens    |   rock |  r far |  props |  p far |  plant |   folk |  other |
|---------|-------:|-------:|-------:|-------:|-------:|-------:|-------:|
| main st |  38/13 | 110/14 | 159/19 | 365/22 |  54/56 |  67/50 |  12/16 |
|   sun   |   16/8 |      - | 100/11 |   29/1 |   4/12 |  65/51 |    3/9 |
| lazy-k  |  50/15 |   39/5 |  99/22 |   62/7 |  52/49 |  46/50 |   9/10 |
|   sun   |  23/10 |      - |   55/7 |    5/1 |    2/7 |  58/53 |    1/5 |
| camp    |   29/7 |   32/5 |  60/10 |    5/1 |  54/54 |  44/49 |   11/9 |
|   sun   |   35/9 |      - |  77/11 |      - |   8/10 |  55/56 |    5/4 |
| canyon  |   36/8 |   15/1 | 165/19 |    1/1 |  40/47 |  33/41 |  11/11 |
|   sun   |  42/12 |      - |  124/9 |      - |    5/8 |  45/48 |    2/5 |
| depot   |  26/11 |  91/12 | 105/16 | 247/15 |  38/41 |  34/41 |  11/12 |
|   sun   |   24/7 |      - |  94/10 |   26/2 |   2/11 |  70/55 |    5/8 |
| hollow  |    7/4 |    1/1 |   67/9 |      - |  34/17 |  40/46 |    9/5 |
|   sun   |      - |      - |      - |      - |      - |  51/54 |    0/1 |

The cuts, biggest first (savings per frame on the phone):

- The near sun map is 40 m deep instead of reaching back to the far
  side of the world (`reach`, src/base/light.ts). A caster past it
  shades from the zone map, which is drawn once, read where the
  receiver's line to the sun leaves the near map. The near map now
  leaves out every big caster whose box misses its own (`pickNear`,
  src/render/shadows.ts), and a far block out of the view leaves the
  view and still casts (`Blocks.see`). Together: Main Street 392 to
  311 draws and 2.59M to 1.26M triangles; the sun pass at camp 1.26M
  to 0.27M.
- The rock's far blocks are simplified on the phone (meshoptimizer,
  their edges held) to within 0.15 m past 75 m and 0.3 m past 150 m
  (`?farlod=a,b`, src/world/terrain.ts): 145k at Main Street, 123k at
  the depot.
- Dressing cells and far blocks keep to one storey (canyon floor, mesa
  tops, buttes; src/world/cull-logic.ts), so a camp in the canyon is no
  longer one box with the town on the rim: camp 108k and 19 draws,
  lazy-k 76k and 29 draws, canyon 55k.
- People, horses and creatures (and what they hold) are culled by a
  sphere about their bones instead of drawn in every pass wherever they
  are (src/render/movers.ts), both passes: camp 72 draws and 108k,
  hollow 65 and 71k, canyon 62 and 102k, Main Street 20 and 40k.

Tried and left out: hiding far blocks behind the rock by a walk through
the height map (45k at Main Street; a sightline through an arch or a
tunnel is hard to get right), dropping a far block's specks (a few
thousand), and drawing a block partly in view by its smaller blocks (80
more draws to save 100k).

Same picture: the six lenses shot before (`?reach=0&nosee&farlod=0`)
and after on the phone, side by side, and each later cut against the
shots before it: shadows, horizon and skyline the same. The RMSE between
before and after is 0.008 to 0.018 at five lenses, where only people,
dust and clouds move; at camp 0.069, all of it the worm's swing.
`tools/look/firstplay.sh -p` before and after: no block, prop, person or
shadow pops in.

Frame time is not measured on a phone. In the shared headless browser
both builds hold 60 fps (median 16.2 to 16.5 ms, p95 20 to 24 ms) and
the render call's CPU time (`stat.cpu`) is 2.7 to 3.6 ms either way; a
4x CPU throttle (CDP `Emulation.setCPUThrottlingRate`) did not move
either number, so it is no stand-in for a phone here.

Main Street is still over the 900k the plan asks for (1.02M, 295 draws).
What would get the rest: a coarser body for the dressing's far blocks
(boot hill, the tin camp basin and the deep workings are 230k at Main
Street, flat-shaded, so the rock's simplifier does not fit), fewer and
merged parts per person (folk is 130k and 100 draws there, the chars
lane's), and the near sun map left out on frames where nothing in it
moves.
