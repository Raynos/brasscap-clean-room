# What the eight sibling rooms do better, and how to bring it here

Section 5 of `docs/plans/fable-2026-12-02-brasscap-remaster.md`. Each room
was read at its stills and then at the code that makes the picture. Every
entry says what the trick is (file, function, the numbers that matter),
whether it beats what Brasscap draws today, and how to build it here.

The siblings live beside this repo in `game-demos/` and were only read.
Paths below that start with a room's name are in that room's checkout
(`cratefall` is `showcase-zone-clean-room`).

Brasscap frames are from commit 9ab9fda plus the lanes then in flight,
desktop view, shot with `tools/look/sib.sh`.

## The short of it

| Room | Trick | Beats ours? | Goes to |
|---|---|---|---|
| Signal Dunes | Rock as stepped beds, no crack net | Yes, up close | Lead 2 |
| Mossgate | Glow lights the floor; lit crystals | Yes | Lead 1, lane |
| Nalati | A herd in one draw | Yes, for life | Lead 5, lane |
| Driftwood | Pale shore, travelling lap lines | At the bank | Lead 4, lane |
| Pine Hollow | Shafts placed in the world | Yes | Lead 3 |
| Sky Reach | Clouds as lit geometry | Yes, for depth | Lead 6 |
| Nine Dragon | Lamp colour baked into a map | Yes | Lead 1, 7 |
| Cratefall | Baked lamp pools with direction | Yes | Lead 1 |

One finding outweighs the rest. Three rooms that were built apart
(Mossgate, Nine Dragon, Cratefall) each ended up baking the light of
every fixed lamp and glowing thing into a top-down map that every surface
reads. That is why their floors are lit and coloured under a lantern and
ours are not. Brasscap spends 48 real point lights per fragment on the
desktop (12 on the phone), every slot is in use in every frame shot for
this study, and it still has dark places, because only the nearest
lamps are alight at once. This is recipe 1 for the lead.

"Lane" means the part that lives outside the renderer is this lane's to
build; what was built is under "What was ported" at the end.

## Budget before any port

`tools/budget.sh -l sib-before lazy-k main-street camp hollow`:

| View | Lens | Draws | Triangles |
|---|---|---:|---:|
| phone | lazy-k | 352 | 1,640,203 |
| phone | main-street | 392 | 2,450,813 |
| phone | camp | 403 | 1,644,790 |
| phone | hollow | 253 | 705,482 |
| desktop | lazy-k | 373 | 1,974,033 |
| desktop | main-street | 439 | 2,515,409 |
| desktop | camp | 407 | 1,506,617 |
| desktop | hollow | 241 | 609,517 |

The lane may add 8% triangles and 10 draws to each.

---

## 1. Signal Dunes: rock that is built of beds

![Signal Dunes beside Brasscap](signal-dunes.jpg)

**The trick.** A wall is a mesh of its own round each massif, and its
shape comes from the hardness of the bed at each height.

- `signal-dunes/src/world/rocks.ts`, `buildMassifGeometry(m, terrain)`.
  A column of vertices every 0.85 m of perimeter (90 to 320 columns), a
  row every 0.8 m of height (20 to 90 rows), three rows of cap.
- `hardness(y)`: beds `bandH = 7.5` m thick, each with a random hardness,
  and the change from one to the next happens in the top 13% of the bed
  (`smoothstep(0.86, 0.99, t)`). That hard edge is the whole look: a bed
  is a step, not a wave.
- The wall is pushed out by `max(0, hard - 0.6) * 4.2` and cut back by
  `max(0, 0.3 - hard) * 1.6` metres, so hard beds stand as ledges and
  soft ones are undercut. The cap rock overhangs 1.5 m at 90 to 94% of
  the height.
- Buttresses: `fbm2(angle * 0.045, y * 0.008) * 5` m. Columnar joints:
  columns `cw = 4.6` m wide, each set back by up to 1.2 m (and 0.75 m
  more per 9 m of height), with a groove 1.3 m deep over 11% of the
  width between two columns. Chimneys cut 3.2 m.
- Talus is part of the same mesh: the lowest `talusFrac = 0.1` of the
  height flares out by `min(5, height * 0.1 * 1.25)` m on a curve
  `pow(t, 1.25)`, and carries an `aDust` attribute that paints it sand.
- `makeRockMaterial` / `ROCK_FRAG`: the bed a fragment lies in is
  `sy = y + (noise(xz * 0.017) - 0.5) * 3 + dot(xz, (0.035, 0.022))`,
  so beds wander 3 m and dip across the country. Colour is three rows of
  noise read at `sy * 0.017`, `0.071` and `0.29`. On top: laminations
  `sin(sy * 5.5 + b3 * 9)` at 16%, partings `fract(sy * 0.42 + b2 * 1.5)`
  as dark grooves at 26%, vertical varnish streaks at 24%, dust on flats
  where `N.y` passes 0.55 to 0.86. The normal is blended 22% to the
  facet (`uFacet 0.22`). Palette: dark `0x8e5e48`, light `0xcf9c78`,
  dust `0xc69a6a`.
