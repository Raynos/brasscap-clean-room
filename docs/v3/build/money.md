# Money: what a player has, and what it is for

`npx tsx tools/money.ts` prints these tables again from the game's data.
`src/game/data/purse.ts` is the model, `src/game/data/wants.ts` the ladder, and
`src/game/data/wants.test.ts` holds the one to the other.

## How it is measured

Two players are walked through the thirteen quests. **Road** does the main
quests and nothing else. **Most** does the side quests and bounties as they
open, three chests in four, every pastime once, and one or two happenings a
quest. Both sell 60% of what they find and do not wear, spend up to $90 a quest
on food and powder, and buy a gun or a garment when it is a tenth better.

What is a guess in it: those shares, and nine fights on the way to each quest
that no quest counts. They were set by the bot's own runs of the main road
(`public/chapters`), whose purses are below.

## The purse with the ladder left alone

Dollars. Jobs, kills, chests found and fun (pastimes) are since the row above;
all, food and gear are from the beginning. Side is what one side job pays by
then, with its kills.

Road:

| After | Lv | Jobs | Kills | Found | Fun |   All | Food | Gear | Left | Side |
|-------|----|------|-------|-------|-----|-------|------|------|------|------|
| mq01  |  2 |    1 |    20 |     0 |   0 |    26 |    5 |    0 |   21 |   18 |
| mq02  |  4 |    7 |    33 |     0 |   0 |    66 |   15 |    0 |   51 |   51 |
| mq03  |  5 |    9 |   115 |     0 |   0 |   191 |   46 |    0 |  144 |   56 |
| mq04  |  5 |   78 |    61 |     0 |   0 |   330 |   81 |  150 |   99 |   56 |
| mq05  |  7 |  170 |   521 |     0 |   0 |  1021 |  171 |  150 |  700 |   83 |
| mq06  |  9 |  325 |    91 |     0 |   0 |  1437 |  261 |  510 |  666 |  126 |
| mq07  |  9 |  260 |   218 |     0 |   0 |  1915 |  351 |  510 | 1054 |  126 |
| mq08  | 10 |  290 |   460 |     0 |   0 |  2665 |  441 |  510 | 1714 |  148 |
| mq09  | 12 |  450 |   623 |     0 |   0 |  3738 |  531 | 1660 | 1546 |  176 |
| mq10  | 13 |  520 |   110 |     0 |   0 |  4368 |  621 | 1660 | 2087 |  179 |
| mq11  | 14 |  450 |   381 |     0 |   0 |  5198 |  711 | 3560 |  927 |  189 |
| mq12  | 16 |  600 |  2271 |     0 |   0 |  8070 |  801 | 5645 | 1623 |  259 |
| mq13  | 18 | 1400 |  3032 |     0 |   0 | 12501 |  891 | 5645 | 5965 |  948 |

Most:

| After | Lv | Jobs | Kills | Found | Fun |   All | Food | Gear |  Left | Side |
|-------|----|------|-------|-------|-----|-------|------|------|-------|------|
| mq01  |  2 |    1 |    30 |    71 |  17 |   124 |   30 |   40 |    54 |   18 |
| mq02  |  4 |    7 |    42 |   178 |  10 |   361 |   89 |   40 |   232 |   51 |
| mq03  |  5 |   34 |   157 |     0 | 109 |   661 |  164 |  390 |   107 |   56 |
| mq04  |  5 |  103 |   144 |     0 |  72 |   980 |  244 |  390 |   347 |   56 |
| mq05  |  8 |  260 |   639 |   525 | 175 |  2580 |  334 |  750 |  1497 |   94 |
| mq06  | 10 |  480 |   329 |   588 | 273 |  4251 |  424 |  750 |  3077 |  148 |
| mq07  | 11 |  445 |   485 |     0 | 134 |  5314 |  514 |  750 |  4051 |  166 |
| mq08  | 13 |  620 |  1036 |     0 | 222 |  7192 |  604 | 3400 |  3188 |  179 |
| mq09  | 13 |  450 |   692 |     0 | 149 |  8484 |  694 | 3400 |  4390 |  179 |
| mq10  | 15 |  685 |   363 |   468 | 204 | 10204 |  784 | 5300 |  4120 |  244 |
| mq11  | 16 |  730 |   758 |   457 | 213 | 12361 |  874 | 7385 |  4102 |  259 |
| mq12  | 18 |  600 |  2394 |     0 | 231 | 15586 |  964 | 7385 |  7237 |  948 |
| mq13  | 19 | 1620 |  3492 |   948 | 240 | 21886 | 1054 | 7385 | 13447 | 1118 |
| after | 20 | 1350 |  4410 |     0 | 795 | 28441 | 1144 | 7385 | 19913 | 1118 |

