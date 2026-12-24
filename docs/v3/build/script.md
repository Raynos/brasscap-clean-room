# The game's own script on the phone: what is left for release 4

All numbers are of a simulated phone, its processor slowed 4 times. No real
phone has run it.

**Walking down Main Street, release 2 (98679e1a) against a55e624f:** 45 ms a
frame before, 31 after, the middle of three pairs in both orders (39.9 to 30.7,
53.8 to 25.8, 44.6 to 36.2; 24 Dec 2026, the Mac's load at 40 to 50). It is the
work of all lanes. The longest frame in 7 s: 61 to 73, 124 to 105, 206 to 97.
The aim is 16.

## Scenes that begin with a stop

A scene is built behind a short black, a piece in each frame (`play`, `rolls`
in `src/story/story.ts`), and what it is made of is begun one or two steps of
the quest before (`src/game/samples.ts`).

- **"wakes" on the phone:** 1.3 s of black (0.5 was the aim) and 21 of 435
  frames over 50 ms, the longest 173. Told 40 s ahead, six of its things were
  still not made. Of the time behind the black 0.37 s went into making things.
  At the full window it is clean if told in time.
- **Bess's scene on the phone:** 0.4 s of black, 3 of 151 over 50 ms, longest 81.
- **`enter()` is one frame.** A set that brings many people (`count`) stops
  there. Bodies are not made ahead one at a time yet; `src/story/props/kept.ts`
  does it for things, not for people.
- Not seen: the whole way down to "wakes" played through on a phone.

## The walk down Main Street, biggest first

From one profile taken before the last pieces; ms a frame.

| Part                                    | Now | File                     |
|-----------------------------------------|----:|--------------------------|
| The camera's arm                        | 2.7 | `game/camera.ts`         |
| Which blocks the land hides             | 1.5 | `world/blocks.ts`        |
| Foes and animals                        | 1.4 | `game/mobs/`             |
| People with a name, half of it faces    | 1.0 | `game/rpg/npcs.ts`       |
| The drifter's own step                  | 1.0 | `game/player.ts`         |
| Rock made solid ahead                   | 0.8 | `physics/physics.ts`     |
| Townspeople                             | 0.9 | `game/rpg/townlife.ts`   |
| The horse nobody rides                  | 0.6 | `game/horse.ts`          |

The first two and the rock are the shadow lane's, and partly done on
`v3/fps-crowd`. The rest is spread thin: nothing else is over 0.5 by itself.

- An outlaw's first picture on a ride: the program's plan is written inside the
  drawing, some 100 ms in one frame (the stutter lane saw it at 7 to 9 s and at
  11 s). `firsts.ts` misses it and nobody knows yet why.
- Single steps of making things ahead still take 56 to 60 ms.
- Bess's tender: 14 of 90 frames over 50 ms before the camera's mend, 1 of 90
  after it, one run each.

## Tried, and not worth it

- The horse nobody rides, in turns beyond 20 m as the townspeople are: 0.5 ms,
  but her head went down to graze in jerks of 5 to 8 points on the screen (1.2
  at most in every frame). Taken out. Townspeople in turns have not been
  measured this way: do it before giving them fewer.
- Twice the slack for faces on a phone: 0.1 ms.
- The sums of the walk that places the scene: a tenth of it. The rest was
  looking things up on 1500 objects of different make (`places.ts`: a small
  record of one shape for each).
