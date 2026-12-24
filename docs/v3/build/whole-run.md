# The whole game by a bot, from a new game to the end of quest 13

What counts: one drifter, from a new game to the end of quest 13, in legs
from its own saves, without help. Unstuck is help. A mend made in between is
said here, and then one more run goes from the start on that code without a
stop. The bot plays with real inputs, on GitHub's machines, with no picture:
what it proves is that the game can be finished, not how it looks.

**No finish yet.**

## The runs

| Drifter | fps | Quests done | Min | Deaths | Unstuck | Now (24 Dec, 02:45) |
|---|---|---|---|---|---|---|
| 1 | 120 | 1-11 | 105 | 2 | 0 | in 12, playing |
| 0 | 60 | 1-8 | 45 | 0 | 0 | in 9, playing |
| 1, copy | 120 | 1-10 | 76 | 2 | 0 | 11, leg 3 |
| 2 | 60 | 1-6 | 45 | 5 | 0 | 7, leg 3 |
| 2 | 120 | 1-5 | 55 | 0 | 0 | 6, leg 2 |
| 0 | 120 | 1-8 | 67 | 3 | 1 | stopped in 9 |
| 0, older | 60 | 1-8 | 84 | 6 | 2 | stopped in 9 |

None of these is on one code from end to end: each leg takes the newest. The
first drifter plays 63e139f8 from a new game, without a leg or a mend so far.
"1, copy" goes on from that same drifter's save after quest 7.

Five earlier runs (efd4ae13, 5931a413) were stopped in quest 5 or 6: two by
hand, for a newer code, and one by the Deacon (three deaths; the bot stood
still at the well, and was mended).

What stopped the others:

| Where | What | Whose fault |
|---|---|---|
| Quest 6 | A wyrm on a ledge 8 m over the gallows | the game |
| Quest 7 | A fence across the road to Rosa's camp | the game |
| Quest 9 | Off Ma Hobb's wharf: no way back up | the game |
| Quest 10 | Asked for a step already done | the bot |
| Quest 12 | A silverback in the rock over its tunnel | the game |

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

The same again on 853ea7a8 (9 also on 74c42918):

| Quest | Min | Deaths | Unstuck | What stopped it |
|---|---|---|---|---|
| 5 | 15.6 | 0 | 0 | |
| 9 | 20.8, 9.3 | 0 | 0, 1 | |
| 10 | 2.9 | 0 | 0 | |
| 11 | 12.7 | 0 | 0 | |
| 12 | stopped | 0 | 0 | The silverback in the rock |
| 13 | 7.4 | 2 | 0 | With a jump off the train and back |

## What was mended for it

| What | Commit |
|---|---|
| Quest 2: Amos stood for good at 60 fps and over | eb49284a |
| Quest 5: open corners on the trail up the butte | 176866c6 |
| Quest 10, 11: the mines' bats lived in the rock | e034fb53 |
| Quest 12: the train comes to the Halt and waits | 6adb24b7 |
| The bot: the river, drinking, false alarms | 4de8290e, b62d5bc3 |
| Quest 7: the fence across the south end of the Longrope | 0089bcb9 |
| Quest 6, 12: buried beasts stay out of the rock | 74c42918 |
| Quest 6: the three wyrms lie clear of the bank | 527484ec |
| Quest 9: a ladder beside Ma Hobb's wharf | with this page |
| The bot: a step done while it shopped | d7aeacc9 |
