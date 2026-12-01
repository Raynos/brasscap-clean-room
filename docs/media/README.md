# Brasscap Mesa media library

Pictures and short videos of the game as it is, organised so an agent
arriving cold can see what the game is, how it looks and plays, and why
it is built that way, before reading any code.

## The game in one paragraph

Brasscap Mesa is a single-player game that plays like one zone of an
MMO: a railroad town on a mesa above a deep red canyon, at the end of a
long sunset, inside a cube 500 m on a side. Four mesas split by an X of
canyons make three worlds stacked top to bottom: the frontier on the
mesa tops (Brasscap the depot town, the Lazy K ranch, Boot Hill and
Mission Butte, the High Rim), the canyon below (the Sorrow river, the
railroad, Tin Hand camps, the ghost town Perdition, the Hanging Houses
in the wall) and the silver mines inside the rock (the Consolidated
workings, the Hollow, Underhalt, the Deep Workings, the Mother Lode).
A train that never stops runs a loop across the canyon floor between
two tunnels; the drifter can ride it, fight Boiler Bess for it and then
drive it. The drifter rides a horse, the train, a handcar, ore carts,
cliff lifts and ziplines on old telegraph wire, and fights with mauls,
knives, sabres, picks, hatchets, revolvers, rifles, a coach gun,
dynamite and a lariat. Levels 1 to 20 come through thirteen main quests
and side quests, bounties, duels, activities and happenings, with three
mini dungeons (the Mission of the Brass Bell, the Hanging Houses, the
Mother Lode) and the Silver Queen hunting the train at the end. The sun
never moves (one long sunset) and the dust storm is the only weather.
It is phone first (portrait and landscape touch HUDs) with a desktop
HUD, third person with first person for guns, built in TypeScript with
three.js and Rapier, no server. The brief is `README.md`, the zone spec
`ZONE-DESCRIPTION.md` and the design `docs/DESIGN.md`.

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
| [combat/](combat/README.md)     | Weapons, enemies, elites, bosses      |
| [features/](features/README.md) | One showcase per system               |
| [clips/](clips/README.md)       | Gameplay videos, 10 s or less         |
| [trailer/](trailer/README.md)   | Two trailers, landscape and portrait  |

In all: 166 stills (zone 48, golden 19, HUD 48, combat 31, features
20), 16 clips with their posters and 4 trailers, about 65 MB.

## What is not here yet

- Zone stills tried and dropped, each because the frame did not show
  what the caption would claim: the shooting gallery booth (no bearing
  read it), the Devil's Staircase, the Sisters, the south trailhead and
  the mouth of Stagecoach Draw (rock filled the frame from every
  bearing tried), the Hanging Houses from Perdition and from their
  landing (the canyon wall filled the frame), a rock at the camp gate
  (a post across the drifter), the foot of the Long Drop (the landing
  stair never framed) and the Longrope bridge (horse and prompt
  clutter, the bridge never read). Brasscap from above and Mission
  Butte from Boot Hill moved to golden/, where a fixed lens reads them.
- Combat stills dropped: vultures (they circle above the frame and were
  never in shot), the lariat still (the rope does not read in a still;
  clips/ has it moving) and Old Thunder (his eruption throws the
  drifter off the High Rim, so the wyrm never read with his bar).
- Weak captions: the sump and Underhalt zone stills, the knife lunge
  and sabre whirl, Tinplate Crowe in the dark of the Mother Lode, the
  stampede (its card is up but the herd is not yet in frame).
- Features tried and dropped: the horse whistle (the mare never came
  into the frame in the stepped run) and the first-sight camera (it
  did not trigger from a staged walk).
- Clips tried and dropped: the lariat (in motion the rope still does
  not read; the outlaw just stands at the drifter's side). The dust
  storm clip is a still beat: the drifter, sent walking, stands at
  Rosa's wagons while the dust blows through.
- Every stamped scene is staged on a save the story was stepped to by
  script (see "How it was shot"); most fights are on the open Lazy K
  range, not where each enemy lives, because it is wide, flat and
  clear. The captions say where each one lives in play.
- Sound in the clips: clips are silent by spec. The trailers carry the
  game's own score and effects, rendered offline.

## Below the floor

None. Every section meets its floor (`tools/media/floors.json`). The
sun never moves in this game (`zone.night` would be empty): there is
no night to shoot, and the zone section says so instead.

## Hooks added

None. Everything is page-side, in `tools/media/adapter.js`: the game is
reached through `window.__bc`, which the game sets itself, and its
systems are patched from the page (the camera hold, the hidden horse,
the touch HUD on desktop). No game source was changed.

## How it was shot

Everything here was shot from the production build of commit
`61b5ae6`, served locally, on 2026-12-01.

- **Stills** are JPEG quality 80 at phone size: 402x874 portrait,
  874x402 landscape (both rendered at device ratio 2 and scaled down),
  1440x900 desktop.
- **Clips** are frame-stepped: the page runs on a fixed 60 Hz clock
  (`tools/media/init.js`), the shooter freezes the game every two
  simulation frames, takes a screenshot and thaws it, and ffmpeg
  assembles the frames at 30 fps (libx264, CRF 28, `+faststart`, no
  audio). CSS animations are paused with the game between frames;
  timers on the wall clock are not, so toasts may leave early.
- **Trailers** are recorded from the canvas alone (no HUD), 1920x1080
  and 1080x1920, cut to the beat of the game's combat score, with the
  game's own score and effects rendered offline
  (`tools/media/trailer/audio.ts`).
- Every shot starts from a fresh save, a seeded RNG and no URL flag at
  all (the game's own test flags change play). Most stage the scene
  directly: the story stepped through the game's save and quest log,
  the drifter teleported, enemies spawned, the drifter made
  invulnerable, the camera held. That is staging, not play: the frames
  show what a player would see at that moment, but the moment was set
  up by script.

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
node tools/media/shoot.mjs --url $U all            # everything

# 3. captions: edit shots.js / clips.js after looking, then
node tools/media/readme.mjs

# 4. trailers: record both aspects, the card, the sound, then cut
F="$TMPDIR/brasscap-media-frames"
node tools/media/trailer/shoot.mjs l --url $U all
node tools/media/trailer/shoot.mjs p --url $U all
node tools/media/trailer/shoot.mjs l --url $U --frames "$F" card
node tools/media/trailer/shoot.mjs p --url $U --frames "$F" card
MEDIA_URL=$U AUDIO_PORT=27371 node tools/media/trailer/render.mjs
node tools/media/trailer/cut.mjs "$F" docs/media/trailer

# 5. check, then clean up
node tools/media/check.mjs
kill %1; rm -rf "$TMPDIR"/brasscap-media-*
```

Judge every picture before committing it: reject a black or loading
frame, a clipped hero, debug overlays, or a frame that does not show
what its caption says.

Sizes: this folder is in git, so keep stills at phone resolution (JPEG
q80), clips under about 3 MB each, trailers under 15 MB, and the whole
folder under 80 MB.
