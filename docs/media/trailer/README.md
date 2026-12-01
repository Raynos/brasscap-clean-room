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
| [brasscap-30s.mp4](brasscap-30s.mp4)                     | 30 s   |
| [brasscap-30s-portrait.mp4](brasscap-30s-portrait.mp4)   | 30 s   |
| [brasscap-15s.mp4](brasscap-15s.mp4)                     | 15 s   |
| [brasscap-15s-portrait.mp4](brasscap-15s-portrait.mp4)   | 15 s   |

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
