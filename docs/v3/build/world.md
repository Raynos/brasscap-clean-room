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
- The rock is Jake's choice, rich bands of cream, ochre and mauve, near and
  far, held calm in the lowest 6 m. `?rock=plain` and `?rock=calm` still work.
- The train's bore and Underhalt are one rock, in blocks with clefts between,
  with twice the lanterns.
- Seven grounds of their own, with nothing more to download: the Stage Road,
  Boot Hill, the Needles, the Lazy K, the Sorrow's banks, east of town, the
  High Rim.
- Steep slopes are drawn as the wall's rubble, not as a flat sheet of earth;
  joints differ in weight; boulders on a bank no longer hang in the air.
- The narrow workings have a floor of plum light: walls and bends can be read
  between two lamps. Underhalt's hall is as it was.
- The stair to the Mission Gate stands on rock, not on ten metres of courses.
- The plain hides what lies under it: no bushes hang over the canyon.
- `tools/world/look.mjs` fails if a shader is refused, or hands on more than
  15 values from corner to pixel. The card's limit is 16.

## Measured

| Main Street, simulated phone | Plan      | Now     |
|------------------------------|----------:|--------:|
| Triangles, ceiling           | 1,039,000 | 605,775 |
| Triangles, aim               |   700,000 | 605,775 |
| Draws                        |       314 |     275 |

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

- The Cistern's well is open, but its neck (y 333 to 335) is about 2.1 m wide
  and half a metre off its axis.
- The foot of the Anvil at the Lazy K is still plain where it leans.
- Part of the butte's flank is redder than painted.
- The lantern warms the tip of the Queen's muzzle in the bite, and makes a
  bright spot on the tunnel's roof on ordinary rides.
- Some clefts on bent faces wander, for they follow the map and not the face.

## Next

1. Frame time of Main Street on a quiet machine, old build against new: the
   cost of the bands, the grounds and the light on the walls is not known.
2. A round neck for the Cistern's well, at the next bake.
