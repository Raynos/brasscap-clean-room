# Playing the first two minutes

Jake's note, 2026-12-02: "there's lots of bugs I can find and see by
playing a bit. Record clips of the first 120 s of content and you'll
see them, and then you can fix them."

`tools/look/firstplay.sh` does that. It opens the title, presses New
game, and plays through the game's own input in real time: the ride
in, a walk and a sprint down Main Street, a look around, jumps and
dodges, the blade, the gun, every panel, the horse, the sheriff, and a
real coyote fight. A frame is shot about every 0.7 s and laid out on
labelled contact sheets in `.shots/firstplay/`. `-p` plays it on a
phone in portrait.

The golden lenses did not show any of what follows. They are cameras
placed in the air; a player's camera sits behind a body that walks
into things.

## Round 1, desktop: what the sheets showed

Sheets kept here: `r1-sheet-02.jpg` (the ride in), `r1-sheet-04.jpg`
(the well, the blade), `r1-sheet-09.jpg` and `r1-sheet-11.jpg` (the
sheriff).

| # | Bug | Kind | State |
|---|---|---|---|
| 1 | The sheriff stands in the air above her porch | Logic | Fixed, 3cb132c |
| 2 | The talk stays open while the drifter walks away | Logic | Open |
| 3 | The drifter walks and rolls through the town well | Logic | Open |
| 4 | The ride in ends inside the water tower's legs | Logic | Open |
| 5 | A pole pushes the camera onto the ground (frame 15) | Logic | Open |
| 6 | Townsfolk walk up and stand nose to nose, blocking | Logic | Open |
| 7 | Toward the sun the sand and sky burn out to white | Look | Fixed, ce28629 |
| 8 | Sprint dust is a pale blob at the foot of the frame | Look | Fixed, a2772ff |
| 9 | Coat tails flare out like wings at a sprint | Motion | Open |
| 10 | HUD text looked small on the sheet; fine at full size | Look | No bug |
| 11 | A panel opens at the left, then jumps to the middle | Look | Open |
| 12 | Dust and smoke drew as dark discs | Look | Fixed, 81eb4cc |
| 13 | Lamp-lit caves burned out | Look | Fixed, fc088c5 |

Bugs 12 and 13 came from shooting the play stills (`docs/media` ids
under zone, combat, features, hud) on the new renderer and laying them
beside their codex targets.

Not reached in round 1: the script used the wrong key to advance the
talk, so the quest was never taken and the coyote fight never
happened. That is fixed in the script; the fight is round 2's.
