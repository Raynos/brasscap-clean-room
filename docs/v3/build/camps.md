# Tin Hand stockades

The posts have uneven axe cuts, cedar and plum faces, and a bank of earth
with sage and yucca. Lashed rails span six logs and stop at each opening.
The approach has a chopping block, split wood and chips. The tower carries
a red hand and a rolled blanket. Tilted sandstone breaks up the slope.

## Simulated phone

402 by 874 at 3x on the phone tier. The sheets show near and far, each
before and after. The Narrows uses the painting's camera at the near mark.
The count includes all the camp's static geometry on the baked terrain,
including every log and spike, before distance culling. Draws count the
same occupied static cells before and after. Neighbouring props share them.

| Camp | Old triangles | New triangles | Draws | Solids |
|---|---:|---:|---:|---:|
| The Narrows | 24,510 | 28,216 | 4 | 47 |
| Widow's Bend | 21,932 | 24,816 | 1 | 40 |
| Gate Rock | 25,950 | 29,695 | 2 | 49 |

[The Narrows](choices/camps/narrows-simulated.jpg) ·
[Widow's Bend](choices/camps/bend-simulated.jpg) ·
[Gate Rock](choices/camps/rock-simulated.jpg) ·
[Chopping block](choices/camps/chips-simulated.jpg)

Repeat with `node tools/media/camp-study.mjs stock` on port 5315.
The capture skips the opening to keep its storm out of the late save.

## Checks and limits

All 136 original solids, keep-outs and 429 log and spike transforms match
the old survey, including the gaps. The test fixes the ground height so a
rebake cannot move its reference. The baked comparison also matched.
There are no new colliders or spawn changes. The new decoration supplies
no cover. Town owns the rays through fences.

At the Narrows the bank of red slabs reads lower than the painting.
The existing outer pikes overlap the kindling from some angles. The
fixed camera can fade part of a rail or tower leg on its sightline,
as it did before. Check the sightlines again in the merged game.