- Sand (`src/world/terrainMesh.ts`): ripples in the wind's frame,
  `cos(p + 0.55 cos p)` at 0.3 m and 1.7 m, kept off the lee faces;
  glitter `smoothstep(0.69, 0.76, noise) * pow(ndh, 5) * 2.4` between 18
  and 70 m; the normal flattened `N * (1, 0.7, 1)` for a crisp
  terminator on a dune.

**Does it beat ours?** Up close, clearly. Our walls are smooth voxel
skin painted with a Voronoi crack net (`terrainNode` in
`src/base/mat.ts`, the `column` and `course` reads of `detailTexture()`,
dial `joint`) and a tilted-block normal (`facet = 0.45`). It reads as
crazy paving on every wall of the Lazy K and the canyon. Theirs reads as
sandstone because the lines run with the beds and the shape steps where
the colour does. At distance (the Needles, the high rim) our banded
mesas hold their own, and our strata palette is richer than theirs.

**Port.** The shape is the density function and the paint is the terrain
material: both are the lead's, see "For the lead" 2. In this lane only
the talus could be answered: an apron that banks up the wall (see
"What was ported").

## 2. Mossgate: glow that lights what it stands on

![Mossgate beside Brasscap](mossgate.jpg)

**The trick.** Everything that glows registers a pool of its colour, the
pools are baked into one map for the zone, and every underground surface
reads the map.

- `mossgate/src/world/undergrowth.ts`, `crystals(ps, r, s, col, top,
  lit)`: three to five six-sided prisms leaning 0.15 to 0.65 rad, height
  `s * (0.6..1.7)`, width `h * (0.13..0.19)`. Each runs from a deep
  colour at the root to a pale one at the tip, glows a little along the
  shaft (`lit * (0.05..0.17)`) and most at the cone (`lit * 0.3`).
- Per-zone palettes in `FLORA`: glowworm `0x2f6fe0` to `0x78c0ff`,
  coldhearth `0x5a9ae0` to `0xa8d8ff`, deep `0x7a5ce0` to `0xb8a4ff`.
  Saturated at the root, never white.
- `GlowPool {x, z, radius, r, g, b}`: `pool(x, z, 7, cry, 0.8)` for a
  crystal cluster, cap radius `* 2.2 + 3` for a toadstool, 4.5 m for
  small shrooms.
- `src/world/maps.ts`: the pools are baked into `WorldMap.tex`, a
  top-down RGBA map of the whole zone. Ambient pools combine by `max`
  (so a field of mushrooms does not burn out), fire and lantern light by
  sum.
- `src/render/glsl.ts`: every surface underground adds
  `caveLight = map.rgb * 2` as
  `uCaveAmb * (0.6 + 0.4 N.y) + caveLight * (0.32 + 0.72 *
  smoothstep(-0.7, 0.9, N.y) + 0.26 * side)`: floors take it in full,
  walls a third, and the fog takes `caveLight * 0.16`.
- Glowworms: one `THREE.Points` per room, 600 to 5,200 points hung 0.12
  to 0.62 m under the ceiling, clustered by
  `sin(x * 0.31 + z * 0.17) * sin(x * 0.11 - z * 0.29)`, size
  `1700 * (0.1 + 0.07 seed) / depth` clamped 2.5 to 44 px, twinkling,
  additive, a core and a halo.

**Does it beat ours?** Yes. Their floor is blue where the crystal is
blue and amber where the fire is; the roof has depth because it is full
of small lights. Our Mother Lode crystals were chalk-pale obelisks with
a white bar down one edge, standing on a wall of busy white marbling
(material 4 in `terrainNode`), and they lit nothing.

**Port.** Geometry and palette are this lane's: see "What was ported".
The map that makes the floor take the colour is "For
the lead" 1; the marbling is "For the lead" 8.

## 3. Nalati: a herd in one draw call

![Nalati beside Brasscap](nalati.jpg)

**The trick.**

- `nalati/src/actors/quadruped.ts`, `QuadMesh`: one `InstancedMesh` for
  a whole kind of animal. Four per-instance vectors (`aAnim`, `aAnim2`,
  `aCoat`, `aCoat2`) carry gait phase, gait, turn, head, rear and coat.
  The vertex shader moves the legs, neck and tail from those numbers and
  the rig's hip, knee and fetlock points (uniforms `uHip`, `uKnee`,
  `uFet`). Two hundred galloping horses are one draw.
- `src/game/ai/herd.ts`: the herd is typed arrays, not objects. States
  graze, walk, alert, run; gaits at 0, 1.6, 3.8, 7.5 and 13 m/s.
- `src/world/grass.ts`: three rings of instanced tiles that follow the
  camera (8 m tiles at 105 blades per square metre fading at 13 to
  22 m; 20 m tiles at 17 fading at 42 to 58 m; a far ring at 2.4).
  Blades are placed and coloured in the vertex shader from the same
  `grassColor` the ground is painted with, so the meadow at your feet
  and the meadow on the far hill are one colour. Each blade fades at its
  own distance (no pop line), turns 62% to the camera, and grows wider
  with distance (`1 + dist * 0.012`) so it never thins to a shimmer.

**Does it beat ours?** For life, yes: the Lazy K is a cattle ranch with
no cattle in the frame. For grass, their meadow beats our tufts, but a
dense meadow is the wrong country for Brasscap; what carries over is the
rule that a blade takes the ground's colour and holds a minimum width.

