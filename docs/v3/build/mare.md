# The bay mare

The mare wears the C11 saddle, breast collar, blanket, bags and irons.
The bay has a little star, dark points, a falling mane and a jointed tail.
She walks, trots, canters and gallops. The walk nods and the gallop reaches.
Her hooves stay put in stance. The rider follows the saddle, posts, stands
forward, and uses either stirrup to get up. An idle blade goes away on
mounting. A weapon input draws it again. Free hands hold the reins.

At rest she switches her tail, flicks her ears and loads alternate hips.
One ear tracks the last nearby weapon cue, whistle or foe. Horse still
decides when she grazes. Dismounted in a fight, she clears the camera,
waits to one side and returns. In the arena she waited 13.13 m away and
came back to 2.75 m. A whistle overrides the retreat.
Use `?oldmare` for the V2 horse. Proof is in [choices/mare](choices/mare/).

## Measurements

- 16,611 / 5,567 / 1,405 triangles, one draw per pass, two seen in game.
  Geometry 807,358 bytes plus 29 bone matrices. V2 drew 2,308 at all ranges.
- Simulated 402 × 874 at 3×, tier=phone, WebGPU on Mac. The colour pass
  added 0.143 ms against an empty pass, V2 0.066 ms. This excludes shadow
  rendering. Hardware phone time is unknown. Idle CPU median was 0.007 ms.
- Worst straight-line plant drift fell from 128.4 to 0.035 mm at 30/60 Hz.
  Level ground only. Turning and gait changes have separate tests.
- The courier's soles missed the irons at gallop before. Now the greatest
  measured gap at a tread centre was 0.002 mm. The saddle-to-trouser gaps
  were 2.2 / 57.3 / 7.7 / 83.2 mm from walk through gallop, including the
  intentional lift. The near trousers still sink by 7 mm at walk.
- The arms settle on two grips 84 mm apart when both hands are free.
  The elbow and coat at the far side of a vault could use another pass.
- The white flash in an earlier rear view was isolated to a triangle
  on the satchel strap. The 520-frame simulated ride now peaks at 137/255
  instead of 255. Repeat with `node tools/media/mare-strap.mjs`.

## Checks

TypeScript and the focused mare, gait, combat and equipment tests passed.
The earlier full run passed 1,020 tests with two skips. Two camera tests
timed out under load. The lead raised their limits in main and asked
that this lane leave those reruns to integration.

## Wild animals and cattle

[Comparisons, movement and simulated fights](choices/beasts/README.md)
cover the common and rare bodies. The new models keep the original
collision dimensions. Each rig shares a skeleton across three distances.
The fastest attacks still wait for the combat system's full warning.
The isolated poses use a neutral camera. The fights use the game camera.

| Common | Triangles near / mid / far | Bytes | CPU ms |
| --- | --- | ---: | ---: |
| Coyote | 3,200 / 1,706 / 490 | 198,440 | 0.034 |
| Canyon Wyrm | 6,560 / 1,656 / 430 | 355,492 | 0.016 |
| Deep Crawler | 3,654 / 1,638 / 368 | 201,688 | 0.042 |
| Cave Bat | 2,876 / 1,166 / 170 | 162,772 | 0.011 |
| Vulture | 3,110 / 1,876 / 362 | 260,664 | 0.023 |
| Rattler | 4,308 / 1,558 / 414 | 210,424 | 0.032 |
| Giant Scorpion | 3,678 / 1,630 / 352 | 201,688 | 0.036 |
| Cougar | 3,784 / 1,836 / 412 | 210,288 | 0.053 |

Simulated 402 × 874 at 3× with tier=phone. Each fight began with four
enemies of the same kind. The times cover body animation alone across
512 updates. Each mesh drew once per pass, up to eight draws together.
Memory counts vertex and index buffers and the skeleton matrix array.
The common bat spans up to 0.951 m.

The coyote and crawler planted within 0.01 mm on level ground in the
turning tests at 30 and 60 Hz. Uneven ground still uses the body's
floor height. Near the camera, the wyrm can hide the drifter. The bat
can hide behind its own parry cue. Strong sun can bleach the crawler.

The eleven Lazy K cattle share one draw per pass. Four hide patterns,
grazing and weight shifts break up the group. A standing steer uses
896 triangles near and 304 beyond 60 m. Fixed collision protects the
barrel and neck. The moving tips of the horns are decorative.

[Boss fights](choices/queen/README.md) cover the trestle and High Rim.
[Street and yard](choices/beasts/README.md) cover petting and worker startup.
