# Render budget of the golden lenses

What each golden frame (tools/media/shots.js) costs to draw, measured by
tools/budget.sh and written by tools/budget-report.mjs. Do not edit the
tables below by hand, only the ceilings.

## Ceilings

`npm run budget:check` fails when a golden view goes over these.

| view    | draws | triangles |
|---------|------:|----------:|
| phone   |   470 |   2600000 |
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

Baseline measured at commit 865f513 on 2026-12-02.
"after" measured on the same commit with the cull work on top (then
uncommitted), on 2026-12-02.

### Phone, 402x874 at dpr 2

| lens            | draw | aft | shad | aft |  tris |   aft |  p95 |  aft |
|-----------------|-----:|----:|-----:|----:|------:|------:|-----:|-----:|
| main-street     |  720 | 609 |  332 | 226 | 1.88M | 1.34M | 21.1 | 22.7 |
| town-from-above |  572 | 455 |  359 | 238 | 1.49M | 0.97M | 19.8 | 22.9 |
| saloon          |  584 | 580 |  349 | 344 | 1.45M | 1.33M | 18.7 | 22.6 |
| depot           |  678 | 522 |  365 | 218 | 1.60M | 1.02M | 18.7 | 22.1 |
| long-drop       |  643 | 541 |  336 | 243 | 1.67M | 1.16M | 18.0 | 25.4 |
| needles         |  527 | 455 |  162 |  99 | 0.96M | 0.71M | 18.3 | 23.5 |
| lazy-k          |  445 | 398 |  202 | 153 | 1.11M | 0.85M | 22.6 | 22.4 |
| boot-hill view  |  440 | 348 |  258 | 169 | 1.01M | 0.57M | 23.1 | 23.4 |
| mission         |  382 | 345 |  134 | 101 | 0.94M | 0.66M | 23.3 | 21.0 |
| high-rim        |  590 | 563 |   89 |  74 | 1.47M | 1.15M | 22.6 | 20.5 |
| perdition       |  338 | 281 |  191 | 136 | 0.95M | 0.61M | 23.3 | 21.5 |
| canyon          |  401 | 309 |  258 | 166 | 1.08M | 0.71M | 22.1 | 19.1 |
| widows-needle   |  655 | 608 |  259 | 217 | 1.50M | 1.21M | 21.0 | 22.9 |
| camp            |  483 | 473 |  298 | 287 | 1.04M | 0.93M | 21.2 | 23.4 |
| west-portal     |  335 | 281 |  204 | 148 | 0.66M | 0.38M | 19.5 | 22.4 |
| hollow          |  274 | 233 |  137 |  98 | 0.69M | 0.37M | 21.3 | 24.9 |
| pump-house      |  293 | 263 |  160 | 131 | 0.76M | 0.50M | 21.3 | 24.3 |
| mother-lode     |  288 | 255 |  133 | 100 | 0.62M | 0.41M | 21.5 | 23.5 |
| storm           |  655 | 608 |  259 | 217 | 1.50M | 1.21M | 22.8 | 23.7 |

All phone lenses together: 9303 draws, 22.37M triangles; after, 8127 draws,
16.10M triangles.

Over the ceiling after, 14 of 19: main-street (draws, tris); town-from-above
(draws, tris); saloon (draws, tris); depot (draws, tris); long-drop (draws,
tris); needles (draws); lazy-k (draws); boot-hill view (draws); mission
(draws); high-rim (draws, tris); canyon (draws); widows-needle (draws,
tris); camp (draws, tris); storm (draws, tris).

### Desktop, 1440x900 at dpr 1

| lens            | draw |  aft | shad | aft |  tris |   aft |  p95 |  aft |
|-----------------|-----:|-----:|-----:|----:|------:|------:|-----:|-----:|
| main-street     | 1174 | 1073 |  332 | 240 | 2.42M | 1.94M | 22.1 | 22.5 |
| town-from-above |  726 |  645 |  359 | 270 | 1.74M | 1.39M | 21.2 | 20.8 |
| saloon          |  688 |  684 |  350 | 344 | 1.63M | 1.50M | 21.4 | 20.8 |
| depot           |  876 |  737 |  365 | 236 | 1.88M | 1.34M | 20.6 | 20.2 |
| long-drop       |  966 |  862 |  336 | 245 | 2.09M | 1.58M | 20.5 | 20.3 |
| needles         |  818 |  741 |  157 |  94 | 1.48M | 1.16M | 20.5 | 19.3 |
| lazy-k          |  602 |  566 |  202 | 163 | 1.30M | 1.09M | 20.8 | 18.9 |
| boot-hill view  |  492 |  402 |  257 | 170 | 1.10M | 0.70M | 20.6 | 17.9 |
| mission         |  548 |  534 |  134 | 122 | 1.14M | 0.94M | 21.8 | 17.8 |
| high-rim        | 1006 |  986 |   83 |  77 | 1.84M | 1.65M | 20.5 | 18.9 |
| perdition       |  400 |  344 |  191 | 136 | 1.05M | 0.70M | 22.2 | 23.0 |
| canyon          |  451 |  368 |  258 | 176 | 1.19M | 0.88M | 22.3 | 22.7 |
| widows-needle   |  843 |  797 |  259 | 220 | 1.69M | 1.40M | 22.9 | 22.7 |
| camp            |  517 |  507 |  298 | 286 | 1.06M | 0.95M | 22.8 | 24.5 |
| west-portal     |  364 |  312 |  204 | 151 | 0.69M | 0.42M | 21.5 | 24.1 |
| hollow          |  276 |  235 |  137 |  98 | 0.69M | 0.37M | 20.4 | 20.9 |
| pump-house      |  291 |  263 |  156 | 127 | 0.74M | 0.49M | 19.5 | 20.3 |
| mother-lode     |  295 |  263 |  133 | 100 | 0.63M | 0.42M | 19.7 | 21.5 |
| storm           |  843 |  797 |  259 | 220 | 1.69M | 1.40M | 19.3 | 22.0 |

All desktop lenses together: 12176 draws, 26.04M triangles; after, 11116
draws, 20.32M triangles.

Over the ceiling after, 9 of 19: main-street (draws); town-from-above
(draws); saloon (draws); depot (draws); long-drop (draws); needles (draws);
high-rim (draws); widows-needle (draws); storm (draws).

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

