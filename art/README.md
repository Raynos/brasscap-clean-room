# The packs: how to add things to the world

Every loose thing in the game is a *piece*, built by a script here and drawn
with all the others in one draw. One folder is one *pack*. Everything is made
by our own scripts: no downloaded model, no paid generator, no picture files.

The Props lane owns `art/lib`, `tools/packs`, `src/world/props/field.ts` and
`packs.ts`. Add a pack of your own without asking. If the kit needs a change,
make it small, in its own commit, and tell Props: every pack is rebuilt by it.

## A new pack, step by step

1. `art/<pack>/pieces.py`: a function a piece, under `@piece('name', seed=n)`.
   Metres, x right, y up, +z the front, its foot at y = 0.
2. `art/<pack>/pack.json`: `place`, `licence` ("ours: art/<pack>/pieces.py")
   and for each piece `why`, `size` and `max`. The other keys are explained at
   the top of `tools/packs/make.mjs`.
3. Build it, and look at every level side by side in `.shots/art/<piece>.png`:

       nice -n 19 blender -b --factory-startup -P art/lib/run.py -- \
         <pack> [piece ...] --look

4. `node tools/packs/make.mjs <pack>` checks it against `pack.json` and writes
   `public/packs/<pack>.pack` and `src/world/props/packs/<pack>.json`. It
   writes nothing if a piece breaks a rule.
5. Import the `.json` in `src/world/props/packs.ts` and add it to `PACKS`.
6. Place it, then run `npx vitest run src/world/props`.
7. Commit the scripts, the `.pack` and the `.json`. `glb/` is not in git.

Look at `scree` for a small pack, `halt` for one with iron, canvas and
lettering. Start with the hero piece and see it in its place before the rest.
Two failed rounds on a piece and it is dropped.

## Placing it

- In a builder that has a `Dresser`: `d.packs.place(name, x, z, yaw)`. In a
  frame you are already building in: `made(m, name, x, y, z, yaw)` from
  `props/town.ts`. It returns false when the packs did not arrive: draw your
  plain shape then.
- **Never add a mesh to `d.group` or to the scene from a builder.** The world
  is laid in a worker: only lists come back from it (pieces, solids, prints,
  lamps, fires, movers), and a mesh added there is lost without an error. A
  builder may not touch `document`, `window` or a live physics body either.
- Something that moves is a `Part` (`props/part.ts`), made on the page by the
  system that moves it. `props/held.ts` shows two, with points for the hands.
- Colliders are at most three boxes or posts a piece, written by hand in
  `pack.json`. Nothing may stand in a walking or riding way: run
  `src/game/runs.world.test.ts` and `unstuck.world.test.ts` after placing.

## Budgets

All packs together must stay under **3 MB to download** (a test). About 2.1 MB
is used, and seven packs are still to come: keep yours under **130 KB**. That
is some 10,000 corners, every piece and level counted.

On the phone everything loose in view shares **46,000 triangles and 72,000
corners**. Past that the field draws things a level lighter, so a heavy piece
makes its neighbours worse. Triangles, near / middle / far:

| Piece                         | Near  | Middle | Far |
|-------------------------------|-------|--------|-----|
| Hand-size (lantern, bottle)   | 500   | 100    | 30  |
| Knee-high (crate, keg, tools) | 1,000 | 200    | 80  |
| Man-high (post, board, lamp)  | 1,500 | 250    | 110 |
| The hero of a pack, one only  | 4,500 | 900    | 300 |

The near level reaches about 6 m on the phone for a thing 1.4 m across, the
middle 22 m, both further for a bigger thing; the desktop doubles them. So the
near level is for what a hand could touch, and the far one is what the player
sees most: judge that one first. `near` and `far` in `pack.json` change the
reach, for a thing seen from a distance only (`scree` does).

Corners cost more than triangles. Since de6afac0 a corner that light goes
smoothly round is sent once, so round things are cheap if they are smooth: keep
a tube's angle limit at 360 / sides + 6 or more, and set `limit` when a shape
of yours comes out with three corners a triangle. `run.py` prints the triangles
of every level and the corners of the near one (`verts`).

## What goes wrong

- **Black patches.** Shade is worked out at the corners of a face. A big top
  with something standing on it goes black to its edges: leave the hidden top
  out, or cut the face where the thing on it ends.
- **Black slivers, holes.** `prism` takes a convex outline only. Make a notched
  plate of two. Faces run counter-clockwise from outside.
- **Lettering not there.** A print sits a hair off the point you give: give the
  face of the planks, not of the frame. Names are in `props/bills.ts` and
  `props/jobs.ts`; `'*'` leaves it to whoever places the piece. Prints show at
  the near level only.
- **Things look cream or orange.** Paint is multiplied by a warm low sun. Pick
  timber, iron, brass and dust from the names at the top of `kit.py`.
- **Two in the same place.** Read the `why` lines before you start: the thing
  may be made. `mission` already holds the bell rope (the mission's yard is
  Paint's, in `graves`), `street` the crates, barrels, tools and the notice
  board, `lamps` every lantern.

Judge a piece in the game, on the simulated phone and the desktop, in its own
place, beside its sheet in `docs/v3/art/packs`. A render here only shows shape.
