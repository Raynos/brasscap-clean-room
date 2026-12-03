# Play 2: what the effects and motion lane fixed

The critic's read is [README.md](README.md). Item numbers are its Broken
numbers. R6 and R10 are its Ranked 6 and 10.

Each effect was shot in a staged scene. The scene freezes the game's
clock and steps it by hand, so a strip shows every moment of an effect.
Desktop is 1440x900. Phone is 402x874 at 2x on the phone tier. Then
both runs were recorded with `tools/look/firstplay.sh -l`:
`.shots/firstplay-fx2` (desktop) and `.shots/firstplay-fx2-phone`.

| #   | State      | What is now true                                 |
|-----|------------|--------------------------------------------------|
| 9   | fixed      | The dead fall, lie flat, then sink over 3 s      |
| 10  | fixed      | The pillar is gone; loot is a bag with a ring    |
| 11  | fixed      | Leather and brass darts on a ring about the hero |
| 13  | part fixed | Guns point at the crosshair; every shot shows    |
| R6  | part fixed | A hit has a crescent, light, dust and a scuff    |
| R10 | fixed      | Grass and sage sway; trees are as they were      |
| Mot | part fixed | Boot prints at a run; bodies no longer pop       |

| #   | Commits                            |
|-----|------------------------------------|
| 9   | 34ff635                            |
| 10  | a60143b                            |
| 11  | 581ccbd                            |
| 13  | e130fe4, dc086cd                   |
| R6  | e130fe4, 554c8cc, 2ee4cb7          |
| R10 | 59fb697                            |
| Mot | e130fe4 (prints), 34ff635 (bodies) |

No file in `src/base/`, `src/ui/` or the camera code was edited. Two
notes for other lanes are at the end.

## 9. The dead held a pose, then vanished

![death, desktop](fx/09-death-d.jpg)
![death, phone](fx/09-death-p.jpg)
![other deaths](fx/09-death-others-d.jpg)

Cause, three parts:

- The clip `death_back` ended with the gun arm straight up. The body
  held that last pose for as long as it lay.
- The gun stayed in the dead hand, so it stood in the air with the arm.
- Removal was a drop of half a metre a second for one second. The hat
  and the gun are the highest parts, so they went under last.

Fix:

- `death_back` (`src/chars/humanAnim.ts`) now ends on the back with
  both arms and both legs on the ground. The hands land after the
  back does and lift once.
- A man on foot lets go of his gun 0.2 s into the fall
  (`src/game/mobs/body.ts`). It drops, skips once and lies beside him.
  A rider keeps his until he is off the horse.
- A body follows the ground as it falls and leans to the slope it lies
  on (`src/game/mobs/mob.ts`).
- It lies for 6 s. Then it sinks over 3.2 s, slow at the start, with
  small puffs of dust, and leaves a dark stain that fades in 9 s.

Checked: a gunman, a man shot from behind (the forward fall), a coyote
and the drifter's own death, which uses the same clip. Not shot: a
rider's fall, and the big beasts. A snake is not leaned to the slope.

## 10. The kill beam

![loot, desktop](fx/10-loot-d.jpg)
![loot, phone](fx/10-loot-p.jpg)

Cause: it was not a kill effect. It was the marker of the loot bag a
kill drops: a tall flat quad of light over the bag
(`src/game/pickups.ts`). It appeared in one frame at full height.

Fix: the pillar is removed. Now:

- Before: the bag is thrown from the body, up to 0.9 m high, for 0.42 s.
- Burst: where it lands, a broken ring of light in the find's colour
  runs out along the ground for a third of a second. A short light in
  that colour falls on the ground and on whoever stands there. Dust
  rises.
- After: a thin ring of dashes on the ground turns slowly round the
  bag. Four small darts inside it point at the bag. A small cut stone
  turns above it at 0.86 m. A rare find has a thin hair of light over
  the stone.

