# How to use the workshop (what stands and what is wrong: people.md)

For whoever makes a named person with `tools/people`. Each script says at its top
what it does. This page has what they do not say. Licences: `licences.md`.

## Order of steps

`WORK` is the folder with the free heads (about 5 GB, never in git).

1. A line in `tools/people/sheets.txt`: name, portrait crop, small three-quarter
   head, small front head.
2. `WORK=… bash tools/people/fetch.sh gnm`: fits a head to the paintings. About
   9 minutes a person. It skips whoever has `gnm/<name>.npz`.
   **hero-2 and hero-3 are done**: their `*-target.npz` are in WORK. Do not refit.
3. `tools/people/<name>.json`. Start from `drifter.json` (hero) or `amos.json`.
4. `WORK=… PERSON=<name> bash tools/people/build.sh fit H`, then `paint H`, then
   `pack H`. Not timed. Only `pack` writes to `public/people/`.
5. `build.sh see`: draws what was packed without a browser, in 15 seconds on one
   core, to `WORK/tmp/seen-<name>.jpg`. It is not the game's shading, but it shows
   seams, holes, teeth on lips, brows and hair as they are. (`seen.py <name> full`
   for the whole body.) Use it before you ask for a browser seat.
6. Look, change, repeat from the step that reads what you changed:
   `outline`, `chin`, `top`: fit. Skin, brows, `erase`, `gloves`, `grin`, the
   ground of a beard: paint.
   Clothes, hair, hat, body `shape`, `rest`, `look`, `levels`: pack.

H is the only head to use. A step that breaks says `FAILED: step person` and
shows the end of `WORK/out/<name>-<step>.log`.

## Where your code goes

- Clothes: a function `(tailor, colours, level)` that returns pieces, in a new
  file, with one entry in `OUTFITS` in `person.py`. Levels 0 near, 1 mid, 2 far.
  Read `coat.py` and `town.py` first: `cover_of`, `lapels`, `flat_collar`,
  `neck_cloth`, `ribbon` and `Limb.patch` do most of the work.
- A hat: `wear.HATS.update(...)` in your own file. It also needs a line in
  `wear.hat_brim`, or the pack stops with a KeyError.
- In the game, `src/game/game.ts` gives a V3 body to drifter 0 only, in three
  places: the early load, the choice of body, and the file name in `courier`.

## Traps

- `folk.sh` uses port 5303 and the browser session `brasscap-folk`. Set your own
  `BASE_URL=http://127.0.0.1:5317/` and `AGENT_BROWSER_SESSION`, or we take each
  other's page.
- A copied WORK keeps its old paths inside `gnm/repo/.venv`. Fitting anew from
  the copy may read the first folder.
- A portrait that shows the left cheek needs `"mirror": true`.
- Light baked into the painting gives a red skin or a scowl. Take colour from the
  shaded side (`skin`, `tint`), and set the expression in `rest`.
- A head fitted to a painted grin has parted lips: `"shut": true`. The sheet's
  teeth then lie on the lower lip: `"grin"`, see `lips.py`, and `mouth.py` to
  read its numbers off.
- Dresses: `frocks.py` (bodice, standing collar, skirt that swings, sash, bow,
  apron). A full beard: `beards.py`, painted ground and locks, no plate.
- Printed cotton: the weave `calico`, its sprigs in `colours.print`.
- A hat rides on bone 27, which `person.py` does for `hat` and for the caps. Hair
  must lie under it: look with `hat=off`. If the crown shows pale or dark, set
  `white` in the JSON (how grey the hair under the hat is).
- Two cloths nearer than 6 mm come through each other when the body bends.
- What hangs below the belt needs a share of the thigh or tail bones.
- Small things that thinning would spoil: `piece.fine = True`. They keep all
  their triangles, and those come on top of `levels[0].wear`.
- Keep the hand moves `gripL` and `gripR` as they are: Motion's one number for
  how far a hand curls works on every body through them.
- `keyRim()` needs the material's own colour as its third argument, through
  `edgeOn(h, sky, body)`. Two arguments break in the shader, and `tsc` is silent.
- A picture can be older than the command that should have made it. Check its time.
- Bake before trusting tests: some pass without it.

## Budgets (`folk.test.ts` holds them)

| What                              | At most   |
|-----------------------------------|-----------|
| near, whole                       | 45,000    |
| near, flesh with hair             | 30,500    |
| mid, whole                        | 15,000    |
| far, whole                        | 2,500     |
| download without close-ups        | 1.2 MB    |
| meshes unpacked                   | 1.2 MB    |

The courier has 42,995 near by. Long hair is what goes over: `"light": true`.

## Look at it

`people=<name>-h&light=sun&dist=talk` or `dist=full`, with `turn`, `fov`, `up`,
`hat=off`, `level`: all in `src/debug/people.ts`. Look at front, side and back,
with the hat off, in talk, and in a run: a rest pose hides most faults.
