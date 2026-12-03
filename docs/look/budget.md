# Render budget of the golden lenses

What each golden frame (tools/media/shots.js) costs to draw, measured by
tools/budget.sh and written by tools/budget-report.mjs. Do not edit the
tables below by hand, only the ceilings.

## Ceilings

`npm run budget:check` fails when a golden view goes over these.

| view    | draws | triangles |
|---------|------:|----------:|
| phone   |   300 |    900000 |
| desktop |   600 |   2000000 |

## How it is measured

- The golden lens is the fly camera (`?fly=x,y,z,fov&look=x,y,z`, HUD
  off), the drifter parked where the golden frame parks him, on a new
  save (the golden frames use the late save, so a few quest props and
  camps may differ). The storm lens holds the dust storm at full.
- Draws and triangles are `renderer.info` for one whole frame: the
  shadow passes, the scene and the post passes (Gfx.render resets it
  once a frame). "shadow" (shad) is the shadow passes alone. Each is
  the median over 5 s of frames, after 4 s to settle. The phone run
  has `?touch`, so it gets the phone quality, which redraws the near
  shadow map every other frame: its counts are read from the frames
  that do (the dearer half).
- Frame times are the time between frames over those 5 s, in the
  shared headless browser on a dev machine: they move with whatever
  else runs, so read them as a rough guide; draws and triangles are
  steady.
- Columns: draw(s) and tris(angles) per frame, shad(ow) the draws
  of the shadow passes within them, ms med and p95 the median and
  95th percentile frame time; "aft" is the same after the cull work.

## Baseline

Baseline measured at commit 5c54264 on 2026-12-02.

### Phone, 402x874 at dpr 2

| lens            | draws | shadow |  tris | ms med | ms p95 |
|-----------------|------:|-------:|------:|-------:|-------:|
| main-street     |   706 |    325 | 1.79M |   16.6 |   19.1 |
| town-from-above |   558 |    352 | 1.38M |   16.6 |   19.1 |
| saloon          |   572 |    343 | 1.36M |   16.4 |   21.8 |
| depot           |   664 |    358 | 1.50M |   16.2 |   21.1 |
| long-drop       |   629 |    329 | 1.58M |   16.5 |   21.5 |
| needles         |   527 |    162 | 0.91M |   16.7 |   24.5 |
| lazy-k          |   445 |    202 | 1.05M |   16.4 |   23.9 |
| boot-hill view  |   432 |    254 | 0.96M |   16.5 |   23.7 |
| mission         |   382 |    134 | 0.87M |   16.4 |   23.3 |
| high-rim        |   588 |     89 | 1.41M |   16.9 |   23.2 |
| perdition       |   338 |    191 | 0.90M |   16.7 |   20.7 |
| canyon          |   401 |    258 | 1.01M |   16.8 |   21.3 |
| widows-needle   |   655 |    259 | 1.42M |   16.7 |   19.5 |
| camp            |   483 |    298 | 0.96M |   16.6 |   19.1 |
| west-portal     |   335 |    204 | 0.60M |   16.6 |   19.0 |
| hollow          |   274 |    137 | 0.63M |   16.7 |   18.6 |
| pump-house      |   293 |    160 | 0.65M |   16.7 |   18.7 |
| mother-lode     |   288 |    133 | 0.53M |   16.7 |   18.3 |
| storm           |   655 |    259 | 1.42M |   16.5 |   19.0 |

All phone lenses together: 9225 draws, 20.93M triangles.

Over the ceiling, 16 of 19: main-street (draws, tris); town-from-above
(draws, tris); saloon (draws, tris); depot (draws, tris); long-drop (draws,
tris); needles (draws, tris); lazy-k (draws, tris); boot-hill view (draws,
tris); mission (draws); high-rim (draws, tris); perdition (draws); canyon
(draws, tris); widows-needle (draws, tris); camp (draws, tris); west-portal
(draws); storm (draws, tris).

### Desktop, 1440x900 at dpr 1

| lens            | draws | shadow |  tris | ms med | ms p95 |
|-----------------|------:|-------:|------:|-------:|-------:|
| main-street     |  1160 |    325 | 2.33M |   16.6 |   21.8 |
| town-from-above |   712 |    352 | 1.64M |   15.8 |   23.3 |
| saloon          |   674 |    343 | 1.53M |   14.7 |   23.7 |
| depot           |   862 |    358 | 1.77M |   16.2 |   23.4 |
| long-drop       |   952 |    329 | 2.00M |   16.5 |   23.4 |
| needles         |   823 |    162 | 1.45M |   16.6 |   20.4 |
| lazy-k          |   602 |    202 | 1.25M |   16.6 |   20.2 |
| boot-hill view  |   485 |    254 | 1.06M |   16.8 |   20.2 |
| mission         |   548 |    134 | 1.07M |   16.7 |   20.9 |
| high-rim        |  1008 |     89 | 1.91M |   16.6 |   21.6 |
| perdition       |   400 |    191 | 1.00M |   16.8 |   21.9 |
| canyon          |   451 |    258 | 1.12M |   16.3 |   23.1 |
| widows-needle   |   843 |    259 | 1.61M |   16.3 |   23.6 |
| camp            |   517 |    298 | 0.98M |   16.0 |   24.0 |
| west-portal     |   364 |    204 | 0.63M |   16.4 |   23.6 |
| hollow          |   276 |    137 | 0.62M |   16.3 |   22.8 |
| pump-house      |   295 |    160 | 0.64M |   16.4 |   21.1 |
| mother-lode     |   295 |    133 | 0.54M |   16.4 |   20.6 |
| storm           |   843 |    259 | 1.61M |   16.3 |   21.6 |

All desktop lenses together: 12110 draws, 24.75M triangles.

Over the ceiling, 10 of 19: main-street (draws, tris); town-from-above
(draws); saloon (draws); depot (draws); long-drop (draws, tris); needles
(draws); lazy-k (draws); high-rim (draws); widows-needle (draws); storm
(draws).
