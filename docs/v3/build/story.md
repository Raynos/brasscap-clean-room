# Story

DRAFT: quests 12 (from Crowe) and 13 and the unbroken run are not
measured yet.

## What works

- Thirteen main quests, numbered, timed and paid, with their scenes, saves
  and spoken lines.
- Whoever is led (Amos, Walt, June) is brought along however far off the
  drifter is: after a reload, a gallop ahead, a trip by the map or a death.
- When the Deacon falls his flock break off and run. His page used to wait
  52 s for them; it now begins about 2 s after he falls.
- A scene that cannot begin says why on the card: "Not with them at your
  back." or "Get down first."
- A bot (`tools/bots/player.sh`) plays with ordinary controls and no debug
  moves, reads the card, buys its own tonic and logs every stall.

## What was measured

The bot, on desktop, one quest at a time on several builds, not in one run:

| Quest | Level | Money | Time |
|---|---:|---:|---:|
| 1 | 1 | $5 | 176 s |
| 2 | 2 | $18 | 553 s |
| 3 | 4 | $76 | 323 s |
| 4 | 6 | $127 | 304 s |
| 5 | 6 | $212 | Deacon 393 s |
| 6 | 10 | $813 | |
| 7 | 11 | $1,125 | |
| 8 | 13 | $1,528 | |
| 9 | 14 | $2,315 | |
| 10 | 15 | $3,144 | 284 s |
| 11 | 16 | $3,590 | last part 820 s |
| 12 | 18 | $4,304 | steps 0 to 6: 984 s |

Level and money are at the start of the quest.

By the pacing table (`PACING=1`, `pacing.test.ts`), a player who does only
the main quest and only the kills it asks for comes to quest 11 at 13.7
(it wants 15) and to quest 12 at 14.8 (it wants 16). The bot comes to them
at 16 and 18. What it has over comes from fights on the way, not from what
the quests pay, so the quests' pay should not be cut for it.

## What is still wrong

- The recap and name pages wait for quiet and do not say so.
- No real phone has played it. "Phone" here is always simulated.
- I have not listened to the voices.

## Next

1. Quest 12 from Crowe, then quest 13.
2. All thirteen from an empty save in one run, desktop, then simulated phone.
3. Level and money, once all thirteen are measured.
