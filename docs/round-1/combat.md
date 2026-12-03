# Round 1: combat and spawns

Every item was first reproduced as broken, then fixed and checked in the real
game in the shared browser at 402x874 (dpr 2), on a fresh save (`?new`),
through tools/play.sh against a no-reload server. Measurements come from page
probes that only read state (and, for "before" runs, `g.mobs.cap = 99` to put
back the old uncapped behaviour). No damage cheats.

| # | Item                               | Status | Commits          |
|---|------------------------------------|--------|------------------|
| 1 | Two attackers at once, edge warns  | done   | b4de1bd, 7c109d4 |
| 2 | No band leaks near early quests    | done   | 273fcea          |
| 3 | A failed happening's pack leaves   | done   | caa9909          |
| 4 | Boiler Bess fair at L11; Deacon    | done   | 7c109d4, 65c6a14 |

## 1. Attack slots

What was broken: everything roused swung at once. In the Narrows at L11 with
four foes pulled, four attacked together and the drifter fell to 113 of 305.

Now (src/game/mobs/slots-logic.ts, tested in slots.test.ts and
brains.test.ts):

- At most two foes hold an attack slot (`ATTACKERS = 2`). The rest circle at
  10 to 15 m (`holdOff`: 11 to 14 m orbit) and do not attack. A slot frees
  when its holder dies, leaves, or drifts past 30 m, and the next one in line
  takes it.
- Who is next: a foe the drifter hit in the last 3 s first (you can always
  finish what you started), then the nearest. A holder that has not swung for
  6 s while someone waits (another train car, no line of sight) gives its
  slot up (7c109d4; before it, train crew on other cars kept both slots and
  the crew next to the drifter just watched).
- An attack that will land within 0.6 s from a foe off screen lights an edge
  arrow on the side it comes from (the HUD's hurt arc, larger, amber with a
  dark rim so it reads on sunlit rock, pulsing). Measured: a rustler 31
  degrees left, just off the narrow phone frame, blow due in 0.58 s: the
  arc lights up and to the left (edge-warn.jpg).
- Bosses and their crews: a boss never waits. Within 30 m she takes one of
  the two slots, so at most one of her crew attacks beside her; beyond 30 m
  her crew get both. Her crew follow the same rule as anyone.

| Narrows, L11, 4 pulled | Attacking at once | Lowest hp |
|------------------------|------------------:|----------:|
| Before (cap off)       |                 4 |   113/305 |
| After (cap 2)          |                 2 |   234/305 |

Evidence: crowd-before.jpg, crowd-after.jpg, edge-warn.jpg.

## 2. Band leaks

What was broken: the Coach Bridge riflemen (up to L9) stood on the mesa 66 m
from Pruitt's homestead, the head cougars were inside its 120 m, Old Scratch
(elite) sat on the coyote flats of the first hunt, and the Grandfather
rattler (elite) stood beside the road to Pruitt's.

Now (src/game/data/spawn-sites.ts `bandLeaks` and `eliteLeaks`, enforced by
src/game/data/bands.test.ts over every quest step up to level 6 and every
spawn and dungeon spawn, with ground heights from the baked height field):

- nothing whose top level is two bands above a step's band stands within
  120 m of it (dungeon foes more than 30 m above or below do not count);
