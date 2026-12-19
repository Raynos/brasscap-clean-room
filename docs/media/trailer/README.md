# The trailer

![Poster: Brasscap's roofs from the air](brasscap-trailer-30s-poster.jpg)

## Brasscap Mesa in 30 s

A railroad town stands on the rim of a red canyon, at the end of a
sunset that never finishes. Gallop down its main street, ride a wire
across the canyon, shoot bottles off a fence, and fight along the roof
of a moving train until the Silver Queen, a giant of silver ore, bursts
up beside the line. Every shot is the game itself, cut to its own score.

## The files

| File                              | What it is               | Size    |
|-----------------------------------|--------------------------|---------|
| `brasscap-trailer-30s.mp4`        | The master, 1080p, sound | 38.9 MB |
| `brasscap-trailer-30s-web.mp4`    | The same, for a website  | 22.9 MB |
| `brasscap-trailer-30s-loop.mp4`   | 720p, silent, no card    | 7.7 MB  |
| `brasscap-trailer-30s-poster.jpg` | Frame 0 of the master    | 0.4 MB  |

Watch [the master](brasscap-trailer-30s.mp4), [the web
copy](brasscap-trailer-30s-web.mp4) or [the
loop](brasscap-trailer-30s-loop.mp4). All are H.264 High at 30 fps. The
loop is the shots before the title card only, so it crops cleanly on a
tall screen.

The loop stops one frame short of 26 s, at 779 frames. This master holds
899 frames, not 900, and its card comes up on frame 779, one frame
early. A loop of 780 frames would flash the card at its end, so do not
cut it again from this master at 26 s.

- What: 17 shots and a card in three acts: the world (the town, the
  train on its trestle, Perdition, the lone butte, the Mother Lode),
  the play (the gallop, the Longrope, the locomotive, the lariat, the
  bottles, the maul, dynamite), and the fights that end it (the train's
  roof, the Silver Queen, the draw on Dandy Jim).
- Where: every shot is a scene in `tools/media/trailer/shots.js`; the
  edit is `trailer-30` in `cuts.json`, the sound design
  `design-30.json`, the card's words `trailer.card` in
  `tools/media/adapter.js`. The storyboard and the checks are in
  [TRAILER-30.md](TRAILER-30.md).
- Why: a railroad town on a mesa at the end of a long sunset, a train
  that never stops, and every way across the canyon
  (ZONE-DESCRIPTION.md; docs/DESIGN.md).
- How: the HUD is off and every frame is recorded on a fixed clock. The
  sound is the game's own score and effects, rendered offline, over a
  layer of booms, risers and hits. Staging is the same as the stills:
  the story is stepped to the right quest, foes are spawned, the drifter
  cannot die, lenses are held.
- Not shown: the handcar, the dust storm, the throttle, the mine lifts
  and the hideout (TRAILER-30.md says why).

## Remaking it

```sh
node tools/media/trailer/render.mjs trailer-30
node tools/media/trailer/cut.mjs <frames> <cut-dir> trailer-30 --aspect l
node tools/media/trailer/polish.mjs --video <cut-dir>/brasscap-trailer-30s.mp4 \
  --score <frames>/trailer-trailer-30.wav \
  --design tools/media/trailer/design-30.json --out <polished>.mp4
node tools/media/trailer/levels.mjs <polished>.mp4 \
  --design tools/media/trailer/design-30.json --out <out>.mp4
node tools/media/trailer/review.mjs <out>.mp4 --out <review-dir> --card 26 \
  --cuts 2.4,4.0,5.2,6.4,8.0,10.0,11.6,13.2,14.8,16.8,17.6,19.2,20.8,22.0,24.0,24.8,26.0
```
