# Look: Brasscap Mesa

The remaster's look doc. The method is `docs/REMASTER-MANUAL.md`; this
room's starting point is `docs/REMASTER.md`. The top of this file is
the loop's state.

## State of the loop

| Step | State |
|---|---|
| 1 Baseline | Stills at `549e32a` in `docs/media/`; numbers below |
| 2 Declare | Done: the ten lines below |
| 3 References | Codex targets in `docs/look/target/`, style A |
| 4 Cameras | The 19 golden lenses in `tools/media/shots.js` |
| 5 Stage 0 | Spike done (below); waiting on Jake's go |
| 6 Blind critic | Not started |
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

## The renderer spike, 2026-12-02

`src/base/spike.ts` (open with `?spike`; `tools/look/spike.sh` shoots
it and prints the numbers). The static world on `WebGPURenderer`: node
materials through the `litBase` and `terrainBase` hooks, `CSMShadowNode`
with four cascades at 2048, `ao()` at half size on indirect light,
`traa()`, `bloom()`, `ClusteredLighting` with 64 lamps, the old sky,
fog and grade ported to nodes. The picture matches the golden frames at
four lenses (`docs/look/spike/`).

Main Street lens, 1440x900, median CPU time of the render call, on a
shared desktop (relative numbers only):

| Frame | Draws | Tris | CPU |
|---|---:|---:|---:|
| Today, `WebGLRenderer` | 1,188 | 2.36M | 3.3 ms |
| Spike, all on, nothing cached | 4,810 | 9.36M | 27.4 ms |
| Spike, far cascades cached | 1,870 | 3.74M | 14.5 ms |
| Spike, cached, one geometry pass | 1,116 | 2.35M | 6.7 ms |
| Spike, WebGL2 backend, all on | 4,806 | 9.36M | 27.6 ms |

At 804x1748 (phone-sized): today 856 draws and 2.6 ms; the spike 2,956
draws and 15.4 ms with all on, 812 and 6.6 ms cached, 509 and 4.3 ms
cached with one geometry pass.

What it says: a draw costs about twice what it does today (5.7 against
2.8 microseconds), on both backends. The base must therefore cache the
far cascades (the sun never moves), keep the phone tier to one geometry
pass, and batch the world's cells from about 750 draws a pass to under
200. Not ported in the spike: characters, effects, water, wind, the
far static shadow beyond 420 m, god rays.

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
