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

[High Rim meadow](thunder-rim-simulated.jpg) follows the new spawn
at (350, 250.73, 412). The story flag admits the boss, who tunnels to
the courier at (336, 412). For the second half I moved the courier
9.9 m back and triggered his phase-three slam. The rope hangs up to
7.88 m below the knot. The centre of the fray went from 6.6 cm below
the rising ground to 7.9 cm above it. The most expensive frame made
five ground queries for the rope. Only six links can ask, all within
36 m of the player. The portrait crops cut the horns at full stretch.

## A3 · The moving spine

[Cliff and rail](spine.jpg) use one 28-joint skin. The crest passes each
2.25 m joint 0.30 s after its neighbour. The jaw can reach the roof
while the coils below it are still [catching up](spine-motion.jpg).
In the tunnel the long tail follows the curve of the rails.
The [simulated bite](spine-simulated.jpg) stays at two draws and
25,456 triangles before the shell cracks.

[At the bank and river](wake-simulated.jpg) the inspection camera shows
the whole body and the point where the scales meet each surface. This
staged test calls the shared rock and water effects directly at the
posed spine crossing plus the local radius. One of the drops comes
from the jaw. The hunt connection follows the six moves separately.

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

## At the trestle

[Same sun, before and after](silver-simulated.jpg) shows the lower
brow, smaller eye and flatter lip. All 189 shields have one high point
in the existing gloss channel. The cracks and rolled edges stay dark.

[The last stand](trestle-simulated.jpg) starts the live hunt in phase
three at rail metre 342. The first two views track the breach. The
riverbed is at 4.02 m and the water at 8.2 m. The first ring rose at a
radius of 3.06 m. During the breath the far coil crosses a bank at
18 m. The wake checks the surface under that coil. The inspection
camera moves up for the last two views. I triggered the killing hit
to see the fall. The hinge settled at 8.35 m. All 28 joints finished
over the river, with the tail nearly 52 m from the head.

[Spat silver before and after](spit-simulated.jpg) shows the bead in
the mouth and the volley in flight. [The roof](volley-simulated.jpg)
shows the same volley from ahead, the warning and the breath. I chose
these two attacks on the stopped train and used inspection cameras.
The six projectiles share one draw and each follows its own trajectory.
The peak for her body, moving shadow and volley went from eight draws
and 27,048 triangles to three draws and 27,408 triangles. The two
drop meshes and 24 instance matrices add 13,056 bytes to the model,
bringing the total to 646,640 bytes, excluding the shared projectile
and particle pools. The breath uses nine steam puffs and five glints
per burst. The drifter can be hard to see at its densest.

## Leaving Underhalt

At the coach stop the pilot is at rail metre 820.5. The far end of the
strip is at 782.5. Sato keeps the train until the **rear coupler** is
40 m past that end, at 822.5. Measuring from the pilot would start the
fight while the coach was still beside the platform. The extra gap after
the caboose in the train length is excluded.

`queen-underhalt.test.ts` boards in step 2 and loads three saved hunts,
step 3 at each count and step 4. The train stands at mark B until the
boarding watch sees the boots on the coach. Once the train starts moving,
the test advances it to either side of the line. At 39.99 m there are no plates,
no boss and no request from the hunt for the regulator. At 40.01 m the
plates are up and the Queen starts in phase 1, 1, 2 or 3 respectively.

## Old Thunder at arm’s length

`thunder-view.test.ts` holds the drifter’s boots still through the whole
1.4 s warning and 1 s recovery. Each tick projects boots and hat into
the simulated 402 × 874 view. A ray to the midpoint of the hips and
head checks both sides of every posed triangle. Only the clear centre
of the soft cut counts. To pass, both ends must be on screen, the ray
clear, and the drifter at least a tenth of the picture height.

| Distance | Pitch | Frames clear | Minimum height |
| --- | --- | --- | --- |
| 3.5 m | −0.12 | 72 of 72 | 10.38% |
| 4.85 m | −0.14 | 68 of 72 | 10.34% |
| 5.5 m | +0.46 | 136 of 144 | 11.97% |

At 5.5 m the previous camera lost 34 frames. Swinging towards the open
shoulder left 26. Extending the arm from 8.9 to 9.95 m still left 26.
The last coil folds right across the drifter. Letting that coil clear
just the drifter’s outline after impact left eight. Letting the
skull clear in the same outline, only once the blow has landed, leaves
three of 144. The lower jaw stays
solid throughout, as does the whole skull during a bite.

The eight loose slabs have separate broken edges. They sample the rock’s
joints and grain in their own coordinates as they turn. The near skin went
from 11,890 to 11,962 triangles and still draws in one piece.

[The eruption at 3.5 m](shale-simulated.jpg) follows the stones from
the first heave until the trunk clears the ground. [The slam at 5.5 m](slam-simulated.jpg)
shows the swing, impact and recovery in the High Rim meadow. Both use
the simulated phone. I placed the drifter at the chosen distance and
kept damage off. For the slam I set the starting pitch to +0.46 and
called the phase-three attack. The fight camera took it from there.

In the seventh frame the head briefly hides the drifter. In the eighth
the coat shows through beside the horn. The soft cut tracks the point
halfway between the hips and head, even when the camera turns to clear
scenery around Old Thunder’s face. The chest target stayed within 1 mm
of that point throughout the 56 rendered slam frames. The table above
uses the separate fixed-rate test for visibility.

## Spit and breath over the trestle

[Before above, after below](river-comparison-simulated.jpg) shows the
volley, the pass over the roof and the breath, cropped to the fight.
[The full simulated phone frames](water-simulated.jpg) run left to right
from the breach to the last spray. I held the boxcar at rail metre 342,
chose the two attacks and kept the drifter invulnerable. The hunt ran
the camera. All six shots burst. Behind the drifter the mist continues
along the car, thinning over the hat and coat. The nearest two jets
still show a sharp fold along the side as they pass the lens.
Since then each jet is one smooth skin of twelve sides and seven rings,
with lobes that run along it, and the pool holds 12 shots, not 24.

The simulated encounter peaked at 27,588 triangles in three draws for
the Queen, her moving shadow and water. For a deliberately larger case,
`queenBreath.test.ts` counts both skins, all 24 shots, the bead and the
mist together. That takes 29,862 triangles and 644,840 bytes of model
buffers, including the skeleton and instance matrices. Spray and impact
mist use the shared particle system, 13 particles at impact as before.
