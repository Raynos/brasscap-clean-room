# Trailers

Two cuts, 30 s and 15 s, each in landscape (1920x1080) and portrait
(1080x1920), H.264 at 30 fps with AAC sound at -16 LUFS. Every shot is
the game itself with the HUD off, recorded frame by frame on the fixed
clock; the edit is cut to a 150 bpm grid (the score's combat state),
and the sound is the game's own generative score and effect recipes
rendered offline through its own mix (`tools/media/trailer/audio.ts`,
from `src/audio`). The last ten beats are the title card. Staging is
the same as the stills: the story is stepped to the right quest, foes
are spawned, the drifter cannot die, lenses are held.

| File                                                     | Length |
|----------------------------------------------------------|--------|
| [brasscap-trailer-30s.mp4](brasscap-trailer-30s.mp4) (new) | 30 s |
| [brasscap-30s.mp4](brasscap-30s.mp4)                     | 30 s   |
| [brasscap-30s-portrait.mp4](brasscap-30s-portrait.mp4)   | 30 s   |
| [brasscap-15s.mp4](brasscap-15s.mp4)                     | 15 s   |
| [brasscap-15s-portrait.mp4](brasscap-15s-portrait.mp4)   | 15 s   |

## The new polished 30 s cut

![Poster, polished 30 s](brasscap-trailer-30s-poster.jpg)

New, landscape only, and meant to replace the 30 s cut below once it
is approved; the older cuts stay until then. 1920x1080 at about
10 Mbps, AAC at -14 LUFS, a sound-design layer under the game's own
score and effects (`tools/media/trailer/polish.mjs`,
`tools/media/trailer/design-30.json`), every cut and impact on a beat.

A crane over the town's roofs, the train over the trestle, Perdition's
gallows street, the lone butte, a run through the Mother Lode's silver
cavern; then a gallop down main street, the Longrope, the locomotive
with the drifter on its roof, the lariat, four bottles off Pruitt's
fence, the maul in a Tin Hand camp, dynamite in Perdition's street;
then a shoot-out on the train's roof, the Silver Queen and the drifter
firing up at her, the draw on Dandy Jim, and the card over the High
Rim. Every hit lands on something in frame; no world marks, no glowing
props, no first-person guns.

- What, shot by shot, and the list of what the room is proud of:
  `TRAILER-30.md`, with the bar it is held to.
- Where: the `t30-` scenes in `tools/media/trailer/shots.js`, the
  `"trailer-30"` edit in `tools/media/trailer/cuts.json`.
- Card: the game's own title type (Copperplate in brass), no white
  flash; the words are `trailer.card` in `tools/media/adapter.js`.
- Not shown: the handcar, dust storm, the throttle, mine lifts or
  hideout (see `TRAILER-30.md`).

Re-cut it with:

```sh
node tools/media/trailer/render.mjs trailer-30
node tools/media/trailer/cut.mjs <frames> <cut-dir> trailer-30 --aspect l
node tools/media/trailer/polish.mjs --video <cut-dir>/brasscap-trailer-30s.mp4 \
  --score <frames>/trailer-trailer-30.wav \
  --design tools/media/trailer/design-30.json --out <polished>.mp4
node tools/media/trailer/levels.mjs <polished>.mp4 \
  --design tools/media/trailer/design-30.json --out <out>.mp4
node tools/media/trailer/review.mjs <out>.mp4 --out <review-dir> --card 26 \
  --cuts 2.4,4.0,5.2,6.4,8.0,10.0,11.6,13.2,14.4,16.4,17.6,19.2,20.8,22.0,24.0,24.8,26.0
```

## The 30 s cut

![Poster, 30 s](brasscap-30s-poster.jpg)

Brasscap from the air at sunset, the drifter on main street, a gallop
across the Lazy K, the train crossing the high trestle over the Sorrow,
the Longrope wire over the canyon, the dust storm at Rosa's camp, the
crystal cavern of the Mother Lode, then the fights: the maul's Quake
Slam on the Lazy K range, the twin revolvers fanned, a stick of
dynamite into a gang, Boiler Bess's crew on her runaway train, the
Silver Queen rising beside the line, and a duel with Dandy Jim on main
street; then the card. The score moves explore, combat, boss, duel and
victory, with the game's own hoof, whistle, wind, maul, revolver,
explosion, roar, duel bell and bell-toll effects on the cuts.

- What: the zone top to bottom in the order a player meets it, the
  mesa tops first, then the canyon and the mines, then the fights.
- Where: every shot is a scene in `tools/media/trailer/shots.js`
  with its place; the edit is `tools/media/trailer/cuts.json`.
- Why: a railroad town on a mesa at the end of a long sunset, a train
  that never stops, and every way across the canyon
  (ZONE-DESCRIPTION.md; docs/DESIGN.md).
- Weak: the storm shot is a still beat (the drifter stands at the
  wagons), the Mother Lode shot is dark, the landscape duel is framed
  over the drifter's shoulder so Dandy Jim is small, and in portrait
  the title runs nearly edge to edge.

![Poster, 30 s portrait](brasscap-30s-portrait-poster.jpg)

## The 15 s cut

![Poster, 15 s](brasscap-15s-poster.jpg)

Brasscap from the air, the train on the trestle, the Longrope, the
maul, the dynamite, the Silver Queen and the duel, then the card, on
the combat, boss, duel and victory states of the score.

![Poster, 15 s portrait](brasscap-15s-portrait-poster.jpg)

## Re-cutting

See "Re-shooting it" in `../README.md`, step 4. The shots are
`tools/media/trailer/shots.js`, the edits (in-points, beats, score
states and effect cues) `tools/media/trailer/cuts.json`, and the title
card's words are in `tools/media/adapter.js` (`trailer.card`).
