# The trailers

![Poster: a stampede coming at the lens, the drifter riding beside it](brasscap-trailer-45s-poster.jpg)

## Brasscap Mesa in action, 45 s

How much there is to do on the mesa, at a gallop: turn a stampede, leap
from the saddle to the roof of a moving train, ride an ore cart, a wire
and a handcar, outrun a dust storm, draw first on main street, and meet
all seven bosses, from Lariat Lou's ring of fire to the Silver Queen.
Every shot is the game itself, cut to its own score.

## Brasscap Mesa in 30 s

![Poster: Brasscap's roofs from the air](brasscap-trailer-30s-poster.jpg)

A railroad town stands on the rim of a red canyon, at the end of a
sunset that never finishes. Gallop down its main street, ride a wire
across the canyon, shoot bottles off a fence, and fight along the roof
of a moving train until the Silver Queen, a wyrm as long as the train,
comes up over the line and lifts a full coach off it. Every shot is the
game itself, cut to its own score.

## The files

| File                              | What it is              | Size    |
|-----------------------------------|-------------------------|---------|
| `brasscap-trailer-45s-web.mp4`    | 45 s, 1080p, sound      | 23.1 MB |
| `brasscap-trailer-45s-poster.jpg` | Its first frame         | 0.3 MB  |
| `brasscap-trailer-30s-web.mp4`    | 30 s, 1080p, sound      | 23.0 MB |
| `brasscap-trailer-30s-loop.mp4`   | 720p, silent, no card   | 7.7 MB  |
| `brasscap-trailer-30s-poster.jpg` | Its first frame         | 0.3 MB  |

Watch [the 45 s film](brasscap-trailer-45s-web.mp4), [the 30 s
one](brasscap-trailer-30s-web.mp4) or [the
loop](brasscap-trailer-30s-loop.mp4). All are H.264 High at 30 fps. The
loop is the 30 s film's shots before the title card, so it crops cleanly
on a tall screen.

The masters (74 MB and 38 MB) are too big to keep here. `make.mjs` makes
one again from its frames; the 30 s one is also in this repository's
history.

## The 45 s film

- What: 38 shots and a card: the world and its rides, a breath in the
  mine's lift, a duel, then a big moment from each of the seven bosses.
  No words before the title.
- Where: the `t45-` scenes in `tools/media/trailer/shots.js`; the edit
  is `trailer-45` in `cuts.json`, the sound design `design-45.json`. The
  storyboard, what was measured on the sound, and the checks are in
  [TRAILER-45.md](TRAILER-45.md).
- How: as the 30 s one, below, but cut to a recorded track of the score,
  every cut on a beat read off its drums.

## The 30 s film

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

## Remaking them

One command, with `serve.mjs` running on a build ("Re-shooting it" in
`../README.md`):

```sh
node tools/media/shoot.mjs trailer
```

It records the shots and the card, renders the score, cuts, masters and
reviews, and replaces the files here only when the review passes (the
master goes to `tmp/trailer-masters/`).
After a change to the edit or the sound alone, `trailer/make.mjs --from
<frames>` does the same from frames already recorded, in under two
minutes.

The 45 s film the same way, from its own edit:

```sh
node tools/media/trailer/shoot.mjs l --url $U --edit trailer-45
node tools/media/trailer/make.mjs --edit trailer-45 --from <frames>
```
