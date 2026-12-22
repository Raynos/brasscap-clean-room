# Breaking the V3 master plan
Opus review, 22 December 2026. I read the plan, its eleven reports, R2's scores and weaknesses and the code they lean on,
and opened 18 pictures. I ran no browser, only the game's own level walk (`src/game/data/progress.ts`). "§" is a section of
the plan. I did not read `codex-plan-review.md`, which appeared while I worked.

**Verdict.** The research is honest and most numbers hold. The plan breaks in four places: the phone budget is spent twice,
the ship bar contradicts the forecast, look B rests on an unfair test, and the story has real holes.

## 1. Would sink the build
1. **Look B does not fit the phone, and no sum says so (§2, §4, §5.1, §5.6).** Ada's test head needs 37 MB of maps plus
   14 MB of hair (`face-test/README.md`). §5.1 bans KTX2, but the people report's budgets assume it. Uncompressed, three
   1024 maps are 16 MB a body, so one speaker and five bodies are about 130 MB. The savings with a number are signs (17)
   and perhaps half the shadow maps (32). From 231 MB that ends near 310, past the 300 MB kill line. *Fix:* one memory
   table in §5.1 with every new thing in it. No look is approved until it sums.
2. **The Main Street saving is spent twice (§5.1, §5.5, §5.11).** Cutting far dressing to 150,000 leaves about 271,000
   triangles. Packs ask 254,000 (`asset-packs.md`), rock 49,000, a speaker 30,000, new bodies about 25,000: roughly
   87,000 over. Nobody has shown the skyline survives the cut. *Fix:* one triangle table for Main Street and one for the
   Queen's train; shrink packs 5 and 6 until it fits.
3. **The one iPhone reading is from the old renderer (§5.1).** 671,000 triangles at 58 to 60 fps was on WebGL
   (`HOW-TO-GRAPHICS-BIBLE.md` line 142); the game now uses WebGPU. The same page forbids a ceiling above that reading,
   and ours is 1.075M. *Fix:* say so, and let phone session one set the ceiling.
4. **The memory comparison is not like for like (§3, §4).** 231 MB is the renderer's own count on a desktop. The 300 MB
   limit covers the whole graphics process, where shaders alone took about 150 MB (`graphics-now.md` §4). We may be over
   already. *Fix:* add "shader modules" and "graphics process, from crash logs" to §4. That report says to do it first.
5. **The ship bar cannot be met on the plan's own forecast (§1, §2, §6).** §1 expects an average of about 8, so some rows
   will be under it, yet we ship only when none is. Today 43 of 54 rows are below 8; Driftwood, the best room, has 21.
   "About 8" is a gain of 1.18. Driftwood's V3 gained 0.88, and the biggest gain in the reports, 1.16, began at 5.94.
   *Fix:* expect 7.5 to 7.8. Ship at no row below 7, no phone crash, and 9 on a named few (W3, W5, W12, A6, G1).
6. **Look A was never tested (§2, §5.6, §10).** The "faceted" Ada is the B head reduced by a tool, not a face designed in
   planes like `look-a-2-ada.jpg`. The Queen head that works is itself visibly faceted. "A is ready" is untrue: nothing is
   built in it. *Fix:* one designed A head and one B head at 30,000 triangles with real map sizes, each saying one line on
   the iPhone. Decide at the end of phase 1, not after five quests are built in B.
7. **Choosing B voids the pack list (§5.11).** `asset-packs.md` "assumes rich facets"; smooth surfaces "would need new
   budgets for all". It allows no pictures, and B needs normal and roughness maps for wood and rock. §2's "the difference
   is people" hides this. *Fix:* state B's cost for the whole world.
8. **Nobody owns polish (§7).** No lane has snags, garbage, memory or the §4 checks. A point on a P or G row is worth two
   on a W or M row. *Fix:* a standing "Solid" lane that can block any merge. Fold Town into Land until phase 3.

## 2. Story holes (checked in `quests.ts`, `layout.ts`, `rides.ts`, `train.ts`)
9. **Who blows the four notes at 9:40? (§5.3)** The story report has Sam sent below "the day somebody tried for the cab".
   That is quest 1. *Fix:* at the rim the train whistles plain. It is a better beat, and it plants the empty chain.
