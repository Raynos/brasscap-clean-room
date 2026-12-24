# From opening the page to riding the train: the budget

The player, 24 December 2026: "cold load on a slow line was 39 seconds, get it
under 15 with something good on screen in 3."

The slow line is 1.6 Mbit/s with 150 ms of delay: 200 KB a second. So 15 s is
3 MB at the very most, and the last second or so goes on setting up the first
picture. **What the ride waits for has to stay under 2.5 MB**, all of it asked
for at once, none of it waiting for something it could have come beside.

## Where it stood (15022d95, simulated phone at 4x, Mac under load)

New game at 0.9 s, first drifter at 1.2 s, **riding at 41.4 s**.

| At     | What had come                      | What waited for it         |
|-------:|------------------------------------|----------------------------|
|  4.3 s | three.js and the renderer          | the game's code            |
| 10.4 s | the game's code                    | the physics                |
| 13.5 s | the physics                        | land, heights, props       |
| 26.0 s | heights and light                  | the worker that builds     |
| 30.6 s | the ground, and the built world    | the rider, the systems     |
| 35.2 s | everything stands                  | the first picture (6.2 s)  |

6.2 MB, in a chain: each line was asked for only when the one above was in.

## The three deliveries

| When                | What                                      | At most |
|---------------------|-------------------------------------------|--------:|
| Before the title    | page, picture, its first words, movement  |  300 KB |
| moves (3 s)         |                                           |         |
| Before the ride     | three.js, renderer, the ride's own code,  |  2.5 MB |
| (15 s)              | physics, rider, train, track, the ground  |         |
|                     | near the line, rough heights              |         |
| On the roof,        | lookouts, far walls, the built world,     |     the |
| in this order       | exact heights, close shapes, the rest of  |    rest |
|                     | the code, the country, the horizon        |         |

What makes the middle row possible:

1. **The built world comes after the first picture.** Its builders (566 KB of
   code), the exact heights and the props are 1.9 MB that the first seconds on
   the roof do not touch. The storm is thick until they stand: a gust, which
   blows itself out when there is something behind it. On a line that brings
   them in time there is no gust.
2. **Ground and heights go out rounded to 4 mm first**, and the rest of the
   numbers follow, so what is in memory in the end is the bake to the last bit.
3. **The game's code is in two**: what the roof needs, and the rest.
4. **Better packing** for the files the game unpacks itself.
