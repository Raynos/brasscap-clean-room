# Tougher foes for better arms

Asked for on 26 December 2026: "when weapon upgraded, mobs have to be harder to
kill too". A foe's level is its band's and never moves, so every better gun
made the whole mesa softer: a common fight went from 4.3 s at level 14 to 2.5 s
at level 20.

`src/game/rules/toughness.ts` gives a foe more health, by the arms the drifter
carries. Nothing else changes: not its level, its blows, or what it pays.

- **What counts.** Tier, level and power of the best blade and the best gun,
  and each fit from Fitch's bench. The two count alike (their geometric mean).
  By the best alone, a new hammer blunted the old pistol.
- **How much.** The gain to the power of 0.8 for a common, 0.5 for a rare or an
  elite. A gun a fifth better, alone, is met with 8 in 100 more health: it is
  always worth having, and never makes a fight of nothing.
- **Bosses** keep the length they were given (`BOSS_LEVELS`): only a drifter
  better armed than the story has them is met by a tougher one, to twice.
  Whoever a boss calls in has its own health and no more.
- **The most** is 4 times a foe's own health, for the best arms there are among
  the least of the foes.
- **When.** At birth, and when arms change. Never once a fight has begun.
- From 1.6 times on the name over it reads "Hardened". A better arm than any
  before is told once in a toast.

| Level | Was, s (blade/gun) | Is, s     |
|------:|-------------------:|----------:|
|     6 |            2.6/3.2 |   2.8/3.4 |
|     8 |            3.1/2.9 |   3.6/3.3 |
|    12 |            3.7/3.7 |   4.3/4.2 |
|    16 |            3.7/4.3 |   4.3/5.0 |
|    18 |            3.1/3.6 |   4.2/4.9 |
|    20 |            2.5/2.2 |   4.3/3.9 |

From the model in `data/balance.test.ts` (`BALANCE=1` prints it), which has it
now. No limit in it was raised.
