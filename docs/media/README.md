# Brasscap Mesa media library

Pictures and short videos of the game as it is, organised so an agent
arriving cold can see what the game is, how it looks and plays, and why
it is built that way, before reading any code.

## The game in one paragraph

Brasscap Mesa is a single-player game that plays like one zone of an
MMO: a railroad town on a mesa above a deep red canyon, at the end of a
long sunset, inside a cube 500 m on a side. It opens at a run: the
drifter crosses the roofs of a mine train in a dust storm to reach Sam,
a partner chained on it, and Boiler Bess throws them off the trestle.
Sixty people have been taken; the thirteen chapters after that find out
by whom and bring them home, in voiced scenes with subtitles, and the
town changes as they come back, from a street with the Company's board
across it to one hung with "Welcome home". Four mesas split by an X of
canyons make three worlds stacked top to bottom: the frontier on the
mesa tops (Brasscap, the Lazy K ranch, Boot Hill and Mission Butte, the
High Rim), the canyon below (the Sorrow river, the railroad, Tin Hand
camps, the ghost town Perdition, the Hanging Houses in the wall) and
the silver mines inside the rock (the Hollow, Underhalt, the Deep
Workings, the Mother Lode). The drifter rides a horse, a train that
never stops, a handcar, ore carts, cliff lifts and ziplines, and fights
with mauls, knives, sabres, picks, hatchets, revolvers, rifles, a coach
gun, dynamite and a lariat, from level 1 to 20. Each of the seven
bosses does something no other does: Lariat Lou ropes the drifter into
fire, the Deacon's bell breaks the floor, Bess tears the train apart,
Ma Hobb blows up her wharf, Tinplate Crowe has to be beaten through his
boiler, Old Thunder is met only by walking to him, and the Silver Queen
lifts a full coach off the rails. Between chapters there are side
quests, bounties, duels, activities, happenings and a town with rooms
to walk into. The sun never moves and the dust storm is the only
weather. It is phone first (portrait and landscape touch HUDs) with a
desktop HUD, third person with first person for guns, built in
TypeScript with three.js and Rapier, no server. The brief is
`README.md`, the zone spec `ZONE-DESCRIPTION.md` and the design
`docs/DESIGN.md`.

## How it is organised

Each folder has a README that shows its pictures inline. Every caption
says what is in the frame, where it is in the game (a place,
coordinates, or how to reach it) and why it is like that, pointing at
the doc or code that holds the reason. Where something is weak, the
caption says so and starts "Weak:".

| Section                         | What is in it                         |
|---------------------------------|---------------------------------------|
| [zone/](zone/README.md)         | Mesa tops, canyon, mines, the storm   |
| [golden/](golden/README.md)     | Fixed golden frames, HUD off          |
| [hud/](hud/README.md)           | The HUD in three layouts; every panel |
| [combat/](combat/README.md)     | Weapons, enemies, the seven bosses    |
| [features/](features/README.md) | Systems, the story, rooms, the town   |
| [clips/](clips/README.md)       | Gameplay videos, 10 s or less         |
| [trailer/](trailer/README.md)   | Two trailers, 45 s and 30 s, sound    |

185 stills, each in three views (555 pictures): zone 55, golden 19, HUD
19, combat 45, features 47. 20 clips and two trailers. 127 MB in all.

## What is not here yet

- Zone: the Sisters (from every stand tried the lens is against their
  own rock) and the Hanging Houses seen from Perdition (a jail wall and
  a rail take the frame; the hideout itself is in zone/houses-*).
  The mouth of Stagecoach Draw is bare slope from close by; the draw is
  shown from its head instead (zone/devils-staircase).
- Combat: vultures on their own (they circle high and stay a speck; two
  are in combat/boss-old-thunder) and the lariat on an outlaw as a still
  (the loop is lost against the brush; the rope reads in
  combat/boss-bess-rope and clips/boss-bess).
- The first-sight camera, which turns by itself to a view the first
  time: it does not start from a staged walk.
- Bosses: Old Thunder is a plain fight here, as he is in play. His new
  fight and the new ends of Crowe's and Bess's are in the code but
  switched off (`src/game/boss-on.ts`), so they are not shown. The
  others each have an entrance, a turn and a last blow; two or three of
  those are shown for each.
- The story has far more scenes than the ones shown: features/ has the
  opening, six from the chapters and the end.
- Every staged scene is on a save the story was stepped to by script
  (see "How it was shot"); most fights with common enemies are on the
  open Lazy K range, not where each enemy lives, because it is wide,
  flat and clear. The bosses are each in their own place.
- Sound in the clips: clips are silent by spec, voices included. The
  trailer carries the game's own score and effects, rendered offline.

## Below the floor

None. Every section meets its floor (`tools/media/floors.json`). The
sun never moves in this game (`zone.night` would be empty): there is
no night to shoot, and the zone section says so instead.

## Hooks added

