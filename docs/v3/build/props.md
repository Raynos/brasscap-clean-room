# Props: the packs

Everything loose in the world is a made piece now: built by our own scripts
in `art/`, packed by `tools/packs/make.mjs`, drawn by
`src/world/props/field.ts`. How to add one is in
[art/README.md](../../../art/README.md). Pictures are in
[choices/props](choices/props/).

## What works

| Pack    | Where                                       | Pieces |    KB |
|---------|---------------------------------------------|-------:|------:|
| street  | Main Street, camps, ranches                 |     30 |   532 |
| lift    | the five lifts, Sam's winch                 |     12 |   501 |
| plants  | the open country                            |     27 |   419 |
| wagons  | before the mercantile                       |      1 |   212 |
| halt    | the Halt: cart, mail, lantern posts         |      4 |   199 |
| livery  | Reed's front, the ranches, the camps        |      9 |   140 |
| mine    | every gallery, the shaft stations           |      5 |   114 |
| lamps   | lanterns, hung boards, three chandeliers    |      7 |   147 |
| mission | the bell's rope                             |      1 |    62 |
| paper   | labelled crates, tins, seed on Quint's porch |     3 |    39 |

- All loose pieces are one draw, every print is one more. Levels go by
  distance and by a budget: a heavy view gets lighter pieces, never more.
- Twenty job prints from one sheet of two-ink cuts (`public/cuts.webp`,
  110 KB). The words are set by the game, so any can be changed in
  `props/jobs.ts`. All twenty hang or stand somewhere: most of them on Main
  Street, two in Candlewick.
- Two things a scene puts hands on (`props/held.ts`): Sam's winch and the
  bell rope, with `grip_r` and `grip_l`.
- Every plain shape is still there and stands in when the packs do not come.

## Measured

- All packs together 2.807 MB to download, against a limit of 3 MB. The
  ten above are 2.42 MB; Paint and Train made the rest.
- Hands on the winch: within 1.0 mm over 121 frames of the clip. On the
  rope: 3.2 mm over 61. In a test, not yet with an actor in the game.
- Simulated phone (402 x 874, tier=phone), all passes, shadows too. Before
  is `de6afac0^`, so the other lanes' work since then is in the difference:

| View                 | Draws before | Now | Triangles before |     Now |
|----------------------|-------------:|----:|-----------------:|--------:|
| Reed's saddle rack   |          242 | 248 |          617,361 | 633,581 |
| the livery's wall    |          219 | 220 |          503,865 | 528,009 |
| Quint's porch        |          238 | 242 |          597,529 | 619,667 |
| ore carts, the Hollow |         102 | 102 |          158,954 | 179,709 |

- Corners held by the field on the simulated phone, before and after
  Review's larger store and my lighter far shapes. At a squeeze under 1 the
  close shapes were cut short to save room:

| Place          | Squeeze | Corners |    Now | Corners now |
|----------------|--------:|--------:|-------:|------------:|
| the saloon     |   0.142 |  70,550 |  1.000 |      82,180 |
| Main Street    |   0.142 |  66,812 |  1.000 |      81,949 |
| street's south |   0.614 |  62,245 |  1.000 |      60,597 |

- No phone has been held: every phone number here is simulated.

## Still wrong

- The saddle's skirts are flat facets; the sheet's have a rolled edge.
- The open crate loses its frame past 21 m.
- The drill and the pumps are still plain shapes.

## Next

- World: sow `skirt` at the foot of clumps and `dung` on the trails; both are
  in the plants pack. Nobody had sown them when this was written.
- `props/roots.world.test.ts` says which plants stand with a root in the air.
- 193 KB are left under the limit: a new pack needs an old one made smaller.
  `street` and `lift` are the biggest.
