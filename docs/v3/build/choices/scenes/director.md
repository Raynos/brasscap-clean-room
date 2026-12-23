# The second half, from the bell rope to the river

Each strip has a portrait row above a desktop row. Each column shows the same
moment on both screens. The stamps are seconds on the scene clock. All eight
were filmed in the game with the sound muted. The [cue sheet](director-sound.md)
and the picture share the marks in `src/story/sets/marks.ts`.

The strips are from `b3f9861d`, after merging the tenth through `fd552eb8`.
With automatic fading off, the recorded views of the tender, throne room,
wharf and the other five sets stayed clear. No shot opts into fading.
The phone images precede the separate change to live lighting for all sets.

| Scene | Length | Added triangles | Draws | What to look for and what still shows |
| --- | ---: | ---: | ---: | --- |
| [4 · The Deacon](director-deacon.jpg) | 6 s | 4,981 | 1 | He pulls the chapel rope hand over hand. The portrait crop leaves only his shoulder when the view turns down the nave. The old fingers are still blocky. |
| [7 · Boiler Bess](director-bess.jpg) | 5 s | 47,524 | 11 | Coal leaves the blade before she lifts the maul. The end of the haft briefly leaves the portrait frame. |
| [9 · Ma Hobb](director-hobb.jpg) | 6 s | 25,495 | 7 | Follow the ember down the wharf to the kegs. Wen is visible through the bars but has very little room beside Ma on the phone. Ma’s older model has a stiff grip on the cigar. |
| [10 · The wall has scales](director-scales.jpg) | 10 s | 43,816 | 9 | The surface falls, Pim raises the lamp and the wall takes one breath. His dark coat loses detail in the wide shot. The insert shows a ledge draining while the real Sump runs on the quest clock. |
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
