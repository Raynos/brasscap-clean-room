# V3 build status

Progress page, with Jake's choices: https://claude.ai/artifact/KsaTpTyNKB3eebHmpMfGo9
(slug `98d44e6a-2cf0-44eb-b07b-46766e66b220`). Jake's picks are in its `picks`
collection: read them before each merge. Update `lanes`, `phases`, `wall`,
`choices` and `log` there with `db_write`.

| Phase                          | State       |
|--------------------------------|-------------|
| 0 The truth                    | started     |
| 1 Solid, whole road in grey    | started     |
| 2 One perfect piece            | not started |
| 3 The zone                     | not started |
| 4 Freeze                       | not started |
| 5 Judge, ship, go again        | not started |

**Wave 1**, started 22 December 2026. Worktrees in `tmp/wt/<lane>`, branches
`v3/<lane>`: Solid, World, People, Beasts, Story. World's three.js upgrade
merges first, alone.

## Merged to main

- three.js 0.188 (World).
- Fair fights, honest skill cards, hit reactions, parry, perfect dodge
  (Beasts, first part).
- Walking that slides, rounds and vaults, proved by 80 runs; Talk beats Mount
  (Solid, first part).
- Hand-keyed gun draw, barrels on the mark, reload round by round (Beasts).
- One camera director with ranks (Solid); the body's own gun draw (Beasts).
- The Count, all 13 quests in data, with the playable roof opening, three
  drifters, scene director, voice auditions and a safe Long Drop (Story). A
  bot with only player controls went from an empty save to quest 1 done in
  133 s with no deaths, on desktop; Story did it on a simulated iPhone too.
  Quests 2 to 13 are not yet proved end to end.
- Camera sight lines fixed (Solid).
- The carved rock with bounced light, and hidden-rock culling (World). Main
  Street on the simulated phone: 626,943 triangles, 269 draws, measured in the
  combined build; ceiling 1,039,000.
- People build tools and the `?people=` page (People). No new person is in the
  game itself yet.
- Talks, views, rides, ladders, the train, duels and aim all ask the one
  camera director (Solid).
- The mare runs along walls: 0 of 80 straight runs snag, 6 of 160 on other
  headings, limit now 8. Whistle to saddle in under four seconds from 30 m
  (Beasts).
- 944 tests pass, 2 skipped, no expected failures left.

## Open

- `unstuck.world.test.ts`, "every cage, at every stop", failed once in a full
  run on a busy machine, then passed in two full runs and three alone. Cause
  not found. Solid owns it.

## Waiting

- `tmp/wt/integrate` (branch `v3/integrate`, port 5300) is where merges are
  tested before they reach `main`.