**Port.** Standing and grazing cattle modelled into the static cell mesh
are this lane's (no draws; see "What was ported"). A herd that walks is
"For the lead" 5.

## 4. Driftwood: the water's edge

![Driftwood beside Brasscap](driftwood.jpg)

**The trick.** `driftwood/src/render/water.ts`.

- The sea is a grid of 2.5 m cells with alternating diagonals, moved per
  vertex, shaded per facet, so the surface itself is faceted like the
  land.
- Four depth bands: shore `0x9ff5e3`, shallow `0x35d9c9` from 0.15 to
  1.6 m, mid `0x1396c9` to 8 m, deep `0x0b4fa6` to 36 m.
- Foam is three things: a shore line `1 - smoothstep(0, 0.32 + 0.4 n,
  depth)`; lap bands that travel in to the beach,
  `fract(depth * 0.7 + t * 0.33 + n * 0.9)` where the water is 0.1 to
  3.4 m deep; and crests.
- Whole facets glint: `smoothstep(0.985, 0.995, dot(R, sun))`.
- Opacity 0.32 at the shore to 0.93 at 6.5 m: the sand shows through the
  shallows.

**Does it beat ours?** In the open water it is about level: the river
port (`river` in `src/base/ports.ts`) already has colour by depth, bank
foam, crests and glitter. Theirs wins at the edge: a pale band of clear
water over sand, and lines that move toward the bank. And their beach is
dressed; our bank was bare sand meeting water in a straight line.

**Port.** The bank's cobble bars and driftwood are this lane's (see
"What was ported"). The lap lines are "For the lead" 4.

## 5. Pine Hollow: light you can see in the air

![Pine Hollow beside Brasscap](pine-hollow.jpg)

**The trick.** `pine-hollow/src/world/atmos.ts`, `src/core/gfx.ts`.

- Shafts are placed in the world, not found on the screen: 240 instanced
  quads (150 on the phone), 1.6 to 5.8 m wide and 42 to 82 m long, laid
  along the sun's direction, turned about that axis to face the camera,
  additive. Opacity `a * (0.2 + 1.5 * fwd^2)` where `fwd` is how nearly
  you look up the beam; they fade in over 3 to 14 m and out over 60 to
  170 m. Colour `(1.0, 0.74, 0.42) * 0.3`. They stand on paths, banks
  and clearings, where a person looks.
- Motes: 600 points (320 on the phone) in a box 26 by 14 by 26 m that
  wraps round the camera, lit `0.12 + 0.9 * fwd^3`.
- Fog (`phFogEval`): density falls with height, `exp(-(y - 4) * 0.02)`,
  taken at the camera and at the fragment and averaged, then
  `mix(0.14, 1.0, avg)`; plus a far term `(dist * fogFar * 0.5)^2` that
  closes the distance without greying the middle. The sun scatters into
  it at `s^8 * 0.5 + s^32 * 0.8` in `(1, 0.62, 0.3)`.
- Screen rays: 32 taps from highlights over 0.7 with a soft knee.

**Does it beat ours?** Yes, on depth. Their frame has four planes of air
between the camera and the far trees. Ours has screen-space shafts
(`gfx.ts`, 24 steps toward the sun counting open sky), which vanish the
moment the sun is off the screen, and a dust layer in `fogAmount` that
is thin at the dial's 0.55. The canyon floor, which is all in shade
under a lit rim, is the place this would pay most.

**Port.** Needs a material of its own: "For the lead" 3.

## 6. Sky Reach: clouds with volume

![Sky Reach beside Brasscap](sky-reach.jpg)

**The trick.** `sky-reach/src/render/sky.ts`.

- A cloud sea: one disc 9,000 m across, shaped by `billow` noise and lit
  by its slope toward the sun, `(n - n(p + sunDir * 22)) * 5`.
- 300 and 620 instanced puffs (squashed icospheres 26 to 60 m and 50 to
  130 m) that breathe and melt into the sea.
- 22 cumulus towers round the zone from `buildTower(rng, radius,
  height)`: piles of displaced icospheres, bottoms squashed to 0.55,
  radius 110 to 240 m, 1.5 to 3.2 times as tall; and 9 banks at
  mid-height.
- `CLOUD_FRAG`: three tones (lit, shade, deep).
  `lit = smoothstep(-0.45, 0.8, ndl + noise)`, the deep tone comes in
  underneath by `N.y`, and a gold lining
  `fresnel^2 * (0.08 + 1.25 * toSun^3) * 0.55`.

**Does it beat ours?** For depth, yes: their clouds have a lit side, a
shaded side and a dark base, and they slide against each other as you
move. Ours are painted in `skyBackground` (`src/base/air.ts`): good
streaks and colour, but flat, and the far mesas are painted in the same
plane. The streaked sky suits a desert evening better than a cloud sea
would; what we want from Sky Reach is a few towers on the horizon.

**Port.** Needs a material that the fog does not wash out: "For the
lead" 6.

## 7. Nine Dragon: lamps that colour the street

![Nine Dragon beside Brasscap](nine-dragon.jpg)

**The trick.** `nine-dragon/src/render/shared.ts`,
`src/render/materials.ts`, `src/world/signs.ts`.