All of it fades to nothing within 1.1 m of the lens, so it cannot lie
over the drifter or the buttons when he stands on the bag.

Left: the quest posts in `src/game/rpg/props.ts` still use a pillar of
the old kind. They are not kill effects and were not touched.

## 11. Threat chevrons

![darts](fx/11-darts.jpg)

Cause: the chevron was two flat bars with no rim, in yellow, orange or
pink. It sat on a ring of fixed size about the middle of the screen.
On a phone that ring passes under the pause button. With the drifter
low in the frame a chevron hung in open sky. It was also on the wrong
side: a blow from the left showed on the right.

Fix (`src/game/mobs/mobs.ts`):

- Each is a dart: a plate of the HUD's dark leather (`#24140f`) with
  its brass hairline (`#d6a94e`), and a core of the HUD's gold while a
  blow is coming or its red where one has landed.
- The ring is about the drifter where the screen has him, and small:
  96 to 172 px. It stays inside the columns of buttons.
- A gold dart beats faster as the blow nears. A red one jumps, settles
  and fades in 0.7 s.
- The side was checked with a coyote put on a known side.

The darts are DOM, drawn from game code into an element of their own
inside the HUD's root. See the note for the HUD lane below.

## 13. The aim view

![aim, desktop](fx/13-aim-d.jpg)
![aim, phone](fx/13-aim-p.jpg)

Cause:

- The hip pose held the pair nearly square to the lens and low, so
  the barrels read as pointing up and out.
- Smoke was made of the pool's dust. Dust is lit in the ground's own
  colour, so smoke over sand was sand on sand. It was also born at the
  muzzle, inside the range where particles fade out near the lens.
- The streak ran its path in 0.09 s. Seen from behind the barrel all
  of it is in the first frame, and a speck at the crosshair after.
- A shot left a mark only on a wall, and none on the ground.

Fix (`src/game/combat.ts`, `src/game/vfx.ts`):

- The pair is held wider and turned in, so both barrels run to the
  crosshair. The forearms now come up on either side of the health bar
  on desktop.
- Gun smoke is cut from flat pale facets of its own. It leaves the
  barrel small, swells, rises and thins in about a second.
- The drifter's own streak keeps its tail at the muzzle a moment and
  lives 0.15 s.
- Every shot that reaches something solid leaves a dark hole with
  cracks, for 14 s, and knocks up dust.
- The pair opens out as it tips up to reload. Turned in, it crossed.

Why part fixed: on a phone the forearms still pass behind the touch
buttons, which sit where the arms are. The pistols are still grey.

## R6. Hits have a shape

![hit, desktop](fx/r6-hit-d.jpg)
![hit, phone](fx/r6-hit-p.jpg)
![gunfire](fx/r6-gunfire.jpg)

Cause: a hit was a spray of square particles and a star of flat
spikes with an opaque five-sided core. Nothing lit the fighters and
nothing was left on the ground.

Fix (`src/game/vfx.ts`):

- A hit throws a cream crescent ahead of the blow, cut from the same
  flat facets as the blade's arc, with three or four thin rays that
  taper to nothing.
- A warm light winks on the fighters for a tenth of a second.
- Dust is knocked up from the ground under the struck body.
- A scuff is left on the ground for 8 s.
- A muzzle flash has tapered rays and a small core. Within 2.4 m of
  the lens it thins out, so it is not a white sheet (D389).
- Marks lie on whatever is solid under them, in one draw.

Kept as they were: the blade's cream arc, the thin streak of a shot,
the pale flash on the victim.

Why part fixed: the dust at a hit is a small puff, not the plume of
the fight painting. Coins are still white discs. Blasts and their
rings were not touched.

Three things did not work and were replaced. Thin slivers of light
with a core still read as flat triangles. A blow straight into the
screen threw a whole ring, which read as a pale plate beside the
drifter. One smoke facet alone read as a glass ball.

## R10. Grass in the wind