None. Everything is page-side, in `tools/media/adapter.js`: the game is
reached through `window.__bc`, which the game sets itself, and its
systems are patched from the page. For every shot: the camera hold, the
horse kept out of a fixed lens, the frame counter off, a mouse for the
HUD to find when it lays itself out for the desktop take, and, under a
fixed lens, no hole cut in the walls that stand between the game's own
camera and the drifter. For the trailer: guns and thrown dynamite aimed
from the drifter in third person, the lariat's aim ring, the ground
danger rings and the glowing mark on the Queen's coil off, the townsfolk
off the street for the duel, the game's own face fill light used as a
key light on the drifter (`gfx.portrait`), the glow taken off the
bottles and the range's start post, foes held at striking range and
thrown when a blow kills them, no loot spilling into a fight, a key
light in the silver cave, the engine's smoke softened, no slow motion in
the duel, the locomotive's sand-dome lid set down on its dome, and one
far tree taken out behind the train. No game source was changed.

## How it was shot

Everything here, the 30 s trailer included, was shot from the production
build of commit `5244717b`, served locally, on 2026-12-25. The 45 s
trailer was shot the day after: the crank gun and the falling bell from
`e7cdf985`, all the rest from `9eb29ab1`.

- **Stills** are shot three times, once per layout, each with that
  layout's own HUD: 402x874 portrait and 874x402 landscape (both
  rendered at device ratio 2 and scaled down), and 1440x900 desktop,
  JPEG quality 80. Every layout is the one the game makes for
  itself: for the desktop take the HUD finds a mouse, for the others a
  touch screen. Golden frames keep the HUD off in all three. A
  lens that frames badly in one layout gets a per-view override in
  `tools/media/shots.js` (`p`, `l` and `d` keys, or a shot's `lens`);
  the caption says when a take differs. Each section README shows a
  still's three takes in one row; click a take for its full size.
- **Clips** are frame-stepped: the page runs on a fixed 60 Hz clock
  (`tools/media/init.js`), the shooter freezes the game every two
  simulation frames, takes a screenshot and thaws it, and ffmpeg
  assembles the frames at 30 fps (libx264, CRF 31, `+faststart`, no
  audio). `performance.now` moves a little inside a frame, as the game
  has loops that wait on it. CSS animations are paused with the game
  between frames; timers on the wall clock are not, so toasts may leave
  early.
- **The trailer** is recorded from the canvas alone (no HUD) at
  1920x1080, cut to the 150 bpm beat of the game's combat score, scored
  offline from the game's own audio code
  (`tools/media/trailer/audio.ts`), and mastered over a layer of booms,
  risers and hits (`tools/media/trailer/design-30.json`). The 45 s one
  is cut to a recorded track of the score, each cut on a beat read off
  its drums, with the game's recorded effects laid by
  `tools/media/trailer/mix.mjs`.
- Every shot starts from a fresh save and a seeded RNG, with the opening
  skipped by the game's own `opening=none` (the opening's own shots use
  `opening=roof`). Most stage the scene directly: the story stepped
  through the game's save and quest log, a scene of the story or a
  boss's own turn started and run to a second, the drifter teleported,
  enemies spawned, the drifter made invulnerable, the camera held. That
  is staging, not play: the frames show what a player would see at that
  moment, but the moment was set up by script.

## Re-shooting it

The scripts are in `tools/media/` (its `README.md` lists each file).
The package manager is npm; port 27370 serves the build and 27371 the
soundtrack page.

```sh
# 1. build a committed HEAD in a scratch copy, outside the repo
mkdir -p "$TMPDIR/brasscap-media-build"
git archive HEAD | tar -x -C "$TMPDIR/brasscap-media-build"
ln -s "$PWD/node_modules" "$TMPDIR/brasscap-media-build/node_modules"
(cd "$TMPDIR/brasscap-media-build" && npm run build)
node tools/media/serve.mjs --dir "$TMPDIR/brasscap-media-build/dist" \
  --out "$TMPDIR/brasscap-media-frames" --port 27370 &
export MEDIA_SESSION=media-brasscap

# 2. shoot (one agent-browser session, closed at the end)
U=http://127.0.0.1:27370
node tools/media/shoot.mjs list                    # every id
node tools/media/shoot.mjs --url $U zone/ hud/bags  # sections and/or ids
node tools/media/shoot.mjs --url $U --view d zone/ # one view (runs < 40)
node tools/media/shoot.mjs --url $U all            # everything

# 3. captions: edit shots.js / clips.js after looking, then
node tools/media/readme.mjs

# 4. the trailer, all of it: records its shots and the card, then the
#    score, the cut, the sound design, the review, the web copy and loop
AUDIO_PORT=27371 node tools/media/shoot.mjs --url $U --workers 2 trailer
#    again from the same frames, after a change to the edit or the sound
AUDIO_PORT=27371 node tools/media/trailer/make.mjs \
  --from "$TMPDIR/brasscap-media-frames"

# 5. check, then clean up
node tools/media/check.mjs
kill %1; rm -rf "$TMPDIR"/brasscap-media-*
```

The trailer's files change only when its review passes; its strips are
in `tmp/trailer-make/review`. Add `--out tmp/try` to step 4 to try it
away from this folder.

Judge every picture before committing it: reject a black or loading
frame, a clipped hero, debug overlays, or a frame that does not show
what its caption says.

Sizes: this folder is in git, so keep stills at phone resolution (JPEG
q80), clips under about 3 MB each, and the whole folder under 150 MB.
The trailers run at 10 and 13 Mbps so water, dust and fast moves never
block. `tools/media/floors.json` (`trailers.files`) caps a web copy at
24 MB and the loop at 8 MB. The masters are over the folder's size
and are not kept here.
