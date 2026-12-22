# What Driftwood's V3 teaches Brasscap's V3

Written 2026-12-22 for the V3 plan. The room read is
`/Users/raynos/projects/game-demos/driftwood-clean-room`; every path below is
in it unless it starts with "Brasscap". A "lane" is one agent in its own
worktree. **Seen** is what I read in code, git or pictures. **Claimed** is what
a Driftwood document says. **My reading** is inference.

## Short answer

- V3 took the score from 6.68 to 7.56 in about 11 h 40 min, 00:41 to 12:21 on
  22 December: 317 commits, 24 build lanes and 2 review lanes.
- New bodies and a better-looking world paid best. Story and distinct places
  gave most of the 9s.
- Polish is still the lowest group, 6.50: the phone crashed, foes stood inside
  the hero, and the camera lost the hero in boss fights.
- Its next round is projected to reach only 7.97 (`docs/BORROW-R3.md`).

## 1. What moved

Scores are the merged ones in `docs/REVIEW-R2.md` and `docs/REVIEW-R3.md`; I
recomputed the averages and they match. The cause is **my reading** of commits
against the reviewers' words. No review tested causes.

| Rows       | R2 | R3 | What most likely moved them                         |
|------------|---:|---:|-----------------------------------------------------|
| P7         |  4 |  7 | Whole-story bot and its fixes `68c39e91`            |
| G2         |  6 |  8 | New places dressed `52bc66b4`, near `e8bd6ba1`      |
| G5         |  7 |  9 | Palette per place `d976d64c`, shapes `2b1d8128`     |
| W2         |  7 |  9 | Dry Deep `2b1d8128`, grown islands `17fd0af5`       |
| W3         |  7 |  9 | New story `73d2e300`, all voiced `e0adc8ce`         |
| A6         |  7 |  9 | The cast `340f936e`, `3bf21913`, `25fd8897`         |
| W5         |  6 |  8 | Boss bodies `82d978a2`, Cindermaw `c135d271`        |
| W9, M12    |  6 |  8 | Storm, supper `31955f3e`; ambushes `d91764c7`       |
| M6         |  6 |  8 | First levels `483f80ac`, fairer fights              |
| M7         |  5 |  7 | Freeze, counters `47e98c90`, shoves `80de7d1c`      |
| A3, A5     |  6 |  8 | A clip per attack `82d978a2`, deaths `80de7d1c`     |
| G1         |  8 |  9 | Cast, cliffs `0767dd5d`, leaves `39758d24`          |
| G3         |  7 |  8 | Clean violet shade `f8d11359`                       |
| G4         |  6 |  7 | Lens `8d593144`, scene director `c7bb2a1a`          |
| W1, M10    |  7 |  8 | Storm opening; 505 voice lines, 13 tracks           |
| W4, A4     |  7 |  8 | Pirates `e3c7576c`, creatures `e58ad343`            |
| W12        |  8 |  9 | The sea that leaves, shown in scenes `297cf5f0`     |
| M2         |  6 |  7 | First level from the first fight `483f80ac`         |
| M8, A8     |  7 |  8 | Boat `7ab4e17a`, swim `44c566e2`, ray `388517c6`    |
| A1, P1     |  7 |  8 | The hero `05b3262e`, `253ea506`; old dolls gone     |
| A2, A7     |  6 |  7 | Planted feet; acting in scenes `6299e8cb`           |
| U1         |  8 |  9 | Mostly the better view behind it                    |
| U5, U7, U8 |  7 |  8 | Bar `122ab6ff`, chart `ea092ec3`, bag `27828dfd`    |
| P2, P3     |  6 |  7 | Review repairs `9404a33f`, `9cc7ef91`, `e8bd6ba1`   |
| P4         |  5 |  6 | Snags and docks `53428ad0`, boat                    |
| M1         |  8 |  7 | "A small cast of eight"; their chat repeats         |
| U2         |  8 |  7 | Old faceted loading art against the new look        |
| P5         |  6 |  4 | The crash on Jake's iPhone                          |

Sixteen rows did not move: G6, W6, W7, W8, W10, W11, M3, M4, M5, M9, M11, U3,
U6, U9, U10, U11. U4 and P6 were not scored either time.

### What the work bought

Each group is a sixth of the score, so a point on a G or P row is worth twice a
W or M row. Lane-hours are worktree lifetimes from the reflog, waiting included:
an upper bound, about 83 in all. Groups overlap, so read only the order.

