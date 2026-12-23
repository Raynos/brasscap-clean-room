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
- 888 tests pass; one is an expected failure: the mare still snags.

## Open

- `unstuck.world.test.ts`, "every cage, at every stop", failed once in a full
  run on a busy machine, then passed in two full runs and three alone. Cause
  not found. Solid owns it.

## Waiting

- **World's carved rock** (`194ddf2`) looks superb and waits on two things:
  Main Street at 1,096,782 triangles on the simulated phone, over 1,039,000,
  and one hidden desktop camera spot in `camera.world.test.ts`.

- **Story waits for a full fresh start.** The roof run was played by the lead
  and works; roof to quest 2 with real controls is not proved yet. Faults sent
  back: message over quest text, hint over health, canyon too dark, one face
  too dark. `v3/story` conflicts with Solid in `player.ts` (imports only).
- `tmp/wt/integrate` (branch `v3/integrate`, port 5300) is where merges are
  tested before they reach `main`.
