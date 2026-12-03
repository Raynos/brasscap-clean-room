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
| 7 | Sand and sky burn out to white toward the sun | Look | Fixed, ce28629 |
| 8 | Sprint dust is a pale blob underfoot | Look | Fixed, a2772ff |
| 9 | Coat tails flare out like wings at a sprint | Motion | Open |
| 10 | HUD text looked small on the sheet; fine at full size | Look | No bug |
| 11 | A panel opens at the left, then jumps to the middle | Look | Not found |
| 12 | Dust and smoke drew as dark discs | Look | Fixed, 81eb4cc |
| 13 | Lamp-lit caves burned out | Look | Fixed, fc088c5 |

Bugs 12 and 13 came from shooting the play stills (`docs/media` ids
under zone, combat, features, hud) on the new renderer and laying them
beside their codex targets.

Not reached in round 1: the script used the wrong key to advance the
talk, so the quest was never taken and the coyote fight never
happened. That is fixed in the script; the fight is round 2's.

## Round 2, phone portrait: what the sheets showed

`tools/look/firstplay.sh -p` on 2026-12-03, 190 frames.

| # | Bug | Kind | State |
|---|---|---|---|
| 14 | A black frame after New game is pressed | Look | Fixed, 0e184ea |
| 15 | Footstep dust is pale coins in the shade | Look | Fixed, 223f12b |
| 16 | The face in a talk close-up is dark | Look | Fixed, 5c81364 |
| 17 | Only the nearest twelve lamps light anything | Look | Fixed, 6793558 |
| 18 | "Talk to" sits across the drifter's back | Look | Fixed, da0bc99 |
| 19 | The camera goes inside the well roof post | Logic | Logic lane |
| 20 | Speech bubbles run under the HUD's button column | Look | Open, small |

How each was fixed:

- 14: the loading picture is the page's own background (`index.html`),
  so it is there before any script runs.
- 15: a puff is a faceted shape of five to seven sides, lit from above,
  in the colour of the light the ground lies in (`src/base/ports.ts`).
  Left its own tan, it went olive against the red street.
- 16: in a talk the base holds a reflector to the speaker's face: one
  soft warm light beside the camera, just under the eye line so it
  reaches in under a hat brim (`Lamps.portrait`, `src/base/light.ts`).
- 17: on a phone, small fixed lamps are baked into a top-down map of
  the zone (`src/base/pools.ts`), each onto the floor the physics finds
  under it. Every lamp in the zone lights its floor for one texture
  read. Big cavern lamps and lights that move or die stay real.
- 18: the prompt moved to under his boots, over the thumbs' controls.

The recorder itself moved on before the talk opened (the camera comes
round to the speaker first), so round 2 never reached the fight. It
now waits for the talk.

Row 11 was looked for and not found: each panel's box was traced frame
by frame as it opened on desktop (map, bags, journal, rider, talk) and
its left edge never moved more than 5 px from the middle.

## Round 3, phone portrait: the talk and the fight

The same run with the fixes in, 183 frames: the talk opens, the quest
is taken, and the drifter fights the coyotes at their camp (two down,
85 health left).

| # | Bug | Kind | State |
|---|---|---|---|
| 21 | A white bar across the frame after a lunge | Look | Fixed, da0bc99 |
| 22 | The camera goes into the camp's tents in the fight | Logic | Logic lane |
| 23 | Pale streaks cross the sky away from the sun | Look | Fixed, 24d79dd |

21 was the blade's trail: after a lunge its tail lies where the
drifter stood, which is where the camera now is, and a blade-wide
ribbon a hand from the lens fills the frame. The trail now thins out
toward the lens (`vertexGlow`, `src/base/ports.ts`).

Round 3 on desktop (133 frames) added one more:

| # | Bug | Kind | State |
|---|---|---|---|
| 24 | A blow's flash is a flat disc over the coyote | Look | Fixed, 84e7c1d |

A glow is now a hot core that falls away, the blade's trail is an edge
of light at the tip instead of a cream sheet, and every particle thins
out within an arm's length of the lens (`src/base/ports.ts`). The
black line across two fight frames is the barbed wire fence seen from
exactly its own height, not a fault.