| Work                         | Lane-h | Rows it led          | Overall |
|------------------------------|-------:|----------------------|--------:|
| World and look (7 lanes)     |   19.5 | G1-G5, W2, P1-P3     |   +0.31 |
| Bodies, clips, faces         |   14.3 | A1-A8                |   +0.23 |
| Story, voices, scenes, music |   10.8 | W1 W3 W9 W12 M10 M12 |   +0.13 |
| Playing the story to the end |    5.5 | P7                   |   +0.08 |
| Combat rules and feel        |    6.9 | M6, M7, W5           |   +0.08 |
| Quest screens, sides, map    |    6.6 | M2, U5, U7, U8       |   +0.06 |
| Smoothness and memory        |    5.3 | none; P5 fell        |   -0.06 |

- **Best buy:** bodies and world work paid the same per lane-hour, about 0.016.
  I rank bodies first: all eight A rows rose, and they also helped G1, W4, W5, P1
  and U8. The colour script was cheapest: one commit behind most of G5's +2.
- **Bought no points:** walk map and routes for W10; two UI lanes for U3 and U9;
  aiming and first person for M9; twenty new boxes for W8; events for W6.

### Why the stuck rows stuck

- **W10, 5; U9, 6.** The tracker's text flips once a second at the lookout in
  quest 2 and at the lighthouse, and the marker points through huts and a harbour
  wall. The room's own check said 0 of 61 markers missed
  (`docs/v3/handover/ground.md`). My reading: its follower was cleverer than the
  marker. The reviewer walked only at what the screen showed, and got nowhere.
- **Polish, 6.5; P5, 4.** P5 is the crash. The plan's pass mark for "hero and
  attacker both visible" was 95%. It measured 66.1% on V2, 66.5% later
  (`docs/v3/handover/screen.md`), and shipped. "Lens in a solid" went to 0, yet
  bosses, sails and posts still fill the view.
- **U, 7.3.** Quest, event, target, chat and reward lines stack in portrait, and
  an echo's title covers its own bar. The loading art was never redone.
- **W6, W8, M5.** Content was added, but not the shape asked for: no fight you
  choose, finds off the story's path, 5,700 coins left with nothing to buy.

## 2. How the build ran

**Seen**, from the reflog and commit times:

| Time          | What                                                    |
|---------------|---------------------------------------------------------|
| 00:41-00:42   | Plan committed; seven lanes start at once               |
| 01:48-04:04   | Story, deep, homes, foes and coast lanes join           |
| 02:22         | The new hero is the default, 100 minutes in             |
| 04:30-06:05   | Halfway review of `a4a1c147`                            |
| 06:06-06:34   | Four lanes start; two only mend what the review found   |
| 08:10-09:21   | Last creatures and last 17 people                       |
| 09:50-10:43   | Second review, then seven short repair lanes            |
| 12:21         | `27afe6dc` ships                                        |
| 14:07-15:16   | iPhone fixes, after Jake's report                       |

- The plan said "at most four at a time". Seven started; about ten ran at 11:00.
- **Cut:** a slice gate, the blind test of the hero (Jake picked instead), "no row
  below 8" and the first-phase iPhone test. The clock replaced the finish line.

**Collisions:**

- Two lanes rebuilt the Hand and the arch (`52bc66b4`, `9cc7ef91`).
- `2fb0b076`, made from a stale index, undid two other lanes' commits;
  `5651a27c` put them back. `d3517926` restores a fix lost in a merge.
- `52bc66b4` made every plain chest invisible until `776e01c9` at 11:43.

**Found too late:** the crash (after shipping); two story locks that survive
saving, found by an outside agent reading code (`docs/v3/REVIEW-CODEX.md`); a
bowl with no way out on foot; Cindermaw dying in 7.5 s. The boss camera was
flagged in all three reviews and never solved. The polish run's `finish` part
never ran, and I found no whole-story run on the shipped commit.

**What I would change:**

1. A real iPhone on the first day, then after every merge that adds bodies.
2. Fix marker, boss camera and HUD stacking first; a failed mark blocks a merge.
3. Two checks that copy the reviewer: walk only at the drawn marker; count boss
   frames where anything drawn hides the hero or attacker.
