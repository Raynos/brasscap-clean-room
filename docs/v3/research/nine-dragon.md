# Nine Dragon, read for Brasscap V3

22 December 2026. Read only; nothing in that room was changed or run. "ND" is `nine-dragon-clean-room`. Paths
are in ND unless they say Brasscap.

**[seen]**: I opened it myself. **[claim]**: an ND document or commit message says so. **[judged]**: my opinion.

## The short version

ND has striking single pictures and faces, strong working methods, and no finished zone. For most of a day its
progress was measured on test pages. Then Jake played it, and ND's plan was rewritten around one rule: only what
is live, and played by someone other than its maker, counts. Brasscap already has the zone ND is now rushing to
build. Copy ND's methods and a few small pieces of code. Do not copy its scale.

## 0. Two warnings about sources

**The plan I was sent to read has been replaced.** The Both Hands mega plan is the newest in the local folder
(`df2578ee`, 12:55). The server's `main` is 377 commits further on (`d96a0a7`, 16:30). It holds
`docs/plans/NINE-DRAGON-CITY-SAGA/2026-12-22-opus-open-zone-PLAN.md` (`6036f21`, 15:46; updated `8c3942b`,
16:17), whose log reads: "Written after the owner played the game and found no zone in it." I read it in a
scratch clone.

**The Driftwood study is out of date.** It was made at `02565040` and says "Planning only. Nothing here is
built". The faces, light, films, sword clips and missions all came later. The game it describes, Dead Drop, was
deleted from `main` (`16e66d8`) and lives on the tag `dead-drop`. Its notes on cutscene machinery and the polish
list still hold.

## 1. What it is trying, and how far it got

What no other room attempts: a 500 m tall city of 24 districts, with buildings that must stand up by calculation
and one that falls with the hero in it; film-still realism; named faces built from paintings; one story of 20
missions where bosses teach moves that answer the blows of the rival, Zhen.

| Part                        | State at 16:18, 22 December        |
|-----------------------------|------------------------------------|
| Districts open              | 0 of 24; six being built [claim]   |
| Free street                 | 1 live, two camps, elites [claim]  |
| Newcomer's time until dull  | 118 s; goal ten minutes [claim]    |
| Missions                    | 1-4 live, 5 on main, of 20 [claim] |
| Side stories                | 30 as data, none in game [claim]   |
| Shops; small games          | 1; 24 on test pages only [claim]   |
| Faces                       | Head files on disk, pictures [seen]|
| Light, haze, surfaces       | In pictures of test streets [seen] |
| Falling building            | Rough film of a page [seen]        |
| Whole city, stands by sums  | Failed its tests all day [claim]   |
| Whole-city pictures         | Offline ray tracer, not game [seen]|

**Shown in running code, by film, picture or test:** the light, the haze, shared draws, faces up close, measured
sword clips, the steady camera, one dressed night market. **Only planned or unproven:** the open city, its
districts, the running times, most of the 20 missions, the frame rate on an ordinary laptop, and anything at all
on a real phone.

### The pictures, against a shipped PS5 game [judged]

| Picture                                   | Mark | Why               |
|-------------------------------------------|-----:|-------------------|
| `docs/look/after/head-ren-tao.jpg`        |    8 | Near PS5 up close |
| `docs/look/after/head-zhen.jpg`           |    7 | Wig-like hair     |
| `docs/look/after/street-beside-02b.jpg`   |  6.5 | Mood; dark dolls  |
| Film `m1-the-wreck.mp4`                   |  6.5 | Best real play    |
| `.../parts-five-rooms-and-corner.jpg`     |    6 | Convincing rooms  |
| `docs/look/after/sunny-beside-c.jpg`      |  5.5 | Plastic people    |
| Server `pages/one/first/`, city still     |  5.5 | Queue of clones   |
| Same folder, m2 and m3                    |    5 | Hero lost in dark |
| Film `k8-the-falling-stair.mp4`           |    4 | One frame in wall |
| Same folder, m1 and m6                    |    4 | Bucket; flat wall |
| Same folder, m4 and m5                    |    3 | Mannequins, void  |

