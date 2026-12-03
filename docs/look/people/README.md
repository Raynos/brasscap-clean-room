# People

The drifter, the townsfolk and the outlaws, rebuilt as people in style A:
flat planes, chiselled, layered clothes. Everything is code, seeded, one draw
per body, geometry and vertex colour only. The rig, the bone names, the rest
pose and the `Humanoid` interface are unchanged; no bone was added.

## What changed

- **Head** (`src/chars/head.ts`, `face.ts`): a hand-laid mask of 13 rows by
  14 columns with a brow shelf, sunk sockets, cheekbones, a jaw and a chin;
  on it a nose with bridge, tip and wings, two-plane lips, ears, eyes (white,
  iris, pupil, one catch-light, a lid above and below, a lash line), brows,
  age lines, hair as a shell with cut locks, beards, moustaches, spectacles,
  an eye patch, a pulled-up neckerchief. A `Face` of some thirty numbers is dealt
  from the look and the seed, so age, sex and build move the bone, and the
  right half is a millimetre off the left.
- **Body** (`figure.ts`, `skeleton.ts`): a torso of cross-sections with a
  neck, sloped shoulders, chest and waist; arms and legs with taper, calf,
  knee and three rings per joint; a hand with palm, four curled fingers and
  a thumb (the right closed on a grip, the left hanging open); boots with a
  welt, a stacked heel, a scalloped shaft. Shoulders, hips and chest depth
  vary a few percent by seed.
- **Clothes** (`garb.ts`, `hats.ts`): shirt collar and placket, waistcoat
  with lapels, pockets and a back cinch, duster with storm collar, cape,
  back seam, half belt and split tail, frock coat, poncho with bands and
  fringe, apron, dress, knotted neckerchief, belt and buckle, gun belt with
  cartridges, holster, strap, tie-down and the iron in it, a five-point
  star, spurs on the heel. Every hat keeps its name and has a creased
  crown, a band standing off it and a brim with thickness.
- **Tin** (`tin.ts`): breast and back plate with a keel, rolled rims, rivets
  and the red hand; lapped shoulder lames; bracers, greaves, tassets; every
  helm (bucket, kelly, visor, crest, crown, beak) a riveted pot with its
  own outline. Dents move the facets and the gloss.
- **Kit** (`sculpt.ts`): convex chunks shaded per plane, chained links,
  self-orienting tubes, sheets with turned edges, studs, patches.
- **Budget** (`people.test.ts`): a test builds every look and holds the
  counts below. Enemies are built lean (`look.lean`, set by
  `lookForEnemy`): fewer sides, no turned edges, two finger blocks. Cells
  hidden under hair, a hat, a mask or a poncho are not drawn on anyone.

## Sheets

| Before | After | On the base |
| --- | --- | --- |
| `before-figure.jpg` | `after-turn-larkin.jpg` | `after-turn-larkin-base.jpg` |
| `before-figure.jpg` | `after-turn-drifter.jpg` | |
| `before-bust.jpg` | `after-bust-larkin.jpg` | `after-bust-larkin-base.jpg` |
| `before-talk.jpg` | `after-talk.jpg` | `after-talk-base.jpg` |
| `before-fight.jpg` | `after-fight.jpg` | `after-fight-base.jpg` |

After only: `after-hands.jpg`, `after-poses.jpg` (walk, run, aim, swing,
roll), `after-ride.jpg`, `after-town.jpg`, `after-faces.jpg`,
`after-foes.jpg` and `after-foes-base.jpg`, `after-far.jpg` (30 m, phone),
`after-tin.jpg` and `after-tin-base.jpg`, `after-crowe.jpg`.

Remake any of them with `tools/look/people-sheets.sh` (it lists its sheets
at the top; `PP_PRE='base&'` shoots on the render base).

## Triangles

| Kind | Budget | Lowest | Mean | Highest |
| --- | --- | --- | --- | --- |
| Hero (drifter) | 7,000 | 5,031 | 5,031 | 5,031 |
| Named townsfolk (39) | 5,000 | 3,330 | 3,906 | 4,711 |
| Boss (6) | 5,000 | 4,443 | 4,858 | 4,993 |
| Enemy (43) | 3,500 | 2,028 | 2,995 | 3,486 |