4. One hero, one boss and one place finished and judged by Jake first.
5. Four or five lanes. One lane owns `main` and merges; one owns the camera.
6. A code-reading reviewer and a full bot run at halfway, not only at the end.
7. Stop content at two thirds of the time. Here bodies ran to 09:21 of 12:21.

## 3. The iPhone crash

**Known.** Jake said V3 was "kind of crashing on my phone";
`docs/v3/handover/smooth.md` names an iPhone 13 that refreshed over and over.
**Suspected, not proven:** Safari closed the page for memory, then reloaded it
unchanged to die again. **No real iPhone has been measured or has run the fix.**

| Claimed, MB (`smooth.md`)            | Before |  Now | Lighter |
|--------------------------------------|-------:|-----:|--------:|
| Page while loading, Simulator        |    718 |  633 |       - |
| Page, at camp, Simulator             |    421 |  368 |     354 |
| Graphics, at camp, Simulator         |   1030 |  981 |     845 |
| Triangles drawn at camp              |   731k | 683k |    452k |
| All held after a lap, desktop Chrome |    646 |  588 |       - |

- The Simulator holds about 535 MB of the graphics itself, and has no memory limit.
- Graphics memory followed triangles drawn, about 490 bytes each. Pixels, bloom
  and shadows made little difference.
- KTX2 character pictures crashed WebKit's graphics process, so were dropped.
- Fixes: no reload ring (`19a002a7`, `src/front/again.ts`); land welded and
  packed (`fce155e2`, `src/render/slim.ts`); far land with fewer corners
  (`f133bf7a`, `src/render/farLand.ts`); small phones start lighter (`2b9d9370`).

**For Brasscap.** Its phone page showed about 570 MB to 1.01 GB of JS heap
(Brasscap `docs/REVIEW-R2.md`, P6). Driftwood's heap and arrays were 388 MB in a
build near the crashing one. The methods may differ: Driftwood collected garbage
first; Brasscap's review does not say. Even so, treat it as the top risk.

- It draws fewer triangles (317k to 461k): 155 to 226 MB at Driftwood's WebGL
  rate; WebGPU is unmeasured. So its problem is probably what the page keeps, not
  what it draws. Find the holders first; I did not.
- I found no handler for a lost graphics device in Brasscap `src/`.
- Gate I propose (my guess at numbers), before bodies or places are added: under
  400 MB held after a lap, no growth by lap three, 30 minutes on Jake's phone.

## 4. What to carry over, best first (files **seen**, changes **my reading**)

1. **Character kit**, 110 KB: `tools/blender/chars/{rig,mesh,pose,paint,
   charbuild,glbchar,simplify,peek,wardrobe}.py`. Python with numpy and PIL, plus
   Blender for the shade bake. Change: bodies, dusters, hats, hard facets.
2. **Creature kit**, 39 KB: `tools/blender/foes/{sdf,kit,cook,anim,read}.py`.
   Horse, wyrm and Queen need their own files. `read.py` tests wind-up shapes.
3. **Animator and feet**, 45 KB: `src/render/chars/{animator,feet,clips,
   springs}.ts`. Plain three.js maths. Change: states and gun holds.
4. **Smoothness and memory**, 925 lines: `tools/smooth/`, `src/front/again.ts`.
   The ledger `early.js` wraps WebGL calls; rewrite it for GPUDevice.
5. **Polish run**, 1,265 lines: `tools/polish/`. Needs a fixed clock, our hooks
   and the two checks from section 2.
6. **Scene director**, 23 KB: `src/game/shots/{director,frame,data,score}.ts`.
   Needs only Vector3. Rewrite `stage.ts` (9 KB) for our hero, world and train.
7. **Fair bot**, 459 lines: `src/sim/combat/fairbot.ts`, with `tools/bots/`. Copy
   the rule, not the file: it plays the game's own body and has no own numbers.
8. **Walk map**, 533 + 974 lines: `src/world/walkmap.ts`, `ways.ts`. Swap sea
   layers for mesa, mine and roof. Do not copy the tracker: it flips.
9. **Voice**, 362 lines: `tools/story/`, `tools/voice/`. Needs a new script and
   cast, the local speech model, Whisper and ffmpeg.
10. **Music**, 236 lines: `tools/music/`. The licence asks for a screen credit.
11. **Notice queue**, 251 lines: `src/ui/notice-logic.ts`. Skip it: Brasscap has
    its own, `src/ui/messages-logic.ts`.

