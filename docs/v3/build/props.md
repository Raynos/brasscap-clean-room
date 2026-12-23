# Props: the packs

Everything loose in the world is a made piece now: built by our own scripts
in `art/`, packed by `tools/packs/make.mjs`, drawn by
`src/world/props/field.ts`. How to add one is in
[art/README.md](../../../art/README.md). Pictures are in
[choices/props](choices/props/).

## What works

| Pack    | Where                                       | Pieces |    KB |
|---------|---------------------------------------------|-------:|------:|
| street  | Main Street, camps, ranches                 |     33 |   463 |
| plants  | the open country                            |     27 |   385 |
| lift    | the five lifts, Sam's winch                 |     12 |   296 |
| halt    | the Halt: cart, mail, lantern posts         |      4 |   159 |
| wagons  | before the mercantile                       |      2 |   126 |
| livery  | Reed's front, the ranches, the camps        |      9 |   122 |
| lamps   | lanterns, hung boards, three chandeliers    |      7 |   119 |
| mine    | every gallery, the shaft stations           |      6 |    73 |
| mission | the bell's rope, the skulls                 |      2 |    67 |
| paper   | labelled crates, tins, seed on Quint's porch |     3 |    31 |

- All loose pieces are one draw, every print is one more. Levels go by
  distance and by a budget: a heavy view gets lighter pieces, never more.
- Twenty job prints from one sheet of two-ink cuts (`public/cuts.webp`,
  110 KB). The words are set by the game, so any can be changed in
  `props/jobs.ts`. All twenty hang or stand somewhere: most of them on Main
  Street, two in Candlewick.
- The Judge's three marks: skulls with sockets, teeth and a jaw at Boot Hill,
  the mission and the camps; cups with an ear, in blue enamel or tin; a roped
  tarpaulin where Underhalt had a green block.
- Pans, lidded pots, a stew pot and tin plates in Candlewick's cookhouse, the
  store, the camps and Perdition. The range itself is still plain boxes.
- Two things a scene puts hands on (`props/held.ts`): Sam's winch and the
  bell rope, with `grip_r` and `grip_l`.
- Every plain shape is still there and stands in when the packs do not come.

## Measured

- All packs together 2.227 MB to download (2,227,397 bytes), against a limit
  of 3 MB. The ten above are 1.84 MB; Paint and Train made the rest. The
  world opens with the first 1.09 MB; the closest shapes, 1.16 MB, come after.
- They were 2.88 MB. A pack now travels as the step from each corner to the
  next (`props/pack-bytes.ts`), which took 0.61 MB off with every byte the
  same after; a test holds that for all fifteen. Undoing it takes 21-35 ms
  for all the first parts, in Chromium slowed four times on a busy Mac.
- Another 0.09 MB was held twice: the wagon's wheel, the full ore cart, the
  fence's sides. One chopping block that nobody placed is gone.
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

- Room in the field on the simulated phone: close shapes were cut to 0.142 of
  their reach at the saloon and on Main Street; with Review's larger store and
  lighter far shapes they keep all of it at the six places measured.
- No phone has been held: every phone number here is simulated.

## Still wrong

- The saddle's skirts are flat facets; the sheet's have a rolled edge.
- The open crate loses its frame past 21 m; the drill and the pumps are plain.

## Next

- `modelled` in `props/town.ts` writes a made piece into a kind that is sown
  by the hundred. The mission's wall of skulls uses it.
- `props/roots.world.test.ts` fails when a plant stands with a root in the
  air. A tree on a steep bank leans out of it: `juniper` in `places/scree.ts`.
- Four plants (the near pears, saguaros, `skirt`, `dung`: about 112 KB) could
  come late, with the closest shapes. Review holds that cut.
