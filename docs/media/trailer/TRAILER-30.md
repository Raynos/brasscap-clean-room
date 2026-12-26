# The polished 30 s trailer

What ships beside it, and how to remake it, is in [README.md](README.md).

`brasscap-trailer-30s.mp4` (the master: in git's history, its `-web`
copy is here): 1920x1080, 30 fps, H.264 High at about 10 Mbps, AAC at
-14 LUFS, 30.0 s. Seventeen shots and the card, cut to
the score's 150 bpm grid (a beat is 0.4 s, twelve frames), every cut
and every impact on a beat. The edit is `"trailer-30"` in
`tools/media/trailer/cuts.json`, the shots are the `t30-` scenes in
`tools/media/trailer/shots.js`, and the sound-design layer is
`tools/media/trailer/design-30.json`, whose `levels` shape the whole
mix (`tools/media/trailer/levels.mjs`).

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
| The lone butte and its ruined mission        | t30-butte           |
| The handcar on the rails                     | -                   |
| Dust storms rolling through                  | -                   |
| Driving the locomotive                       | -                   |
| Lifts and ore railways in the mines          | -                   |
| The cliff-dwelling hideout                   | -                   |

Twenty of the twenty-five are in the cut. What is out, and why:

- The handcar, the dust storm, the mine lifts and the hideout: thirty
  seconds of seventeen shots has no slot left for them. The library has
  them as stills or clips (`../features/`, `../clips/`).
- Driving the locomotive: `t30-drive` shows the drifter riding on the
  cab roof, not at the throttle, so it is not counted.
- The story's scenes and the other bosses: this edit sells the place and
  the play and keeps one boss for its end. `../features/` and
  `../combat/` show them.

## The storyboard

Times are seconds on the cut; beats count from 0.

| Time      | Beats | Shot            | What it shows                  |
|-----------|-------|-----------------|--------------------------------|
| 0.0-2.4   | 0-6   | t30-rim         | A crane over Brasscap's roofs  |
| 2.4-4.0   | 6-10  | t30-train       | The train on the trestle       |
| 4.0-5.2   | 10-13 | t30-perdition   | Perdition's gallows street     |
| 5.2-6.4   | 13-16 | t30-butte       | The butte and its mission      |
| 6.4-8.0   | 16-20 | t30-lode        | A run through the silver cave  |
| 8.0-10.0  | 20-25 | t30-gallop      | A gallop down main street      |
| 10.0-11.6 | 25-29 | t30-zip         | The Longrope over the canyon   |
| 11.6-13.2 | 29-33 | t30-drive       | Riding the locomotive's roof   |
| 13.2-14.8 | 33-37 | t30-lariat      | The lariat on a cutthroat      |
| 14.8-16.8 | 37-42 | t30-bottles     | Bottles off Pruitt's fence     |
| 16.8-17.6 | 42-44 | t30-maul        | The maul in a Tin Hand camp    |
| 17.6-19.2 | 44-48 | t30-dyn         | Dynamite in Perdition          |
| 19.2-20.8 | 48-52 | t30-bess        | A shot on the train roof       |
| 20.8-22.0 | 52-55 | t30-queen       | The Queen behind the coach     |
| 22.0-24.0 | 55-60 | t30-queen-fight | Shots at her coil on the coach |
| 24.0-24.8 | 60-62 | t30-duel-draw   | The draw, three-quarter        |
| 24.8-26.0 | 62-65 | t30-duel-two    | Dandy Jim shot down            |
| 26.0-30.0 | 65-75 | card            | BRASSCAP over the High Rim     |

The camera, the drifter and the sound, shot by shot:

- **t30-rim** (cover): frame 0 is already over the town, the roofs
  filling the frame and the Needles behind; the crane drifts in. Boom
  on frame 0.
- **t30-train**: the lens flies beside the train over the Sorrow.
  Whistle on beat 6.
- **t30-perdition**: a crane down over the ghost town's gallows.
- **t30-butte**: a slow rise on the lone butte, the mission at its
  foot, the sun at its edge. The mission's bell.
- **t30-lode**: the drifter runs at the lens through the silver
  cavern, a warm key light on his face, the lens backing away. The
  riser into the 8 s turn.
- **t30-gallop**: the horse up main street at the lens. The big boom
  on beat 20, the score turns to combat; hooves and a whinny.
- **t30-zip**: the Longrope across the frame, the lens flanking.
- **t30-drive**: the locomotive leaves the bank for the trestle, the
  drifter on the cab roof; the lens pushes along the boiler to him.
  Whistle on beat 29.
