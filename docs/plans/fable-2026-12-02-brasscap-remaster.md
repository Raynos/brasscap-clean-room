# Remaster Brasscap Mesa

> **State:** paused on Jake's word, 2026-12-03, after a two-hour
> landing. Not complete: see "Where it stopped" below.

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
| 6 | Rails at deadly drops | Done | `docs/look/guards/` |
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
dungeons. The guards at drops now have bodies: 1,025 pieces drawn as
rim rock, rail, fence or rope by place, and 15 set by hand
(`docs/look/guards/`). Four colliders stand where no body belongs and
are left bare. One question for Jake is in `docs/ROUND-1.md`: should a
daily run ever be harder than the story fight just before it.

## 2. Review R1 (`docs/REVIEW-R1.md`)

The room scored 6.17 of 10. The aim is 7 in every category. Its top
ten gaps:

| # | Gap | State |
|---|---|---|
| 1 | Fair fights | Done |
| 2 | Band leaks, event remnants | Done |
| 3 | Unguarded edges | Done (guards have bodies) |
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
| 6 Blind critic | Rounds 1 to 8: last three 6.0, 5.5, 5.7 |
| 7 Phone fit | Trimmed to 1.02M triangles; fps to prove |
| 8 Proof | Not started |

Its technique groups, coarsely. The tick list of all 92 techniques
is in `docs/LOOK.md`: 12 done, 42 part, 11 not started, 3 running,
19 not judged yet, 5 skipped for this room.

| Group | State |
|---|---|
| A Direction | Done |
| B Light | Shadows, ambient, lamps, fill in; balance open |
| C Sky and weather | Sky, lit cloud, haze, shafts, storm in |
| D Surfaces | Rock, ground, houses, timber, props in |
| E Form, plants, water | Water, plants in; ledges open |
| F Characters | People rebuilt; three asks open |
| G Motion | Feet planted; clip critic to come |
| H Combat effects | Carried over; not judged yet |
| I Camera and lens | Spring arm in; lens not started |
| J HUD and presentation | Logic in; look not started |
| K The image | Tone, bloom, anti-aliasing in; grain to fix |
| L Budget | Phone under its ceiling; six views +3 to +9% |

The old renderer (`src/render` GLSL and post, `?old`) is deleted.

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
| Golden frames | 19 | All painted | Round 4 done |
| Phone play frames | 9 | All painted | Not judged |
| Zone stills | 48 | 7 painted | Not judged |
| HUD stills | 18 | 2 more painted | Not judged |
| Combat stills | 31 | 6 painted | Not judged |
| Feature stills | 20 | 3 painted | Not judged |
| Clips | 16 | None | Play critic, round 1 |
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
   done 2026-12-03 (all stills, the 16 clips, the 4 trailers).
5. The before-and-after board, from the same cameras, for Jake:
   published, see "Where it stopped".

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
   five rounds (the last plays on to minute six), 34 fixed. Open: the
   camera in a prickly pear and with his back to the covered wagon
   (both need a camera rule chosen, not a collider), coat tails part
   fixed.
