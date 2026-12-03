# Camera fixes for the critic's first read of play

Lane: camera. Broken items 2, 3, 6 and 7 of [README.md](README.md), and
rows 34 and 35 of [../../play/README.md](../../play/README.md).

| #  | Cause found                   | Rule chosen                   | Commit  |
|----|-------------------------------|-------------------------------|---------|
| 2  | Only juniper and mesquite had | Every plant is a camera-only  | 12f83c9 |
|    | a lens box; the arm passed a  | cylinder fitted to what it    |         |
|    | crown it started in and held  | draws. A crown holds the arm  |         |
|    | the eye 1.3 m back, in leaves | no nearer than 2.2 m and      |         |
|    |                               | fades while the lens or he is |         |
|    |                               | in it or it is between them   |         |
| 3  | The shot kept its aim at his  | The fallen body is held in    | 12f83c9 |
|    | chest while he fell back; on  | the middle from up and back   | 49adf5d |
|    | a slope he lay back into the  | (5.4 m, 6.6 m on a phone); on |         |
|    | hill, buried to the hat       | a slope he falls along it     |         |
| 6  | A short arm stayed level with | Under 2.2 m the arm cranes up | 12f83c9 |
|    | his hat; under 0.7 m he was   | and looks down on him, else   |         |
|    | switched off whole            | turns the view along the wall |         |
|    |                               | to a side with room; he fades |         |
|    |                               | between 0.65 and 0.35 m       |         |
| 7  | The talk eased in at a rate   | The talk shot cuts in and out | 12f83c9 |
|    | of 5 a second from the boom;  | and he is hidden in the same  |         |
|    | the hide ran a frame before   | frame the lens is placed      |         |
|    | the lens moved                |                               |         |
| 34 | Built pears had no shape the  | As item 2; a pear cannot fade | 12f83c9 |
|    | arm met                       | so it holds the arm at 1.2 m  |         |
|    |                               | and the arm cranes over it    |         |
| 35 | No crane cleared the canvas   | As item 6: the view turns     | 12f83c9 |
|    |                               | along the wagon               |         |

## Where the rules live

- `src/world/lens-logic.ts` (tests `lens.test.ts`): a plant's cylinder
  fitted to its vertices, the sweep, the grid, `holdAt` (the floors).
- `src/game/camera-logic.ts` (tests `camera-logic.test.ts`): `armPlan`
  (straight, crane, side turn), `keepPitch`, `heroAlpha` (whole or gone in
  a talk), the death shot (`DEATH`, `deathEl`) and `lieYaw`.
- `src/game/lens.ts`: reads every instanced plant's shape at load (1162
  instanced shapes, 694 built into cells), fades an instance by standing a
  see-through copy in for it.

Colliders: none added. The 339 Rapier LENS boxes the scatter gave juniper
(286) and mesquite (53) are gone; plants are not in physics at all now.

## Seen in the after frames

- 2: `cam/2-after-juniper*.jpg`, the drifter put inside a juniper: the
  crown is faded, he stands whole in the middle on both devices.
- 3: `cam/3-after*.jpg`, off the canyon rim (110 m): the body lies whole
  in the middle, seen from above, on both devices. On flat ground the
  same shot holds him in the middle above the hotbar.
- 6: `cam/6-after*.jpg` (wagon) and `cam/6-after-well*.jpg`: backed into
  the wagon the view turns about a radian and he stands whole beside the
  canvas; at the well he stands whole beside it.
- 7: `cam/7-after*.jpg`, the frame before the talk, the first talk frame,
  the last talk frame and the frame after: no head in the lens and no hip
  shot, on both devices (recordings cam-d3 frames 95 to 108, cam-p2
  frames 109 to 121).
- 34: `cam/34-after*.jpg`: by the pear the arm cranes over it and looks
  down on him whole.
- 35: as item 6.

## Left

- A board with no collider (the Telegraph Hill sign) can stand between
  the lens and him and fill the picture: the arm only meets what physics
  or the plant shapes know of.
- Townsfolk have collider cylinders (rpg lane) and stop the arm like a
  wall: a crowd at his back shortens it.
- The grey speckle on him close up is not a fade dither: it is the model
  space grain of `mottle()` in `src/base/mat.ts` (lines 66 and 67, the
  `tooth` term, added to the colour at line 92). Lead's file, not changed.
- `Dresser.lens` in `src/world/dress.ts` has no callers now.
- In a melee among bushes the arm can still come to 1.2 m (a built
  cactus) for a frame or two while it cranes; he stays whole.
