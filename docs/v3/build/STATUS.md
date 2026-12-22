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
  (Beasts, first part). 833 tests pass.

## Waiting

- **Story must not merge before its opening works.** Its new quest 1 starts on
  the train roof; without the roof run the game cannot be finished.
- `tmp/wt/integrate` (branch `v3/integrate`, port 5300) is where merges are
  tested before they reach `main`.
