# Props: the packs

Everything loose in the world is a made piece now: built by our own scripts
in `art/`, packed by `tools/packs/make.mjs`, drawn by
`src/world/props/field.ts`. How to add one is in
[art/README.md](../../../art/README.md). Pictures are in
[choices/props](choices/props/).

## What works

| Pack    | Where                                       | Pieces |    KB |
|---------|---------------------------------------------|-------:|------:|
| street  | Main Street, camps, ranches                 |     30 |   533 |
| lift    | the five lifts, Sam's winch                 |     12 |   501 |
| plants  | the open country                            |     27 |   420 |
| wagons  | before the mercantile                       |      1 |   214 |
| halt    | the Halt: cart, mail, lantern posts         |      4 |   199 |
| livery  | Reed's front, the ranches, the camps        |      9 |   122 |
| mine    | every gallery, the shaft stations           |      5 |   114 |
| lamps   | every lantern, Fitch's sign, hung boards    |      6 |   109 |
| mission | the bell's rope                             |      1 |    62 |
| paper   | labelled crates, tins, seed on Quint's porch |     3 |    39 |

- All loose pieces are one draw, every print is one more. Levels go by
  distance and by a budget: a heavy view gets lighter pieces, never more.
- Twenty job prints from one sheet of two-ink cuts (`public/cuts.webp`,
  110 KB). The words are set by the game, so any can be changed in
  `props/jobs.ts`.
- Two things a scene puts hands on (`props/held.ts`): Sam's winch and the
  bell rope, with `grip_r` and `grip_l`.
- Every plain shape is still there and stands in when the packs do not come.

## Measured

- Together 2.37 MB to download, against a limit of 3 MB. Paint's and Train's
  packs come on top of that.
- Hands on the winch: within 1.0 mm over 121 frames of the clip. On the
  rope: 3.2 mm over 61. In a test, not yet with an actor in the game.
- Simulated phone (402 x 874, tier=phone), all passes, shadows too. Before
  is `de6afac0^`, so the other lanes' work since then is in the difference:

| View                 | Draws before | Now | Triangles before |     Now |
|----------------------|-------------:|----:|-----------------:|--------:|
| Reed's saddle rack   |          242 | 243 |          617,361 | 627,703 |
| the livery's wall    |          219 | 221 |          503,865 | 521,244 |
| Quint's porch        |          238 | 238 |          597,529 | 604,198 |
| ore carts, the Hollow |         102 | 101 |          158,954 | 172,642 |

- No phone has been held: every phone number here is simulated.

## Still wrong

- Up close the winch is dark in the cavern: its iron has little to catch.
- A bale's cut end is plain beside its sides.
- The saddle's skirts are flat facets; the sheet's have a rolled edge.
- `skirt` and `dung` are made and in the plants pack, but nobody sows them.
- The two chandeliers at Underhalt, the drill and the pumps are plain shapes.

## Next

- Town: places for the job prints not hung yet: `job-barber`,
  `job-bootmaker`, `job-photographer`, `job-lost-dog`, `job-calendar`,
  `job-mine-safety`, `job-soap`, `job-tooth-powder`.
- World: sow `skirt` at the foot of clumps and `dung` on the trails.
- Whoever splits the packs: `mine` and `mission` are not seen on the first
  ride; `livery`, `paper` and `street` are.
