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

## A2 · Silver scales

[Shale edges and branching ore](scales.jpg) follow the triangles of
each scale. The mean upper edge before lighting is sRGB 169, 163, 177.
[Six loose plates](scales-motion.jpg) have roots on the spine. Each
tips up in the lunge and settles back. The [simulated bite](scales-simulated.jpg)
peaked at two draws, 21,008 colour triangles and 4,448 shadow triangles.
Both levels and the rig use 599,072 bytes.

[Dry above and wet below](scales-wet.jpg) uses a fixed inspection camera
20 m from the hinge by the trestle in the simulated game renderer.
The brow patch measured 146 dry and 114 wet. A 165 × 50 pixel patch
across the cheek dropped from 117 to 75 out of 255. The muzzle, jaw
and throat darken, the lip catches light and thin streams run down
the cheek and neck. [Eight moments](drying-simulated.jpg) follow the
film from the crown down over 4.5 seconds. The camera holds the pose
fixed and starts the film directly. The river signal and a drop below
the jaw belong to the separate wake hook.

## B · Old Thunder

[The elder](thunder.jpg) started as a rigid four-part mouth and seven
straight spikes. Ten swept horns surround a separate skull and mandible.
[The strip](thunder-motion.jpg) shows bite, slam and sweep. At impact
the upper canine tips are 7.62 m forward and 1.46 m high for the bite,
5.53 m forward and 0.84 m high for the slam. The rig keeps the original
body radius, height, attack times and hit areas.

[Simulated views](thunder-simulated.jpg) show a staged bite warning in the
game and a live eruption. The seventh camera keeps the enemy solid.
At point-blank range his back can fill the view and hide the courier.
The close model grew from 1,048 triangles to 11,880 before the rope.
With the rope, the simulated encounter peaked at 23,780 triangles and
two draws. Animation averaged 0.040 ms in 105 ticks.

[The yellow rope](thunder-rope.jpg) follows the knot behind the skull.
Eight links carry the drag to the tip and lie along the ground in the
slam. Three fewer columns around the trunk kept the near model at
11,890 triangles. Mid and far now use 3,750 and 862. Both jaws still
land on their marks. All three levels and the rig take 624,776 bytes.

## A4 · Break and fall

[Whole, scarred, breaking](stages-simulated.jpg) shows the brow split
and the ledges lifting. Six ledges break free in sequence. They keep
their world trajectories as the train moves. They are part of the
same skin. The brass targets on the cars keep their own rules.
[The fall](fall.jpg) takes the light out of the eye. The body releases
from the head back and [unwinds along the water](fall-motion.jpg).
The studio strip uses the death animation and lights the model with
fixed lamps. In play the river depth lifts the dead body off the bed.

[The simulated bite](fall-simulated.jpg) reached 22,000 triangles plus
4,928 in shadow in two draws, including the cracks. The head uses
11,844 triangles. Both levels and the skeleton use 633,584 bytes.
The stage and bite checks set the damage stage directly. Under the
timbers the brow still gets lost in the glare from the left.
