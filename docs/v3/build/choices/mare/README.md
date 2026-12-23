# Mare studies

## Five things that make V2 look like a toy

1. In profile the breast runs straight into a high wedge of neck. No shoulder
   blade breaks the line and daylight shows under the saddle.
2. From the front the forelegs read as two straight pins set wide apart.
   From behind the square rump ends abruptly above the hocks.
3. The head narrows to a stick. The black square eye, missing nostril and
   triangular ears give it the expression of a carved chess piece.
4. From three quarters the mane is a saw edge. From behind the tail is a
   single flat blade with three sharp teeth.
5. Bright diamonds, the long white blaze, a sock and the roll across the
   back compete with the silhouette. The painting has a small star, four
   dark feet, a quiet indigo blanket and space between bags and tail.

## Body

In body.jpg the painting sits above V2 and the rebuilt bay. The rows use
the same orthographic camera, neutral light and flat shading. The bridle,
breast collar, double skirts, conchos, straps and irons follow C11. The
indigo blanket keeps the mare sheet's ochre stripe with C11's red binding.
The mane still has a hard edge and the tail ends in fairly straight tips.

Body-phone shows V2 left and V3 right through the live game camera, simulated
402 × 874 at 3×, tier=phone, WebGPU on this Mac. Captures are reduced for
storage. From the same spot, 32 GPU timestamp pairs replayed the colour
draw against an empty pass with the same attachments. Mean differences were
0.066 ms and 0.106 ms. Timing is quantized. This excludes the shadow pass
and is not a hardware phone measurement. One draw per pass, up to two seen.
Mesh buffer bytes across all distances rose from 108,436 to 687,738.
The skeleton adds 1,792 bytes of matrices. V2 drew 2,308 triangles at all
distances. The new levels draw 12,801, 5,591 and 1,409 respectively.

## Stride

Gaits-v2 and gaits show eight phases per row, walk through gallop. The
simulated game camera holds a canter pose. In the side strips the fast
tail runs out of frame. Its straight profile and the spikes at the gallop
are the next pass. At 30 and 60 Hz the worst straight-line drift at sole
centre fell from 128.4 mm to 0.035 mm. The tests include turns at 0.55
rad/s, an acceleration and deceleration, and two complete beat sequences.
These are level-ground measurements. A deliberate skid is not a plant.

## Second pass

Bay compares the first and revised coat beneath the painting. Motion shows
the longer wave through the tail and the single mane. The eye is smaller
and lower. The arch at the dock is still angular against the sky. With
the extra rings on the rump and the moving rein midpoint the meshes use
807,358 bytes and 16,611 / 5,567 / 1,405 triangles. The colour draw measured
0.143 ms on the same simulated setup. The idle update, matrices and bones
took 0.007 ms median over 11 batches of 400 in that browser.

## Mounted

Rider shows the target, old and new. Mounted, mount and handling use the
procedural fallback rider for a clear silhouette. Handling shows a turn
peaking at 2.65 rad/s, then braking from 13 m/s. Mount samples the visual
transfer over a representative approach arc. The game owns the trajectory.
Ride-side and ride-rear use the courier and game camera on the simulated
402 × 874 screen at 3×, tier=phone. Each row samples eight stride phases
at one spot in the world. The rows are walk, trot and gallop. Mount-phone
shows the same simulated setup during a live mount and dismount.

To check contact I skinned the courier's near and middle clothing meshes
on the CPU, turning at 0.55 rad/s for five seconds at 30 and 60 Hz per
gait, ignoring the first second. I cast up through each brass tread centre
and through the saddle centre under the pelvis at its current fore/aft
offset. The seat height uses the slope between the two middle tree rings.
These are local gaps at those samples, not a clearance test over the whole
body. I included the lower crown of the ten-sided middle saddle in the
clearances below.

Previously a boot missed the tread centre at gallop. At walk the sole
rose 45 mm and the trousers sank 67 mm into the saddle. The largest new
sole gap was below 0.01 mm. The largest positive seat gaps were 2.2 mm
at walk, 57.3 mm at trot, 7.7 mm at canter and 83.2 mm at gallop including
the deliberate rise. At walk the near trousers still sink by up to 7 mm.
The far leg crosses rather quickly during the vault. The hand and rein
anchors agree within 1 mm in the fully held pose.

## Free hands and a flash

The default melee stance kept the knife drawn. The mount event now uses
Combat.putAway for an idle blade. An attack or weapon press draws again.
With no weapon both palms meet the reins. The mounts above predate the
change. Ride-side and ride-rear were captured again with the hook active.

Strap shows the simulated game paused on a repeat of the white flash.
Read across. First row shows the control, then hiding the courier, the
clothes and the hair in turn. Second row hides props and horse in turn,
then dulls metal and cloth separately. Last row shows the control, then
the directional light hidden, then the control. With clothes hidden peak
white fell from 255 to 171. Bisecting the index range until just one
triangle remained isolated vertices 3945, 3942 and 3946 on the back of
the courier's leather strap at middle distance. Damage flash was zero.
[Repeat after the seventh merge](strap-replay.jpg) compares the sixth
and seventh builds, top to bottom. Each row shows frame 96 live, the
same pose paused, then the brightest sample in the 520-frame sweep.
The earlier flash moved from frame 332 to 78 between two runs. Both
peaked at 255. With the clothing guard and lighting changes, the peak
was 137 and frame 96 measured 126 in motion and paused. The measure is
the highest minimum of the three colour channels in the back crop.
[Rear strip after the fix](ride-rear-recheck.jpg) repeats the original
walk, trot and gallop with the simulated game camera.

With Vite on port 5312, run `nice -n 15 node tools/media/mare-strap.mjs`.
An optional JPEG path saves the three samples. A peak above 225 fails.

## At rest

Life compares the old and new ears, weight shift and snort. In still,
the top row shows a weight shift and swish, the bottom a snort. Life-phone
is the idle mare in the simulated game camera. Mounts shows both approaches
and the head going down to graze. On level ground with the steady grazing
input the lowest head or jaw vertex was 74–104 mm up, down from 599–612 mm.
The muzzle reaches 47 cm beyond the extended toe. On the second frame
the near boot is already in the iron and the other is still on the ground.

Over 30 seconds at 30 Hz the hip centre travelled 40 mm each way, up from
zero, and a point 27 cm below the last tail joint reached 500 mm from
centre, up from 433 mm. A source 5 m to the left brought that ear to
1.57 radians from zero. There were two automatic snorts in both runs.
With a 2.65 rad/s turn the body banked 0.136 radians. At the end of a
simulated brake from 13 m/s the body dropped 131 mm, up from 99 mm.
The ear swivel is subtle at the normal camera distance.

## Leaving a fight

The two simulated phone strips use a stationary aggressor 8 m ahead
and the bay 2.70 m directly behind the drifter. The six frames sample
0.2, 0.9, 1.4, 2.1, 4.9 and 11.5 seconds. Combat ends after frame five.

At 2.1 seconds the old escape put her 1.34 m to the side and 5.33 m
behind. The new one took her 6.10 m sideways and only 1.27 m behind.
She waited 13.13 m away and returned to 2.75 m. Previously she stayed
9.77 m away. Both runs clear this particular lens early. The extra
lateral distance matters when the drifter or the camera turns.

She checks the route underfoot before leaving. A whistle takes priority.
If every exit fails, she stops and tries again. A forced return through
a blocked route gives up after 12 seconds. The whistle is still available.
