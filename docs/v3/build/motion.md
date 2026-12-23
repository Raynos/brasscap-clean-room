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

Ten staff work at ten of Town's 26 marks. Quest givers keep their routes.
The bearing knee averaged 6.7–7.1 degrees of bend, down from 35–53, except
when sawing. At six heights and two scales the worst grip error fell from
130 mm to 6.3 mm. The brush follows the moving barrel. Rays into the hide
measured 15.23 mm worst gap, down from 43 mm. Between strokes each job has
a second action. Worst grip error there was 4.35 mm, boot drift 0.255 mm.
Arrivals can catch the eye of the reader, bartender or dealer.

tools/look/workRoutes.ts reached all 26 spots from Main Street on a 15 cm
grid through baked colliders with 46 cm steps and 1.72 m headroom. The
closest approach to the chair was 49 cm from its centre, elsewhere under
13 cm. The staff start at their posts. The grid does not simulate traffic.

## Seats and speech

Nine coach poses fit the seat and cuff marks. In 121 ticks the worst wrist
error was under 0.01 mm. The seated rifle lies across the lap. A long coat
folds over the knees on a bench and hangs down behind the stool. The coach
strip uses stand-ins at the passenger sizes. Scenes places the actual cast.
Throwing at 20 fixed phases took the coat to 119.004 mm of the 125 mm
stretch limit. The old wind-up could reach 125.25 mm.

All 19 named townspeople have different pairs of gestures. Listeners look
at the speaker's head. The two accents follow the first and last phrase
when there is no recorded level. A cut releases both actors. The held shots
stay quiet, except for Amos's right palm at the card table.

## Lever and reins

Use anim.grip('R', grip) on the 32 mm shaft, +Y along the handle, centre
1.28 m above the floor, and pass null on release. The three looks share
one reach. At 92%, 100% and 108% scale through ±22°, wrist axis error fell
from 30.3° at the first stop to below 0.001° throughout. The studio uses
a shaft at Props' dimensions. MareSeat uses the courier's curled fingers.
Across four gaits the reins’ midpoint stayed within 0.05 mm of the middle
of both grips, with 51.5 mm between the curled fingers and thumbs up.
Drawing, throwing and dismounting free the hands.

## Cost and proof

On this Mac, warmed animation CPU time per person went from 0.006–0.008 ms
to 0.005–0.006 ms for standing and moving. The ten jobs took 0.006–0.032 ms
including the horse. Speech took 0.007–0.009 ms. A loaded wall-clock sample
exceeded 0.1 ms. These exclude rendering and mesh creation.
Beyond 30 m the tools stop updating and the existing slower tick rates apply.

[Strips](choices/motion/) compare the same bodies in the game. Speech uses
the conversation camera. The simulated view uses the game camera
at 402 × 874, 3×, tier=phone. The side views use a fixed camera. The walk
outlines trace the skinned mesh. Reproduce with tools/look/motion.mjs and
the baseline 9f7101b for walking, 4cf3956 for standing, 979258f for hits
or a896cbd for resting and working. Use 754c696 for the seats, 7af4434 for
anchors, ce7e8e4 for speech, 04fb23c for beats, efbf89a for the lever and
aa176d0 for reins. MOTION=1 prints motion test results.

[Six live jobs](choices/motion/rooms-simulated.jpg) use Town’s actual rooms.
Hats stay on in falls. Coats hide knees. Test voices are synthetic.
Hooks connect townlife, npcs, folk, mobs, panels, rpg, story and mareSeat.