4. Critic rounds on the goldens: round 2 scored 4.64 and round 3
   5.7 (16 broken, two frames under 5). What each named and what was
   done is in `docs/LOOK.md`. Round 4, a stricter eye, scored 4.9
   (14 broken, seven frames under 5). Round 5 scored 6.1 (16 broken,
   no frame under 5). Round 6 scored 6.0 (15 broken, two frames
   under 5); 17 causes were fixed. Round 7 scored 5.5 (24 broken,
   three frames under 5: the new sky brought its own faults, and the
   set carries 79% of the paintings' fine detail); 19 of its 24 are
   fixed (grain on timber, cracks in masonry, the phone's edges, the
   sky, the caves by a lane: `docs/look/caves/README.md`), and
   `npm run budget:check` passes after them. Round 8 scored 5.7
   (19 broken, no frame under 4.5, the saloon clean at 7.5); five
   of its causes are fixed (rock in courses with joints, leaning
   rock, a direction to the shaded fill, amber lanterns) and the
   rest are listed in `docs/LOOK.md`. The loop ends at two clean
   rounds in a row: not reached.
5. Targets and a critic for HUD, combat and clips: a blind critic
   read two six-minute recordings of play
   (`docs/look/critic/play1/`): 17 broken; combat readability, hit
   effects and the camera under 5 on both devices. Three lanes
   fixed them (`fixes-effects.md`, `fixes-hud.md`,
   `fixes-camera.md` beside the critic's report): 16 of 17 fixed,
   one part fixed (a dark frame mid-roll). The second play round
   (`docs/look/critic/play2/`) scored 5.6 on the desktop and 5.9 on
   the phone, 15 broken, the camera lowest at 3.5. Three lanes
   worked its list (`fixes-hud.md`, `fixes-camera.md`,
   `fixes-effects.md` beside the report): the hero no longer leaves
   the frame (0 frames faded out, from 19 and 39), the arm never
   under 1.2 m, the dead lie flat and sink, the loot pillar is a
   ring, hits leave a crescent and a scuff. The lead did what they
   left: a timber between lens and hero is left out on a screen-door
   pattern, a tuft fades again, coins are gold, a quest pillar draws
   down near the lens. The third play round
   (`docs/look/critic/play3/`) scored 5.8 on the desktop and 5.9 on
   the phone, 27 broken: nothing from it is fixed yet.
6. Finish round 1: done.
7. Delete the old renderer: done. Bake and remove the look dials:
   done (26 dials, the `?k=` mechanism deleted).
8. Phone fit: trimmed (Main Street 1.02M triangles against a 900k
   aim; ceilings 314 draws, 1,075,000 triangles). To do: prove 60 fps
   in the worst view, and bring the six views the guards put 3 to 9%
   over back under.
9. Re-shoot all media: done (stills, clips, trailers). Second
   score against the review: not done. The board: published for
   Jake, not yet signed.

## Where it stopped, 2026-12-03

Jake asked for the biggest impact in two hours and then a stop. The
two hours went on landing what was built, not on more critic rounds.

Landed:

- One more fix pass from round 8 (above), then the dials baked.
- The loading pictures re-shot on the finished look.
- The media harness shoots again: an unclipped camera hold told
  the new camera rig it had a million metres of room, and every
  shot on a short boom hung the page (`tools/media/adapter.js`).
- All the media re-shot on the finished look with `tools/media/`: 136
  stills in three views (408 takes), the 16 clips and the 4
  trailers, with sound. `node tools/media/check.mjs` passes and
  `docs/media` is 109 MB.
- The before-and-after board, every golden lens as 1 December, now
  and its painting: https://claude.ai/artifact/PGQrgmTFdSCbNkEY4vPiuU
- All 1,387 tests pass. `npm run budget:check` passes on
  the final build (all 38 golden views under the ceilings).

Not done, in order of worth:

1. The done test. Two blind rounds in a row with nothing from the
   hunt list. Round 8 named 19 things; `docs/LOOK.md` lists the 17
   left in the critic's order (empty far land, box mesas, the
   Needle's flank and the storm, one ground plant, the caves'
   leftovers, flat built faces, small breaks).
2. Play: the 27 things in `docs/look/critic/play3/README.md`. Its
   top four: frame a fight from the side, keep the lens out of
   tents and props, fix the first-person guns, thin the phone's top
   band.
3. The phone at 60 fps in the worst view, on Jake's iPhone.
4. The second score against `docs/REVIEW-R1.md` by a fresh reviewer.
5. Jake's sign-off on the board (gate 3).

## Jake's gates

| Gate | State |
|---|---|
| 1 Style pick | Passed: A, faceted but rich |
| 2 Renderer | Passed: go, the base is the default |
| 3 Before and after | Board published; Jake to sign |

## Lanes, 2026-12-03

| Lane | Model | Doing |
|---|---|---|
| Lead | Fable | Stopped after the landing |

Finished: plants (`docs/look/country/`), dungeons
(`round-1/borrows.md`), people (`docs/look/people/`), critic round 1,
props and timber (`docs/look/props/`), sibling study
(`docs/look/siblings/`), world design (`round-1/world.md`), round 1
close-out (`docs/ROUND-1.md`), motion (`docs/look/motion/`: feet stay
planted, sole slide at a walk down from 84% to 3% of body speed),
critic rounds 2 and 3 (`docs/look/critic/`), phone fit, the old
renderer's deletion, guards and house backs (`docs/look/guards/`),
first-play logic (`docs/look/play/README.md`), critic round 4, the
play critic's first round (`docs/look/critic/play1/`), critic round
5, the three lanes on the play critic's list (effects, HUD,
camera), the budget lane (`docs/look/guards/README.md`: every golden
view within 3% of its cost without guards, `npm run budget:check`
passes), critic round 6, the play critic's second round, critic
round 7 (`docs/look/critic/r7/`), the three lanes on play round
2 (HUD, camera, effects: `docs/look/critic/play2/fixes-*.md`) and
the caves lane on round 7 (`docs/look/caves/README.md`), critic
round 8 (`docs/look/critic/r8/`) and the play critic's third round
(`docs/look/critic/play3/`).
