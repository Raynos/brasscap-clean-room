# The ground, the walls and the banks: what is left for release 4

Release 3 has c26b66b9. All of it is in `terrainNode()`, `src/base/mat.ts`.

## First

- **5369d1aa on `v31/ground` is built but nobody has looked at it.** It is
  meant to mend the first three faults below. Look at each place on the desktop
  and the phone, and measure it, before it goes in.

## Known faults

- A faint red edge on the river's rim near (320, 302): the bank's stones take
  the colour of the ground beside them.
- Smeared flakes low on the foot of the Halt's cliff, where the rock leans and
  turns away at once.
- Gentle slopes, (125, 146) and (159, 179), changed least: a stranger might not
  say which picture is new.
- The pale triangle that sticks out at (421, 379) is a facet of the baked land.
  It goes only when the land is baked again.

## How to judge it

Draw places by lot and lay the same picture before and after side by side. If a
stranger cannot say which is new, it is not enough. More fine noise never
passed; broken faces of rock with a lean of their own did.

## What it costs

Old is the material of ff28053c, new that of c26b66b9, both in the same game,
in one run, on this Mac at a phone's screen of 804x1748: -0.15 ms at the bank
by (316, 290) and -0.17 ms at the Halt's wall. That is less than the run's own
noise. No real phone has been measured.
