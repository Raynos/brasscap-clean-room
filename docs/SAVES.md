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

## A page that begins again in the same tab

The save holds the last safe spot. A reload, a lost graphics card or a tab
the browser put to sleep should cost the player nothing at all, so the tab
itself also keeps where he is (`game/here-logic.ts`): the exact spot, which
way he and the lens face, the train car he rides and where the train is, and
whether he is in the saddle. It lies in `history.state` and, for what is written
while the page is being left, in `sessionStorage`: both live through all three
and end with the tab. It is written every 5 seconds in play, with
every save, and when the page is hidden, left or lost.

- A bare address with such a note goes straight back into play
  (`main.ts`). Save & Quit clears the note, so after it a reload comes to
  the title. A new tab has none and comes to the title.
- The note counts only with the very save it was written beside (`run` and
  `rev`), and its spot only if it is open ground. Otherwise the save's spot
  stands.
- If the browser would not store the save (full, or forbidden), the note
  carries the progress as well.
- The same note lies in `localStorage` too (`brasscap.here`), written with
  every save and when the page is left: Continue on the title puts him on the
  same spot in another tab or on another day, by the same rules.
- He cannot be hurt for 3 seconds after coming back.

## Two tabs, one save

The envelope also holds `run` (a new one with each New game, kept in
`brasscap.save.v2.run` as well) and `rev`, which goes up by one with
every write. A page remembers which save it read or last wrote, and
writes only if the slot still holds that one: a page that has fallen
behind (a second tab, a page a phone froze) writes nothing, says so,
and loads the newer game when it is next looked at. The title writes
nothing at all. The backup is only replaced by a save that reads back
and is newer. `src/game/rules/save-tabs.test.ts` holds all of this.

When this build must write over a backup made by a NEWER build, it first
moves that backup to a third key, the slot's name with `.newer` on the
end (one copy, never replaced). Nothing reads that key back yet. The
build that next raises `SAVE_VERSION` should look there and offer it.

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
- Version 3 is The Count. `rules/migrate-v3.ts` moves a V2 save over:
  steps are mapped by meaning, four errands and the Section Crew are
  closed (and paid, if they were under way), and nothing handed in pays
  again. `data/fixtures/v2-saves.json.gz` holds the saves the V2 build
  itself wrote, before, during and after every quest;
  `v2-saves.test.ts` and `walkthrough.test.ts` load them all and play
  each one on to the end.
- A save of a NEWER version (a newer build wrote it; an older cached
  build can still run on the shared origin) is left alone: not loaded,
  not removed (not by a load, not by New game), never written over, and
  the title's Continue does not offer it. Only older saves are dropped.
- `STAMP_SALT` exists to throw every saved spot out on purpose. It
  is rarely needed.

## Open ground, and the load

One check judges every spot (`physics/open-ground.ts` `checkSpot`):
a load, a save, the last safe spot, every rescue's target, every
teleport, the end of every ride. Open ground means:

- finite numbers, inside the baked world;
- not in a lift shaft (`game/ride-solids.ts` `inShaft`): the cage and
  the landing blocks take turns in it, and where the cage stands is
  not saved, so no spot in a shaft is ever kept, saved or loaded;
- the body clear (`buried`): no prop in its test capsule, no prop in a
  ball at the feet (r 0.2, 0.25 m over the feet, 5 cm inside the
  drifter's capsule: feet sunk into a crate's top with the chest
  clear), neither the feet, the knees nor the chest inside the rock
  (the rock is a surface, so Rapier cannot see a body wholly inside it;
  `physics/rock.ts` reads the baked triangles: the first surface
  straight above a point faces up only when the point is in the rock),
  and not inside any other closed mesh (`physics/never-stuck.ts`
  `insideMesh`, ray-crossing parity per mesh; no prop is a mesh today);
- walkable ground under the feet within 1.2 m (a fixed collider, not
  a car, no steeper than 54°); the body is tested where a capsule would
  stand on it (on a slope the feet sit over the ground under the axis);
- the head not under the river.

The rock test stands in for "under the terrain height": the height map
is the surface over the mines, so being under it is normal there; the
baked triangles say exactly where the rock is.