- **t30-lariat**: a two-shot, the bandit in frame from the start; the
  throw on beat 33, the snap on 35, and he is hauled off his feet.
- **t30-bottles**: the drifter three-quarter to the lens on the right,
  the fence running away from us on the left; four shots on beats 38
  to 41, each tracer from the muzzle to a bottle that bursts.
- **t30-maul**: he leaps and brings the maul down on a cutthroat on
  beat 43, who is thrown back past a tin-helmeted bruiser.
- **t30-dyn**: the drifter throws from the front; the stick crosses
  the frame and goes off under three outlaws on beat 46.
- **t30-bess**: a two-shot on the car roof with the canyon going by;
  a hit on beat 49, and the one on beat 50 takes the bandit off the
  side. The score has turned to boss on beat 48.
- **t30-queen**: the game's own first sight of her, from the canyon
  floor: the full coach goes by and her head comes up out of the river
  behind it, as big as the coach; roar on beat 52, the river breaking
  on 53.
- **t30-queen-fight**: the coach is off the rails in her coil with
  everybody in it, and the drifter shoots at the coil from the roof of
  the car behind; four shots on beats 55 to 58, her silver goes dark
  under the last of them, and she roars on 58.
- **t30-duel-draw**: hand at the holster, the gun up and the shot on
  beat 61.
- **t30-duel-two**: over his shoulder down the street, Dandy Jim takes
  the shot on beat 63 and goes down at full speed.
- **card**: BRASSCAP MESA and "A railroad town at the end of a long
  sunset / Take the sheriff's dollar" over a slow push across the
  High Rim, the drifter at the lower left with his back half turned,
  the town small below him. Victory state, bell toll and sting.

## The bar, and how the cut meets it

Checked by `tools/media/trailer/review.mjs --cuts` (B1-B6) and by
reading every shot's strip and the sheet against the bar as harshly as
a stranger would. The last column is what was looked at or measured.

| Bar | What it asks                         | Note                |
|-----|--------------------------------------|---------------------|
| B1  | 1920x1080, 30 fps, H.264 High, 30 s  | yuv420p, faststart  |
| B2  | About 10 Mbps, about 40 MB           | 10.0 Mbps, 38.4 MB  |
| B3  | -14 LUFS, true peak -1 dBTP or lower | -14.1, -2.5 dBTP    |
| B4  | Frame 0 is a full, bright cover      | Over the roofs      |
| B5  | No black, white or flat frame        |                     |
| B6  | No freeze; shots 0.4-4.2 s           | 0.8-2.4 s shots     |
| B7  | The hero faces the lens or flanks it | Back: last duel     |
| B8  | No moonwalking                       |                     |
| B9  | Staged: feet down, weapon in hand    | Contacts checked    |
| B10 | Each shot reads in under a second    | Storm dropped       |
| B11 | Nothing off screen, no idle foes     | Hits land in frame  |
| B12 | No HUD or glow in the world          | Glows off           |
| B13 | No camera clipping                   |                     |
| B14 | No pop-in, holes or seams            |                     |
| B15 | No empty frames                      |                     |
| B16 | Every shot new                       | One barn, one rock  |
| B17 | Every shot moves on purpose          | Push-ins, two-shots |
| B18 | Composition, headroom, text band     | Two-shots, no crops |
| B19 | Motion flows across cuts             |                     |
| B20 | Light at its best                    | Cave key light on   |
| B21 | World, 8 s hit, play, spectacle      | 5 / 7 / 5 / card    |
| B22 | Cuts and impacts on the beat         | Every hit on a beat |
| B23 | Cut on action                        | In on the move      |
| B24 | At most three supers                 | None                |
| B25 | The card: title over the room        | Hero on the rim     |
| B26 | Most of the proud list               | What is out: above  |
| B27 | Breadth and finish                   | 17 places, fights   |
| B28 | The pace builds                      | 1.2 s cuts, act 3   |
| B29 | Score and effects follow the acts    | Seen sounds only    |
| B30 | Sound design under the game          | +6 dB at 8 s        |

The Queen is the game's own in both shots: her first full sight and the
fight for the coach, played as they play, with the HUD and the glowing
mark on her coil left out.

What a stranger could still mark down: the drifter has his back to us
in the last duel shot and most of it in the coach shot; he stands
stiffly on the cab roof and rides the locomotive rather than drives it;
the fireball is soft discs; the horse reads as a trot.
