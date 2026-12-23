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

## Inside the gates, seventh build

[Simulated phone survey](choices/camps/inside-simulated.jpg). Rows are
Narrows, Bend and Gate Rock. Columns run from the approach into the fight,
across the yard and back out. The two fight views stage the four guards
at the positions in spawns.ts. The approach and return isolate the gate.
Run `node tools/media/camp-study.mjs yard --inside` to repeat.

The pale hand marks the entrance at every site. The reverse face is blank.
Inside, the fire against the orange slit of the tent draws the eye first.
At Gate Rock the bright tunnel rim pulls left. The right-hand powder tarp
reads from across the yard. Only the Bend clearly shows its crate stack
while approaching. The Narrows powder boxes look useful but are too low.

| Site | Clear offsets | Chest behind crates | Head behind crates |
|---|---:|---:|---:|
| Narrows | 20 | 4/4 | 0/4 |
| Widow's Bend | 6 | 4/4 | 0/4 |
| Gate Rock | 20 | 4/4 | 0/4 |

The offsets are player capsule centres, sampled every 10 cm through a
5 m straight sweep. The Bend clears only 0.7 to 0.2 m left of centre.
The crate collider at 270.51, 262.30 blocks the middle and right.
All four standing positions see the player 3.5 m inside each gate.

The cover check counts first hits on the named object from the four
posts at 1.45 m to a standing spot behind it at 1.15 and 1.65 m.
It picks the best sampled spot still inside the wall. These are static
sightlines, not hit rates. Narrows powder blocks zero of four at either
height. Gate Rock powder blocks four at chest height and none at head.