The two "beside" streets sit next to their paintings on one sheet: the layout matches almost object by object,
the materials and people do not. **The gap between ND's best still and its worst mission still is five marks.**
For comparison, Brasscap's `docs/media/golden/main-street-d.jpg` and `saloon-d.jpg` have a clear style and
strong colour, but bare ground, blank side walls, stretched cliff blocks and tiny stiff people: about 5.5.

## 2. What went wrong

| City                     | Commits | Verdict                  |
|--------------------------|--------:|--------------------------|
| Nine slabs round a hole  |      80 | "a really bad idea"      |
| Generated maze           |     168 | "chaotic mess"           |
| Sunny city               |     361 | "back to square one"     |
| Stack city (Dead Drop)   |     556 | "makes no sense"         |
| Both Hands, on 22 Dec    |  ~1,330 | no zone (plan's words)   |

The first four, with Jake's words, are from `project/AUDIT-2026-12-21-SESSIONS.md`. I counted the fifth: 1,065
commits that day up to `df2578ee`, plus 269 to `6036f21`. That is all work, not only the city.

**Causes the audit and city notes name [claim]:**
- A generator made the shape and checkers approved it. 8,454 sampled drops had no fault and 2,997 tests passed
  on a city Jake threw away.
- Jake was asked to look late, after hundreds of commits.
- A short steer was over-applied: "Basically the prompt to get more sunlight broke the design of the zone".
- Pockets worked ("each of the little district pockets are cool"). The view across the whole did not.

**What changed after the fourth:** start from the ground; one link and one question per look; "Silence, green
tests and scores are never a yes"; a check counts only after it has failed something known to be broken; target
pictures; the maker never passes their own work.

**What changed after the fifth:** those rules still produced test pages. The new plan's fourth risk says so:
"Things that exist only on test pages. That is how it got here." Now a row is Done only when it is live, someone
other than its builder played it on the public game, and a picture shows it. No test run over two minutes.
Someone plays each day's build as a newcomer and writes down when it gets dull, and "That line decides what is
built next."

## 3. The methods

**Target pictures and blind judges. The best method here. Transfers whole.** Each approved painting gets a fixed
camera, five named things it must show, and a promised score (`tools/look/judge/pictures.json`). Fresh Codex
judges mark each thing 0 to 4 without knowing which picture is which. A frame of the rejected city is hidden in
the set, and a judge who scores it above 5 of 20 is thrown out (`ask.mjs`, 93 lines; `prefer.mjs`, 70, for
pairs). Brightness limits are measured from the paintings (`bands.mjs`). The old game scored 15% (`e84b0d32`);
the deep street reached 11 to 13 of 20 [claim]. Cost: 523 lines and a few model calls a round. Limit: judges
vary by one or two marks; one 13 became 11 with five judges. Always put old and new on the same sheet.

**Faces. The biggest visible jump. The process transfers, the skin does not.** A flat-lit painted sheet (front,
three-quarter, side) drives a public-domain base head in Blender until 12 measured distances agree within 3%;
the paint is projected on; hair is cards and strands; three sizes are packed (`tools/faces/`, about 5,200 lines
with its data; `src/faces/`, 1,359; `docs/research/v2-for-real/plan/faces.md`). Ren Tao was committed at 05:25
(`c6dc938e`), three street heads at 08:34 (`db018be7`). 2.4 to 4.0 MB each on disk. Judges gave the new head 9,
9 and 10 of 10 for "a person", the old one 0 of 9 [claim]. Hair failed most. Brasscap's style is "faceted but
rich" (its `docs/LOOK.md`), so realistic pores would clash. Take the sheet, the landmark check, the size switch
and the judging, and use them to drive `src/chars/face.ts` and `head.ts`.

**Animation measured at the hit. Transfers, retargeted to guns.** ND found its blade missed the target by 1.3 to
1.9 m at the moment of the hit. New clips bring it to 0.13-0.17 m (`cddd956d`). A ruler checks every clip: blade
fastest at the hit or just after, front foot planted, feet not flying (`tests/hero/clip-check.ts`, 100;
`src/hero/anim/{blows,clips,flow}.ts`). The old bad clips stay in the test as what it must catch. Weight then
came from the chest going past the knee, hips sinking after the blow and a late rise (`b42da2a8`), not from
effects. For Brasscap: muzzle on target at the shot, recoil through the hips, planted feet, no pop between
clips. Study: `docs/research/v2-for-real/combat-and-animation.md`.

**Combat proven by bots. Transfers.** Bosses teach a move by using it on you, then the next obstacle needs it
(`project/LESSONS.md`, `src/moves/`). `tests/moves/needs.test.ts` plays each lesson with six bot players: the
one using the move must win, and the others lose or need at least twice as long. Bosses are tuned with thirty
runs each of new and clumsy players (`e3bb836`). A hint appears only when needed, once (`src/play/hints.ts`,
72). Small samples misled ND: some checks passed or failed by luck at 20 and 6 fights, so they were raised to 60
and 24 (`cddd956d`).

**Cameras with weight. Transfers; it aims at Brasscap's first gap.** Every camera obeys one rule of limited
acceleration, and walls are cut away while it moves in, not jumped past (`src/actors/steady.ts`, 148;
`3e343c6a`, `0b146745`). Fight framing tries several shots and takes one that shows the foe with least turning,
with separate sets for tall and wide screens (`src/combat/framing.ts`, 279). A talk test checks in ten tight
places, on three screen sizes, that the speaker's whole face is visible (`tests/steady/faces.test.ts`). Not
perfect: a K8 film frame is in a wall [seen].

**Cutscenes. The rules transfer more than the code.** Twelve in all, under five minutes together, only for
action, reveals and the world. Paper first, then silent grey blocks that a stranger must be able to follow, then
finish. One repair; a second failure deletes the scene. Start and end in live play. Tests hold length, words and
shots (`523e280b`). Talk is not a cutscene: tapped text, 6 to 12 words a line, with voice. Files: `src/scene/`
(2,105), `src/film/` (1,700), `src/talk/` (1,254). I found no recorded approval by Jake of a finished scene.

**Light. Partly transfers.** Two baked light grids follow the camera, the 128 nearest lamps are plain data with
no extra draws, and haze runs at quarter size (`src/look/light/`, 1,705, TSL; `52e6f7d5`). A walk test catches
leaping light: 18 of 255 at most now, 142 with the fault put back [claim]. Desert daylight does not need the
grids. Mother Lode, the Hollow and town at night might. The idea of a few set hours (`hours.ts`) answers
Brasscap's "one hour, one weather" at far less cost.

**Street building. The order transfers.** Plain plan, plain look, one thing to steer by, 15 to 20 hand-placed
groups, light the middle, add people, then test the free way
(`docs/research/v2-for-real/plan/dress-a-street.md`, server copy only). 24 scanned public-domain surfaces beat
the old ones with all three judges in 43 of 48 pairs (`31ecc06d`), at 67 MB of graphics memory (`95ae9135`). The night market's
commits run from 11:29 to 12:12 (`686ecbd3`, `7fb1ec95`). People and steam did most for the deep street's score
[claim].

**Story. The pitch and the tone rules transfer.** A one-page pitch with a line anybody can repeat ("Zhen beats
everyone with one hand behind her back. Make her use both."), then a bible, outside model reviews (8.4, then
8.8) and ten ordered fixes (`story-v2/STORY-FIXES.md`). One strong rule: no two districts may match on more than
two lines of an eight-line card (`plan/zone.md` 3.3). Cost: about 205,000 words, nearly all of it unplayed.

**Sound.** Voices and music come from local models, and Whisper reads lines back to catch wrong words
(`project/TOOLS.md`) [claim]. Brasscap has no recorded voice. I did not check the licences.

## 4. What to port, best first

| # | Piece                         | Lines | Needs             | Size |
|--:|-------------------------------|------:|-------------------|:----:|
| 1 | `src/draw/shared.ts`          |   113 | three only        |  S   |
| 2 | `src/actors/steady.ts`, tests |  ~480 | two small helpers |  S   |
| 3 | `tools/look/judge/`           |   523 | Codex, ImageMagick|  S   |
| 4 | Clip ruler, fight-watch       |  ~190 | hero skeleton     | S-M  |
| 5 | `src/play/hints.ts`           |    72 | `core/sheet`      |  S   |
| 6 | `src/combat/framing.ts`       |   279 | camera, foe, fight|  M   |
| 7 | Lesson bots                   |     - | Brasscap bots     |  M   |
| 8 | `hours.ts`, `haze.ts`         |  part | haze needs grids  |  M   |
| 9 | `src/scene/`                  | 2,105 | actors, voice     | M-L  |
|10 | `src/faces`, `tools/faces`    |~6,600 | Blender, Codex    |  L   |
|11 | Light grids, 128 lamps        | 1,705 | worker, TSL       |  L   |

**Why number 1 is first.** It packs different meshes of one material into one batched draw. ND measured 396
separate draws at 4.1 ms of processor time against 0.8 ms shared (`project/FRAME-TIMES.md`, busy Mac) [claim]. A
search of Brasscap's `src` finds no `BatchedMesh`, and its phone view sits at 296 to 314 draws, near its limit
(Brasscap `NEXT.md`). Both rooms use three `^0.187.0`. Traps: every mesh in a batch needs the same attributes,
indexed, on four-byte steps. It saves processor time, not graphics-chip time, so measure on a phone before
spending the saving.

**Merge, do not replace.** Brasscap already has `src/game/fightcam.ts`, and a side-on fight view and post
handling in `src/game/camera-logic.ts`. For 2 and 6 take the acceleration rule, the "try several shots and score
them" step and the tests.

## 5. Foolish not to copy, and what to avoid

**Copy**
1. Done means live, played by someone other than the maker, with a picture. A daily newcomer run records the
   second it gets dull.
2. Named things per target picture, blind judges, a planted bad frame. A check counts only after it has failed the known fault.
3. Shared draws, the steady camera rule, contact measured at the hit, lesson bots.
4. `docs/v2/POLISH.md` as numbers: 0 frames in a wall in ten minutes, foe and hero both visible 95% of a fight,
   no stop over 0.5 s, two attackers at most (one at levels 1 to 3), seven thumb buttons at most.
5. District cards, so no two places feel alike; few cutscenes, and a rule that deletes bad ones.

**Avoid**
1. Starting the zone again. ND's first four cities took 1,165 commits.
2. Breadth: 24 districts and about 1,000 rooms planned, none finished; and buildings proved by calculation.
3. Showcase pages. ND's best stills are not what its missions look like.
4. Judging by the best frame. Judge random frames, and count the worst.
5. Realistic skin on faceted bodies.
6. Process weight: some 15 helpers in one folder, long test queues, documents stale in a day.
7. Turning a short remark from Jake into a rule for the whole zone.

## 6. What it says a high score needs

The current plan does not claim 9 or 10. An earlier study calls the old bar of 9 for polish "a fine goal and a
useless gate" (`docs/research/v2-for-real/player-and-looks.md`). The new targets are 7.5 to 8.0, where the best
sibling has 6.67 to 7.58. The only full score I found for a V2 build of ND is 5.0, on the discarded sunny city.

**Convincing**
- "The worst thing on the screen sets it." The mission stills show why.
- Polish is not a last step. In ND's table (18 December) polish is the lowest mark in seven of eight sibling
  rooms, and later rounds did not cure it.
- Boredom measured in seconds, not features counted. Strangers and planted faults, because makers and tests both said yes to cities Jake rejected.

**Not convincing**
- Everything at once in 24 districts. It is Jake's decision for ND, but the room's own record shows pockets
  succeeding and breadth failing.
- Model judges as a stand-in for Jake. They are good for comparing two pictures and weak as an absolute mark.
- Speed. The deep street needs about 9.7 ms of an M5 Pro's graphics chip against a target of 4.9 [claim], and no
  phone was tested.

**So for Brasscap:** nothing in ND shows how to reach 9 or 10. It shows how to bring faces, light and one street
a long way in a day, and that this alone does not make a zone. My reading: finish fewer places until they hold
from random angles on a real phone, and let the newcomer clock choose the order.

## 7. What I did not check

- I ran no game, test, browser or phone, and heard no sound. "Live" comes from ND's plan, not the public page.
- Frame times, judge marks, face distances and bot results are ND's numbers.
- I read most of `src/` by file headers; only `shared.ts` whole. Code newer than 12:55 (`src/mmo`,
  `src/zone/open`) I know by name. I did not finish the mission scripts, older saga plans or `build.md`.
- I found no result for the blind sword comparison with the siblings (P2). Jake's words are as ND records them.