- `neonAt(wp)` reads `uLightGrid`: a 3 by 3 atlas of top-down colour
  maps, one per 54 m of height over the 500 m zone. The light is
  `c * c * 5 * att` with `att = 1 / (1 + h^2 * 0.0018)`, `h` being the
  height above the map's level.
- Every surface adds `neon * (0.5 + 0.5 * (1 - n.y))`: walls take more
  than floors, since signs hang on walls.
- Wet ground reads `neonAt` four more times along the reflected ray at
  2.2 m steps. That is the long vertical streak of colour under every
  sign. `spec = refl * (0.2 + 1.9 * fresnel) * wet`; puddles are
  `smoothstep(0.52, 0.57, fbm)`; wet albedo is 0.36 of dry.
- Signs are one 2048 px canvas atlas: tube in red, frame in green, plate
  in blue, with a halo stroke 0.16 of the glyph size and a tube 0.055.

**Does it beat ours?** Yes, at the thing Brasscap most needs: a lantern
there puts its colour on the ground and the wall beside it. Since the
lamp falloff change (3cb0848) the Hollow reads far better than it did,
but it is one orange; the red lanterns and the yellow ones light the
ground alike because only a few are real lights at a time.

**Port.** "For the lead" 1 (the map) and 7 (the streaks, for standing
water in the pump house and the Mother Lode pool).

## 8. Cratefall: the most complete lamp bake

![Cratefall beside Brasscap](cratefall.jpg)

**The trick.** `cratefall/src/gfx/lighting.ts`, and the log of sixteen
experiments in `cratefall/docs/LOOK.md`.

- `addLamp(x, y, z, r, g, b, power, width)`, `addPool(...)`,
  `bakeLamps(ground, gain = 13)`. The result `lampTex` is six 512 px
  layers: three altitude layers of colour and lamp height, and three of
  the mean offset to the light and height above ground (`LAMP_MAX 8`,
  `OFF_MAX 12` m).
- Falloff on the ground:
  `gain * win^2 * (hl + 0.6)^2 * min(1, hl / 2.5) / ((d^2 + 3)(d^2 + 1))`
  with `hl` the lamp's height over the ground; reach
  `min(24, 6 + 9 * sqrt(power))`; hue pushed (saturation 1.6) with a
  soft shoulder at 1.5 so a pool keeps its colour instead of going
  white.
- Because the map also holds where the light is, the fragment turns
  colour and offset into one direct light with a direction: a wall
  facing the lamp is lit, its back is not. That is what Mossgate and
  Nine Dragon lack.
- The far range is real mesh (`src/world/vista/ranges.ts`, `rangeH`, 215
  to 610 m out, about 51,000 triangles in 12 sectors), so it parallaxes.

Lessons from its log that bear on us:

- Paint on rock failed twice. "It needs form, not paint." That is the
  crack net here, and it is why recipe 2 moves the density function and
  not only the material.
- Flat decals on the ground are invisible at eye height.
- Baked pools paid off more than any other single change.
- Its move to `WebGPURenderer` was tried and not adopted: the page hung
  with 200 packed chunk meshes, and 123 shader programs wanted
  rewriting. Brasscap is across that river already; of the nine rooms
  it is the only one on node materials.
- It leans on image textures, which Brasscap may not ship.

**Does it beat ours?** At night lamps and their pools, yes.

**Port.** "For the lead" 1.

---

# For the lead

In the order I would do them. None of the node code below has been run:
it is written against the names in `src/base/` as of 3cb0848 and wants
a look at each step.

## 1. Bake the fixed lamps and glows into a pool map

**Why first.** It answers the three dark places (Hollow, pump house,
Mother Lode), "lamps as bare squares", and the light balance in town at
once, and it gives time back: 48 point lights per fragment become one or
two texture reads. Three siblings arrived at it independently.

**What.** A new `src/base/pools.ts`, called once after the world is
dressed (the lamps are already gathered in `Dresser.lamps`, 74 call
sites, and handed to `lights.add` in `src/world/world.ts:59`).

```ts
// src/base/pools.ts
// Fixed light, baked: four height bands of the zone at 2 m a texel.
// rgb is the light a floor takes there; a is the lamps' mean height / 512.
const W = 250;
const BANDS = [70, 190, 290]; // floor and low mines | benches, the Hollow | tops | caps
const data = new Uint16Array(W * W * 4 * 4); // half floats
const tex = new THREE.DataArrayTexture(data, W, W, 4);
tex.type = THREE.HalfFloatType;
tex.minFilter = tex.magFilter = THREE.LinearFilter;

export interface Pool { x: number; y: number; z: number; r: number; g: number; b: number; reach: number; sum: boolean }

export function bakePools(pools: Pool[], heightAt: (x: number, z: number) => number): void {
  // for each pool, for each texel within its reach:
  //   hl  = clamp(pool.y - ground, 0.5, 8)         the lamp's height over that ground
  //   d2  = dx*dx + dz*dz
  //   win = 1 - smoothstep(0.6 * reach, reach, sqrt(d2))
  //   e   = win*win * hl / pow(d2 + hl*hl, 1.5)    what a floor receives from a point
  //   sum ? rgb += col * e : rgb = max(rgb, col * e)   lamps add, glows take the brightest
  //   a   = mean of pool.y weighted by e
  // then push the hue (saturation 1.5) and shoulder at 1.5, as Cratefall does
}

const band = (y: any) => float(0).add(step(BANDS[0], y)).add(step(BANDS[1], y)).add(step(BANDS[2], y));
/** The light of the fixed lamps and glows at the fragment being shaded. */
export const poolLight = Fn(() => {
  const wp = positionWorld;
  const t = texture(tex, wp.xz.div(500)).depth(band(wp.y));
  const dy = wp.y.sub(t.a.mul(512));
  // half as bright 6 m above or below the lamp: the floor over a mine is not lit from under
  return t.rgb.div(dy.mul(dy).mul(0.03).add(1));
})();
```

