# The drifter's weapons

The [Navy study](choices/guns/navy-simulated.jpg) keeps all three looks.
Use `?iron=a`, `b` or `c` for the study. Common guns use B and rare guns
use C. Finer weapons change the wood, the metal and the cuts in it.
Psalm and Verse carries music, Silvertooth its silver point.

The [hand view](choices/guns/held-simulated.jpg) compares the old and new
guns at rest, aimed and loading. [Fitch's wall](choices/guns/fitch-simulated.jpg)
uses the same distant shapes in the existing room mesh. Each stock rests
on two pegs. [Blades and tools](choices/guns/tools-simulated.jpg) include
the lariat, maul and dynamite.

## Motion

In the [four poses](choices/guns/motion-simulated.jpg) the third column
catches the action and the last shows the feeding hand. The Buffalo sight
rises with aim. The hammer, chamber, lever and hinged barrels rotate from
their original vertices in the gun draw. A short string of fire leaves
wisps. Brass and shells spin, bounce and rest in the existing effects
batch for up to 2.7 seconds. Fittings, sockets and combat timing stay put.

## Cost on the simulated phone

402 by 874 at 3x, phone tier. Each weapon still takes one draw. Here are
triangle counts across all finishes with all fittings. Beyond ten metres
the same draw changes its index range. The old models had only one level.

| Weapon | Old near | New near | Far |
|---|---:|---:|---:|
| Navy, one | 320 | 1,892–2,148 | 132 |
| Lever | 412 | 1,584–1,628 | 188 |
| Coach gun | 508 | 1,564–1,608 | 192 |
| Buffalo | 360 | 1,416–1,460 | 180 |
| Blades, tools and charges | | 350–1,928 | 32–160 |

The eight weapon, motion and case modules total 41,293 bytes of source
or 13,341 bytes gzipped together, before bundling. No new art downloads.
The largest individual vertex and index allocation is 55,472 bytes for
both levels combined. This excludes the CPU copy of the moving spans.
The courier's pair of hands and sleeves peaks at 6,864 triangles.

## Limits

The grip hides part of the lever from the player's eye. The thumb control
covers the lower wrist on the coach gun reload. Cases use the floor query
and can pass through walls. Distant silhouettes stay still. The camera
studies use fixed poses in the live viewmodel. Repeat them on port 5315
with `node tools/media/iron-study.mjs field motion`.

## The crank gun

Asked for on 26 December 2026: "there needs to be more weapons, something
automatic". Held down, it fires until its drum is empty: six barrels in a
brass housing, a drum of 48 on top, and a crank the off hand turns.

`src/game/auto-fire.ts` is the one clock. It says when a round leaves, how
far the barrels and the crank have turned, and how wide the cone has opened.
Combat, both models and the balance tests read it, so what is seen, heard
and counted is one thing.

- **Feel.** A third of a second to wind up, 500 rounds a minute, 0.6 s to run
  down. The cone opens 2 degrees over 26 rounds and shuts in 0.7 s. Aim climbs
  5 degrees at most. The feet go at 72 in 100 while it turns.
- **Reload**, 2.6 s: the crank drops to hang, the old drum is turned loose and
  carried off by its rim, a fresh one is seated and turned, and the crank goes
  round once. The rounds count from the seat, at 1.63 s. Broken off before
  that, the old drum is still on.
- **Reap** shares 24 rounds between everybody ahead within 16 m and stops each
  of them. **Dig In** plants the feet for 5 s: half the cone, a third faster.
- **Strength.** Level with other guns of its tier on one man, ahead of them on
  five, and far behind at 28 m (`BALANCE=1` prints it).

| Weapon | Level, tier | Where |
|---|---|---|
| Organ Grinder | 6 common | Fitch, from level 7 |
| Paymaster's Crank Gun | 10 fine | Fitch, from level 10 |
| Safety Valve | 12 rare | Boiler Bess, 35 in 100 |
| Threshing Machine | 15 epic | any epic drop |
| Undertaker's Partner | 17 epic | Fitch, dear: $6,840 |
| Twelve Good Men | 19 legendary | the Hanged Judge, 30 in 100 |

Every twelfth round of Twelve Good Men does three times the damage and goes
through two foes, with a gavel. Two more go on while held, on classes that were
there (`auto` in `data/weapons.ts`): the **Watchmaker's Pair** (10 rare, Fitch)
starts fast and slows as its spring runs down, and the **Hopper Gun** (16 epic,
Crowe, 25 in 100) feeds itself eight shells from a box on top.

### What it costs

| | Near | With all fittings | Far |
|---|---:|---:|---:|
| Crank guns | 2,208-2,312 | 2,376-2,480 | 198 |
| Hopper Gun | 1,548 | 1,852 | 192 |

One draw each, as the others. The largest is 65,036 bytes of vertices and
indices. No new download but one cell of `items.webp` (3.7 kB). A shot is over
before the third after it: a whole drum holds at most 8 of the engine's 24
voices, and 10 with six men shooting back. A rifle's shot at that rate would
fill them. Six seconds of it into those six men (26 December, M-series Mac,
phone screen, 60 a second): script 3.4 ms a frame against 3.5 with the trigger
let go, and no frame lost.

What an automatic does to one foe is told in one number that counts up
(`countUp` in `src/ui/spread-logic.ts`). Eight a second, each with its own,
lay over each other above his head.

### Its limits

No foe carries one. On the body the drum travels with the hand and is not
swapped for a second model. Seen from outside (`?aim=third`), Reap's rounds
sweep up to 35 degrees off the barrel: the body does not turn with them. Its bag picture is the model itself, not a
painting.
