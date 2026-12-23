# Motion

The courier, V2 bodies and human foes share one animator. Old, heavy,
brisk and tired walkers differ in timing, posture and swing. They bank
into turns, brace to stop and rest with one foot out and one knee soft.

- On flat ground, peak planted boot drift fell from 20.01 cm to 0.020 cm.
  I tracked heels and toes in three directions through stops and turns.
- Hips travel 4.03 cm walking and 8.01 cm running. Trunk pitch averages
  5.9 degrees jogging and 13 degrees running. Both feet left the ground
  on 71 of 120 frames at 6.4 m/s. The mean running elbow angle was 96 degrees.
- All 17 idle poses differed on each of 480 ticks. Peak hip shift grew
  from 4.02 to 8.49 cm. Empty hands check a glove, belt or hat.
- A full moving flinch now shifts the hips at least 12.1 cm away from the
  blow. The arena sample of 69 player and 15 foe blade contacts had the same
  worst gaps before and after the hit changes, 9.96 and 4.21 cm respectively.
- Four falls settle with a knee up, a trapped arm, crossed knees or both
  legs folded. The two get-ups move the hips at most 8.34 cm per 60 Hz tick.

## Town

Staff cover twelve of 28 marks. tools/look/workRoutes.ts reached all 28
from Main Street on a 15 cm grid. The bearing knee bends 6.7–7.1° except
when sawing. Across six heights and two scales, worst grip error fell from
130 to 6.3 mm. The brush followed the mare within 15.23 mm. Each job varies.
At 3 m the five walks show 39–46 mm of shoulder dip against the belt, up
from 15–32 mm. Both dresses hid the knees in all 55 front views apiece.

At a shot, walkers duck, look at the source and run to the nearest door.
The test walker dropped 52 cm, looked up 15 cm and ran at 4.68 m/s. They
return after 20 quiet seconds. No trousers showed through the skirt above
15 cm in 55 views. At Fitch's the worker leaves his hammer, rounds the counter
and shuts the two leaves half a second apart. Peak hand error was 5.5 mm.

Mare calls anim.pet(dog). The drifter kneels and strokes the moving crown
for two seconds. The live dog test measured a 28.2 mm peak gap at 30/60 fps.

## Seats, speech and scenes

Nine coach poses fit the seats and cuff marks within 0.01 mm at the wrist.
A seated rifle lies across the lap. The coat folds at the bench and hangs
behind a stool. Throwing at 20 fixed phases reached 119.004 mm of the
125 mm seam limit. Each of 19 speakers has two gestures. Listeners follow
the speaker. Without recorded levels the first and last phrases set accents.

Use anim.grip('R', grip) on a 32 mm shaft with +Y along the handle. Pass
null to release. At 92%, 100% and 108% scale through ±22°, wrist axis error
stayed below 0.001°. Reins stayed within 0.05 mm of centre at four gaits.
Use anim.play(name, {onEvent}) and anim.acting.marks. Call stop on a cut.
Scenes places the cast. tools/look/acting.mjs uses stand-in furniture and
props. The Count waits for a tap and lays eleven tags in order. A hat
lifts from its band where a hat bone exists. Others bow.

## Fights

The four bosses warn on the mark tick, show the pose by 150 ms and keep
building until release. The valve and maul stayed within 5.2 mm of the hands.
Four wound sites have different reactions. The catching step is 33 cm for
the chest and 24 cm elsewhere. A killing head shot launches the hat. A body
over a ledge slides off. In the step test both boots settled within 3 mm.
The gang signals, peeks, reloads after a burst and reacts to losing a leader.
Reload follows roundsIn within 0.30 mm. The boot leads the cut by 24 cm.
The roll stays grounded through the tuck. Fight rules and timing are unchanged.
In a duel, Jim's peak boot height error fell from 484 mm to under 0.001 mm.
A shot takes the rider sideways. One boot holds the iron for 0.15 s, even
at a charge. The mare runs on until the game retires the fallen rider.
Every third roll slips the courier's hat between her shoulders. She lifts it
by the left brim after 1.5 seconds of calm. The hand stayed within 1 mm
of the mark on two lifts in six rolls. People will add the visible cord.

## Cost and proof

[Eight-frame strips](choices/motion/) use a simulated phone at 402 × 874,
3×, tier=phone. tools/look/fight.mjs cost times only motion in that browser.
Median ms per update were 0.0085 for Crowe, 0.0102 for the gunhand, 0.0133
for the moving reload and 0.0047 for a fleeing walker. Distant gang walkers
at 64 m updated 15 times per second at 60 Hz. Gait, jobs and speech used
0.006–0.032 ms on this Mac in the earlier runs. MOTION=1 prints measurements.
TypeScript and 333 focused checks passed. The lead runs the merged suite.
