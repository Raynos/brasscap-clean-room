# The fights: Lariat Lou and Tinplate Crowe, as release 3 has them

Both have their big moment switched on (`src/game/boss-on.ts`). To see one
that is switched off, open the game with `?bosses=all`.

| Boss  | Five words                     | Code                        |
|-------|--------------------------------|-----------------------------|
| Lou   | He ropes you into fire         | `lou-ring.ts`, `lou-logic`  |
| Crowe | Hide behind his falling silver | `crowe-boil.ts`, `-logic`   |

## Won by the bot

A bot with a person's hands, on GitHub, at 6da36a9b. Nobody fell.

| Boss  | Weak gear | Right gear | Strongest |
|-------|----------:|-----------:|----------:|
| Lou   |     220 s |      190 s |     200 s |
| Crowe |     285 s |      230 s |     215 s |

To ask again: put the names in `docs/v3/checks/bosses-ci.json` and push the
commit, without `[skip ci]`, to `ci/bosses-<anything>`. Read `dead` and
`deaths` in the log.

## What to know before changing them

- **Crowe's length goes by the clock, not by his health.** `roundsAt` gives a
  fast drifter more last rounds, up to 7, and his men come up to three times.
- **He runs at whoever stands behind his silver**, though he cannot see them.
  Running into it is what opens him. Without that he walked round it for 25 s.
- **Whoever fell to Crowe finds him hurt** (`limps`): a step back the first
  time, at that very step from the second fall on, with one bottle more each
  time, four at most. The help after a third fall is `boss-again.ts`, for all.
- **Lou's shut ring holds both of them or neither.** He rides back over the
  fire if he strays (`STRAY`); whoever leaves the ring is thrown back in once.
- **The rope he pulls with is not the one he drags the log with.** It is pale
  and thick and comes off the hip on his side of the picture: on a phone the
  dark one could not be seen.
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
