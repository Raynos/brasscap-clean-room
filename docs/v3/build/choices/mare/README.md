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