![grass](fx/r10-grass.jpg)

Cause: the sway goes by the square of a plant's height, and one wind
value served every plant. It is set for a cottonwood. By it a half
metre tuft moved four millimetres.

Fix (`src/world/dress.ts`, `src/world/props/nature.ts`): grass, bunch
grass and sage have a material of their own with the existing `wind`
option at 0.5 where the leaves have 0.035. A tuft's tips now move
about 5 cm and a sage bush about 8 cm. The same plants stand in the
same places: no draw was added and the random stream is untouched.

## Motion: marks in the world

![prints](fx/motion-prints.jpg)

The drifter leaves boot prints at more than a stroll, on bare ground
only. They fade in 6 s. A hit leaves a scuff, a shot a hole, a body a
stain. Nothing was done for the horse or for the mobs' feet.

## Budget and tests

`npx tsc --noEmit -p .` and `npx vitest run` passed before each
commit. `npm run budget:check` passed: all 38 golden views are under
the ceilings. The dearest phone view is 301 draws and 1,020,415
triangles. It was run before the last three small commits, which add
no draws to a still view.

## The recordings

Both runs were recorded twice. The first pair showed two faults, both
fixed and recorded again: the pale plate at a hit (2ee4cb7) and the
crossed revolvers at a reload on a phone (dc086cd).

![live, desktop](fx/live-d.jpg)
![live, phone](fx/live-p.jpg)

What was looked at, and how closely:

- First pair, desktop: sheets 11, 12, 14 and 24 at full size, and
  sheets 13, 15 to 19 and 29 to 34 two to a picture.
- First pair, phone: sheets 13, 14, 26 and 27, two to a picture.
- Second pair, desktop: sheets 10 to 15, 31, 32 and 35 to 41, three
  to a picture, with ten frames enlarged.
- Second pair, phone: sheets 12, 13, 26, 27, 35 and 36, two to a
  picture, with one frame enlarged.

Those are the fights, the gun and the deaths. The other sheets (the
title, the panels, the talk, the shop, the rides) were not looked at
in either pair. At two and three sheets to a picture a frame is 170 to
330 px wide: enough to see a pillar, a plate, a raised arm or a
crossed pair, not a small fault.

What they show:

- No pillar of light, and no opaque star, in any fight.
- Bodies lie on the ground with no arm up. A rustler killed at 328 s
  of the desktop run lies until 334 s and is half under at 335 s.
- Darts sit near the drifter, clear of the buttons on the phone.
- The pair points in at the crosshair. Smoke shows over the aimed gun.
- No console errors in either run.

Still there, and not this lane's to remove or not done:

- Coins on the ground are white discs.
- A red dart shows above the drifter's hat for a blow from the front,
  where the attacker is already in view.

## Notes for other lanes

HUD lane: the old chevrons used `.hurt-dir` in `src/ui/hud.css`
(about lines 1342 to 1380), the element made at `src/ui/hud.ts:154`
and `hurtFrom` at `src/ui/hud.ts:511`. Nothing calls them now. They
can go, or the darts can move into the HUD's own files.

Camera lane: `src/game/lens.ts` keeps a see-through twin of each
plant material. Grass and sage are now on `dresser.grassMat`, which
has no twin, so a tuft between the lens and the drifter no longer
fades. One more entry in the map at about line 62 restores it:

```ts
[dresser.grassMat, () => tint(makeLit({ wind: 0.5, wrap: 0.35,
  rim: 0.3, side: THREE.DoubleSide, transparent: true }),
  dresser.grassMat)],
```

Base: no change is asked for. `vfx.ts` reads the existing `fxLight`
from `src/base/ports.ts` to light the gun smoke.

The server: for part of the work another lane's unsaved change broke
`src/base/air.ts`, so the page was served from a private copy of the
tree on port 5207 with that one file taken from the last commit. The
budget run and the recordings used the tree as it is.