10. **Everyone runs from the Queen, then waits four levels (§5.2).** Quest 12 is level 16, quest 13 is level 20, and the
    plan cuts or moves two jobs that fill the gap (Deep Tonic, Section Crew). *Fix:* make quest 13 level 17, retune her,
    and start it as quest 12 ends. Old Thunder, the Judge and the Widowmaker become hunts for afterwards.
11. **The fight throws away cars full of rescued people (§5.10).** "A car torn away" and "one car lost" meet "every seat
    full". *Fix:* only the caboose and rear flatcar can go, seen empty first. They must leave the line too: it is a closed
    1,150 m loop, so the train meets a dropped car within 90 s. Bess's uncoupled cars have the same fault.
12. **"The train that never stops, stops" is spoiled (§5.2, §5.4).** It stands on the trestle one scene earlier
    (`queen.ts` line 220) and must stop at Underhalt to load people. *Fix:* "It has never once stopped at the Halt."
13. **The lift (§5.3).** The code does let you ride up without a key. The story never says why: the winding man works for
    Crowe, and Wicks's key is a secret until quest 6. Worse, the lift foot is 21 m from the Halt's hitching post, and
    places are found at 22 m, so a level 1 player can fast-travel back down and skip quest 6. *Fix:* Sato pays for one
    night haul, Crowe locks the house next morning, and the post stays hidden until quest 6. Rewrite Sato's greeting there.
14. **The bell does two things (§5.4, §5.10).** Protected scene 5 has it swing to a stop once he is beaten; §5.10 drops it
    through the floor in mid-fight. No crypt lies under the nave: the code's crypt is at the butte's foot, about 85 m down.
    *Fix:* it falls into the Cistern, which exists under the cloister; scene 5 becomes the silence after.
15. **The ledger if the name is skipped (§5.2).** "Sold by: Drifter" reads, but does not hurt. Old saves have no name, Amos
    or Sam, so "saves survive" is half true. *Fix:* the book opens with a name already written, which you may change, never
    blank. Continue on an old save asks for a name and shows a one-page recap.
16. **The confession has no set-up (§5.2).** The plan never tells the player about the coin before quest 12. "Called the
    toss wrong" sounds like bad luck; the report means you lied about how it landed. *Fix:* mention the toss over Amos's
    coffee, tell Wen the truth in quest 10 (the report has this), then Sam in 12.
17. **One signal, two jobs (§5.2, §5.10).** If the four notes call the Queen, Sam's whistle calls her to the people. A knock
    has no long or short either. *Fix:* she feels only struck iron, and the knock is a pattern of gaps.
18. **Daylight at dusk (§5.2, §5.5).** Dusk falls "after quest 5"; quest 6 is "ride down into daylight". *Fix:* dusk after
    quest 8, or cut the two extra hours now, since each needs its own baked light.
19. **Smaller.** Jubal says Crowe has "four hundred men", so 61 names is not "everyone the mine ever bought". Two people
    are called Amos (Clay, Judge Whitcomb). Crowe's reason, 19 days buried and uncounted, is missing from §5.2.

## 3. Order and gates
20. **Cutting four quests breaks the levels (§5.2).** The Hollis Place stays but requires Root Cellar. I ran the walk with
    the four gone and Hollis freed. Of the two test players who do half the side work, one arrives short at quests 3, 4, 5,
    7, 8, 9 and 13, the other just short at 13. Today neither is. *Fix:* phase 1 adds "`pacing.test.ts` green again".
21. **Things needed before they exist (§5.4, §6).** Phase 0's grey scenes need the scene and camera directors of phase 1.
    Phase 1's gate includes the Queen's 10% and 6 s, which need her phase 3 rebuild. Phase 2 has voices, but no phase
    writes a script. *Fix:* a throwaway camera in phase 0; a "due in phase" column in §4; lock quests 1 to 5 in phase 1.
22. **Packs have no phase (§5.11).** Their steps 0 to 3 look like phases and are not. *Fix:* call them A to D; put A, and
    the slice's share of B, in phase 2.
23. **"Stop content at two thirds" cannot happen (§6).** Phase 4 starts only when phase 3 has finished all content. *Fix:*
    set the cut list at the halfway review.
24. **Day one breaks rule one (§12).** The painted blocks come off before the three.js upgrade that "must come before the
    look work", and the test calls the bare wall "airbrushed". *Fix:* upgrade first; ship blocks-off with the carving.
