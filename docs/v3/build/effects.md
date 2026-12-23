# Fight, railway and air effects

## What works

The coach gun throws a split flash. The rifle flame is narrow. Wood and
rock shed different fragments and keep a hole for 14 seconds. Soil breaks
into a dark puff and lit grit. Water throws a crown. Iron throws streaks.

A dry hit sends dust and a short line through the far shoulder. A finisher
adds a gold crescent. The white plus means parry, the red X means dodge.
Combat still sets the windows. A blade trail follows the last 85 ms.

Boots, hooves, rolls and wheels throw dust back from contact. Its colour
comes from the rock bed and bounce light. The sun picks out one face.
The train vents warm and violet steam. Embers fall back in tunnels.
Lamp glows follow the wick, motes hang at open shafts, storm grit passes
the lens and loot gives off rising glints. World keeps the light and haze.

## Measurements

WebGPU, simulated phone at 402 × 874, 3×, tier=phone. The stress study
requests three blasts plus eight volleys of shots, impacts, body hits,
glints and tracers. The last row adds twelve lamps, storm grit, travel,
railway effects and loot. Counts include the output pass.

| Study | Draws | Triangles | Median ms | p95 ms |
|---|---:|---:|---:|---:|
| Before | 7 | 2,052 | 0.1 | 0.2 |
| Guns | 3 | 2,084 | 0.1 | 0.2 |
| Blades | 3 | 1,960 | 0.1 | 0.4 |
| Travel | 3 | 1,441 | 0.1 | 0.2 |
| Final | 3 | 1,813 | 0.1 | 0.2 |

One blast 2 m away previously submitted 3.17 screens of point cards,
59 deep. The final blast peaked at 0.36 screens and 8 layers over six
seeds and 136 frames each. A 96-column grid counts clipped triangle
coverage before depth testing. This estimates overdraw on the simulated
phone. It does not measure hardware fill rate.

The update reuses typed pools, vectors and colours. Two geometry batches
hold at most 10,800 triangles. Emitting an event can still create options
and short-lived lights. Timings cover the effects update on a busy Mac.
They exclude rendering and game systems that request effects.

## Checks and follow-up

[Study strips](choices/effects/) show day, shade and mine lighting on
desktop and simulated phone. Run tools/media/effects.mjs with the step
number and first row of each group (0, 6, 12, 18) against port 5315.
[The live simulated fight](choices/effects/5-simulated-fight.jpg) is frame
24 of tools/media/effects-fight.mjs. The maul staggered a level 16 outlaw.

The damage number crosses the foe label. Fix the fight labels next.
Untagged static props default to timber and moving platforms to metal.
Terrain slope stands in for soil versus rock. Painted prop materials
would improve this. The stack plume and shaft motes are faint in shade.
The lead covers the baked-world integration suite.