In `MesaAmbientNode.setup` (`src/base/light.ts`), after `cave`:

```ts
const pool = poolLight;
// floors take it in full, walls about half, roofs a third (Mossgate's weights)
const facing = mix(0.32, 1.0, smoothstep(-0.7, 0.9, n.y));
builder.context.irradiance.addAssign(pool.mul(facing).mul(Math.PI * dial('pool', 1)));
```

and in `fogAmount` (`src/base/air.ts`) the air near a lamp can take a
sixth of it: `col.addAssign(poolAt(midPoint).mul(0.16))`.

Then the constant cave term can take the place's colour instead of one
brown: bake a second, wide pass of the same pools at 30 m reach and 15%
strength into the map (or read the map at `.bias(4)`), and write
`cave = vec3(0.06, 0.04, 0.036).add(wide.mul(0.2))`. The Mother Lode
then fills with cold blue and the Hollow with amber without a line of
place code.

**What to feed it.** Every `d.lamps` entry with `sum: true`, reach
`radius * 1.6`. Glows register from place code, as in Mossgate: a
crystal stand knows its position, colour and size, so a
`d.glow(x, y, z, colour, reach)` on the Dresser that pushes to a list is
all the place files need.

**Then cut the real lights.** `Lamps.update` should skip lights whose
`ttl` is `Infinity`, and the tier's `lamps` can drop from 48 to 8: gun
flashes, dynamite, a carried lantern. Fixed fires lose their flicker on
the ground; if that is missed, multiply `pool` by
`1 - 0.05 * sin(time * 11 + wp.x * 3.1)` where its red is well over its
blue.

**Direction (second pass).** Cratefall also stores the mean offset to
the light, so a wall facing the lamp is lit and its back is not. Add a
second array texture with `xyz = offset / 12`; then
`ndl = max(dot(n, normalize(offset)), 0)` replaces `facing`.

**Cost.** No draws, no triangles. Two 250 by 250 by 4 half-float
textures, 4 MB together. One read per lit fragment (two with the wide
term), and 40 fewer light loops.

**Check.** The band edges at 70, 190 and 290 m must fall where nothing
is lit; if a place straddles one, read both bands and add them, since
each is cut off by its own lamp height.

## 2. Rock as beds: retire the crack net

**Why.** It is the critic's top item and it is on every wall in the
game. Cratefall tried to fix rock with paint twice and failed; Signal
Dunes fixed it with shape first and paint that follows the shape.

**Paint** (`terrainNode` in `src/base/mat.ts`). Keep the strata lookup
(`yy`, `strataTexture()`): it is the best thing on the wall. Replace the
`column` and `course` lines (the four `rock.mulAssign` that read `D(...)`
for tone and joint) with lines that run along the beds:

```ts
// the bed a point lies in: it wanders with yy already; add a gentle dip across the country
const sy = yy.add(dot(wp.xz, vec2(0.035, 0.022)));
const b2 = N(vec2(0.37, sy.mul(0.071))).g; // beds 14 m thick
const b3 = N(vec2(0.71, sy.mul(0.29))).b;  // leaves 3.4 m thick
const near = fall(70, 240, length(wp.sub(cameraPosition))); // fine lines only shimmer far off
// laminations: thin pale and dark leaves about 1.1 m apart, in some beds and not others
const lam = sin(sy.mul(5.5).add(b3.mul(9)));
rock.mulAssign(float(1).add(lam.mul(0.16).mul(smoothstep(0.35, 0.6, b2)).mul(near)));
// partings: the dark gap between two beds, every 2.4 m, a hand high
const part = fract(sy.mul(0.42).add(b2.mul(1.5)));
rock.mulAssign(float(1).sub(fall(0.0, 0.09, part).mul(0.26).mul(near.mul(0.7).add(0.3))));
// joints: few, vertical, far apart; the old net at a quarter of its strength
rock.mulAssign(float(1).sub(smoothstep(0.3, 0.7, column.r).mul(dial('joint', 0.1))));
```

The varnish line that follows (`along / 9, y / 210`) stays.

**Normal.** The tilted-block normal (`facet = 0.45`) is what makes the
net read as paving even with the dark lines off, because each Voronoi
cell takes the sun on its own. Tilt by bed instead: a hard bed stands
upright, a soft one leans back.

```ts
const hard = N(vec2(0.13, sy.mul(0.105))).r; // the same beds the ledges are cut from, 9.5 m
const lean = hard.sub(0.5).mul(-0.9).add(slab.b.sub(0.5).mul(0.5));
const turn = slab.g.sub(0.5).mul(0.9);
const tilt = side.mul(turn).add(vec3(0, lean, 0));
```

