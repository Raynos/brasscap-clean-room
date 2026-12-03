# Remaster Brasscap Mesa

> **State:** in progress, 2026-12-02.

Jake's order: remaster and improve this clean room. Pump up the
graphics first (the biggest win), fix the bugs, the game and the world
design, and look-loop the golden images against codex mockups.

This file is the whole plan. The look loop's own state and decisions
stay in `docs/LOOK.md`, because the `remaster-room` skill names that
path. Round 1's write-ups are in `docs/round-1/`.

## The six inputs, and where each stands

| Input | Covered | What is missing |
|---|---|---|
| Borrow R1 | Mostly done | Drops, write-up, fresh run |
| Review R1 | Gaps mapped below | A second score at the end |
| Remaster manual | Loop and tick list | 30 techniques not begun |
| Remaster skill | Followed | Its done test is not met yet |
| Eight sibling rooms | Not planned before | The whole pass, below |
| Look loop and media | Goldens only | Other stills, clips, trailers |

## 1. Borrow R1 (`docs/BORROW-R1.md`)

Fix first, eleven items:

| # | Item | State | Where |
|---|---|---|---|
| 1 | Title, Save & Quit | Done | `round-1/systems.md` |
| 2 | Two attackers at once | Done | `round-1/combat.md` |
| 3 | No band leaks | Done | `round-1/combat.md` |
| 4 | Failed pack leaves | Done | `round-1/combat.md` |
| 5 | Second step, tracker | Done | `round-1/systems.md` |
| 6 | Rails at deadly drops | Partial | Guards lane dresses them |
| 7 | Snags on approaches | Done | `round-1/systems.md` |
| 8 | Camera in rock | Done | `round-1/systems.md` |
| 9 | Aim toggle, hint words | Done | `round-1/systems.md` |
| 10 | Boss at level 11 | Done | `round-1/combat.md` |
| 11 | Full bags, gallery zero | Done | `round-1/systems.md` |

Five borrows:

| # | Borrow | State | Left to do |
|---|---|---|---|
| 1 | A town with hours | Done | Nothing |
| 2 | Chat icon and badge | Done | Nothing |
| 3 | Reasons to ride back | Partial | See below |
| 4 | A quiet HUD | Logic done | The look of it |
| 5 | The front door | Done | Nothing |

Borrow 3: daily posters and daily dungeons are in, and the repeat
runs are proven in play (`round-1/borrows.md`, "3, finished"). The
blue hour was skipped on Jake's word. Late gear is in: five buys at
the shops that exist, priced against what a day pays
(`round-1/borrows.md`).

Borrow 5: the title is a glass card over the live town, from a camera
that drifts up Main Street, and the loading screen is that camera's
first frame, baked.

Round 1 is written up in `docs/ROUND-1.md` (d116029): ten of eleven
fix-first items done, rails partial; a fresh run reaches the ending
card on phone and desktop (about 370 s each, all 13 main quests, no
stalls); the five daily rules are proven in play in all three
dungeons. Left: the 1014 guards at drops are colliders being given
bodies (guards lane), and 41 pieces need rails built by hand. One
question for Jake is in that file: should a daily run ever be harder
than the story fight just before it.

## 2. Review R1 (`docs/REVIEW-R1.md`)

The room scored 6.17 of 10. The aim is 7 in every category. Its top
ten gaps:

| # | Gap | State |
|---|---|---|
| 1 | Fair fights | Done |
| 2 | Band leaks, event remnants | Done |
| 3 | Unguarded edges | Running (world-design lane) |
| 4 | The world is not alive | Done (town with hours) |
| 5 | No chat | Done |
| 6 | Camera in geometry | Done; two golden cameras fixed today |
| 7 | Title, loading, dead Quit | Done |
| 8 | No reasons to return | Partial (borrow 3) |
| 9 | Faces and hands | Done (people rebuilt) |
| 10 | Combat HUD clutter | Logic done; look to do |

The review's graphics notes (section G) are what the remaster answers.
Its animation notes (section A) are not started: see group G below.

To do at the end: score the room again against the review's table, by
a fresh reviewer, and record the new numbers here.

## 3. The remaster manual (`docs/REMASTER-MANUAL.md`)

The eight steps of its loop:

| Step | State |
|---|---|
| 1 Baseline | Done |
| 2 Declare | Done: ten lines in `docs/LOOK.md` |
| 3 References | Done: codex targets, style A |
| 4 Cameras | Done: 19 golden lenses |
| 5 Stage 0, then groups | Base is the default; groups under way |
| 6 Blind critic | Round 1 done: 4.0 of 10 |
| 7 Phone fit | Not started |
| 8 Proof | Not started |

Its technique groups, coarsely. The tick list of all 92 techniques
is in `docs/LOOK.md`: 12 done, 42 part, 11 not started, 3 running,
19 not judged yet, 5 skipped for this room.

| Group | State |
|---|---|
| A Direction | Done |
| B Light | Shadows, ambient, lamps, fill in; balance open |
| C Sky and weather | Sky, cloud, haze, shafts in; storm unchecked |
| D Surfaces | Rock, ground, houses in; timber, props running |
| E Form, plants, water | Water in; plants running; ledges open |
| F Characters | People rebuilt; three asks open |
| G Motion | Not started |
| H Combat effects | Carried over; not judged yet |
| I Camera and lens | Spring arm in; lens not started |
| J HUD and presentation | Logic in; look not started |
| K The image | Tone, bloom, anti-aliasing in; grain to fix |
| L Budget | Far blocks merged; triangles over the ceiling |