The purse of the real runs, on taking on quests 2 to 13: $18, $76, $127, $212, $813, $1125, $1528, $2315, $3144, $3590, $4304, $6499.
From quest 5 on the model (what is left, and the gear) is within about 12% of
them. Before that it is up to a third off, on sums under $130.

## The ladder

In the order it is priced to be bought:

| Thing                         | Price | Shown after |
|-------------------------------|-------|-------------|
| A cup of your own             |    15 | mq01        |
| A bell for the mare           |    90 | mq01        |
| A marker for Dandy Jim        |    65 | mq03        |
| A bench on the rim            |   200 | mq02        |
| A name on your gun            |   390 | mq03        |
| A long coat, made to measure  |   470 | mq02        |
| A pup from the Lazy K         |   500 | mq04        |
| Your photograph, framed       |   160 | mq05        |
| The piano, mended             |   390 | mq05        |
| A pump and a stone trough     |   340 | mq06        |
| The town board                |   450 | mq06        |
| Room nine                     |   890 | mq08        |
| A brass bed and a trunk       |   470 | mq08        |
| A wall for your trophies      |  1300 | mq08        |
| A tune of your own            |   540 | mq07        |
| The town clock                |  1600 | mq07        |
| Major, the tall black         |  1850 | mq03        |
| A stake in the bank           |  6000 | mq08        |
| The whistle, cut to your tune |  2700 | mq12        |
| A sky full of fireworks       |  1500 | mq13        |

Between them stand the town's three saddles ($650, $2400, $5500), and beside
them the railway car in its five stages ($3025), which stays the late goal.

## One job short

"Jobs" is how many side jobs the next thing is away, at what a side job pays by
then. Below nought: it could be paid, but is not sold yet (the bell waits for
the mare).

Road:

| After | Left | Next     | Price | Jobs |
|-------|------|----------|-------|------|
| mq01  |    6 | bell     |    90 |  4.7 |
| mq02  |   36 | bell     |    90 |  1.1 |
| mq03  |   39 | marker   |    65 |  0.5 |
| mq04  |   79 | bench    |   200 |  2.2 |
| mq05  |  330 | gun      |   390 |  0.7 |
| mq06  |  296 | gun      |   390 |  0.7 |
| mq07  |  294 | longcoat |   470 |  1.4 |
| mq08  |  484 | pup      |   500 |  0.1 |
| mq09  |  316 | pup      |   500 |  1.0 |
| mq10  |  357 | tack_red |   650 |  1.6 |
| mq11  |  287 | piano    |   390 |  0.5 |
| mq12  |  253 | count    |   450 |  0.8 |
| mq13  |  945 | clock    |  1600 |  0.7 |

Bought: mq01 cup; mq03 bell; mq04 marker; mq05 bench; mq07 gun; mq08 longcoat; mq10 pup; mq11 tack_red, photo; mq12 piano, trough; mq13 count, room, bed, wall, tune.

Most:

| After | Left | Next      | Price | Jobs |
|-------|------|-----------|-------|------|
| mq01  |   39 | bell      |    90 |  2.8 |
| mq02  |  217 | bell      |    90 | -2.5 |
| mq03  |    2 | marker    |    65 |  1.1 |
| mq04  |  177 | bench     |   200 |  0.4 |
| mq05  |  267 | pup       |   500 |  2.5 |
| mq06  |  147 | trough    |   340 |  1.3 |
| mq07  |  331 | tune      |   540 |  1.3 |
| mq08  |  618 | room      |   890 |  1.5 |
| mq09  |  670 | room      |   890 |  1.2 |
| mq10  |  940 | wall      |  1300 |  1.5 |
| mq11  |  922 | wall      |  1300 |  1.5 |
| mq12  |  617 | horse     |  1850 |  1.3 |
| mq13  | 4977 | stake     |  6000 |  0.9 |
| after |  343 | fireworks |  1500 |  1.0 |

Bought: mq01 cup; mq03 bell; mq04 marker; mq05 bench, gun, longcoat; mq06 pup, tack_red, photo, piano; mq07 trough, count; mq10 room, bed; mq12 wall, tune, clock; mq13 horse; after stake, tack_line, whistle.

Not counted: the car, the debts at the bank ($4300) and the survey sheets
($750). Whoever buys those too is further off.

## The rules

- None of it is a gun, armour or a number in a fight, and no quest asks for it.
- The gun's name is a plate: Fitch moves it to another gun for nothing.
- The long coat goes over whatever is worn. What is worn still counts.
- Old saves keep their money and find the shelves full.
