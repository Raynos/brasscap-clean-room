# The phone's frame: 16 ms, on one page

A phone frame on Main Street took 47 ms (simulated phone, processor slowed 4
times, 23 Dec 2026). It has 16. Every part has a share; what does not fit gets
a version for the phone, or is cut on the phone. The desk's look stays exactly
as it is.

| Part     | Share | What is in it                                  | Lane   |
|----------|------:|------------------------------------------------|--------|
| Script   |  5 ms | The game's step: people, camera, HUD, mare,    | script |
|          |       | dust, story, sound                             |        |
| Drawing  |  6 ms | Going through the scene, sorting, handing over | draw   |
|          |       | the draws: at most 80 on the street            |        |
| Shadows  |  2 ms | The sun's maps, near and far, and their lists  | draw   |
| Post     |  2 ms | What follows the picture, and the panels       | draw   |
| Spare    |  1 ms | Nobody's. Ask the lead                         |        |

**The one number:** ms a frame on Main Street, standing, by
`docs/v3/checks/script.mjs` (all the thread does): phone upright, slowed 4
times. Every report starts with it, before and after.

**How it is measured:** old and new in one run, in both orders, three times;
give all three pairs. It is processor time, and still the Mac's load counts:
one old build read from 42.9 to 51.5 ms in one evening (23 Dec 2026), so a
number is never set against one from another run. Count from 40 s after the
start: until then things are being made ready ahead (`ahead` in
`src/render/firsts.ts`, some 5.6 ms a frame), which nobody pays who has stood
there a while. The 47 ms above has that in it.

**The second wall:** the graphics chip. A phone's is some 8 to 10 times slower
than this Mac's, so a phone frame may take at most 1.8 ms here (`gpu` p10 of
`fps.mjs --screen=phone`). It took 2.5 to 4.

## Rules

1. Biggest first. A change that saves under 1 ms of the 47 is not worth a run.
2. Work that need not be done every frame is done every second, third or tenth,
   in turn, or when something moved. Beyond 20 m a person thinks and moves at
   10 a second on the phone, beyond 40 m at 5.
3. A phone's picture is 7 cm wide. Fewer people, plates, props, blades, puffs
   and shadow casters far off are not missed. What the player fights, talks to
   or needs is never cut.
4. One switch decides it (`tier`), read once, in one table of numbers; no
   `if phone` strewn about.
5. The desk is compared by picture and by number once for each merge.
6. Numbers here are of a simulated phone. No real one has run it.