Still to delete: the old renderer (`src/render`, the hooks, `?old`),
once the plants lane has its before and after shots.

## 4. The remaster skill (`.claude/skills/remaster-room`)

Followed as written: the look doc is `docs/LOOK.md`, stills and clips
go to `docs/media/`, boards go to Jake as artifacts. Its test for done
is not met yet:

- Two fresh critics in a row name nothing from the manual's hunt list.
- The phone tier holds 60 fps in the worst view.
- Jake signs the before-and-after board.

## 5. The eight sibling rooms

Not planned before today. The manual names what each room does best.
For each one that fits Brasscap: read how it is made, shoot it beside
ours, and bring over what beats ours.

| Room | Its strength | Where Brasscap uses it |
|---|---|---|
| Signal Dunes | Sand, strata, scale | Mesa walls, far desert |
| Driftwood | Water | The river |
| Mossgate | Cave glow, palette | Hollow, Mother Lode |
| Pine Hollow | Fog, shafts, mood | Canyon haze, sun shafts |
| Nalati | Grass, herds, dusk | Lazy K, range grass |
| Sky Reach | Cloud sea | The sunset sky |
| Nine Dragon | Neon night | Lamps, lit signs |
| Cratefall | Town surfaces | Main Street, props |

Cratefall is in a remaster too and has its own `docs/LOOK.md`; compare
render bases with it before deleting ours' old path (the manual wants
one base, shared).

## 6. The look loop and the media

What the loop is: shoot a frame, paint its target with the codex CLI
(`tools/look/target.py`), have a blind critic score frame against
target, fix the worst item, shoot again.

| Media set | Count | Targets | Critic |
|---|---|---|---|
| Golden frames | 19 | All painted | Round 1 done |
| Phone play frames | 9 | All painted | Not judged |
| Zone stills | 48 | 7 painted | Not judged |
| HUD stills | 18 | 2 more painted | Not judged |
| Combat stills | 31 | 6 painted | Not judged |
| Feature stills | 20 | 3 painted | Not judged |
| Clips | 16 | None | Not judged |
| Trailers | 4 | None | Not judged |

To do:

1. Goldens: work the critic's ranked list
   (`docs/look/critic/r1/README.md`), then round 2, until two clean
   rounds.
2. Paint targets for a sample of the other sets: the three HUD layouts, six
   combat frames, one frame for each zone area the goldens miss.
3. Clips: a critic watches each for the motion and effect breaks on
   the hunt list (sliding feet, snapping poses, hits with no pause).
   This is where group G gets its list.
4. Re-shoot the whole kit on the new renderer with `tools/media/`:
   all stills, the 16 clips, the 4 trailers.
5. The before-and-after board, from the same cameras, for Jake.

## Order of work from here

1. The critic's top items on the goldens: done for round 1 of the
   critic (rock, dark places, light balance, sky, timber, props,
   windows, plants).
2. Sibling pass: studied (`docs/look/siblings/`); recipe 1, baked
   lamp pools, is in on the phone tier. Recipes 2 to 8 are the
   lead's, as time allows.
3. The play loop (added 2026-12-02 on Jake's word): record the first
   two minutes of real play, read the sheets, fix what a player
   meets. `docs/look/play/README.md` keeps the list: 29 found over
   four rounds (the last plays on to minute six), 24 fixed. Open: two
   small collider rows (logic lane), coat tails part fixed, speech
   bubbles under the phone's button column.
4. Critic round 2 on the goldens: running. Before it, the lead laid
   every golden beside its target and fixed what measured wrong (sky,
   shade, haze, upper mesa beds, rock joints, silver, storm dust,
   roofs, sun disc).
5. Targets and a critic for HUD, combat and clips; then the HUD,
   title and loading look, effects, and motion (motion lane running).
6. Finish round 1: done but for the rails.
7. Delete the old renderer. Bake and remove the look dials.
8. Phone fit: trim to the triangle ceiling, hold 60 fps (lane
   running).
9. Re-shoot all media. Second score against the review. The board.

## Jake's gates

| Gate | State |
|---|---|
| 1 Style pick | Passed: A, faceted but rich |
| 2 Renderer | Passed: go, the base is the default |
| 3 Before and after | Not reached |

## Lanes running, 2026-12-03

| Lane | Model | Doing |
|---|---|---|
| Lead | Fable | Renderer, light, the target loop on the goldens |
| Critic round 2 | Fable | Blind read of the goldens against targets |
| Guards and masonry | Fable | Bodies for the guards, hand rails |
| First-play logic | Opus | Two collider rows, a fresh recording |
| Phone fit | Opus | Where the triangles go, then the trim |

Finished: plants (`docs/look/country/`), dungeons
(`round-1/borrows.md`), people (`docs/look/people/`), critic round 1,
props and timber (`docs/look/props/`), sibling study
(`docs/look/siblings/`), world design (`round-1/world.md`), round 1
close-out (`docs/ROUND-1.md`), motion (`docs/look/motion/`: feet stay
planted, sole slide at a walk down from 84% to 3% of body speed).
