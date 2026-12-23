# The Silver Queen

The comparison sheets read down from the painting to the previous build
and the new one. A fixed camera and neutral light show the geometry.
The game views use WebGPU, simulated 402 × 874 at 3×, tier=phone.
The train is held inside the tunnel. The combat system plays the bite.

## A1 · Head

[The head](head.jpg) has a low, broken silver brow, amber iris and slit
pupil, five bevelled pits on each cheek, two rows of upper teeth and a
narrow tongue against the recessed throat. [The strip](head-motion.jpg)
follows the hinge through eight moments. [The two bites](head-bites.jpg)
use the same boxcar, 2.5 m apart along the rail. The timber sometimes
crosses the eye, and a guard still overlaps the [new jaw](head-simulated.jpg).

The previous mesh drew 68,720 triangles near and 21,106 far. At the bite,
two passes submitted 137,440 triangles. Geometry and bone matrices took
2,606,024 bytes. The new head has 11,684 triangles. The whole body uses
20,096 near and 4,448 in the moving shadow and at distance. The simulated
fight peaked at 24,544 triangles in two draws and 573,488 bytes of model
buffers including both distances and the shared skeleton. No custom
bitmaps. The existing QueenFoe constructor makes the mesh at spawn.