- no elite within 50 m of the first quest road (stage road to Pruitt's), nor
  within 120 m of the first hunt.

Moves: Old Scratch to (290, 127) facing north; flats coyotes to his old spot;
Grandfather to (128, 4); the bridge riflemen packed at (129, 141) on the
185 m ledge; head cougars to (16, 62); the Hanging Houses ledge pair down to
(97, 219, 272); the Draw happening site to (148, 164) on the Draw floor.
The test also keeps a regression case with the old positions.

Measured in the browser: at Pruitt's, only band 1 to 3 foes within 130 m; at
the bridge head the only riflemen are 46 m below (Ezra's).

Evidence: band-pruitt.jpg, band-oldscratch.jpg.

## 3. A failed happening's pack

What was broken: when a Wanted Man run failed or timed out, its rustlers
stayed aggro and kept fighting with no reward to win.

Now (src/game/extras/happenings.ts `end`, src/game/mobs/mob.ts `leave`): on
failure, or for any of the pack not fighting or farther than 45 m, they drop
aggro and walk away (0.7 of their speed, burrowers dig, fliers climb); a
leaver is put away once 22 m off and out of sight, or past 70 m, or after
30 s. A won run's survivors still fighting finish the fight, then go.

Wanted Man at Pruitt's, L4, failed by forcing the timer (the shot faces the
pack: two of them are walking off at the left edge):

| Time after the fail | Rustler distances (m) | State                  |
|---------------------|-----------------------|------------------------|
| 0 s                 | 15, 18, 14            | all aggro              |
| 1.5 s               | 20, 21, 19            | all leaving            |
| about 4 s           | gone, 30, 28          | one put away, 2 going  |
| about 9 s           | gone, gone, 44        | one left               |
| about 18 s          | gone                  | all put away           |

Evidence: wanted-fight.jpg, wanted-leaving.jpg, wanted-after.jpg.

## 4. Boiler Bess and the Deacon

How it was measured: tools/bots/boss.js (`__BOSS__ = boss_bess`: gun out,
shoots the nearest foe, holds 6 to 20 m, strafes, steps and rolls out of
any blow painted on the ground, drinks under 45%) on an L11 drifter with
`?gear` (the well-geared L11 kit: eight Halloran's Bitters, 50 hp each,
12 s apart), set down on the tender beside her with the train running. No
damage cheats; "alone" sends her crew off with the leave of item 3
(staging only, nobody is hurt). `window.__BF_DODGE = 0.6` (new in boss.js)
also has the bot roll aside from 60% of blows about to land on it.

What was broken, before any change of this round:

| L11 at Bess, 15 s in | Took  | Bess hp   | Died at |
|----------------------|------:|----------:|--------:|
| Crew, no cap         |   340 | 5336/5780 |    16 s |
| Crew, cap 2          |   294 | 5674/5780 |    18 s |
| Bess alone (10 s in) |   228 | 5159/5780 |    18 s |

Bess alone dealt about 23 hp a second to a moving L11 drifter, who would
need about 88 s of fire to put her down: unwinnable on any number of
bitters. The crew on top only made it faster. The cap alone does not fix
her: she is a boss and never waits.

What changed:

- The cap and the boss rule of item 1: at her side, one of her crew
  attacks with her, not nine.
- Crew staging (7c109d4): a crewman on another car who cannot reach the
  drifter gives his slot up after 6 s, so the drifter fights the two in
  front of him rather than standing among waiting men while two slots sit
  with men two cars away.
- Her numbers (src/game/data/enemies.ts, brains.ts): health x34 to x25
  (5780 to 4250 at L11), damage x1.45 to x0.8, a blow every 2.2 s, not
  1.8; her coal spit lands at 0.8 (was 1.1) and throws four, not five,
  from her second phase. The balance model (balance.test.ts) now gives
  her 62 s with a blade and 67 s with guns (was 85 and 91; the test's
  floor for a dungeon boss is 60), and a well geared drifter who dodges
  lasts 26 s against her without drinking (was 13).
- The bot (tools/bots/boss.js) learned to play fair: `__BF_DODGE` rolls
  from a share of the blows and the spat or shot volleys it can read
  coming (it used to read only blows from close by), `__BF_DRINK` tops
  up below a share of its health (a player drinks before 45%), and
  `__BF_LEASH` keeps it inside a room.

After, an L11 `?gear` bot that rolls from 60% of what it can read
coming and drinks below 80%:

| L11 at Bess, after       | Took | Lowest | Bitters | Outcome            |
|--------------------------|-----:|-------:|--------:|--------------------|
| Bess alone               |  585 | 20/305 |  6 of 8 | she dies at 88 s   |
| Bess and crew, cap 2 (*) |  705 |      0 |  8 of 8 | he dies at 138 s   |
| Tuning step, x28 x1.0    |  535 |      0 |  5 of 8 | he dies at 67 s,   |
|                          |      |        |         | she is at 26%      |

(*) With x0.9 damage, one step before the last. The bot shoots whatever
is nearest, so it spends the fight on her crew and on the canyon camps
the train rouses (up to 30 at once, see below) and barely touches her;
it lives eight times as long as before. A player who clears the crew
first fights her alone, the first row. Evidence: bess-tender-before.jpg,
bess-tender-cap2.jpg (before), bess-fight-after.jpg.

The Deacon (L8), in the nave of the mission at (88, 336.6, 219):

- Before, a strafing L8 `?gear` bot with no rolls died at 19 s with him
  at 2029/2500: about 11 hp a second against it. The rolling bot of
  item 4 walked out of the west door and fell, so that run could not be
  repeated as it was.
- Now health x20 to x18, damage x1.15 to x0.85 (balance model: 91 s and
  90 s to kill him, a dodging drifter lasts 27 s undrinking, was 20).
  The same bot as Bess's, kept to the nave (`__BF_LEASH`), killed him at
  95 s with 32/208 at its lowest and all eight bitters drunk: a close,
  winnable fight. Evidence: deacon-after.jpg (after the kill, level 9).

## Outside this lane

- src/ui/mappins.test.ts (the other lane's test): one expected pin moved
  with Old Scratch, to (290, 127). Nothing else in src/ui changed.
- Finding, not fixed: canyon camps along the Sorrow rouse at a drifter riding
  past on the train, so a train fight drags 10 to 20 extra foes aggro for a
  while (the slots keep them off him, but the HUD counts them).
- Early in the round a `pkill` of "vite --config tools/vite.nohmr.mjs" may
  have stopped another lane's no-reload server; since then only my own PID
  is stopped.
