# Cratefall and Mossgate: what their V3s teach Brasscap

Research for the Brasscap V3 plan, 2026-12-22. Read only: I ran nothing.

- **CF** is `showcase-zone-clean-room` (Cratefall), **MG** is
  `mossgate-clean-room`, **BC** is this repo.
- "Seen": in code, git or a picture. "Claimed": a document says so.
- It builds on Driftwood's two studies in `docs/v3/research/`.

## 1. Why a V3 did not raise the score

Both rooms spent their big round on pictures, and G did not move by a
hundredth in either. The faults that held the score were in fights,
routes, guidance and motion, and those got little or no work.

| Review |    G |    W |    M |    A |    U |    P |  All |
|--------|-----:|-----:|-----:|-----:|-----:|-----:|-----:|
| CF R2  | 7.17 | 7.58 | 7.50 | 6.88 | 7.40 | 6.33 | 7.14 |
| CF R3  | 7.17 | 7.42 | 7.17 | 6.75 | 7.10 | 6.50 | 7.02 |
| MG R2  | 7.17 | 7.33 | 7.25 | 6.88 | 7.10 | 6.67 | 7.07 |
| MG R3  | 7.17 | 7.25 | 7.17 | 6.88 | 7.20 | 6.00 | 6.94 |
| BC R2  | 7.00 | 7.42 | 6.83 | 6.62 | 6.70 | 6.33 | 6.82 |

### Where the work went (seen, from git)

CF is `5b8326f..f565b75`; MG is `f985a3c..ae09fae`. MG changed no line
in `src/data`, `src/sim`, `src/game/combat` or `src/audio`.

| Between R2 and R3              |  CF |  MG |
|--------------------------------|----:|----:|
| Commits, merges left out       | 213 | 920 |
| Touch source or art            | 133 | 166 |
| Of those, look and world only  |  92 | 141 |
| Of those, touch combat or mobs |   7 |   0 |

### Cratefall: 15 rows fell, 7 rose

| Cause (inferred)      | Rows       | Evidence                      |
|-----------------------|------------|-------------------------------|
| Judging, not the game | G5, W3     | Both drafts unchanged; the    |
|                       |            | merge rounded down this time  |
| Known, then deferred  | M5         | R2 named course payouts;      |
|                       |            | BORROW-R2: "not this round"   |
| Old bugs, newly found | U9, M4     | Quest bar CSS and wrong gate  |
|                       |            | text both date from 25 Nov    |
| Skipped craft         | M7, A3, A5 | 7 combat commits; repeated    |
|                       |            | deaths and reactions remain   |
| Uneven side courses   | W7, W8, M8 | Lock-up, Rock, stable corner  |
| Read harder           | M1, A1,    | I found no change that        |
|                       | U8, U10    | explains them                 |

- **The bow (inferred).** `cc07981` made every ranged weapon first
  person. M9 rose from 6 to 7, but a crude bow now sat in the lens, and
  R3 cites it for A3 (8 to 6).
- **The fix list did work.** W10, A6 and M9 rose, and all were on it.
  The gains were smaller than the losses elsewhere.
- **New content went unseen.** Two dungeons (`de9fe78`, `c75f83b`;
  2,469 new lines) are never named in REVIEW-R3.
- **38 critic rounds and 108 experiments** (claimed, `docs/LOOK.md`),
  many on one face, Odell's. A6 went 7, 5, 6, and the face still looks
  wrong to me (`golden/now/05-dialogue-closeup-p.jpg`).

### Mossgate: 15 rows fell, 10 rose

- **Polish was most of the drop.** P fell 0.67, which is 0.11 of the
  0.13. Half of that is one hole: a jump beside the hub lands a low hero
  in the level-18 Long Stair (P4, P5). P1 and P7 lost the rest.
- **The hole was known.** It was item 1 on BORROW-R2 (`48dbda73`, 5 Dec
  12:07). Nine hours later the Cel Adventure plan (`7ea7bc78`) began.
- **So was the swarm.** "Two at a time" was borrow 1. No combat line
  changed. R3 ranks it gap 1 and M7 stayed at 6.
- **Rows fell with no code behind them:** W6, M2 and M10, plus W7 and
  M8, whose `courses.ts` and `travel.ts` did not change. R2 rode the
  boar at 16.5 m/s; R3 got about 7. The code still says 12.5 and 16.5.
  A feature a reviewer cannot trigger scores as missing.
- **A8 fell from 8 to 6** after the cast was resculpted (`78211c12`).
  Cause not proven: R3 rode a loaner boar.
- **The process ate the round.** 747 of 920 commits touch only docs,
  tools or media. The plan's own count of accepted loops is 0 of 20.

### How much is noise

- Average the two drafts instead of using the merge: CF goes 7.21 to
  7.08, MG goes 7.11 to 7.12. **By that measure Mossgate did not fall.**
- Five CF rows and two MG rows changed while both drafts stayed put.
- Treat an overall move under about 0.15 as nothing.
- **No merged row has reached 9** in any round of CF, MG or BC. One
  draft did, once: MG's waking land (W12, Opus, R2). These rooms show
  how to reach 8. They hold no recipe for 9.

