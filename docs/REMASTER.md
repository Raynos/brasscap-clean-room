# Remaster: Brasscap Mesa

A graphics remaster takes this room to the maximum look and feel, by
`docs/HOW-TO-GRAPHICS-BIBLE.md`: its ten laws first, then each area's
section whole before building in it. A next round starts when Jake
says so, not before. This room has had one remaster already (the night
of 2026-12-02, `390b2ef` to `55cc218`); much of the bible's proven
code comes from it. Start from where it left off, below.

## Keep

The long sunset and its long shadows, the world's layout and the train.
The sun never moves here, so the time-of-day keys come down to
one key and the dust storm.

## What reads as prototype

Graphics scored 6.7 of 10 at `549e32a` before the remaster; the blind
re-review after it scored graphics 7.00 and the room 6.82. What it
still names: rock that reads as a flagstone stencil, far mesas with
painted edges, an empty far plain, a dust storm of one muddy value,
plants that do not read as leaves, no contact shadow on the phone.

## Where the picture is made today

- `src/base/`: the render base on `WebGPURenderer` (`gfx.ts`: tiers,
  pipeline, post; `light.ts`: sun tiers, fill light, lamps; `mat.ts`:
  the lit node material; `air.ts`: sky, fog, clouds; `ports.ts`: the
  bridge for old shaders, ten of which remain).
- `tools/bake`: the terrain bake (density, sky visibility, AO). Form
  changes to rock belong there, not in `mat.ts`.

## Numbers to beat

- Jake's iPhone 17 Pro: 58 to 60 fps at 671k triangles and 184 draws.
- `NEXT.md`, a phone-sized desktop viewport: the town at 844 draws and
  2.0M triangles. That is the worst view to fit.

## Already in the room

- `tools/media/`: the capture kit that shoots `docs/media/`. Use it for
  the baseline and every re-shoot.
- `tools/look.sh` for quick looks; `tools/storyrun.sh` proves the main
  quest still runs.
- `npx tsc --noEmit`, `npx vitest run` and `npx vite build` must stay
  green.

## Jake's picks, 2026-12-02

- Desktop runs three's newer renderer (`WebGPURenderer`); the phone is
  measured and falls back only if it cannot hold 60 fps.
- A bake of the room's own code may ship.
- One licensed font family is the only outside file.

## First five from the bible

1. **Bible §5.13, ledges in the mesh**: push hard beds out of the
   wall in the bake's density function (the dunes room's recipe); this
   is law 1 and the re-review's first fault.
2. **Bible §5.13, impostor far mesas**: render the zone's own buttes
   into cards or keep low-poly meshes on a ring, in the same fog.
3. **Bible §5.13, far scatter**: an `InstancedMesh` per species to
   2 km, in clumps, for the empty plain.
4. **Bible §3.7, the storm as depth bands**: near dark, far bright, a
   sun lobe and a sky gap, instead of one colour (law 8).
5. **Bible §2.4, contact on the phone**: a stronger disc or capsule
   shadows, measured on the phone tier (law 10).

## Traps that apply

- Rock relief in `mat.ts` again (bible §4.2): it failed eight rounds.
- Tuning shade colour to the paintings (law 3, bible §2.5).
- The bridge as a home (bible §1.6): port the last ten old shaders.

## One night, in order

1. Read the bible's §11 and write the read receipt for §5 and §3.
2. Ledges in the bake; re-bake; shoot the canyon and the Needle.
3. Far mesas as geometry; far scatter; shoot the high rim.
4. The storm as bands; shoot the storm frame.
5. Phone contact; shoot the phone tier at every hero frame.
6. A blind critic round; hand over per §11.1.
