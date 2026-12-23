# The second half, from the bell rope to the river

Each strip has a portrait row above a desktop row. Each column shows the same
moment on both screens. The stamps are seconds on the scene clock. All eight
were filmed in the game with the sound muted. The [cue sheet](director-sound.md)
and the picture share the marks in `src/story/sets/marks.ts`.

[The 16:9 strip](director-wide.jpg) shows five frames from each of the eight
scenes at 1280 × 720. The cameras in
`677cf747` give the maul, hat, glove, wicks and faces more room. The
Queen still rises out of the picture. All 28 portrait tracks are unchanged.

The paired strips record the earlier cameras from `b3f9861d`, after merging
the tenth through `fd552eb8`, with Hobb and the Deacon updated for the new
grips and the light on Wen. The 16:9 strip supersedes their desktop rows.
With automatic fading off, the recorded views of the tender, throne room,
wharf and the other five sets stayed clear. No shot opts into fading.
The paired strips for Hobb and the wall have been filmed again on the
published tenth with live lamps. The other phone images predate that change.
Hobb’s longer desktop lens puts the wharf posts at the edge, clear of the
cigar and fuse. The wall uses all twelve phone lights in the last shot.
Both scene lamps fit without displacing a world light in the recorded frames.

| Scene | Length | Added triangles | Draws | What to look for and what still shows |
| --- | ---: | ---: | ---: | --- |
| [4 · The Deacon](director-deacon.jpg) | 6 s | 16,349 | 3 | He pulls the chapel rope hand over hand. The portrait crop leaves only his shoulder when the view turns down the nave. The gloves follow both rope grips. |
| [7 · Boiler Bess](director-bess.jpg) | 5 s | 47,524 | 11 | Coal leaves the blade before she lifts the maul. The end of the haft briefly leaves the portrait frame. |
| [9 · Ma Hobb](director-hobb.jpg) | 6 s | 25,531 | 7 | Follow the ember down the wharf to the kegs. Wen holds two bars with her face in the gap. Ma’s older model has a stiff grip on the cigar. |
| [10 · The wall has scales](director-scales.jpg) | 10 s | 43,852 | 9 | The surface falls, Pim raises the lamp and the wall takes one breath. Cold light picks out his shoulders as he steps back. The insert shows a ledge draining while the real Sump runs on the quest clock. |
| [11 · Crowe](director-crowe.jpg) | 12 s | 46,341 | 7 | Three picks stop and the middle miner lifts his face into the light. Steam clears from the armour and Sam stops turning the winch. The visor reflects the lamp. Both of Sam’s hands fit the portrait frame, though the far end of the drum is cropped. |
| [12 · She wakes](director-wakes.jpg) | 16 s | 55,104 | 15 | After Sam at the winch, the first knock moves the dead man's glove. No dialogue. The lid pauses at a slit, the pupil contracts, the glasses slide and we come back to Sam. Only the cap lamps pick out the miners behind him. The three wicks use every available draw. |
| [13 · She rises](director-rises.jpg) | 6 s | 19,552 | 2 | The bridge stands over a pale swell. A shadow crosses lit windows, the head rises out of frame and the eye comes back down. The shadow is timed across the panes. It does not cast onto passengers. Movement or looking returns the lens immediately. |
| [14 · She falls](director-falls.jpg) | 8 s | 19,456 | 1 | The drifter and dying eye share the roof shot. The breaker reaches the legs and leaves 2.65 seconds of river. A faint line of current remains near the bottom of the low shot. The wave crosses the pilings without modelling a separate eddy behind each one. |

## What the counts mean

The phone run uses a 402 × 874 viewport. The recorder follows the visible
objects that the set brings into the scene, including late body swaps, instances
and both passes of double-sided transparent materials. The columns give
independent maxima. A lamp close-up and an eye close-up need different things.
The existing train, Queen, props and shared particle pools belong to the
location. The counts measure the extra geometry and draws for each set.
The two trestle strips show the surveyed crossing closest to the southern
bend. The rig tests cover both banks. Other positions along the train have
not all been filmed.

