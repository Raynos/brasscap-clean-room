# The fights: Lariat Lou and Tinplate Crowe, as V3.1 has them

Lou's big moment is on. Crowe's is off (`src/game/boss-on.ts`): he is fought as
before, and it is release 4. To see it, open the game with `?bosses=all`.

| Boss  | Five words                     | Code                        |
|-------|--------------------------------|-----------------------------|
| Lou   | He ropes you into fire         | `lou-ring.ts`, `lou-logic`  |
| Crowe | Hide behind his falling silver | `crowe-boil.ts`, `-logic`   |

## Won by the bot

A bot with a person's hands, on GitHub. Seconds, and deaths where there were any.

| Boss, build     | Weak gear       | Right gear |  Strongest |
|-----------------|----------------:|-----------:|-----------:|
| Lou, 6da36a9b   |             220 |        190 |        200 |
| Lou, 99da32d5   |      not played |        210 |        190 |
| Crowe, 6da36a9b |             285 |        230 |        215 |
| Crowe, 99da32d5 |     lost 3 of 3 | not played | not played |

Lou with weak gear was also won at 516a783d, in 230 s.

**Why Crowe is off.** With the gear of four levels under, the bot fell three
times in each of the three fights (345, 385 and 255 s; runs 51552535011,
51552560826, 51552589149). Of nine deaths the logs name eight killers: Crowe
four times, his guards twice, his captains twice. He had this much left, in the
100: 61, 14 and 33; 42, 7 and 14; 47, 46 and 44. So at least four came before
his new end begins, and turning that off does not make him easy. **The old fight has not been
played with weak gear since.** Begin there.

To ask again: put the names in `docs/v3/checks/bosses-ci.json` and push the
commit, without `[skip ci]`, to `ci/bosses-<anything>`. Read `dead` and
`deaths` in the log.

## What to know before changing them

- **Crowe's length goes by the clock, not by his health.** `roundsAt` gives a
  fast drifter more last rounds, up to 7, and his men come up to three times.
- **He runs at whoever stands behind his silver**, though he cannot see them.
  Running into it is what opens him. Without that he walked round it for 25 s.
- **Whoever fell to Crowe finds him hurt** (`limps`): at the step
  where they fell, though never under 43 in the 100. If they have no
  bottle left they get two after the first fall, then three, then four. All of
  this holds in the old fight too. The help after a third
  fall is `boss-again.ts`, for all.
- **Lou's shut ring holds both of them or neither.** He rides back over the
  fire if he strays (`STRAY`); whoever leaves the ring is thrown back in once.
- **The rope he pulls with is not the one he drags the log with.** It is pale
  and thick and comes off the hip on his side of the picture: on a phone the
  dark one could not be seen.
- **A shot with bars has no hands or guns in it** (`filmed` in `camera.ts`):
  whatever asks for the lens with the rank `scene`. Nothing fires in it either,
  and the press that ends it fires nothing. `filmed.test.ts` asks every boss.
- **Lou's fire thins within about 5 m of the eye** (`flames` in `lou-ring.ts`),
  but its foot stays bright, so that it is seen where it burns.
- **A burn of Lou's ring is not a blow.** It passes `stood`, how long it has
  burnt there, and `kit.js` counts that as its warning.
- **A phone held upright is too narrow for a fall.** In both last blows the
  lens goes down with the one who falls.
- **The first shot of a duelist's fan goes at the drifter** (Ash, the Judge).
  With all six scattered, half the fans hit nobody who stood still.

## Open, for release 4

- **Nobody has fought either of them by hand** from beginning to end.
- **No sound has been heard**, only its timing tested.
- **The duelists' shots have no mark on the ground.** The only warning is the
  gun coming up, about 1.1 s before the first shot.
- **The Hanged Judge and Gentleman Ash have no moment of their own yet**, and
  no five words.
- **Frame times are the Mac's**: 133 to 184 frames a second in Crowe's wildest
  moments at phone size, worst frame 31 ms. No real phone has been timed.
