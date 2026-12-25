# The trailer

![Poster: Brasscap's roofs from the air](brasscap-trailer-30s-poster.jpg)

## Brasscap Mesa in 30 s

A railroad town stands on the rim of a red canyon, at the end of a
sunset that never finishes. Gallop down its main street, ride a wire
across the canyon, shoot bottles off a fence, and fight along the roof
of a moving train until the Silver Queen, a wyrm as long as the train,
comes up over the line and lifts a full coach off it. Every shot is the
game itself, cut to its own score.

## The files

| File                              | What it is               | Size    |
|-----------------------------------|--------------------------|---------|
| `brasscap-trailer-30s.mp4`        | The master, 1080p, sound | 38.4 MB |
| `brasscap-trailer-30s-web.mp4`    | The same, for a website  | 23.0 MB |
| `brasscap-trailer-30s-loop.mp4`   | 720p, silent, no card    | 7.7 MB  |
| `brasscap-trailer-30s-poster.jpg` | Frame 0 of the master    | 0.3 MB  |

Watch [the master](brasscap-trailer-30s.mp4), [the web
copy](brasscap-trailer-30s-web.mp4) or [the
loop](brasscap-trailer-30s-loop.mp4). All are H.264 High at 30 fps. The
loop is the shots before the title card only, so it crops cleanly on a
tall screen.

The master holds 900 frames with the card on frame 780, and the loop is
the 780 before it (26 s), so `make.mjs --copies` can make the web copy
and the loop again from the master.

- What: 17 shots and a card in three acts: the world (the town, the
  train on its trestle, Perdition, the lone butte, the Mother Lode),
  the play (the gallop, the Longrope, the locomotive, the lariat, the
  bottles, the maul, dynamite), and the fights that end it (the train's
  roof, the Silver Queen and the coach in her coil, the draw on Dandy
  Jim).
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
- Not shown: the story's scenes, the other bosses, the handcar, the dust
  storm, the throttle, the mine lifts and the hideout (TRAILER-30.md
  says why).

## Remaking it

One command, with `serve.mjs` running on a build ("Re-shooting it" in
`../README.md`):

```sh
node tools/media/shoot.mjs trailer
```

It records the shots and the card, renders the score, cuts, masters and
reviews, and replaces the four files here only when the review passes.
After a change to the edit or the sound alone, `trailer/make.mjs --from
<frames>` does the same from frames already recorded, in under two
minutes.