## Checks

The scene tests watch each set, give the lens back near the beginning, middle
and end, and kill and revive the drifter. They check one outcome, no replay,
released controls and restoration of the cast, light and props. The three
short entrances also take a blow. A separate test deliberately fails the
setup of each insert and checks that its quest can still proceed.

The pump starts on fitting the wheel. A save between that moment and the
hand-in reloads with all three moving parts at their drained heights. The
tag test tries the floor and the surface at tenths of a second through the
drain. The traversal test passed with the baked world in place.

## Live exits

[The phone results](director-skips.json) record five endings for each scene.
These runs cover the fixes through `eba6de41`, before the camera merge.
The first watches the whole scene. Three use the skip button at 0.08 seconds,
halfway and a second before the end. In She rises the harness instead takes
the free camera back at those moments, leaving the fight running. The last
kills the player two fifths of the way through and revives them. The checks
include the exit reason, one outcome, quest progress, equipment, controls,
lighting, replay and position. Positions aboard are relative to the car.

The pump run uses the spindle prompt. The two trestle runs start on the same
roof with a fresh character at quest level. The fall starts with the killing
blow. The pump floor and the chamber after Crowe are clear of enemies for
these runs. The entrance runs keep the live opponents.

The first pass found Bess fighting while her stand-in was still in the cab.
Her maul could land after the cut with less than a second of visible warning.
The four entrances now stop the hidden fighters until the camera returns.
The arena test interrupts an actual windup, waits through the insert and
checks the first hit after control returns.


## Quest 3 · The foreman

[The fall](director-catch.jpg) lasts 2.34 seconds. At 1.32 the camera leaves
the falling rider to follow the two buckles on the moving saddlebag. The
same pocket carries the quest mark when control returns. During the pursuit the
foreman checks his horse to shoot twice, if he has time. His sight stops
tracking for the last 0.68 seconds. Turn out of the line or close the gap
while he slows. The horse tires after 28 seconds. The run passes between
the new trough and the well, then along the east side of the barn.

The catch uses the original `foreman:caught` event. The drifter gets down
and the empty saddle comes to a stop on the run. The quest mark and the
ordinary pickup prompt move to that saddle. [Taking the deed](director-deed.jpg)
requires using the prompt on foot. The paper comes out at 1.1 seconds.
Skipping the fall leaves the deed in the bag. Skipping the take after
choosing the prompt gives the deed once.

The save tests resume on the run, in the fall and after the catch. A legacy
save on the collect step gets a horse near the yard. The camera stands on
the ground at its own side of the run. The pictures show the south turn,
not every possible point of interception. The take was filmed from one
side. Motion’s hand tests cover both sides.

[Ten live exits](director-foreman-skips.json) cover both actions on the
simulated phone. Each was watched, skipped at three points and interrupted
by death. All five falls left a usable prompt on the saddle and no paper in
the inventory. All five takes left exactly one deed and Walt ready for the
hand-in. These checks used the south turn with the siege already over.

The drifter’s bay could hide the saddle in that last shot. While the
camera is still on the buckles, the bay now steps to a clear patch beside
the approach. The horse tests cover an obstructed view, a repeated exit
and a dead bay.

## Quest 10 · Knock back

The drifter listens to the five blows, looks down and closes a fist above
the gate. The Count’s answer button appears at 7.6 seconds. Tapping it
starts the reply. If nobody taps, the drifter answers after six unpaused
seconds. Holding skip before the prompt takes us to it. A second hold
after the answer skips the rest.

The lens and the visible body follow the cage. The player keeps their
place on the floor. If the quest still needs an answer after a reload at
a landing, the gates are open, so the drifter uses the fixed side rail.
The quest still advances through the original ride and scene events.
