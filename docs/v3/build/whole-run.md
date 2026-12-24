# The whole game by a bot, from a new game to the end of quest 13

What counts: one drifter, from a new game to the end of quest 13, in legs
from its own saves, without help. Unstuck is help. A mend made in between is
said here, and then one more run goes from the start on that code without a
stop. The bot plays with real inputs, on GitHub's machines, with no picture:
what it proves is that the game can be finished, not how it looks.

**No finish yet.**

## The runs

| Run | Drifter | fps | Code | Quests done | Min | Deaths | Unstuck |
|---|---|---|---|---|---|---|---|
| A0 | 0 | 60 | efd4ae13 | 1-4 | 24 | 0 | 0 |
| A1 | 1 | 60 | efd4ae13 | 1-4 | 25 | 0 | 0 |
| A2 | 2 | 60 | efd4ae13 | 1-4 | 20 | 1 | 2 |
| A3 | 0 | 120 | efd4ae13 | 1-4 | 21 | 1 | 0 |
| B0 | 0 | 60 | 5931a413 | playing | | | |
| B1 | 1 | 60 | 5931a413 | playing | | | |
| B2 | 2 | 60 | 5931a413 | 1-4, stopped in 5 | 39 | 3 | 0 |
| B3 | 0 | 120 | 5931a413 | playing | | | |
| B2, leg 2 | 2 | 60 | newest | goes on | | | |
| D1 | 2 | 120 | newest | playing | | | |
| C1 | 1 | 120 | 63e139f8 | 1-3, playing | 14 | 0 | 0 |

Runs A were stopped by hand in quest 5, for B: the code they had could not
get through quests 10 and 12 (below).

B2 stopped at the Deacon, 15 minutes and three deaths long: when he goes down
the well the bot stood still, asking itself by turns to walk and to fight. A
person walks to the well. The bot was mended, not the game.

## Each quest alone, from its own save (8444657e, before the mends)

| Quest | Min | Deaths | Unstuck | What stopped it |
|---|---|---|---|---|
| 5 | 15.1 | 0 | 0 | |
| 6 | 3.8 | 0 | 0 | |
| 7 | 4.4 | 0 | 0 | |
| 8 | 3.5 | 0 | 0 | |
| 9 | stopped | 1 | 0 | The bot's map of the river |
| 10 | stopped | 0 | 4 | Bats in the rock: the game |
| 11 | 15.2 | 0 | 6 | The same bats, most likely |
| 12 | stopped | 0 | 0 | The train never waited: the game |
| 13 | 7.4 | 2 | 0 | |

## What was mended for it

| What | Commit |
|---|---|
| Quest 2: Amos stood for good at 60 fps and over | eb49284a |
| Quest 5: open corners on the trail up the butte | 176866c6 |
| Quest 10, 11: the mines' bats lived in the rock | e034fb53 |
| Quest 12: the train comes to the Halt and waits | 6adb24b7 |
| The bot: the river, drinking, false alarms | 4de8290e, b62d5bc3 |
