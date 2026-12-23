# The bay mare

The mare wears the C11 saddle, breast collar, blanket, bags and irons.
The bay has a little star, dark points, a falling mane and a jointed tail.
She walks, trots, canters and gallops. The walk nods and the gallop reaches.
Her hooves stay put in stance. The rider follows the saddle, posts, stands
forward, and uses either stirrup to get up. An idle blade goes away on
mounting. A weapon input draws it again. Free hands hold the reins.

At rest she switches her tail, flicks her ears and loads alternate hips.
One ear tracks the last nearby weapon cue, whistle or foe. Horse still
decides when she grazes and walks away from a fight. The existing arena
test checks she leaves and stops again. No steering or damage rule changed.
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
  on the satchel strap. People has the vertex numbers and the diagnosis.

## Checks

TypeScript and the focused mare, gait, combat and equipment tests passed.
The earlier full run passed 1,020 tests with two skips. Two camera tests
timed out under load. The lead raised their limits in main and asked
that this lane leave those reruns to integration.
