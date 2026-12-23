# The drifter's weapons

The [Navy study](choices/guns/navy-simulated.jpg) keeps all three looks.
Use `?iron=a`, `b` or `c` for the study. Common guns use B and rare guns
use C. Finer weapons change the wood, the metal and the cuts in it.
Psalm and Verse carries music, Silvertooth its silver point.

The [hand view](choices/guns/held-simulated.jpg) compares the old and new
guns at rest, aimed and loading. [Fitch's wall](choices/guns/fitch-simulated.jpg)
uses the same distant shapes in the existing room mesh. Each stock rests
on two pegs. [Blades and tools](choices/guns/tools-simulated.jpg) include
the lariat, maul and dynamite.

## Motion

In the [four poses](choices/guns/motion-simulated.jpg) the third column
catches the action and the last shows the feeding hand. The Buffalo sight
rises with aim. The hammer, chamber, lever and hinged barrels rotate from
their original vertices in the gun draw. A short string of fire leaves
wisps. Brass and shells spin, bounce and rest in the existing effects
batch for up to 2.7 seconds. Fittings, sockets and combat timing stay put.

## Cost on the simulated phone

402 by 874 at 3x, phone tier. Each weapon still takes one draw. Here are
triangle counts across all finishes with all fittings. Beyond ten metres
the same draw changes its index range. The old models had only one level.

| Weapon | Old near | New near | Far |
|---|---:|---:|---:|
| Navy, one | 320 | 1,892–2,148 | 132 |
| Lever | 412 | 1,584–1,628 | 188 |
| Coach gun | 508 | 1,564–1,608 | 192 |
| Buffalo | 360 | 1,416–1,460 | 180 |
| Blades, tools and charges | | 350–1,928 | 32–160 |

The eight weapon, motion and case modules total 41,293 bytes of source
or 13,341 bytes gzipped together, before bundling. No new art downloads.
The largest individual vertex and index allocation is 55,472 bytes for
both levels combined. This excludes the CPU copy of the moving spans.
The courier's pair of hands and sleeves peaks at 6,864 triangles.

## Limits

The grip hides part of the lever from the player's eye. The thumb control
covers the lower wrist on the coach gun reload. Cases use the floor query
and can pass through walls. Distant silhouettes stay still. The camera
studies use fixed poses in the live viewmodel. Repeat them on port 5315
with `node tools/media/iron-study.mjs field motion`.