**Shape** (`src/world/density.ts`, `ledge(y)`, then a rebake with
`npx tsx tools/bake/bake.ts`). Today `ledge` is a smooth sum,
`2.3 a(y / 9.5) + 1.15 b(y / 3.1) + 0.3 c(y / 1.1)`. At a 2 m voxel the
two finer terms are below what the mesh can hold; they only roughen.
Make the 9.5 m term a step, as Signal Dunes does:

```ts
/** How hard the bed at this height is, 0 soft to 1 hard; it changes in the top 14% of a bed. */
function hardness(y: number): number {
  const t = y / 9.5;
  const i = Math.floor(t);
  const f = t - i;
  return lerp(bedHard(i), bedHard(i + 1), smoothstep(0.86, 0.99, f));
}
function ledge(y: number): number {
  const h = hardness(y);
  // hard beds stand out as ledges, soft ones are undercut
  return 3.4 * Math.max(0, h - 0.6) - 1.6 * Math.max(0, 0.3 - h) + 1.15 * b(y / 3.1);
}
```

`bedHard(i)` is a hash of the bed's index; make the top bed under each
rim hard so the cap rock overhangs. The terrain material's `hard` above
must read the same table (bake `bedHard` into the alpha of
`strataTexture()` and read it there instead of the noise row), so the
dark parting sits in the undercut and the pale bed on the ledge.

**Cost.** No draws. Triangles within about 3% either way (more ledge,
less roughness). It moves the ground at the foot and lip of every wall
by up to 3 m: anything placed against a wall wants a look after.

## 3. Shafts and motes placed in the world

**Why.** The canyon and every mine mouth are in shade under a lit rim.
Screen-space shafts only exist while the sun is in frame.

**Where they stand.** `src/world/scatter.ts` already has the field for
it: `F.SHADE` (1 where the wall shades the ground). A shaft's foot is a
ground point where `SHADE` goes from 1 to 0 down-sun, off a road by less
than 12 m or within 30 m of a named place. Add the Hollow's roof holes,
mine mouths and the barn door by hand from place code. 150 on the
phone, 240 on the desktop. I can supply the list from this lane the
moment there is a mesh to take it.

```ts
// src/base/shafts.ts
export function shaftMesh(n: number, at: Float32Array /* x y z seed */, dims: Float32Array /* width length strength _ */): THREE.Mesh {
  const g = new THREE.InstancedBufferGeometry().copy(new THREE.PlaneGeometry(1, 1, 1, 1));
  g.instanceCount = n;
  const aAt = instancedBufferAttribute(new THREE.InstancedBufferAttribute(at, 4));
  const aDims = instancedBufferAttribute(new THREE.InstancedBufferAttribute(dims, 4));
  const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false });
  // the beam runs from its foot up toward the sun, and turns about that axis to face the eye
  const s = positionGeometry.y.add(0.5); // 0 at the foot, 1 at the top
  const mid = aAt.xyz.add(air.sunDir.mul(s.mul(aDims.y)));
  const across = normalize(cross(air.sunDir, cameraPosition.sub(mid)));
  const wp = mid.add(across.mul(positionGeometry.x.mul(aDims.x)));
  m.positionNode = wp; // the mesh sits at the origin, unrotated
  const vS = varying(s);
  const vX = varying(positionGeometry.x.mul(2)); // -1..1 across
  m.colorNode = Fn(() => {
    const v = normalize(wp.sub(cameraPosition));
    const dist = length(wp.sub(cameraPosition));
    const fwd = max(dot(v, air.sunDir), 0); // looking up the beam
    const soft = float(1).sub(vX.mul(vX)); // bright down the middle
    const ends = smoothstep(0, 0.15, vS).mul(fall(0.45, 1, vS));
    const a = soft.mul(soft).mul(ends).mul(aDims.z).mul(fwd.mul(fwd).mul(1.5).add(0.2)).mul(smoothstep(3, 14, dist)).mul(fall(60, 170, dist));
    return vec4(vec3(1.0, 0.74, 0.42).mul(a).mul(0.3 * dial('shaft', 1)), 1);
  })();
  const mesh = new THREE.Mesh(g, m);
  mesh.frustumCulled = false;
  return mesh;
}
```

Width 1.6 to 5.8 m, length 42 to 82 m, strength 0.5 to 1.

Motes are the same material on 600 small quads (320 on the phone) in a
26 by 14 by 26 m box that wraps round the camera
(`p = mod(seed * box - cameraPosition, box) + cameraPosition - box / 2`),
lit `0.12 + 0.9 * fwd^3`, and only where `skyVis` is over 0.5 or the
pool map is bright (dust in lamplight underground).

Fog, in `fogAmount`: the dust layer is there (`H = 46`) but the dial
holds it at 0.55 and it has no far term. Pine Hollow's far term closes
the distance without greying the middle ground:
`od.addAssign(pow(dist.mul(air.fogDensity).mul(0.5), 2))`.

**Cost.** Two draws, 480 + 1,200 triangles. The price is overdraw: keep
the distance fades as written so no more than a dozen shafts are on
screen at strength.

## 4. Lap lines and a pale shore on the river

In `river` (`src/base/ports.ts`), beside the existing `edge` foam:

```ts
// clear water over sand at the very edge: the bank shows through, pale
const shore = fall(0.0, 0.5, d);
body.assign(mix(body, vec3(0.5, 0.66, 0.5), shore.mul(0.6)));
// lines that travel in to the bank where the water is under a metre deep
const lapN = vnoise(wp.xz.mul(0.35).add(t.mul(0.05)));
const lap = fract(d.mul(1.4).add(t.mul(0.33)).add(lapN.mul(0.9)));
const laps = smoothstep(0.8, 0.9, lap).mul(fall(0.95, 1.0, lap)).mul(smoothstep(0.05, 0.2, d)).mul(fall(0.5, 1.1, d)).mul(0.5);
```

and add `laps` inside the `clamp(foam...)` of the last mix. Drop the
alpha at the bank (`smoothstep(0, 1.5, d)` to `smoothstep(0, 2.2, d)`)
so cobbles on the bank show through the shallows. Driftwood
uses `depth * 0.7`; our river is narrower and the bank steeper, hence
1.4. No draws, no triangles.

## 5. A herd that moves, in one draw

Cattle modelled into the cell mesh can only stand and graze. To make
them walk,
`litNode` needs a gait in its `positionNode`, as Nalati's `QUAD_VERT`
has. `steerModel` in `src/game/extras/art.ts` is boxes, which makes this
simple: each leg is a box hung from a hip.

```ts
// litNode, when opts.gait: per-vertex aLeg = (leg 0..3 or -1 for the body, metres below the hip, 0, 0)
// per-instance aGait = (phase, strides a second, swing in radians, head down 0..1)
const leg = attribute('aLeg', 'vec4');
const gait = instancedBufferAttribute(opts.gait); // InstancedBufferAttribute, 4 floats
// a walk is four beats: near hind, near fore, off hind, off fore
const beat = select(leg.x.lessThan(0.5), 0.25, select(leg.x.lessThan(1.5), 0.75, select(leg.x.lessThan(2.5), 0.0, 0.5)));
const a = sin(air.time.mul(gait.y).add(gait.x).add(beat).mul(Math.PI * 2)).mul(gait.z).mul(step(-0.5, leg.x));
// swing about the hip: a point `leg.y` below it moves forward by sin and up by 1 - cos
const p = positionLocal.add(vec3(0, float(1).sub(cos(a)).mul(leg.y), sin(a).mul(leg.y)));
```

`Batch` (`src/game/extras/batch.ts`) takes the instances as it does now;
the herd's state is three typed arrays (x, z, yaw) and a state byte, as
in `nalati/src/game/ai/herd.ts`: graze (speed 0, head down), walk
1.6 m/s, run 7.5 m/s when a shot is fired within 60 m. One draw, 20
steers at about 180 triangles.

For grass, one line carries over to the scatter material: a tuft's
width should grow with distance, `1 + dist * 0.012`, so far grass holds
as a tone instead of thinning to a shimmer.

## 6. Cumulus towers on the horizon

Ten to fourteen towers 2.5 to 4 km out, 300 to 600 m across, standing
behind the painted far mesas, each a pile of 12 to 20 squashed
icospheres (detail 1, 80 triangles) built with `MeshBuilder`.

```ts
export function cloudNode(): THREE.Material {
  const m = new THREE.MeshBasicNodeMaterial({ fog: false });
  m.colorNode = Fn(() => {
    const n = normalWorld;
    const wp = positionWorld;
    const v = normalize(wp.sub(cameraPosition));
    const soft = N(wp.xz.div(900).add(wp.y.div(700))).r.sub(0.5).mul(0.5);
    const lit = smoothstep(-0.45, 0.8, dot(n, air.sunDir).add(soft));
    const c = mix(vec3(0.42, 0.27, 0.42), vec3(1.0, 0.72, 0.5), lit).toVar(); // violet shade, peach light
    c.assign(mix(vec3(0.24, 0.16, 0.3), c, smoothstep(-0.9, 0.1, n.y)));        // the dark flat base
    const fr = float(1).sub(max(dot(n, v.negate()), 0));
    const toSun = max(dot(v, air.sunDir), 0);
    c.addAssign(air.sunCol.mul(fr.mul(fr)).mul(pow(toSun, 3).mul(1.25).add(0.08)).mul(0.55)); // gold lining
    return vec4(mix(c, horizon(v), 0.45), 1); // sunk into the haze of the horizon
  })();
  return m;
}
```

Use smooth normals (the puffs are round; facets at this size read as
rocks). One draw, about 16,000 triangles, in every outdoor lens: under
1% of any of them.

## 7. Streaks on standing water

Once the pool map of recipe 1 exists, any wet flat can throw the lamps
back as Nine Dragon's street does: read `poolLight` at four points along
the reflected ray, 2.2 m apart, and add
`sum * (0.2 + 1.9 * fresnel) * wet`. The places for it are the pump
house sump and the pool in the Mother Lode, not the streets: this is a
dry town.

## 8. Calm the silver in the rock