| Body | Triangles | Body | Triangles |
| --- | --- | --- | --- |
| Ada Larkin | 4,671 | Tin cutthroat | 2,850 |
| Kessler | 4,513 | Tin gunhand | 3,292 |
| Mags | 3,436 | Tin rifleman | 3,214 |
| Pim | 3,376 | Tin bruiser | 2,711 |
| Rustler | 3,100 | Tin rider | 3,205 |
| Acolyte | 2,028 | Tin lookout | 3,002 |
| One-Eyed Ezra | 3,486 | Tinplate guard | 2,759 |
| The Deacon | 4,979 | Boiler Bess | 4,993 |
| Ma Hobb | 4,443 | Tinplate Crowe | 4,855 |
| Gentleman Ash | 4,989 | Hanged Judge | 4,889 |

A boss is held to the named budget, not the enemy one: there is one on
screen at a time and it is seen close. Say so if that reading is wrong and
bosses go lean too.

## Asks

For the material lane:

1. **Tin and gold burn out on the default renderer.** Sunlit plate goes to
   one pale value and the vertex gloss barely shows, so dents and rivets
   are lost; on the base the same mesh reads as metal. See `after-tin.jpg`
   against `after-tin-base.jpg`, and `after-crowe.jpg`. I darkened the
   plate's albedo as far as its shade side allows.
2. **Base only: a face under a hat brim.** In the talk shot the brim's
   shadow leaves a hard lit band across the eyes, the rest of the face goes
   near black and the blue neckerchief goes grey. `wrap` is not ported, so
   the shade side has no fill. See `after-talk.jpg` against
   `after-talk-base.jpg`. Not worked round in geometry.
3. **Skin.** Under the gold sun skin went pumpkin orange; `flesh()` in
   `sculpt.ts` now pulls saturation out of the albedo to hold it. A skin
   option on the lit material (softer wrap, a cooler shade side) would let
   the looks keep their true colour.
4. **Two-sided cloth.** Coat tails, skirts, ponchos and collars carry a
   second surface as a lining because the material is one-sided. A
   two-sided flag with a darker back face would save 100 to 250 triangles
   on every coated body.

For the game lane (files I may not touch):

5. `NPC_LOOKS` in `src/game/rpg/looks.ts` can now set `age`, `face` (any
   of the `Face` numbers), `sleeves` and `tucked` per person. Nobody is
   hand-tuned yet; the sheriff would gain most.
6. The first-person arm in `src/game/combat.ts` is still the old blob
   fist. `buildArm` and `buildHand` in `src/chars/figure.ts` would give it
   the new hand.
7. Weapons are not mine: the lever rifle's receiver is a flat yellow box
   next to the new hands (`after-hands.jpg`, bottom left).

## Still weak

- **One stance.** Every body stands square with mirrored arms; the target
  has a hip-shot pose. That is the idle animation, not the model.
- **Hands on tools.** The right hand closes on a pistol grip well enough;
  the left on a rifle fore-end or a haft is placed by the animation without
  rotation and sits beside it.
- **Faces at a bust.** Lids and brows are planes, but the eye is still a
  flat inset and the ear a wedge with one hollow. Larkin's profile is flat
  from cheek to ear. Hairlines under a hat break in spikes.
- **Cloth does not fold.** Skirts and coat tails are faceted cones with a
  few pleats; in a run the duster keeps its shape, and the roll is a heap.
- **Tin is thin.** Plates have a rim but no gambeson under them; a
  bare-armed bruiser shows skin at the waist behind. Lean enemies lose the
  rims altogether, which shows inside about 5 m.
- **Old kit.** Bandolier, bedroll, sash, mantle, packs, rope, stole and
  noose are the old lofts fitted to the new body, not rebuilt.
- **Children** are a scaled adult with a larger head.
- **Wide brims** on the stetson fold in a kink at three-quarter view.
- Not checked: the first-person view model (item 6).
