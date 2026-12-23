# World lane: rock, light, sky, ground

Phone numbers are from a simulated phone (402 x 874, `?tier=phone`). There
was no real one.

## What works

- The rock is carved in the density function: jointed cells, ledges by one
  table of beds, clefts closed or cut through, nothing left hanging.
- The bake drops loose rock (147 pieces) and fills shut hollows (235).
  `src/world/islands.test.ts` fails on any new piece that hangs.
- Light: the canyon's shaded walls are plum, the walls at the Halt take the
  light of the cliff across and of the yard, block by block.
- Plain walls are parted into storeys and blocks, with water stains, at no
  cost in triangles or texture reads (the Lazy K, the Needle).
- Main Street has ruts, a puddle, straw and a plum shade (now Paint's).
- Mines are no longer drawn through the rock (`sortRock`, `dress.ts`).
- `?rock=calm` and `?rock=rich` are two other looks for Jake to choose from.
- `tools/world/look.mjs` fails if a shader is refused, or hands on more than
  15 values from corner to pixel. The card's limit is 16.

## Measured

| Main Street, simulated phone | Plan      | Now     |
|------------------------------|----------:|--------:|
| Triangles, ceiling           | 1,039,000 | 609,451 |
| Triangles, aim               |   700,000 | 609,451 |
| Draws                        |       314 |     270 |

| Graphics memory, MB        |  Plan |   Now |
|----------------------------|------:|------:|
| Desktop, Main Street       |   235 | 298.6 |
| Desktop, textures of that  |       | 196.5 |
| Phone, Main Street         |       | 195.3 |
| Phone, textures of that    |       | 106.1 |
| Shadow maps, desktop       |    64 |  52.5 |
| Shadow maps, phone         |       |  20.5 |

- The desktop is 64 MB over the plan. Most of it is textures: the signs
  atlas is 29.3 MB, the antialiased picture 42.9 MB, its depth 21.4 MB.
- The bake takes 2 to 10 minutes, by how busy the Mac is.
- Packed land: opening 1,631,266 bytes, country 4,622,055.
- Frame time on Main Street: not measured on a quiet machine yet.

## What is still wrong

- A flake 7 m tall stands free before the wall past the south rim, at
  (288, 319, 526): the fine mesh, cut off where the coarse one takes over. The
  fix is in `tools/bake/bake.ts`, tried in a bake, and waits for the next one.
- The Cistern's well is open, but its neck (y 333 to 335) is about 2.1 m wide
  and half a metre off its axis.
- The foot of the Anvil at the Lazy K is still plain where it leans.
- Part of the butte's flank is redder than painted.
- The lantern warms the tip of the Queen's muzzle in the bite, and makes a
  bright spot on the tunnel's roof on ordinary rides.
- Some clefts on bent faces wander, for they follow the map and not the face.

## Next

1. The next bake: the shard, and a round neck for the well.
2. Frame time of Main Street on a quiet machine, old build against new.
3. The steps of violet with distance (sheet b03) against the pictures.