Material 4 in `terrainNode` paints silver as a marbled net over every
face of the Mother Lode (`silverV` from `fall(0.012, 0.05, abs(v1 -
0.5))`), at the same brightness as the crystals, so the crystals have
nothing dark to stand against. Make it veins, not marbling: keep only
the `v2` pockets and a third of the lines
(`fall(0.012, 0.05, ...)` times `smoothstep(0.55, 0.7, N(wp.xz / 23))`),
darken the host rock from `srgb(62, 58, 72)` to `srgb(40, 38, 54)`, and
let the vein glow a little (`emissive` 0.05 to 0.2) so it reads as ore
catching light, not chalk.

---

# What was ported

![What was ported](ported.jpg)

Four things, in two commits. None of them adds a draw: all of it is
modelled into the cell meshes or into kinds that were there already.

**Mother Lode crystals, after Mossgate** (fdade87,
`src/world/places/mines-south.ts`). `shard` no longer shades one pale
silver. A new table `LODE` and `lode(t)` run each column from blue-black
at the root (`0.03, 0.04, 0.12`) through steel blue to a colour over 1
at the point (`0.95, 1.55, 2.3`), so the tip glows blue to ice and the
red stays dark. Each column leans a little to violet or to ice, and its
faces carry gloss, so they take the lamps as metal. The bright bar down
one edge is kept only on the hot columns, short and high up. The hanging
points, the sprays and the Heart's roots use the same table. No
triangles added (most of the bars are gone). Collision is untouched.

**Cobble bars and driftwood, after Driftwood** (a9607be,
`src/world/scatter.ts`). Along the river, in bars a dozen strides long
with bare sand between, worn cobbles lie from 0.5 m under the water to
1.5 m up the bank, thickest at the waterline, dark where they are wet.
Above them, on the strand line, logs lie along the bank in jams of one
to four, now and then a whole snag on its side. Zone-wide: 1,956
cobbles in 19,716 triangles, 16 pieces of driftwood in 822.

**Talus banked up the wall, after Signal Dunes** (a9607be). The fallen
rock used to stop where the ground turned steep. Now blocks lie on the
lowest metres of the face itself (up to `min(4, 1.2 + height * 0.04)`
m), thick at the foot and thinning as the square of the height,
heaviest under the chutes, each sunk deeper the higher it sits. It
counts steep flanks (slope over 0.8) as walls, which the older talus
does not, so buttes have rubble at their feet at last. Zone-wide: 626
blocks in 7,508 triangles. A first pass reached 7.5 m up and read as
plates glued to the face; this one keeps to where a rock could rest.

**Longhorns, after Nalati** (a9607be, `longhorn` in
`src/world/props/nature.ts`). The stampede's box steer in three still
poses (grazing, standing, lying), six hides, most with a pale belt or
blaze. Three stand in the Lazy K's pen, which had a trough, a feed
rack, a salt lick and dung but no cattle; the rest were tried in three
bunches (by the butte, in front of the barn, on the range by the gate)
and stand wherever the sowing found open ground off the roads, which in
the yard itself is little. Twelve head, 3,840 triangles, each with a
post to bump into. From the Lazy K lens one shows by the well. They do not move: see "For the lead" 5.

Everything in a9607be is sown after the last number the older layers
draw, so not one bush or stone that was there before has moved.
`?natoff=sib` leaves the new layers out; `?natlog` now also prints the
tally to the console.

## Budget after

`tools/budget.sh -l sib-after lazy-k main-street camp hollow`:

| View | Lens | Draws | Triangles | Change |
|---|---|---:|---:|---:|
| phone | lazy-k | 352 (+0) | 1,675,526 | +2.2% |
| phone | main-street | 391 (-1) | 2,510,695 | +2.4% |
| phone | camp | 403 (+0) | 1,681,640 | +2.2% |
| phone | hollow | 254 (+1) | 732,620 | +3.8% |
| desktop | lazy-k | 373 (+0) | 2,024,308 | +2.5% |
| desktop | main-street | 439 (+0) | 2,578,501 | +2.5% |
| desktop | camp | 407 (+0) | 1,543,641 | +2.5% |
| desktop | hollow | 241 (+0) | 610,293 | +0.1% |

Every lens is inside the allowance of 8% and 10 draws. The rise is not
all this lane's: other lanes landed timber, props and effects between
the two runs. This lane's whole addition to the zone is about 32,000
triangles, so it cannot be more than 2% of any lens.

## What is still weak, and what went wrong

- The cobble bars are honest but thin. The bank is wide and gentle, and
  the stones are a line at the water, not yet a bar you would notice
  from the trestle. They want the pale shore band of "For the lead" 4
  under them, and could take three times the count.
- The banked talus only shows from close. From across the canyon the
  wall still meets the sand in a clean line; that wants the ledge and
  apron in the density function ("For the lead" 2).
- The cattle are statues. From forty metres they read as a herd, from
  five they do not.
- The Mother Lode's crystals now stand against a wall that is as busy as
  they are ("For the lead" 8).
- Roof glints for the Hollow (Mossgate's glowworms, as small bright
  facets in the cell mesh) were not done: `mines-north.ts` was under
  another lane's hands the whole time.
- Commit fdade87 carries more than its message says. Another lane was
  part way through changing `m.box` to `tbox` in `mines-south.ts` in the
  same checkout, and committing the file took their unfinished edit with
  it. It compiles and the tests pass, but the timber change in that file
  is theirs and is recorded under this lane's message.
