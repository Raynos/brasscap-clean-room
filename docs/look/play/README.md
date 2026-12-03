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
| 2 | The talk stays open as the drifter walks away | Logic | Fixed, 37d3449 |
| 3 | The drifter walks and rolls through the well | Logic | Fixed, f05f984 |
| 4 | The ride in ends inside the water tower's legs | Logic | Fixed, 1bb9b50 |
| 5 | A pole yanks the camera down (frame 15) | Logic | Fixed, e987640 |
| 6 | Townsfolk walk up nose to nose, blocking | Logic | Fixed, 2af8b0f |
| 7 | Sand and sky burn out to white toward the sun | Look | Fixed, ce28629 |
| 8 | Sprint dust is a pale blob underfoot | Look | Fixed, a2772ff |
| 9 | Coat tails flare out like wings at a sprint | Motion | Part, 2b0a2f2 |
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
| 19 | The camera goes inside the well roof post | Logic | Fixed, 96039ee |
| 20 | Speech bubbles run under the HUD's button column | Look | Fixed |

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
- 20: a bubble slides aside to stay whole on the screen and beside
  the button column, not under it (`src/game/rpg/tags.ts`).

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
| 22 | The camera goes into the camp's tents | Logic | Fixed, f05f984 |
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

## The logic rows: what caused each

- 1: an NPC's walking ground probe started inside the NPC's own
  collider and found nothing, so she kept the last height she had.
  `tools/scan/npcfeet.sh` walks everyone in Brasscap round their whole
  day and fails if anyone is off the floor; all seven are on it.
- 2: talk already held the drifter (gameplay input is off while it is
  up); round 1's script only thought it had closed. It now also ends
  when he is moved 2.5 m or 6.5 m from the speaker, hurt, in a new
  fight, or dead (`talkHolds`, `src/game/rpg/logic.ts`).
- 3: the well's collider stopped at 1.2 m, a lid a jump landed on, in
  the shaft. It is solid to 2.7 m, and its roof (19) to the eaves.
  `tools/scan/solids.sh` lists what is drawn solid at body height with
  no collider under it: tents, troughs, the boardwalk clutter, the
  stage office's goods, the corral fence and a balanced rock's foot
  were found that way and given colliders.
- 4: the ride in went in a straight line from the trail head, 2.6 m
  from the tower's middle. It now follows the stage road
  (`rideHeading`, `src/game/front-logic.ts`).
- 5: the spring arm stopped at any collider. Upright posts up to
  0.25 m across (poles, lamp posts, tower legs) now stop the drifter
  and a bullet but not the arm (`Physics.thin`).
- 6: townsfolk stopped dead 1.4 m short of the drifter. They now bend
  round him on the side away from him and wait only when right on him
  (`giveWay`, `src/game/rpg/townlife-logic.ts`).
- 22: the camp's tents had no collider (3). A probe that stands the
  drifter all round both tents, swings the camera and rolls at them
  found the camera in a tent 0 times in 912 samples; round 3's frame
  150 is the arm craned over a rolling drifter, not inside him.

## Round 4, desktop and phone: minutes two to six

`tools/look/firstplay.sh -l` plays on after the first two minutes:
the coyotes finished, a tonic when hurt, the hand-in, Fitch's gun and
shop, the gun fired, the bounty board, a side job, the rustlers, a
death off the canyon rim and the wake at Boot Hill, Save & Quit, and
Continue. Desktop run on 2026-12-03, 417 frames; all of it played.
The phone run (`-p -l`, 350 frames) played all of it too and showed
nothing the desktop did not; its hit flash (29) is at 295 and 300.

| # | Bug | Kind | State |
|---|---|---|---|
| 25 | Walkers cross between the drifter and his talk | Logic | Fixed, a3732ce |
| 26 | A porch post hides Fitch's face in his talk | Logic | Fixed, 2f61bc5 |
| 27 | The camera goes into a juniper's crown | Logic | Fixed, 4639a8a |
| 28 | The mine head's timber stack has no collider | Logic | Fixed, 8bcaa18 |
| 29 | A blow turns the whole drifter white for a frame | Look | Fixed |

- 25: walkers now give way to the drifter and the speaker as one
  (frames 081 to 092 of the desktop run: nobody crosses the shot).
- 26: the talk's lens tries either shoulder, wider and tighter, until
  nothing drawn stands across the face; colliders alone missed the
  post, which has none.
- 27: it was not rock. A probe walked the drifter over the coyote
  ground for 90 s with the camera swinging and cast from his head to
  the lens through what is drawn: 16 of 17 hits were juniper crowns,
  none rock (rocks under 0.95 m sit below the arm). A juniper or a
  mesquite now carries a box over its crown in a new collision group,
  LENS, that only the camera's arm meets (`GROUPS_LENS`,
  `Dresser.lens`): the drifter and a bullet go through the leaves. The
  arm stops at the crown but never nearer than 1.3 m behind him, and a
  sweep that starts inside a crown (he stands in it) passes it. Over
  14 trees, 1343 samples each, the crown hid him from the lens 283
  times before and 168 after; the lens on his body 37 both times. A
  stricter rule took the lens out of the leaves almost entirely but put
  it in his head 82 times, so the 1.3 m floor stays.
- 28: the timber stack at the Consolidated No. 1 mine head, the two
  ore carts, the barrel and the crate in its yard now stop the
  drifter, at every open shaft head (`src/world/places/workings.ts`).
  The rock litter east of the drover camp keeps no collider: by 27's
  rule it needs none, as the arm passes over it (0 rock hits).
- 29: seen at frames 135, 149 and 170 of the first long run. A blow
  now lights the struck body from its edge inward: white-hot at the
  silhouette, a faint lift across the middle, so the body keeps its
  colours and shape (`src/base/mat.ts`).

Played and right: the hand-in pays $10 and the drifter reaches level
2 (frame 268); Fitch hands over the Navy revolver with his job (269
to 291); his shop sells (292 to 300); the bounty board reads out the
day's bounties, which are paid on sight and need no taking (311 to
327); a tonic heals 39 to 82 (176); the fall off the rim kills, Boot
Hill is shown and he wakes in Brasscap at full health (388 to 400);
Save & Quit reaches the title and Continue puts him back where he was
(401 to 413).

Not game bugs, fixed in the script: it walked straight lines through
the backs of Main Street and the yards, and read the bounty board
from 3.2 m, where the sheriff beside it answers instead (the board's
reach is 2.8 m and the prompt says who will answer).
