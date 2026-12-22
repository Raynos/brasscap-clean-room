# Brasscap rock test

**Yes for these two views.** The last round wins on shape, especially
at the Needles. Main Street has 42,448 triangles and 17 draws left on
the phone tier. This is a geometry budget check, not a device FPS test.

## What changed

I inspected all 16 fresh JPEGs. Read each lens left to right by suffix
`before`, `bare`, `r2`, `after`. The d shots use the painted targets'
framing. The p shots use the game's portrait golden lenses.

1. **Bare** removes blockOf, projected courses, dark seams and desktop
   normal tilt. The flagstones vanish for free. The wall looks airbrushed.
2. **Slabs** follow contours cut through the net by inclined beds. 498
   closed slabs and 668 rocks add 26,624 triangles and 286,502 bytes.
   Phone Street reaches 298 draws / 1,035,672 tris, Needles 219 / 513,261.
   Clear undercuts, but the rows look like climbing holds. Reject.
3. **Carved** keeps the 2 m grid. A second density pass cuts the high
   rim, crown and Anvil. Jointed columns vary by about 8–12 m in depth.
   Two shelves step back 8.6 m on the rim and 5.2 m on Anvil. The cap
   breaks above them. A sloping apron fills the lower quarter. The far
   bank gets two smaller lips with recesses. One 15–40 m slab passed
   the contour and clearance tests. 561 stones cluster on the talus.
   Strata and cuts share the same dip. No new material or draw group.

The round lights on the rim correlate with low 10 m sky probes. At
y=320 near the north face, visibility drops from .53 to .30. The old
ambient multiplier 30(1−sky)³ rises from 3.1 to 10.3. I floored sky at
.53 for this term above 278 m. The large spots subside. Some glow remains
below, and the simultaneous shape change prevents an isolated light test.

## Cost

Run `npm run bake` after applying rock.patch. Raw bytes, no compression.
The render mesh counts only the chosen ranges. Stored includes the
original collision mesh and 68 replacements. Runtime files include the
manifest, height and probes. Add 193,261 bytes each for the debug PNG.

| Whole zone | Before | After |
|---|---:|---:|
| Render triangles | 761,538 | 793,452 |
| Stored triangles | 761,538 | 990,188 |
| Render mesh bytes | 11,077,276 | 11,554,024 |
| Stored mesh bytes | 11,077,276 | 14,405,016 |
| Runtime files | 11,911,015 | 15,246,469 |
| All bake bytes | 12,104,276 | 15,439,730 |

Headless muted Chrome WebGPU on port 5243, media runner, seeded late save.
Desktop 1440×900, phone 402×874 at 2× with tier forced and verified.
Median of 10 stepped frames, phone restricted to the five near-shadow
updates. Frame totals include shadows and post. Limits are 314 draws and
1,075,000 triangles on phone. The static zone map is already cached.

| Frame | Tris before | Tris after | Draws before / after |
|---|---:|---:|---:|
| Street d | 1,633,160 | 1,665,083 | 414 / 414 |
| Needles d | 1,332,776 | 1,364,686 | 297 / 297 |
| Street p | 1,018,870 | 1,032,552 | 297 / 297 |
| Needles p | 505,776 | 528,654 | 220 / 220 |

Camera-pass terrain only, after culling and LOD. Count actual index
range bytes plus 20 bytes per distinct referenced vertex per draw.
These are working sets, not downloads. Every lens loads the full bake.

| Lens | Tris before / after | Bytes before / after | Draws B / A |
|---|---:|---:|---:|
| Street d | 515,178 / 547,102 | 8,579,308 / 9,127,592 | 53 / 53 |
| Needles d | 555,103 / 587,021 | 9,238,578 / 9,786,726 | 43 / 43 |
| Street p | 148,122 / 161,800 | 3,122,252 / 3,433,928 | 27 / 27 |
| Needles p | 147,076 / 169,966 | 3,115,552 / 3,640,612 | 23 / 23 |

Phone terrain shadows cost 8 draws / 16,440 tris both times at Street
and 14 draws / 66,395 → 66,383 at Needles. All original mesh ranges,
collision bounds, heights and probes matched byte for byte. Roads and
doorways keep their original layout. Typecheck and 24 targeted tests pass.

## Verdict and scale

Anvil's ledge and the rim's broken outline hold at phone size. Street's
sunlit ribs repeat, the far right fin stays boxy and the canyon is soft.
Some plants float above the new crest. The talus can hide playable ground
and the new shelves have no collision. This is a visual prototype.

The edited chunks cover 196,266 of 706,769 original exterior triangles.
Scaling deltas by 3.6 gives roughly 876k render tris and 23.9 MB loaded
zone-wide. With equal visibility and LOD that puts Street near 1.068M
and Needles near 588k phone tris. Culling can erase that narrow margin.
Next, trim replacements to changed faces, refit plants, protect traversable
slopes and test all lenses plus a ride on a real phone before expanding.
