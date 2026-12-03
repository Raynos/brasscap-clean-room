# Look: Brasscap Mesa

The remaster's look doc. The method is `docs/REMASTER-MANUAL.md`; this
room's starting point is `docs/REMASTER.md`. The top of this file is
the loop's state.

## State of the loop

| Step | State |
|---|---|
| 1 Baseline | Stills at `549e32a` in `docs/media/`; numbers below |
| 2 Declare | Waiting on the style pick (pilot board) |
| 3 References | Codex targets, four pilots so far |
| 4 Cameras | The 19 golden lenses in `tools/media/shots.js` |
| 5 Stage 0 | Spike on Main Street in progress |
| 6 Blind critic | Not started |
| 7 Phone fit | Not started |
| 8 Proof | Not started |

Baseline numbers, from `NEXT.md` (a phone-sized desktop viewport): the
town 844 draws and 2.0M triangles, the rim 549 and 1.37M, Underhalt 455
and 0.83M. Jake's iPhone 17 Pro held 58 to 60 fps at 671k triangles
and 184 draws.

## Jake's picks, 2026-12-02

- **Style:** picked from the pilot board, `docs/look/pilot/` (pending).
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

## Targets

Painted by codex from the golden frames with one shared brief
(`docs/look/pilot/prompt-a.txt`, `prompt-b.txt`): same camera, layout,
sun and palette; only the rendering rises.

| Frame | Now | Style A | Style B |
|---|---|---|---|
| Main Street | `main-street-now.jpg` | `main-street-a.jpg` | `main-street-b.jpg` |
| The Lazy K | `lazy-k-now.jpg` | `lazy-k-a.jpg` | `lazy-k-b.jpg` |
| Stockade | `camp-now.jpg` | `camp-a.jpg` | `camp-b.jpg` |
| Sheriff talk | `talk-now.jpg` | `talk-a.jpg` | `talk-b.jpg` |

All in `docs/look/pilot/`.
