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
the old survey in the exterior pass. The test fixes the ground height so a
rebake cannot move its reference. The baked comparison also matched.
There are no new colliders or spawn changes. Town owns the rays through
fences. The later gate adjustment below moved one box.

At the Narrows the bank of red slabs reads lower than the painting.
The existing outer pikes overlap the kindling from some angles. The
fixed camera can fade part of a rail or tower leg on its sightline,
as it did before. Check the sightlines again in the merged game.

## Inside the gates

[Simulated phone survey](choices/camps/inside-simulated.jpg). Rows are
Narrows, Bend and Gate Rock. Columns run from the approach into the fight,
across the yard and back out. The two fight views stage the four guards
at the positions in spawns.ts. The approach and return isolate the gate.
Run `node tools/media/camp-study.mjs yard --inside` to repeat.

[Revised yards, simulated phone](choices/camps/inside-after-simulated.jpg).
The second column now looks straight at the freight. Pale canvas marks
the lid where the original box stops a shot at 1.4 m. A red hand on the
reverse of the entrance sign marks the exit. The fire and tent still
pull the eye into the yard. Gate Rock's bright tunnel competes on the
left. Narrows powder stays low and dark since it offers little cover.

| Camp | Clear lines before → after | Yard triangles | Draws |
|---|---:|---:|---:|
| Narrows | 20 → 20 | 29,468 | 4 |
| Widow's Bend | 6 → 20 | 26,056 | 1 |
| Gate Rock | 20 → 20 | 30,955 | 2 |

Worn tracks link each fire, gate and tent. Railroad and ammunition
stencils mark the darkened crate labels. Moving the Bend stack 1.37 m
from (270.51, 262.30) to (269.60, 261.28) clears the middle and right.
The baked survey matched all other solids, stake positions and lamps.
The test sweeps a player capsule 5 m through the gate every 10 cm from
0.7 m left to 1.2 m right. The live survey includes Paint's bank.

All four guards see the player 3.5 m inside each gate. From their posts
at 1.45 m, all four lines to the best sampled spot behind each stack hit
the freight first at chest height (1.15 m). No line hits it at head
height (1.65 m). The Narrows powder boxes stop zero of four lines at
either height. Gate Rock powder stops four at chest height. The survey
measures static cover. Moving enemies can still flank the player.
The set camera fades a shotgunner in two yards. At Bend it set opacity
to 0.50 at 8.20 m. At Gate Rock it did the same at 9.44 m. The capture
logs these values for the camera lane.
