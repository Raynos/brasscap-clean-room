# The Mother Lode

[At the drill and the assay table](choices/mother-lode/close-simulated.jpg) ·
[Simulated phone](choices/mother-lode/samples-simulated.jpg) ·
[Desktop](choices/mother-lode/samples-desktop.jpg) ·
[Ten pieces at all three levels](choices/mother-lode/kit.jpg)

## From the bank to the train

The old seam was over eight metres above the bit. The drill now cuts
a pocket in the bank. The legs rise from the same three feet and open
out under the head. Three rays through the frame see the steel first.
A ray along the spindle meets silver around world height 8.5 m at
every detail level. Fresh metal has roughness 0.35 in the shared
shader. Dark tarnish breaks up the reflections along its edges.

Six broken runs of silver, fine threads and nuggets cross the rock.
The drill shakes ore onto the sleepers. Crowe has the split geode,
a tray of six grades and a pinch of ground silver on his map. Fourteen
stacks of cast bars keep their 345 mm rise. A timber shelf lifts one
stack clear of the slope. Blue sprays grow at the feet of the columns.
The great columns still give cover in the fight.

## Cost

63 placements, 106,199 bytes downloaded. All packs on this branch
total 2,827,705 bytes. The seam takes 997 / 584 / 168 triangles.
The pack shares the field draw. In 17 simulated phone views the field
peaked at 5,773 triangles of 46,000 and kept full detail for distance.
Turning the pack on took the fixed geometry of the workings from
206,221 to 201,019 triangles in the same 23 cells. The same 747 solids,
199 lamps and exclusion areas were recorded with and without the pack.

Whole frames against the ninth, including the rest of the mine.
Simulated phone at 402 × 874 and 3×. Reproduce on port 5315 with
`node tools/media/ruins-study.mjs mother-lode now phone` or use
`desktop` for 1440 × 900.

| Simulated phone | Draws old → new | Triangles old → new |
|---|---:|---:|
| Entry | 107 → 105 | 269,049 → 264,835 |
| Drill | 89 → 89 | 209,600 → 207,613 |
| Table | 83 → 84 | 192,066 → 189,437 |
| Loading cases | 101 → 101 | 257,633 → 255,978 |
| Columns | 160 → 159 | 554,722 → 553,325 |

## What still shows

The old white splinters on the high banks are much brighter than
the new blue shoots. Some low tips disappear into the uneven rock.
In extreme close-up the camera can cut away the near side of the
table. For the close views of the drill the focus sits just in front
of the steel. The full desktop column view varied from 251 to 302 draws
while the field rose by 1,206 triangles. Treat whole frames as samples.

The first [study beside the painting](choices/mother-lode/vein.jpg)
shows why the pale continuous ridge was broken up. The first pass
on [simulated phone](choices/mother-lode/drill-simulated.jpg) and
[desktop](choices/mother-lode/drill-desktop.jpg) shows the old leg
crossing the drill. TypeScript and 83 focused checks passed.
