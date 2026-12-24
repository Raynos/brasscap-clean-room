# The whole game by a bot, from a new game to the end of quest 13

What counts: one drifter, from a new game to the end of quest 13, in legs
from its own saves, without help. Unstuck is help. A mend made in between is
said here, and then one more run goes from the start on that code without a
stop. The bot plays with real inputs, on GitHub's machines, with no picture:
what it proves is that the game can be finished, not how it looks.

**No finish yet.**

## The runs

| Drifter | fps | Quests done | Min | Deaths | Unstuck | Now (24 Dec, 03:15) |
|---|---|---|---|---|---|---|
| 0 | 60 | 1-10 | 73 | 0 | 0 | in 11, playing |
| 2 | 120 | 1-7 | 70 | 0 | 0 | in 8, playing |
| 1 | 120 | 1-11 | 130 | 2 | 0 | 12 again, leg 2 |
| 1, copy | 120 | 1-11 | 88 | 2 | 0 | in 12, playing |
| 0, fresh | 60 | 1-4 | 15 | 0 | 0 | in 5, playing |
| 1, fresh | 120 | 1-4 | 15 | 0 | 0 | in 5, playing |
| 0 | 60 | 1-9 | 108 | 8 | 2 | stopped in 10 (the bot) |
| 2 | 60 | 1-8 | 72 | 5 | 1 | stopped in 9 |
| 0 | 120 | 1-8 | 67 | 3 | 1 | stopped in 9 |

The two marked "fresh" began from a new game on fb423993, with every mend up to
the ladder at Ma Hobb's wharf. The others took newer code from leg to leg:
drifter 1 changed code inside quest 12 (63e139f8, then a7551e73), 2 at 120
inside quest 6 (then d7aeacc9). "1, copy" goes on from drifter 1's save after
quest 7. Drifter 0 at 60 with no death began on 51f795c9 and is still on it.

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
| Quest 12 | Crowe, with no medicine: 7 and 12 deaths | open |
| Quest 9 | A foe 1.6 m off behind a thin wall | the bot |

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
| Quest 9: a ladder beside Ma Hobb's wharf | fb423993 |
| Ledges one falls to, and is put back on | 279b145b |
| The bot: a step done while it shopped | d7aeacc9 |
| The bot: Crowe's last runs, medicine, walls | fb423993 |