### What it means for Brasscap

BC is set up to repeat this. `NEXT.md` opens with 17 golden-frame faults
and an exit rule of two blind critic rounds that name nothing; CF did not
pass its critic in 38. BC's R2 verdict blames camera, snags and unfair
fights, and only four commits have touched `src` since (saves, mobs).

## 2. The rows at 8, and how they were made

Also at 8: CF G1, W2, W4, W6, M3, M11, U1, U2; MG W2-W4, M3, M4, M12,
U1, U7. Worth copying:

| Row        | How it was made (seen)                                 |
|------------|--------------------------------------------------------|
| CF W5      | One rule per elite: tell, window, answer, fail         |
|            | (`src/systems/mechanics/tricks.ts`, `a463aca`)         |
| CF W11,W12 | The falling crate is event, foe, boss and loading toy  |
|            | (`src/systems/events.ts`)                              |
| CF A4      | One silhouette and job per family (`art/robots`)       |
| CF G3      | Baked lamp pools, wet stone (`src/gfx/lighting.ts`)    |
| CF U5      | Measured from real games (`docs/HUD-STUDY.md`)         |
| CF M10     | Layered music, a warnings bus; no reviewer listened    |
| MG G1,W12  | A live wake map (`src/world/maps.ts`) turns paper to   |
|            | paint in every material (`src/render/look.ts`)         |
| MG G5      | Own road earth and air per region (`bd4dfa84`)         |
| MG W5      | Relight the hearth mid-fight (`game/combat/hush.ts`)   |
| MG M9      | Two hands, a nocked arrow (`src/game/viewmodel.ts`)    |
| MG A1      | Face painted on one surface (`lamplighter-head.ts`)    |

The strongest 8s are **one idea used in several places**. Brasscap has
one, the train, and already scores 8 on W11 and W12.

## 3. The pictures, against a shipped PS5 game

I opened 13 CF, 10 MG and 3 BC images. Marks are mine, out of 10, with a
current PS5 action game at 9. Files are under each `docs/media/`.

| Frame                           | Mark | Why                            |
|---------------------------------|-----:|--------------------------------|
| CF `06-town-night-d`            |  7.5 | Lamp gold on wet stone         |
| CF `titan-arena-d`              |    7 | Scale, light shafts; stiff     |
| CF `02-first-frame-p`           |    7 | Composed, clean HUD            |
| CF `11-plumb-heights-vista-d`   |    5 | Flat light, smeared slope      |
| CF `08-crate-fields-fight-p`    |    5 | Hero hides the foe             |
| CF `hud/fighting-p`             |    4 | Numbers over a buried hero     |
| CF `combat/bow-draw-p`          |    3 | A flat plank up the left       |
| MG `02-hollow-morning-d`        |    7 | Real style; lime grass         |
| MG `glide-ridge-d`              |    7 | Joyful; wallpaper cliff        |
| MG `under-market-hearth-d`      |    6 | Lanterns sell it; black roof   |
| MG `hud/fight-p`                |    5 | Clean HUD; hero low, tiny      |
| MG `17-cold-hearth-d`           |    4 | Final arena: flat, void        |
| MG `quarry-wide-d`              |    4 | Streaked walls, torn edges     |
| BC `golden/high-rim-d`          |    6 | Best rock of 3; empty plain    |
| BC `hud/fight-p`                |    5 | 15 buttons, foes at the edges  |
| BC `hud/aiming-p`               |    3 | Gun buried under buttons       |

**Neither room solved cliffs.** CF tried cut ledges, painted shelves,
joints, outcrops and gullies, and R3 still names pale repeated walls.
BC's canyon wall already looks better to me. Do not port rock.

## 4. What Brasscap should port, best first

BC **already has** hit-stop, slow motion,
two attack slots, edge warnings, a one-message queue, a fight camera,
planted feet and aim assist. Tune those; do not port them again.

| #  | What, and from where               | Lines | Needs in BC       |
|----|------------------------------------|------:|-------------------|
| 1  | CF seven-button budget, hold wheel |   347 | Take the rule;    |
|    | `src/ui/layout.ts`; `c0fd386`      |       | rebuild on BC HUD |
| 2  | CF HUD state checker               |   938 | New state list    |
|    | `tools/hud-matrix/`                |       | and page hooks    |
| 3  | CF first-person weapon weight      |   254 | Speed, look, shot |
|    | `src/systems/fpmotion.ts`          |       | and hit feeds     |
| 4  | CF elite tricks `mechanics.ts`,    |   794 | Design only; hook |
|    | `mechanics/tricks.ts`              |       | to `mobs/brains`  |
| 5  | CF Broken state and finisher       |   139 | BC's stagger is a |
|    | `src/systems/finisher.ts`          |       | timer: add meter  |
| 6  | CF perfect-dodge counter           |  part | Hooks in          |
|    | `src/systems/combat.ts:443, 946`   |       | `game/combat.ts`  |
| 7  | MG boss and hero framing           |    72 | Check the WebGPU  |
|    | `src/game/fallframing.ts`          |       | depth range       |
| 8  | MG fairness test `combat/tells.ts` |  part | BC's enemy data   |
| 9  | CF music layers on the beat        |  part | Extra gains in    |
|    | `src/core/audio/music.ts`          |       | `audio/music.ts`  |
| 10 | CF boss warning sounds             |   317 | A warnings bus in |
|    | `src/core/audio/sfx-mech.ts`       |       | `audio/engine.ts` |
| 11 | MG snag walker                     |   369 | Rewrite over BC's |
|    | `src/game/snagwalk.ts`             |       | baked world tests |
| 12 | CF lens test `src/core/camocc.ts`  |   204 | Bake's triangles  |
| 13 | CF slope feet `humanoid/footing`   |   105 | Joint adapter     |