**Every teleport goes through open ground.** `Player.teleport` calls the
facility (`onPlaced`): a drifter put in a solid (a settle ray that
starts inside a deck sets the feet 0.25 m into it, as the Brasscap Halt
post did) goes up onto its top, or to the nearest open ground he can
reach. The end of every ride (a horse, a ladder, a zipline, a cart, a
leap) goes through the same check. Designed spots (every hitching post
at the height a ride or a waking sets him, every ladder end, every lift
stop's step-off) are tested at that exact height.

The saved spot is placed by `Game.boot` after every system with a solid
is built (`Rpg.placeSaved`, after `Rides` and `Mission`). Checked before
them, a spot on a cage floor or in the mission doorway read as open, and
the drifter woke inside a landing block or the door.

A spot that is not open goes to the nearest open ground within 10 m,
else the post. Unknown item, quest and place ids are dropped, numbers
are clamped, enums checked. A save only ever writes the last safe spot,
else the post.

## The last safe spot

`SafeSpot` keeps open ground the drifter stood on, on foot (never on a
train car, a lift cage, in a leap), and walked off: a spot he stands on
waits until he is 0.5 m off it, so a trap no check sees (he never leaves
it) is never kept. Never while buried or going nowhere (the no-progress
watch's `suspect`). A teleport forgets it (it may be a world away). A
loaded save's spot and the new game's start are kept at once.

## Nuked keys

On boot, before anything reads a save, `nukeLegacySaves` removes
`brasscap.save` and `brasscap.save.bak`. Every build before the stamp
wrote those, with a raw spot, so every player starts clean once. The
title's Continue only shows when the new key holds a save.

## The unstuck facility

`src/game/unstuck.ts` runs last among the systems each frame. Its
watch (`unstuck-logic.ts`) catches these cases:

| State   | Caught when                             | Goes to        |
| ------- | --------------------------------------- | -------------- |
| nan     | a position or velocity is NaN           | the post       |
| bounds  | outside the baked world                 | last safe spot |
| fallen  | under y -4 (through the rock)           | last safe spot |
| buried  | rock or prop in the body or feet, 0.5 s | nearest open   |
| wedged  | pushing, unsupported, still, 0.6 s      | nearest open   |
| crease  | unsupported and still, 1 s              | nearest open   |
| trapped | no progress (below), 1.5 s              | nearest open   |

**No progress** (`physics/never-stuck.ts` `NoProgressWatch`, the same
file in every room) does not look at the geometry: on foot, nothing
carrying him and the stick his own (not an attack's), pushed 1.5 s
within 0.2 m, with dead pushes (under 5 cm moved) at least 135° apart,
or a dead jump. A wall, a fence, a corner or a person lets him go back
or along it, so one push into them is never a trap; a cage of posts no
body test touches is.

Nearest open means the nearest open ground he can **reach**: nothing
solid on the straight lines at the knees and the chest from him to it
(a wall, a gate, the mission door, a cliff), but the solids he stands
in; a spot within 0.9 m is reachable (no wall fits between). Else the
ground he stood on a moment ago (wedged, crease), else the last safe
spot, else the post. A second rescue within 3 s skips the nearby look
(it may be the same trap).

If the last safe spot is missing, the drifter goes to the post.
Unsupported means not standing on walkable ground. Someone pushing
into a wall on the street is never stuck. A V-notch or a gap between
props, where he hangs instead of falling, is. Nothing is judged while
another system has him: a horse, a ladder, a leap, or death.

The river has no swimming, so it never holds him under. He walks the
bed and out.

The pause menu has an **Unstuck** button. One press goes to the
nearest open ground he can reach, at least a metre away. Pressing again
within 10 s (or when nothing is open nearby) goes to the nearest found
hitching post.

## Tests

- `rules/save.test.ts`: the envelope, stale and matching stamps, the
  nuke, older versions dropped, a newer one left alone, unknown ids.
- `unstuck.test.ts`: real Rapier geometry and the real drifter. Rock,
  a prop, a V-notch, the world edge, falling under the world, NaN, the
  button, the safe spot never buried; a teleport and a ride's end into
  a solid set him on open ground; feet sunk 0.1-0.27 m into a crate;
  the no-progress watch: a cage of posts freed when the stick swings
  back, and 10 s into a wall, a corner both ways, a jump at a wall:
  never moved.
- `unstuck.world.test.ts`: the world as built, with the lifts and the
  door as `Rides` and `Mission` build them (`ride-solids.ts`). The load
  order; no spot on any cage floor is open; a save written on a cage
  loads outside the shaft; riding a cage never makes it the safe spot;
  every cage at every stop stepped off to open ground; Unstuck and
  rescues beside the locked door never cross it; feet sunk into every
  sampled crate top freed; every post at its exact travel height and
  every ladder end open.
- `physics/stamp.test.ts`: the stamp is the same on rebuild. It
  changes when a solid is added, moved or resized, or the rock
  changes. It does not follow the drifter, the streamed rock or
  people. Every hitching post and the new-game start are open ground.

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

## Second audit, 2026-12-08

An adversarial review of the first fix (9cdeecd) found four holes. Its
probes, rerun on the fix (before -> after):

- The saved spot was placed before the lifts and the door were built.
  A save on a cage floor at the bottom stop: 5 of 5 lifts loaded inside
  the landing block -> 0 (no spot in a shaft is open; placed after).
- Unstuck beside the locked mission door: 3 of 60 presses crossed it
  -> 0 (rescues must reach their target).
- Feet sunk 0.05-0.28 m into a crate top: 11-12 of 35 held 4 s -> 0.
- Hitching posts: the Brasscap Halt's travel set the feet 0.25 m into
  its deck (the settle ray started inside it) -> set on the deck.
- The ladder walk_4's top step ended inside the deck 3 shack's solid:
  it steps off to the side now.
- Load deleted a save of a newer version: it is left alone now.
