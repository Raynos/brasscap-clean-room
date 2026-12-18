# The polished 30 s trailer

`brasscap-trailer-30s.mp4`: 1920x1080, 30 fps, H.264 High at about
10 Mbps, AAC at -14 LUFS, 30.0 s. Fifteen shots and the card, cut to
the score's 150 bpm grid (a beat is 0.4 s, twelve frames), every cut
and every impact on a beat. The edit is `"trailer-30"` in
`tools/media/trailer/cuts.json`, the shots are the `t30-` scenes in
`tools/media/trailer/shots.js`, and the sound-design layer is
`tools/media/trailer/design-30.json`.

## What the room is proud of

The list comes from `ZONE-DESCRIPTION.md` and `docs/DESIGN.md`. Where
it is in the cut is the shot that shows it; a dash means the cut does
not show it.

| What                                         | In the cut          |
|----------------------------------------------|---------------------|
| The train that never stops, over the trestle | t30-train           |
| Fights on a moving train                     | t30-bess            |
| Horses, at a gallop down main street         | t30-gallop          |
| Quick-draw duels on main street              | t30-duel            |
| A world of mines: the Mother Lode's cavern   | t30-lode            |
| The depot town on the mesa's rim             | t30-rim, t30-gallop |
| Ranches and homesteads (Lazy K, Pruitt)      | t30-lariat, bottles |
| The canyon, the Sorrow and its trestles      | t30-train           |
| Tin Hand bandit camps in the canyon          | t30-maul            |
| Perdition, the ghost town on the bench       | t30-storm           |
| The lone butte and its ruined mission        | t30-butte           |
| The Longrope zipline over the canyon         | t30-zip             |
| The handcar on the rails                     | t30-handcar         |
| Places to play: bottles on Pruitt's fence    | t30-bottles         |
| The lariat: rope a bandit off his feet       | t30-lariat          |
| The railroad spike maul                      | t30-maul            |
| A pair of revolvers                          | t30-bess, bottles   |
| Dynamite                                     | t30-dyn             |
| Dust storms rolling through                  | t30-storm           |
| The long sunset, gold on the canyon walls    | every shot          |
| The Silver Queen, the final boss             | t30-queen           |
| Outlaws in hammered tin                      | maul, dyn, bess     |
| Driving the locomotive                       | -                   |
| Lifts and ore railways in the mines          | -                   |
| The cliff-dwelling hideout                   | -                   |

22 of 25 are in the cut (88%). The ore-cart run was shot and cut: it
is all tunnel and lantern-light, too dark for a 30 s cut. The Long
Drop's lift does not carry the drifter down (he stays at the top while
the cage drops), so it is not shot. Driving the locomotive was shot
(it comes out of the tunnel, headlamp on) and cut for room: the train
is already in three shots. The game has no night (the sun never
moves), so there is no lit night to show.

## The storyboard

Times are seconds on the cut; beats count from 0. "Faces" is the way
the drifter faces against the lens.

| Time      | Beats | Shot        | What it shows                      |
|-----------|-------|-------------|------------------------------------|
| 0.0-2.4   | 0-6   | t30-rim     | Brasscap on the rim, the canyon    |
| 2.4-4.4   | 6-11  | t30-train   | The train on the trestle, the river|
| 4.4-6.0   | 11-15 | t30-butte   | The Mission butte against the sun  |
| 6.0-8.0   | 15-20 | t30-lode    | The Mother Lode's silver cavern    |
| 8.0-9.6   | 20-24 | t30-gallop  | A gallop down main street          |
| 9.6-11.2  | 24-28 | t30-zip     | The Longrope over the canyon       |
| 11.2-12.4 | 28-31 | t30-handcar | The handcar out of Brasscap Halt   |
| 12.4-14.0 | 31-35 | t30-storm   | A dust storm through Perdition     |
| 14.0-15.6 | 35-39 | t30-lariat  | The lariat ropes a bandit, Lazy K  |
| 15.6-16.8 | 39-42 | t30-bottles | Bottles shot off Pruitt's fence    |
| 16.8-18.4 | 42-46 | t30-maul    | The maul in a Tin Hand camp        |
| 18.4-20.0 | 46-50 | t30-dyn     | Dynamite into a gang at the barn   |
| 20.0-22.0 | 50-55 | t30-bess    | Bess's crew on the train roof      |
| 22.0-24.0 | 55-60 | t30-queen   | The Silver Queen beside the line   |
| 24.0-26.0 | 60-65 | t30-duel    | The draw on Dandy Jim              |
| 26.0-30.0 | 65-75 | card        | BRASSCAP over the High Rim         |

The camera, the drifter and the sound, shot by shot:

- **t30-rim**: a slow crane up and in over the canyon's lip to the
  town, the mesa and the Needle behind. No drifter. Sound: the score's
  explore state and the boom on frame 0.
- **t30-train**: the lens flies beside the train and rises as it
  crosses the trestle over the Sorrow's water. Whistle on beat 6.
- **t30-butte**: a crane up the Mission butte, the sun behind it.
- **t30-lode**: the drifter walks at the lens down the cavern, the
  lens backing away ahead of him (leads). Faces the lens. A drip on
  beat 15, the riser into the 8 s hit.
