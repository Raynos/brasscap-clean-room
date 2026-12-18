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
| Fights on a moving train                     | bess, queen-fight   |
| Horses, at a gallop down main street         | t30-gallop          |
| Quick-draw duels on main street              | t30-duel-draw, two  |
| A world of mines: the Mother Lode's cavern   | t30-lode            |
| The depot town on the mesa's rim             | t30-rim, t30-gallop |
| Ranches and homesteads (Lazy K, Pruitt)      | t30-lariat, bottles |
| The canyon, the Sorrow and its trestles      | t30-train           |
| Tin Hand bandit camps in the canyon          | t30-maul            |
| Perdition, the ghost town on the bench       | t30-perdition       |
| The Longrope zipline over the canyon         | t30-zip             |
| Places to play: bottles on Pruitt's fence    | t30-bottles         |
| The lariat: rope a bandit off his feet       | t30-lariat          |
| The railroad spike maul                      | t30-maul            |
| A pair of revolvers                          | bottles, duel       |
| Dynamite                                     | t30-dyn             |
| The long sunset, gold on the canyon walls    | every shot          |
| The Silver Queen, the final boss             | queen, queen-fight  |
| Outlaws in hammered tin                      | maul, dyn, bess     |
| The lone butte and its ruined mission        | -                   |
| The handcar on the rails                     | -                   |
| Dust storms rolling through                  | -                   |
| Driving the locomotive                       | -                   |
| Lifts and ore railways in the mines          | -                   |
| The cliff-dwelling hideout                   | -                   |

19 of 25 are in the cut (76%). What is out, and why:

- The handcar: the game's pump pose has the drifter's arms up while
  the handle is down, with his knife still in hand; it reads as
  broken, so it is not shown.
- The dust storm: the storm is a tint and a fog, not a wall of dust;
  on screen it flattened the shot to orange, so it is cut.
- The butte: a second rock shot beside the rim; the room is better
  spent on the fights.
- Driving the locomotive was shot and cut for room: the train is in
  three shots. The Long Drop's lift does not carry the drifter down,
  so it is not shot. The hideout is a dark interior.

## The storyboard

Times are seconds on the cut; beats count from 0.

| Time      | Beats | Shot            | What it shows                  |
|-----------|-------|-----------------|--------------------------------|
| 0.0-2.4   | 0-6   | t30-rim         | A crane over Brasscap's roofs  |
| 2.4-4.4   | 6-11  | t30-train       | The train on the trestle       |
| 4.4-6.0   | 11-15 | t30-perdition   | Perdition's gallows street     |
| 6.0-8.0   | 15-20 | t30-lode        | A run through the silver cave  |
| 8.0-10.0  | 20-25 | t30-gallop      | A gallop down main street      |
| 10.0-12.4 | 25-31 | t30-zip         | The Longrope over the canyon   |
| 12.4-14.4 | 31-36 | t30-lariat      | The lariat on a cutthroat      |
| 14.4-16.4 | 36-41 | t30-bottles     | Bottles off Pruitt's fence     |
| 16.4-18.8 | 41-47 | t30-maul        | The maul in a Tin Hand camp    |
| 18.8-20.0 | 47-50 | t30-dyn         | Dynamite on Boot Hill          |
| 20.0-21.2 | 50-53 | t30-bess        | Firing from the moving train   |
| 21.2-22.4 | 53-56 | t30-queen       | The Silver Queen bursts up     |
| 22.4-23.6 | 56-59 | t30-queen-fight | The drifter fires on her       |
| 23.6-24.8 | 59-62 | t30-duel-draw   | The draw, at the lens          |
| 24.8-26.0 | 62-65 | t30-duel-two    | Dandy Jim takes the shot       |
| 26.0-30.0 | 65-75 | card            | BRASSCAP over the High Rim     |

The camera, the drifter and the sound, shot by shot:

- **t30-rim** (cover): frame 0 is already over the town, the roofs
  filling the frame and the Needles behind; the crane drifts in. Boom
  on frame 0, the score lifted under it so there is no hole after.
- **t30-train**: the lens flies beside the train over the Sorrow.
  Whistle on beat 6.
- **t30-perdition**: a crane down over the ghost town's gallows and
  false fronts in the canyon's shade-gold.
- **t30-lode**: the drifter runs at the lens through the silver
  cavern, a key light on his face, the lens backing away (leads).
  Picks and a drip; the riser into the 8 s turn.
- **t30-gallop**: the horse up main street at the lens. Boom on beat
  20, the score turns to combat; hooves and a whinny.
