# Country: what grows and lies between the set pieces

The country lane of the remaster: plants, trees, rock, talus and ground
clutter, and the rules that place them. Style A (faceted, but rich). All of
it is code in `src/world/props/nature.ts` (the kit) and
`src/world/scatter.ts` (the placement).

## What changed

- **An ecosystem per country.** Mesa top, bench, canyon floor, river bank,
  draws and the High Rim each have their own list of species and their own
  densities, driven by slope, distance to the river, distance to the rim and
  the cliff foot, roads and keep-outs. Big species are sown first and claim
  ground; small ones fill round them in clumps, with clearings between.
- **Species kit.** Saguaro (ribbed, arms that differ), prickly pear, barrel,
  cholla, yucca, agave, ocotillo, three sages tinted into sagebrush,
  rabbitbrush, greasewood and blackbrush, bunchgrass, grass tufts in three
  sizes, reeds, tumbleweed, juniper, cottonwood, mesquite, willow, snags,
  stumps, logs and a steer skull. Each tree has a flared root, tapering
  limbs and a crown of solid masses.
- **Grass as a field.** Thin pale blades in a near ring, bunches past it, so
  the field thins out with distance and has no edge line.
- **Rock in the wall's grammar.** Blocks out of square with a flat dusty
  top, a knocked corner, a dark buried foot and a ledge between two beds;
  coloured from the cliff bed at their altitude. Rocks lie in families (a
  parent, children, a pebble skirt) and most ground is stone-free.
- **Talus.** An apron under every wall and butte: great blocks against the
  foot, fining outward to cobbles, gathered into fans.
- **Landmarks.** Cairns are knee-to-waist stacks of flat stones; balanced
  rocks are bedded slabs worn to a waist under a wider caprock; a few great
  fallen blocks; a sentinel saguaro by the Lazy K yard.
- **Waste removed.** Trees and rocks that stand still are modelled into the
  cell mesh (no draw of their own); small things cast no shadow; scatter
  kinds are culled by distance; fewer kinds are sown in each cell.

## Sheets

Left is before, right is after, same camera, same build otherwise.

| Sheet                 | Shows                                  |
| --------------------- | -------------------------------------- |
| `pair-lazyk.jpg`      | Lazy K golden lens                     |
| `pair-camp.jpg`       | stockade golden lens                   |
| `pair-main.jpg`       | Main Street golden lens                |
| `pair-highrim.jpg`    | High Rim golden lens                   |
| `pair-butte.jpg`      | walk height, open range at a butte     |
| `pair-range.jpg`      | walk height, range by the road         |
| `pair-rim.jpg`        | walk height, High Rim                  |
| `pair-floor.jpg`      | walk height, canyon floor              |
| `pair-river.jpg`      | the river bank from above              |
| `pair-bench.jpg`      | a cliff foot on the bench              |
| `pair-base-*.jpg`     | the same ten on the new base (`?base`) |
| `kit-small.jpg`       | turntable: grass, scrub, small cacti   |
| `kit-static.jpg`      | turntable: cacti, rock, landmarks      |
| `kit-trees.jpg`       | turntable: trees                       |

## Budget

`tools/budget.sh`, old country against new on the same code, the dearer
(shadow-drawing) frames. The limit was +15% triangles and +60 draws.

Phone (402x874, dpr 2):

| Lens        | Draws before | after | Tris before | after     | Change |
| ----------- | ------------ | ----- | ----------- | --------- | ------ |
| Lazy K      | 391          | 356   | 1,707,181   | 1,702,268 | -0.3%  |
| Main Street | 487          | 391   | 2,899,713   | 2,453,593 | -15.4% |
| Stockade    | 364          | 406   | 1,515,319   | 1,655,328 | +9.2%  |

Desktop (1440x900):

| Lens        | Draws before | after | Tris before | after     | Change |
| ----------- | ------------ | ----- | ----------- | --------- | ------ |
| Lazy K      | 422          | 377   | 2,105,290   | 2,080,248 | -1.2%  |
| Main Street | 526          | 433   | 2,891,456   | 2,510,015 | -13.2% |
| Stockade    | 363          | 409   | 1,374,346   | 1,516,125 | +10.3% |

Draws: -35, -96, +42 on the phone; -45, -93, +46 on the desktop.

## Asks

For the material lane:

- Grass wants a wind gain of its own. Sway goes with height squared, so
  short tufts stand still.
- Thin blades vanish at distance. A minimum width on screen, and a far
  ground tint that matches the grass, would carry the field further.
- The ground between plants is blank: it needs grain, pebble flecks and
  colour patches in the terrain material. Placement cannot fix this.
- A sand drift (a lighter wedge) where rock and walls meet the ground.
- Grain inside large flat facets of rock.
- Leaf `wrap` lighting is not on the base yet. In these ten frames the base
  and the default renderer differ little (see `pair-base-*.jpg`), and
  nothing looked wrong on the base alone.

For the perf lane:

- The near shadow pass picks a far block by one bounding sphere. Blocks are
  bucketed by x and z only, so statics on the canyon floor and the mesa top
  share a sphere 140 to 290 m across, and whole prop blocks are drawn into
  the near shadow map. Bucket by altitude, or test the pieces.
- A far level for scatter kinds. Scrub ends at 125 m; a static stand-in was
  tried and removed because it swelled the cell bounds.

## Still weak

- Sagebrush does not yet read as sagebrush. It went through seven designs;
  the present two-headed leafy dome is the best, and still reads as agave
  at some angles.
- Juniper reads as stacked dark masses more than as a twisted tree.
- Cottonwood variants differ mostly in colour.
- Willow streamers read as heavy bunches.
- The range by the road (`pair-range.jpg`) is thinner in trees than before.
- Talus aprons are present but low; they do not yet bank up the wall.
- The river has no cobble bar or driftwood line.
- From the High Rim lens the country is too far to show the change.
- The rock rework was not put before a fresh critic.