Notes on the areas asked about:

- **First-person guns (1, 3).** BC's revolvers are posed yawed 0.3 rad
  (`VM`, `src/game/combat.ts`), and the buttons sit on top. Fix pose,
  arms and buttons first, then add weight. MG's two-handed framing is
  the model. CF's hip rifle also lies under its own thumb buttons.
- **Combat feel (4 to 6).** Hit-stop is not the gap. BC freezes 0.04 s
  plus more for weight, crit and kill; CF uses 0.055 light, 0.11 heavy,
  0.16 finisher. BC lacks consequence: no break, counter or finisher,
  and I found only two human death clips.
- **Boss (4).** The Titan's planted fist is the pattern: the attack
  leaves a target worth hitting for 2.6 s. Use it to bring the Deacon
  into reach and to fill the Queen's dead stretches.
- **Camera (7, 12).** `fallframing.ts` shifts the picture, not the lens,
  so it cannot enter a wall. R3 still saw Old Hush's fall missed, so
  prove it on the Queen. CF has had `camocc.ts` since `fd4b8a6` and its
  G4 is still 6: use it to find gaps in BC's lens colliders.
- **Music (9).** BC has 7 music states, CF 17. CF fades fight and elite
  layers over the same tune on the next beat. Someone must listen.
- **Notice queue.** `src/ui/messages-logic.ts` already does most of what
  MG's does. Add one rule: in a fight only warnings take the slot, and
  rewards become quiet feed lines.
- **Waking land.** Port the principle, not the shader. BC's version is
  the railway: each signal, station or gang cleared visibly changes the
  land (lamps, smoke, flags, townsfolk back), is saved and is on the map.
- **Cel look.** Do not port it: it is raw GLSL, and BC's faceted sunset
  is its own identity. Take one rule: own ground and air per region.
- **Cave light.** `src/world/cave-light.ts` (94 lines) bakes lamps into a
  3D grid above the floor. MG's roofs still read as void: light those.
- **Glide.** Camera-steered at 10.5 m/s, sinking 1.75; dives add speed,
  fires lift (`src/game/travel.ts:146`). R3 calls it the best thing in
  the game. Consider it only after the horse stops snagging.

## 5. What Brasscap must not repeat

1. **Starting the look before the fix list is closed.** Replay each of
   the 13 fixes in BORROW-R2 first, with a test where possible.
2. **A critic loop with no exit.** Three tries a frame, then move on.
3. **Polishing the best view.** Rank surfaces by time seen in play.
4. **Deferring a named weakness.** CF deferred reward pacing and M5
   fell. BC's list defers late money, tunnel legs and finishers.
5. **New places far from the road.** Two CF dungeons went unnamed.
6. **Shipping a rule before its asset,** as with the CF bow.
7. **Resculpting what scored 8** with no outside check on that row.
8. **Trusting staged proof.** CF ticked rows off scripted shots.
9. **Aiming at 7,** as both R2 briefs did. Name each row's 9 first.
10. **No real phone.** U4 and P6 are `?` in every review of both rooms.

## 6. The order this suggests for V3

Fix list, proved by replay. Lens, snags and phone fight HUD, each with a
machine check. Combat consequence and motion, judged in continuous play.
An outside review, both drafts shown. The railway as visible world state.
Last and time-boxed, the look: empty plain, far mesas, caves.

## 7. What I did not check

- I ran no game, played no clip and heard no audio. Motion, sound and
  feel are from code, stills and reviews. No port was tried.
- CF's `golden/now` stills predate its 18 Dec water, wet-ground and
  exposure work (`764e729`), which no review covers.
- I read CF's HUD, COMBAT, FIRST-PERSON and AUDIO docs in part, did not
  read MG's COMBAT, and skipped CF's HIGHLAND files and `shots/`.
- Three R3 faults are still in the code: MG's `hollow_pond` fallback
  (`src/sim/sim.ts:332`), CF's quest bar rule (`src/ui/panels.css:188`)
  and "Test course" (`src/game.ts:538`). I did not check the others.
- I did not confirm which of BC's 13 fixes are still broken.