- **t30-zip**: the Longrope across the frame, the lens flanking.
- **t30-lariat**: a two-shot, the drifter and a cutthroat, the lens
  pushing in and sliding round to the drifter's face; the throw on
  beat 31, the snap on 33.
- **t30-bottles**: over the drifter's shoulder, his gun arm up, the
  bottles (plain glass, the glow off) shattering on beats 37 and 39.
- **t30-maul**: a push-in on the drifter and two cutthroats; the
  slam on beat 43.
- **t30-dyn**: three outlaws charge; he throws, the blast on beat 49
  throws them; the lens pushes in.
- **t30-bess**: the lens rides the car behind the drifter's shoulder
  as he fires on the crew; shot on beat 51, the score turns to boss.
- **t30-queen**: the Queen bursts up beside the line; roar on beat
  53.
- **t30-queen-fight**: on the train, the drifter in profile at the
  left firing his rifle up at her, the Queen filling the right; the
  shot on beat 57.
- **t30-duel-draw**: the lens just ahead of the drifter on a long
  lens; he draws on beat 60 and fires past it.
- **t30-duel-two**: over his shoulder down the street, Dandy Jim
  takes the shot on beat 63 and goes down.
- **card**: BRASSCAP MESA and "A railroad town at the end of a long
  sunset / Take the sheriff's dollar" over a slow push across the
  High Rim, the drifter small in profile at the lower left. Victory
  state, bell toll and sting.

## The bar, and how the cut meets it

Checked by `tools/media/trailer/review.mjs --cuts` (B1-B6) and by
reading every shot's strip and the sheet against the bar as harshly as
a stranger would. Weak means a stranger could mark it down.

| Bar | What it asks                         | Verdict | Note                |
|-----|--------------------------------------|---------|---------------------|
| B1  | 1920x1080, 30 fps, H.264 High, 30 s  | Pass    | yuv420p, faststart  |
| B2  | About 10 Mbps, about 40 MB           | Pass    | 10.2 Mbps, 39.1 MB  |
| B3  | -14 LUFS, true peak -1 dBTP or lower | Pass    | -14.8, -2.0 dBTP    |
| B4  | Frame 0 is a full, bright cover      | Pass    | Over the roofs      |
| B5  | No black, white or flat frame        | Pass    |                     |
| B6  | No freeze; shots 0.4-4.2 s           | Pass    | 1.2-2.4 s shots     |
| B7  | The hero faces the lens or flanks it | Weak    | Bottles, bess: OTS  |
| B8  | No moonwalking                       | Pass    |                     |
| B9  | Staged: feet down, weapon in hand    | Pass    | Handcar dropped     |
| B10 | Each shot reads in under a second    | Pass    | Storm dropped       |
| B11 | Nothing off screen, no idle foes     | Pass    | Hits land in frame  |
| B12 | No HUD or glow in the world          | Pass    | Glows off           |
| B13 | No camera clipping                   | Pass    |                     |
| B14 | No pop-in, holes or seams            | Weak    | Queen is flat white |
| B15 | No empty frames                      | Pass    |                     |
| B16 | Every shot new                       | Pass    | One barn, one rock  |
| B17 | Every shot moves on purpose          | Pass    | Push-ins, two-shots |
| B18 | Composition, headroom, text band     | Weak    | Bess: near bandit   |
| B19 | Motion flows across cuts             | Pass    |                     |
| B20 | Light at its best                    | Weak    | Cave face is dim    |
| B21 | World, 8 s hit, play, spectacle      | Pass    | 4 / 6 / 5 / card    |
| B22 | Cuts and impacts on the beat         | Pass    | Every hit on a beat |
| B23 | Cut on action                        | Pass    | In on the move      |
| B24 | At most three supers                 | Pass    | None                |
| B25 | The card: title over the room        | Pass    | Hero in profile     |
| B26 | 80% of the proud list                | Weak    | 19 of 25            |
| B27 | Breadth and finish                   | Pass    | 15 places/fights    |
| B28 | The pace builds                      | Pass    | 1.2 s cuts, act 3   |
| B29 | Score and effects follow the acts    | Pass    | Seen sounds only    |
| B30 | Sound design under the game          | Pass    | No hole after boom  |

Weak lines, said plainly: in the bottles and train shots the lens is
over the drifter's shoulder, so his back is to us (his gun arm and
the targets are the subject); the Queen's body is the game's own pale,
untextured segments; in the train shot a big bandit's back fills the
near right; the cavern is blue and the drifter's face reads only
dimly there; the proud list is at 76%, short of 80%.
