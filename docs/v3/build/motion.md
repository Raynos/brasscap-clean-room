# Motion

The courier, V2 bodies and human foes share the same animator. The walker
pushes off, banks into a turn, braces on a leading foot and gathers the feet
under the hips. Old, heavy, brisk and tired walkers have distinct timing,
posture and arm swing. At rest the boots are staggered and one knee is soft.

## What I measured

- On flat ground, peak planted boot drift fell from 20.01 cm to 0.020 cm.
  The test tracks the heel or toe through starts, turns and stops at 30 and
  60 Hz, going forward, sideways and backward.
- Hips travel 4.03 cm walking and 8.01 cm running. Trunk pitch averages
  5.9 degrees jogging and 13 degrees running. Both feet left the ground
  on 71 of 120 frames at 6.4 m/s. The mean running elbow angle was 96 degrees.
- All 17 idle poses differed on each of 480 ticks. Peak hip shift grew
  from 4.02 to 8.49 cm. Empty hands check a glove, belt or hat.
- A full moving flinch now shifts the hips at least 12.1 cm away from the
  blow. The arena sample of 69 player and 15 foe blade contacts had the same
  worst gaps before and after the hit changes, 9.96 and 4.21 cm respectively.
- Four falls settle differently. The back fall leaves one knee up, the front
  fall traps a forearm, the side fall rolls one knee across, and the kneeling
  fall curls both legs. The hem folds back over the heels. The two get-ups
  moved the hips at most 8.34 cm in one frame at 60 Hz.

## Town

Ten jobs replace generic gestures at named stops. Mags wipes the bar and
sweeps. Odalys reads and carries crates. Larkin leans on a rail to smoke.
Fitch hammers, pumps water and saws. Doc deals cards. Tobias brushes a horse.
The game checks routes against the world. I checked which stops survived
in the running game and added alternatives for sawing and dealing.

In 320 frames per job on a turned, scaled V2 body, peak grip error was
1.59 mm and boot drift or height error was at most 0.25 mm. Rays from the
brush into the moving hide measured a worst gap of 8.3 mm after tuning,
down from 40 mm. The hammer meets the nail and the cloth stays on the bar.
The crate also follows its carrier between stops.

## Cost and proof

On this Mac, warmed animation CPU time per person went from 0.006–0.008 ms
to 0.005–0.006 ms for standing and moving. The ten jobs took 0.005–0.019 ms
including the horse. These are thread averages. A loaded wall-clock sample
exceeded 0.1 ms. The figures exclude rendering and first-time mesh creation.
Beyond 30 m the tools stop updating and the existing slower tick rates apply.

[Strips](choices/motion/) show the same courier before and after in the
game, including the staged jobs. The simulated view uses the game camera
at 402 × 874, 3×, tier=phone. The side views use a fixed camera. The walk
outlines trace the skinned mesh. Reproduce with tools/look/motion.mjs and
the baseline 9f7101b for walking, 4cf3956 for standing, 979258f for hits
or a896cbd for resting and working. MOTION=1 prints motion test results.

## Limits and next checks

The baked hat stays on. The duster can hide the folded knee. Furniture is
visual and appears when a worker first uses that stop. It stays there until
the round changes. It has no collider. Jobs pause for conversation and combat.
Check the work surfaces against the final shop layouts and crowded routes.
The strips show staged poses. I have not checked every placement in town.

Separate hooks touch townlife.ts and npcs.ts for walkers and jobs, folk.ts
for the empty running grip, and mobs.ts for the player's hit strength.
