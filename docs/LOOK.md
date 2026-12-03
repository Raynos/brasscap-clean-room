# Look: Brasscap Mesa

The remaster's look doc. The method is `docs/REMASTER-MANUAL.md`; this
room's starting point is `docs/REMASTER.md`. The top of this file is
the loop's state. The whole plan (round 1, the review, the sibling
rooms, all the media) is `docs/plans/fable-2026-12-02-brasscap-remaster.md`.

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

`src/base/` draws the whole game on three's `WebGPURenderer` when the
URL has `?base` (the old renderer is still the default until Jake says
go). `tools/look/base.sh` shoots it and prints the frame's numbers.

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
the old far-shadow softening. Still to delete: the old renderer
(`src/render` GLSL, the old post chain, the hooks), once the plants
lane has landed its before and after shots on it.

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

Buildings are geometry, so they show on both renderers; the rest is
base only. The water writing depth fixed occlusion blackening the
river (it was shading the hidden bed).

Still short of the targets, in order of size: timber (trestle,
scaffolds and decks are flat boxes with no planks), ground cover in
town, building backs, lamps' pools on the street, sunward frames
(washed), and people and plants (their own lanes).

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
