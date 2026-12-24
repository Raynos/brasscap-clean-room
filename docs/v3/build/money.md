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
| mq09  | 12 |  450 |   624 |     0 |   0 |  3739 |  531 | 1860 | 1347 |  176 |
| mq10  | 13 |  520 |   110 |     0 |   0 |  4369 |  621 | 1860 | 1888 |  179 |
| mq11  | 14 |  450 |   381 |     0 |   0 |  5199 |  711 | 1860 | 2628 |  189 |
| mq12  | 16 |  600 |  2276 |     0 |   0 |  8075 |  801 | 3945 | 3329 |  260 |
| mq13  | 18 | 1400 |  3032 |     0 |   0 | 12507 |  891 | 3945 | 7671 |  948 |

Most:

| After | Lv | Jobs | Kills | Found | Fun |   All | Food | Gear |  Left | Side |
|-------|----|------|-------|-------|-----|-------|------|------|-------|------|
| mq01  |  2 |    1 |    30 |    71 |  17 |   124 |   30 |   40 |    54 |   18 |
| mq02  |  4 |    7 |    42 |   266 |  10 |   448 |  111 |   40 |   298 |   51 |
| mq03  |  5 |   34 |   157 |     0 | 109 |   749 |  186 |  390 |   173 |   56 |
| mq04  |  5 |  103 |   144 |     0 |  72 |  1068 |  266 |  390 |   412 |   56 |
| mq05  |  8 |  260 |   639 |   525 | 175 |  2668 |  356 |  750 |  1562 |   94 |
| mq06  | 10 |  480 |   329 |   588 | 273 |  4338 |  446 |  750 |  3142 |  148 |
| mq07  | 11 |  445 |   485 |     0 | 134 |  5402 |  536 |  750 |  4116 |  166 |
| mq08  | 13 |  620 |  1036 |   368 | 222 |  7648 |  626 | 3900 |  3122 |  179 |
| mq09  | 13 |  450 |   693 |     0 | 149 |  8940 |  716 | 3900 |  4325 |  179 |
| mq10  | 15 |  685 |   363 |   214 | 204 | 10406 |  806 | 6150 |  3451 |  244 |
| mq11  | 16 |  730 |   764 |   460 | 213 | 12572 |  896 | 8235 |  3442 |  260 |
| mq12  | 18 |  600 |  2399 |     0 | 231 | 15803 |  986 | 8235 |  6582 |  948 |
| mq13  | 19 | 1620 |  3494 |   948 | 240 | 22104 | 1076 | 8235 | 12794 | 1119 |
| after | 20 | 1350 |  4410 |     0 | 795 | 28660 | 1166 | 8235 | 19259 | 1119 |

The purse of the real runs, on taking on quests 2 to 13: $18, $76, $127, $212, $813, $1125, $1528, $2315, $3144, $3590, $4304, $6499.
From quest 5 on the model (what is left, and the gear) is within about 12% of
them. Before that it is up to a third off, on sums under $130.

## The ladder

In the order it is priced to be bought:

| Thing                         | Price | Shown after |
|-------------------------------|-------|-------------|
| A cup of your own             |    15 | mq01        |
| A bell for the mare           |    90 | mq01        |
| Your photograph, framed       |   130 | mq03        |
| A marker for Dandy Jim        |    65 | mq04        |
| A bench on the rim            |   200 | mq04        |
| A name on your gun            |   350 | mq03        |
| A long coat, made to measure  |   470 | mq02        |
| A pup from the Lazy K         |   480 | mq04        |
| The piano, mended             |   390 | mq05        |
| A pump and a stone trough     |   360 | mq06        |
| The town board                |   450 | mq06        |
| Room nine                     |   900 | mq07        |
| A brass bed and a trunk       |   520 | mq08        |
| A wall for your trophies      |  1050 | mq08        |
| A tune of your own            |   700 | mq13        |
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
| mq03  |   39 | photo    |   130 |  1.6 |
| mq04  |   14 | marker   |    65 |  0.9 |
| mq05  |  200 | gun      |   350 |  1.8 |
| mq06  |  166 | gun      |   350 |  1.5 |
| mq07  |  204 | longcoat |   470 |  2.1 |
| mq08  |  394 | pup      |   480 |  0.6 |
| mq09  |  247 | piano    |   390 |  0.8 |
| mq10  |   38 | count    |   450 |  2.3 |
| mq11  |  328 | room     |   900 |  3.0 |
| mq12  |  749 | room     |   900 |  0.6 |
| mq13  |  536 | tune     |   700 |  0.2 |

Bought: mq01 cup; mq03 bell; mq04 photo; mq05 marker, bench; mq07 gun; mq08 longcoat; mq09 pup, tack_red; mq10 piano, trough; mq11 count; mq13 room, bed, wall.

Most:

| After | Left | Next      | Price | Jobs |
|-------|------|-----------|-------|------|
| mq01  |   39 | bell      |    90 |  2.8 |
| mq02  |  283 | bell      |    90 | -3.8 |
| mq03  |   68 | photo     |   130 |  1.1 |
| mq04  |  112 | bench     |   200 |  1.6 |
| mq05  |  242 | pup       |   480 |  2.5 |
| mq06  |  302 | trough    |   360 |  0.4 |
| mq07  |  466 | room      |   900 |  2.6 |
| mq08  |  822 | room      |   900 |  0.4 |
| mq09  |  675 | room      |   900 |  1.3 |
| mq10  |  631 | wall      |  1050 |  1.7 |
| mq11  |  622 | wall      |  1050 |  1.6 |
| mq12  | 1112 | horse     |  1850 |  0.8 |
| mq13  | 4774 | stake     |  6000 |  1.1 |
| after |  139 | fireworks |  1500 |  1.2 |

Bought: mq01 cup; mq03 bell; mq04 photo, marker; mq05 bench, gun, longcoat; mq06 pup, tack_red, piano; mq07 trough, count; mq10 room, bed; mq12 wall, clock; mq13 tune, horse; after stake, tack_line, whistle.

Not counted: the car, the debts at the bank ($4300) and the survey sheets
($750). Whoever buys those too is further off.

## The rules

- None of it is a gun, armour or a number in a fight, and no quest asks for it.
- The gun's name is a plate: Fitch moves it to another gun for nothing.
- The long coat goes over whatever is worn. What is worn still counts.
- Old saves keep their money and find the shelves full.
- Fitch keeps the next one or two better guns "under the glass": too dear
  today, or a level or two away. Any of them can be saved for.
- Reed's bigger bags are on the list too. Each is fitted when it is paid for and
  sold once. Materials and goods that are only for selling take no slot.

## Left for the next version

- The gun's name on an upright phone: the fire button covers the middle of the
  plate on a long gun.
- The fireworks are pale against the afternoon sky.
- The trunk opens without a stall once the title has rehearsed the sheets, about
  4 s after the page opens. Whoever presses Continue sooner is not measured.