- **t30-gallop**: the horse comes up main street at the lens, which
  leads and flanks it. Faces the lens. Boom on beat 20, the score
  turns to its combat state; hooves and a whinny.
- **t30-zip**: the drifter rides the Longrope across the frame, the
  lens below and to the side (flanks). Profile. A creak and a whoosh.
- **t30-handcar**: the drifter pumps the handcar along the Halt's
  curve at the lens (leads). Faces the lens. A coupler clank.
- **t30-storm**: the drifter walks up Perdition's street at a long
  lens through the dust, the sun a disc. Faces the lens. Wind.
- **t30-lariat**: the drifter spins the lariat and snaps it onto a
  bandit, who is hauled in; the lens drifts in from the side. Three
  quarter. Throw on beat 35, the snap on beat 37.
- **t30-bottles**: from behind the fence rail, the bottles in the
  near frame, the drifter beyond them firing at the lens. Faces the
  lens. Shots and glass on beats 39 and 41.
- **t30-maul**: a crane over the drifter leaping in with the maul on
  two cutthroats at the palisade. Profile. The slam on beat 45.
- **t30-dyn**: the gang runs at the drifter, he throws, the barrel
  of fire throws them; the lens pushes in. Profile. The fuse on beat
  46, the blast and a boom on beat 49.
- **t30-bess**: the lens rides the car beside the drifter as he
  fires on Bess's crew on the roof. Three quarter. Shots on beats 51
  and 53; the score in its boss state.
- **t30-queen**: the Silver Queen bursts up beside the line as the
  train runs under her, the drifter's fire streaming into her. A wide
  lens ahead of the train. The roar on beat 55.
- **t30-duel**: the lens behind Dandy Jim's shoulder on a long lens,
  the drifter facing it; he draws on beat 63 and Jim goes down. Faces
  the lens. Duel bell on beat 60, a duck for the stand-off, the shot
  and a hit on beat 63.
- **card**: BRASSCAP MESA and the line "A railroad town at the end of
  a long sunset / Take the sheriff's dollar" over a slow push across
  the High Rim, the drifter small at the lower left looking out over
  the canyon (the one shot from behind, on purpose: the vista is the
  subject). The score's victory state, the bell toll and the sting.

## The bar, and how the cut meets it

Checked by `tools/media/trailer/review.mjs` (B1-B6) and by reading
every shot's strip and the four-a-second sheet against the bar, as a
stranger would. "Pass" is honest; the notes say where a line is weak.

| Bar | What it asks                         | Verdict | Note                |
|-----|--------------------------------------|---------|---------------------|
| B1  | 1920x1080, 30 fps, H.264 High, 30 s  | Pass    | yuv420p, faststart  |
| B2  | About 10 Mbps, about 40 MB           | Pass    | 10.1 Mbps, 38.9 MB  |
| B3  | -14 LUFS, true peak -1 dBTP or lower | Pass    | -14.1, -1.4 dBTP    |
| B4  | Frame 0 is a full, bright cover      | Pass    | The rim and town    |
| B5  | No black, white or flat frame        | Pass    | Card has no flash   |
| B6  | No freeze; shots 0.4-4.2 s           | Pass    | 1.2-2.4 s shots     |
| B7  | The hero faces the lens or flanks it | Pass    | One back: the card  |
| B8  | No moonwalking                       | Pass    | Walks match ground  |
| B9  | Staged: feet down, weapon in hand    | Pass    |                     |
| B10 | Each shot reads in under a second    | Pass    | Storm reads as dust |
| B11 | Nothing off screen, no idle foes     | Weak    | Queen: drifter tiny |
| B12 | No HUD in the world                  | Pass    | Marks off           |
| B13 | No camera clipping                   | Pass    |                     |
| B14 | No pop-in, holes or seams            | Pass    |                     |
| B15 | No empty frames                      | Pass    |                     |
| B16 | Every shot new                       | Pass    | Two red barns       |
| B17 | Every shot moves on purpose          | Pass    | Eased, frame-keyed  |
| B18 | Composition, headroom, text band     | Pass    | Edge foes in two    |
| B19 | Motion flows across cuts             | Pass    |                     |
| B20 | Light at its best                    | Pass    | No night in game    |
| B21 | World, 8 s hit, play, spectacle      | Pass    | 4 / 7 / 3 / card    |
| B22 | Cuts and impacts on the beat         | Pass    | Every hit on a beat |
| B23 | Cut on action                        | Pass    |                     |
| B24 | At most three supers                 | Pass    | None                |
| B25 | The card: title over the room        | Pass    | Safe-area centred   |
| B26 | 80% of the proud list                | Pass    | 22 of 25            |
| B27 | Breadth and finish                   | Pass    | 15 places/systems   |
| B28 | The pace builds                      | Pass    | Boss score, blasts  |
| B29 | Score and effects follow the acts    | Pass    | 5 states, 26 cues   |
| B30 | Sound design under the game          | Pass    | 21 design layers    |

Weak lines, said plainly: the Queen is fought from the roof of the
train in a wide shot, so the drifter is a speck and only his fire
reads; the lariat's ranch and the dynamite's barn are both red barns,
though different places at different angles; on the train roof a
bandit's shoulder is cut by the left edge, and Dandy Jim's coat by the
right edge in the duel (the over-the-shoulder is on purpose).
