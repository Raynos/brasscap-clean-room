# Props lane: built things show what they are made of

The blind critic (docs/look/critic/r1) said built surfaces had no material,
windows were blank bright panels and lanterns were bare glowing squares. This
pass answers that for everything built except the town's house walls and
roofs. No new meshes or materials: all of it is vertex colour and a few flat
quads inside the Dresser's existing cell meshes.

Each `*-before.jpg` / `*-after.jpg` pair is the same camera on the same
commit, with only this lane's files rolled back in the "before".

## What changed

1. Windows and lanterns (`src/world/props/town.ts`). A lit window shows a
   room: dark below the sill line, a lamplit wall, the lamp, drapes or a
   blind or a half curtain, dark sash bars, a casing of four boards with the
   glass set back. A dark window holds the sky. A lantern is a brass font, an
   iron pan, four tapered panes with the flame low in them, guard wires, a
   cap and a bail; every lamp in the place files goes through `lanternBody`.
2. Paint. Main Street has a mustard, a red, a green, a cream and a blue
   front; trim is off-white (`PAINT.pale`), never brighter than a lit window.
3. Street furniture. Barrels and the tank are coopered (staves, hoops, a
   set-down head); crates and troughs are boards with gaps; the wagon has
   spoked wheels in iron tyres, plank sides and sagging canvas; the water
   tower is braced and bolted with a ladder; the well is coursed stone under
   a shingled roof (`roofPlane`); tents have seams, guys and a dark inside.
4. Timber (`src/world/props/joinery.ts`: `tbox`, `trod`, `beam`, `baulk`,
   `planks`, `plate`). Every wooden box, rod and beam in the canyon,
   crossings, mines, camps, ranches and the trestle is a sawn member: each
   face its own tone, shaded along the grain, pale end grain, boards shaded
   across their width so joints read, treads dark underneath. Stair-tower,
   headframe and trestle legs are squared, worn at the arris, with bolted
   iron plates where girts meet them. Outdoor timber is a darker red-brown.
5. Masonry (`mbox`, `plasterFace`). The mission's walls and tower wear a
   skin of plaster: stained at the foot, cracked, fallen under the broken
   crest and in patches to courses of adobe brick. Stone and adobe blocks
   are lit along the top and dark in the bed joint; low courses at Perdition
   and Boot Hill carry the red of the ground.

## Budget

Desktop, `tools/budget.sh`, two servers side by side at commit fad2c29:
"before" has this lane's files at their state before the pass (6189265).
The limit for the lane was +12% triangles and +0 draws per lens.

| lens        | draws b/a | tris before | tris after | change |
| ----------- | --------- | ----------- | ---------- | ------ |
| main-street | 439 / 438 | 2,499,657   | 2,527,946  | +1.1%  |
| saloon      | 362 / 362 | 1,499,366   | 1,520,847  | +1.4%  |
| canyon      | 382 / 382 | 1,651,413   | 1,664,575  | +0.8%  |
| mission     | 322 / 322 | 1,513,463   | 1,544,054  | +2.0%  |
| perdition   | 328 / 328 | 1,636,775   | 1,650,100  | +0.8%  |
| camp        | 407 / 407 | 1,496,753   | 1,507,906  | +0.7%  |
| depot       | 381 / 381 | 2,082,549   | 2,104,074  | +1.0%  |
| hollow      | 242 / 241 | 593,791     | 610,229    | +2.8%  |

Most of the timber and masonry costs nothing: `tbox` and `mbox` are twelve
triangles as a box is, and a `trod` is never more than the capped rod it
replaces.

## Still weak

- Camp: the palisade logs are as they were; this pass
  only reached its rails and the watchtower members.
- Perdition: the jail is toned stone blocks, not the cracked plaster of the
  target; the chapel and the shacks keep their own board helpers; the gallows
  deck has no nail heads.
- Mission: the arches, the cloister columns and the belfry are toned blocks
  without plaster; this pass added no vigas and no tile roof; the stained base
  is mostly hidden by the stone footing.
- Timber in the canyon's shade is flatter than the target: ambient light
  fills the shaded faces, so a post's dark side is only a little darker than
  its lit one. Baked tones help; the rest is the renderer's.
- A lit window in direct low sun washes out toward the wall colour.
- The window figure is a paper cut-out; from the side it has no depth.
- Barrel and tank staves read close up and merge beyond about fifteen metres.
- `src/world/places/mines-south.ts` got the wooden boxes but not the sawn
  rods (another lane had the file open).