25. **A dull game passes these gates (§6).** Phase 2 asks judges to prefer V3 to a 6.82 game; phase 3 asks only that the
    story can be finished. *Fix:* phase 2 adds an outside 8 on every row it shows, and one named new player reaching the
    ledger unaided. Phase 3 adds boss times, the "second it got dull" log and a phone check halfway.

## 4. Claims that are wrong or stretched
| §    | The plan says            | The source says                     |
|------|--------------------------|-------------------------------------|
| 1    | Rock works in the game   | "Visual prototype": no collision,   |
|      |                          | floating plants; 23.9 MB zone-wide, |
|      |                          | from 11.9                           |
| 1    | "Believable" Ada, 15 min | "Neither is ready to ship"; paler,  |
|      |                          | broader jaw; steps add to 17.5 min  |
| 1    | Queen 67,824 triangles   | 135,648 when the shadow redraws     |
| 1    | Gun draw still running   | Hand keys done, and good; only the  |
|      |                          | video is still running              |
| 1    | "Half" of the score loss | No source                           |
| 3    | Cratefall, Mossgate fell | 0.12, 0.13; §9 calls that noise     |
| 4    | Longest boss wait 28.5 s | Up to 56 s, for the trestle         |
| 4    | Mare steals talk 25%     | 62% with her within 1.5 m           |
| 4    | All checks red today     | 231 to 230 MB is no test; 232 MB in |
|      |                          | town already passes 250             |
| 5.1  | Garbage "is why" 1 GB    | "Most likely"                       |
| 5.1  | Grass: graphics memory   | The 21 MB was counted in page memory|
| 5.6  | Townsfolk in 2 to 5 min  | Cartoon faces; ours "will not fall  |
|      |                          | that far"                           |
| 5.11 | 91 props "into the game" | 22 were only on a look page         |
| 2, 6 | "Jake's iPhone"          | A 17 Pro was measured, a 13 crashed |

These hold: 36 of 67 steps, 181 seconds, 41.8 m, 6,342 models, the 13-fix tally, every R2 score, dead-eye, the storm bed.

**The draw is mostly unseen (§5.7).** Drawing a gun switches to first person (`combat.ts` line 1). *Fix:* build the
first-person draw first; the body's draw is for duels, scenes and foes. **Seven buttons leave out jump (§5.9):** the audit's
gun list is fire, aim, dodge, two skills, tonic, wheel, and the roofs need a jump. *Fix:* dodge becomes jump at a gap.

## 5. Rows with no work behind them (§9 against §5)
| Row        | What is missing                                          |
|------------|----------------------------------------------------------|
| U6, U7     | Nothing on either map; U7 is capped at 8                 |
| U5, U10    | No effects row, no Talk window, no compare screen        |
| W4, A4     | Coyotes, wyrms, bats, crawlers. R2: rares only recolour  |
| M2         | No work, and the four cuts make it worse                 |
| M4         | Five more card numbers do nothing (bleed, stun, pierce,  |
|            | armour break, poise break)                               |
| M1         | No other riders; BORROW-R2 item 5 asks for two           |
| M5, W6, W7 | One line each; "draughts by mirror" is never explained   |
| A6, U1     | Of the 17 only Ada is painted, and neither Sam nor Amos; |
|            | U1 rests on three drifters, second on the cut list       |

The Bodies lane holds about 25 faces, the crowd, the mare and the Queen. *Fix:* split it into people and beasts.

## 6. For Jake, reading fast
- Give Jake §1, §2, §6, §10 and §12 as two pages; move the rest to a builders' file. Put row names beside §9's codes.
- §2 says "the first option in each", but items 4 to 6 have no options. Say who Astra is at first use.
- §7 "limit was at 5%": left or used? Name "a stranger" and "someone who has listened". Cut "print page" and "stream".
- §6 gives no size. Driftwood used about 83 lane-hours; at five lanes that alone is about 17 hours.

## 7. The three changes worth most
1. **One phone budget, proved first, then the look** (items 1 to 7). It guards P5, P6 and every G row.
2. **Repair the story on paper before the grey test** (items 9 to 18). W3, W12 and M12 depend on it.
3. **A Solid lane from first day to last** (item 8). P is our lowest group, and its rows count double.
