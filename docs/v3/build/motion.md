# Motion

One animator serves the courier, V2 bodies, four town walks and human foes.

- On flat ground, peak planted boot drift fell from 20.01 cm to 0.020 cm.
- Hips travel 4.03 cm walking and 8.01 cm running. Trunk pitch averages
  5.9 degrees jogging and 13 degrees running. Both feet left the ground
  on 71 of 120 frames at 6.4 m/s. The mean running elbow angle was 96 degrees.
- All 17 idle poses differed on each of 480 ticks. Peak hip shift grew
  from 4.02 to 8.49 cm. Empty hands check a glove, belt or hat.
- A full moving flinch now shifts the hips at least 12.1 cm away from the
  blow. The arena sample of 69 player and 15 foe blade contacts had the same
  worst gaps before and after the hit changes, 9.96 and 4.21 cm respectively.
- Four falls settle with a knee up, a trapped arm, crossed knees or both
  legs folded. Solid should call `pl.anim.getUp()` once on safe ground.
  In the 0.8 s rise the supporting wrist and front boot drifted under 1 mm.
- On a 3.6 m roof jump, boot penetration fell from 118 mm to zero. The
  heel held within 10 mm and the other foot caught up in 0.15–0.20 s.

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
The Count waits for a tap and lays eleven tags. Hatless bodies bow.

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
Every third roll slips the courier's hat behind her. She lifts it by the
brim after 1.5 seconds of calm. People will add the visible cord.

At the Lazy K, siege(phase, cover, true) peeks 22–29 cm above rest.
Mare schedules shots. The foreman looks and shoots back from the saddle.
takeDeed(horse.root, side) lifts an outer flap over the baked pocket.
All three drifters draw at 1.1 s and finish by 1.85 s on either side.

## Cost and proof

[Eight-frame strips](choices/motion/) use a simulated phone at 402 × 874,
3×, tier=phone. The roof replay uses a test ledge and the real player.
The siege strips use stand-in cover at the ranch heights. Earlier motion
runs measured 0.0047–0.032 ms. At 64 m gang walkers updated 15 times per
second at 60 Hz. MOTION=1 prints measurements.
