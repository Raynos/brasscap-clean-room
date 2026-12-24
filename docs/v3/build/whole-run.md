# The whole game by a bot, from a new game to the end of quest 13

What counts: one drifter, from a new game to the end of quest 13, in legs
from its own saves, without help. Unstuck is help. A mend made in between is
said here. One more run from the start, on one code without a stop, was planned
and has not been made: the long runs were ended on 24 December. The bot plays with real inputs, on GitHub's machines, with no picture:
what it proves is that the game can be finished, not how it looks.

**Two finishes, each in two legs with a mend in between. None yet in one run on
one code.**

## The runs

| Drifter | fps | Quests done | Min | Deaths | Unstuck | State (24 Dec, 07:20) |
|---|---|---|---|---|---|---|
| 1 | 120 | 1-13, the end | 132 | 3 | 0 | two legs, two codes |
| 0 | 60 | 1-13, the end | 99 | 2 | 0 | two legs, two codes |
| 2 | 120 | 1-11 | - | 9 | 0 | stopped at Crowe in 12 |
| 0, fresh | 60 | 1-9 | 56 | 0 | 2 | cancelled in 10: Unstuck |
| 1, fresh | 120 | 1-4 | 20 | 0 | 0 | stopped in 5 (the bot) |
| 1, again | 120 | 1-5 | 29 | 0 | 0 | cancelled in 6, not stuck |
| 0 | 60 | 1-9 | 108 | 8 | 2 | stopped in 10 (the bot) |
| 2 | 60 | 1-8 | 72 | 5 | 1 | stopped in 9 |
| 0 | 120 | 1-8 | 67 | 3 | 1 | stopped in 9 |

**The first finish: drifter 1 at 120 frames**, 2 h 12 min of play, level 20,
3 deaths (a bruiser in quest 6, a claim jumper in 10, the Queen in 13), never
Unstuck. **The second: drifter 0 at 60**, 1 h 39 min, 2 deaths, both by the
Queen, never Unstuck. Each is two legs: both stood before the same old wyrm in
quest 12 (63e139f8 and 51f795c9), which would not come up, and went on from
their own save on the mended game (a7551e73 and 68b7b3e6). The minutes lost at
the wyrm are not counted. No run on one code, from the start to the end,
has been made, and none at all on the code of release 3.

The two marked "fresh" began from a new game on fb423993. Drifter 2 at 120
changed code inside quest 6 (to d7aeacc9) and was on one code from there to
Crowe, who beat it seven times in 900 s: its bot was the old one, which buys
no medicine, and it met the old Crowe.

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
| Quest 12 | Crowe, with no medicine: 7 and 12 deaths | the fights lane |
| Quest 5 | A foe on the stair right overhead: 900 s | the bot |
| Quest 7 | In the river: Unstuck; foes walked on its bed | both |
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
| Two more ladders, at the river's ends | a9471f05 |
| The river bears the foes: 15 counted ones could | 616cccaf |
| go along its bed, unseen | |
| The arrow: ropes, river ladders, holes, hatches | 507dcc8b |
| Boots on the drawn roof of a car, to its edge | 7453db48 |
| What a foe drops in the river floats | d6d4c98d |
| Doves on the dry way from Rosa's camp | 9f64e1e9 |
| The bot: a step done while it shopped | d7aeacc9 |
| The bot: Crowe's last runs, medicine, walls | fb423993 |

## For release 4

- The bot does not read a card. When Crowe's boiler runs over, the screen says
  "Get behind the silver" and four blasts follow, about 3.4 s apart; the bot
  stands in the open and takes them. Two thirds of what killed it on dc2c83ab
  was this. It should walk to the far side of the silver while the card is up.
- A drifter who has no medicine is not told so before a boss.
- Air underfoot, the whole land measured on 24 December: of 207,787 spots one
  can stand on, 361 have nothing drawn within 0.3 m of the boots. Most are the
  thin tops of fences and rounded rocks. Worth mending, because the solid is a
  plain box or drum and the drawing is not:

| What | At (x, z) | Gap |
|---|---|---|
| The roof fall in the south mine | 361, 433; 361, 435 | 2-3.5 m |
| A long low solid there | 352, 448 | 1.1 m |
| A box in the north mine | 297, 48 | 1.1 m |
| A roof of the Hanging Houses | 93, 276 | 1.4 m |
| Tents of the camps, five | 338, 284; 342, 297; 119, 373; | 0.9 m |
| | 124, 387; 361, 276 | |