The one real rewrite is the skin: `src/render/chars/charMat.ts` (251 lines) is
GLSL and must become TSL. The face, drawn in the shader from 18 numbers, is the
part worth porting. Leave out the ink hull: Brasscap is not inked, and it is one
of three times each body is drawn. That matters more on WebGPU, where draw count
is the cost. Try vertex colour before painted atlases; it fits the faceted look
and should save the atlas, about 3 MB a person on the phone.

## 5. What one character really costs

**Seen**, from commit times: one agent's clock on a crowded Mac, without later
repairs. I did not look up tokens.

| What                               | Wall-clock        | Last commit         |
|------------------------------------|-------------------|---------------------|
| Hero, with the whole method        | 100 min           | `4f4c7e08`          |
| First two townsfolk                | about 45 min each | `340f936e`          |
| Next two, with the foe driver      | about 24 min each | `5a796fdf`          |
| 18 from the wardrobe               | about 5 min each  | `3bf21913`          |
| Last 17 people                     | about 2 min each  | `25fd8897`          |
| 5 human enemies, 2 of them bosses  | about 12 min each | `e3c7576c`          |
| First 5 creatures (3 bosses), kit  | about 20 min each | `82d978a2`          |
| Last 18 or so creatures            | about 5 min each  | `e58ad343`          |

- A boss is mostly its fight: three combat lanes took 6.9 lane-hours.
- Phone size of a body: about 5,000 to 10,000 triangles, 240 to 470 KB.
- For Brasscap I would guess twice this for the first hero, horse and boss.

## 6. From 7.5 to 9

**My eyes, against a shipped PS5 game.** I opened 24 stills and sheets, no video.

| Frames (`docs/media/`, `docs/v3/art/`)    | Verdict                          |
|-------------------------------------------|----------------------------------|
| `golden/lanternroot-d`, `castaway-camp-p` | Best places; little small detail |
| `cast/v3/game-nana`, `dorrit`             | Faces hold up near; best part    |
| `hero/v3/lab-vs-sheet`, `lab-head`        | Good; stiff, tubular limbs       |
| `hero/v3/game-run`, `feel/crab`           | Clear run and hit; little weight |
| `combat/rustjaw-p`, `old-hunger-d`        | Superb shapes, crossed by a post |
| `combat/captain-scuttle-p`                | A dotted roof fills a third      |
| `combat/admiral-maw-d`                    | A small man in a bare yard       |
| `combat/pearl-warden-d`, `-p`             | Fine boss; hidden on the phone   |
| `golden/port-barnacle-d`                  | Tidy toy town, repeated houses   |
| `second/38-warden-lost`                   | Not shippable: no hero at all    |

I would call the best places and faces an 8, ordinary play a 7 and boss frames
a 5 or 6. It looks like a very good stylised indie game, not yet a PS5 one.

**What the seven 9s share** (G1, G5, W2, W3, W12, A6, U1), in R3's words:

- One hand: "one confident ink-and-cel style holds" from storm to supper.
- Told apart at once: "every region reads at a glance"; people "you would know
  from a shadow".
- One idea most systems use: the sea that leaves, and the land under it.
- A story that pays off: "a turn, a confession, a villain with a reason and an
  ending that lands". Of what holds it back, "none of them is content".

**What a next room must do:**

1. Never crash on Jake's phone: "nothing else counts until it stays up".
2. A marker that is true from every spot, tested by walking only at it.
3. A camera built for each boss: hero and striking limb in 95% of wind-ups.
4. One voice on screen at a time, portrait first; redo the loading art last.
5. People who visibly work and move through the day, not posts and idles.
6. One fight you choose to enter, and one late thing worth all your money.
7. One signature the whole zone uses. For Brasscap: the train and the Queen.
8. Surfaces near paths finished at 2 m before any land is added.
9. One unbroken phone run to the end card, on the shipped commit.

**Arithmetic.** Driftwood's gain of 0.88 on Brasscap's 6.82 gives 7.70. An overall
9 needs nearly every row at 9; the best room has 7 of 54. I would plan V3 for 8
with no row below 7, hold 9 as the bar for the pillar, cast and bosses, and let
Jake decide whether that is enough.

## Not checked

I ran no game, browser, test or tool, and saw no motion and heard no sound. I did
not check token costs, the speech model's licence, where Brasscap's heap goes,
whether any fix works on an iPhone, or whether the documents' test and bot
results repeat. A one-point move between reviews may be a change of judge.
