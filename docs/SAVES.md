# Saves, the world stamp, and never being stuck

The drifter must never load into the rock, and never stay stuck in it.
This is how the save and the unstuck facility make sure of it.

## What is saved

One localStorage key, `brasscap.save.v2` (and its backup
`brasscap.save.v2.bak`), written by `src/game/rules/save.ts`:

```
{ v: SAVE_VERSION, world: <stamp>, savedAt, ...progress }
```

The progress is `SaveData` (`src/game/defs.ts`): level, xp, hp,
money, bags, worn kit, ammo, quests, flags, places found, collectibles,
bests, play time, and `pos`, the spot to wake at. No mode is saved
(no horse, train, ladder, zipline or cart): a load always starts on
foot. `brasscap.prefs` holds preferences only (look speed, volumes,
invert, gyro) and is not part of the save.

Nine rooms share one origin, so every key is this room's own.

## The world stamp

`src/physics/stamp.ts` takes a fingerprint of the world right after
`buildWorld`, before a save is read (`Game.boot`). It covers:

- every static collider buildWorld placed (`world-stamp.ts`: shape,
  size, place, turn; sorted, so build order does not matter);
- the baked rock, all of it, as a digest of every chunk's vertices
  and triangles (the rock's colliders stream in round the drifter, so
  the built ones would make the stamp follow him);
- the height map the game samples for posts and spots.

People, the drifter, mobs and anything on a moving body are left out.

A save carries the stamp of the world it was written in. On load, a
save from another world (a remaster since) keeps its progress but not
its spot: the drifter wakes at the nearest hitching post he has found
(`rpg/posts.ts` `wakePost`, the same rule a death uses).

The rules:

- Change the world: the stamp changes by itself. Nobody bumps it.
- Change the save schema: bump `SAVE_VERSION` and add a step to
  `MIGRATIONS`, or add none and every older save is dropped (its key
  removed). A save is never half loaded.
- `STAMP_SALT` exists to throw every saved spot out on purpose. It
  is rarely needed.

## Load-time checks

Even under a matching stamp a spot is checked (`physics/open-ground.ts`
`checkSpot`). Open ground means:

- finite numbers, inside the baked world;
- the body clear: no prop in the capsule, and neither knees nor chest
  inside the rock. The rock is a surface, so Rapier cannot see a body
  wholly inside it; `physics/rock.ts` reads the baked triangles: the
  first surface straight above a point faces up only when the point
  is in the rock;
- walkable ground under the feet within 1.2 m (a fixed collider, not
  a car, no steeper than 54°);
- the head not under the river.

A spot that is not open goes to the nearest open ground within 10 m,
else the post. Unknown item, quest and place ids are dropped, numbers
are clamped, enums checked. A save only ever writes the last safe spot
(`SafeSpot`: recorded on open ground, on foot, never on a train car or
a lift, never buried), else the post.

## Nuked keys

On boot, before anything reads a save, `nukeLegacySaves` removes
`brasscap.save` and `brasscap.save.bak`. Every build before the stamp
wrote those, with a raw spot, so every player starts clean once. The
title's Continue only shows when the new key holds a save.

## The unstuck facility

`src/game/unstuck.ts` runs last among the systems each frame. Its
watch (`unstuck-logic.ts`) catches these cases:

| State        | Caught when                        | Goes to        |
| ------------ | ---------------------------------- | -------------- |
| nan          | a position or velocity is NaN      | the post       |
| bounds       | outside the baked world            | last safe spot |
| fallen       | under y -4 (through the rock)      | last safe spot |
| buried       | rock or prop in the body, 0.5 s    | nearest open   |
| wedged       | pushing, unsupported, still, 0.6 s | nearest open   |
| crease       | unsupported and still, 1 s         | nearest open   |

If the last safe spot is missing, the drifter goes to the post. If
nothing is open nearby, he goes to the last safe spot, then the post.
Unsupported means not standing on walkable ground. Someone pushing
into a wall on the street is never stuck. A V-notch or a gap between
props, where he hangs instead of falling, is. Nothing is judged while
another system has him: a horse, a ladder, a leap, or death.

The river has no swimming, so it never holds him under. He walks the
bed and out.

The pause menu has an **Unstuck** button. One press goes to the
nearest open ground at least a metre away. Pressing again within 10 s
(or when nothing is open nearby) goes to the nearest found hitching
post.

## Tests

- `rules/save.test.ts`: the envelope, stale and matching stamps, the
  nuke, version drops, unknown ids.
- `unstuck.test.ts`: real Rapier geometry and the real drifter. It
  covers rock, a prop, a V-notch, the world edge, falling under the
  world, NaN, a wall that is not stuck, the button, and the safe spot
  never being buried.
- `physics/stamp.test.ts`: the stamp is the same on rebuild. It
  changes when a solid is added, moved or resized, or the rock
  changes. It does not follow the drifter, the streamed rock or
  people. Every hitching post and the new-game start are open ground.
  That test is the one that catches a remaster dropping a rock on a
  post.

## Audit, 2026-12-08

Shipped pins ran from V1 c374dea to V2 56b7058. The schema never
changed (version 1, same fields), and load trusted the raw spot,
finite-checked only. Old open spots were tested headlessly against
today's world. From c374dea, 279 of 3895 (7%) are no longer open:
117 inside props, 135 on ground too steep, 27 with no ground. From
874b502, 231 of 4567 fail; 549e32a, 87; 8187d8d, 57. None of these
is inside the rock itself. The world has not changed since 2695c21,
so V2 saves keep their spot.

Two more holes:

- The old load's settle ray started 2 m over the spot. Under a low
  roof it set the drifter on the roof: 7 of 5825 spots, even in an
  unchanged world.
- The saved spot was taken while standing on a train car (grounded on
  a moving platform), so a save could hold a spot on the line.
