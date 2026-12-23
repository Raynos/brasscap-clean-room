# Underfoot on the Brasscap & Sorrow

[The opening](choices/train/roof-ride.jpg) ·
[Boiler Bess](choices/train/tender-fight.jpg)

Each sheet puts the painted reference above two rows shot with the
game camera. The first row is the eleventh merge at `0bf68186`.
The second has the new surfaces. Both use the same shorter freight
and the same Bess. Smoke, attacks and the camera response can vary.

## Five things on the roof

| Before | After |
|---|---|
| A black slab under the first pair of boots | Six oak boards to the lip |
| Flat orange freight deck | Split boards with dark fasteners |
| Blank cases and keg lids | Saw cuts, worn steel hoops and bungs |
| Orange stripe and heavy black bars | Brown walk and folded tin seams |
| Coach walk lost in glare | Darker timber and outboard brass rails |

The rail stays below 4.01 m and outside the 1.6 m running strip.
The tunnel lamp still washes out some wood detail at its brightest.
In both passes, near 831 m, the camera briefly fades the coach roof
under the player and exposes the benches. Solid has the two frames.

## Five things in the fight

| Before | After |
|---|---|
| Bright yellow rectangle at the rear | Iron with a thin bronze rim |
| Coal below the boots | Broken, glinting facets up to the deck |
| Two solid black shoulders | Riveted plates with worn outer edges |
| Featureless hatch | A stepped lid, hinges and a handle |
| Bright red end wall | Dark plank ends in a braced frame |

The fight takes place on the actual tender. The painting stretches
its floor and adds high rails. Here the sides remain open to jumps.
A downward cast at 63 points checks the coal, plates and hatch against
the simulated deck. The suspension can still move under the boots.

## How to check

Run `node tools/media/roof-study.mjs after roof` and then repeat with
`bess`, using Vite on 5315. The simulated phone is 402 × 874 at 3×,
tier phone. The capture writes a sheet of 120 frames every five seconds
at 24 Hz plus larger stills with the HUD. The opening runs past two
minutes to allow for hit stop. The fight uses the level 11 quest with
health refilled, melee attacks and 15 seconds from the red boxcar.

The camera follows the player. The study puts the player at repeatable
marks on the moving train. `src/story/gaps.test.ts` checks the actual
crossings, including 36 drops on the cars and seven between them. Each
drop tries eight directions, with and without short Jump taps. All 20
starts on freight must get beyond the last case in three seconds with
the stick forward and short taps. Five failed before `cc84ae5f`.
The shorter cases give less cover on the return journey. The next
merge added airborne steering for Bess’s barrels. Two opening routes
failed until `3ad4c20c` limited that steering to her fight.

## Whole train on the simulated phone

| Colour pass | Triangles | Draws | Buffer bytes |
|---|---:|---:|---:|
| Before, near | 42,192 | 13 | 1,184,416 |
| Roof pass, near | 40,516 | 13 | 1,212,376 |
| Roof and tender, near | 39,854 | 13 | 1,215,220 |
| Far, unchanged | 870 | 2 | included above |

The moving shadow adds 852 triangles and one draw in both views.
The build counts both cuff sets, the proxies and the headlamp. Giving
the exposed side of each plate its own colour freed the triangles in
the hidden faces. The buffer increase is 30,804 bytes. The three
runtime source files together grew by 6,585 bytes before compression.
No new texture, material or pack. All eight sets of solids, decks and
boarding points match the eleventh merge.
