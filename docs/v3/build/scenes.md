# Scenes lane: report

## Traps, for whoever builds a scene here

**Filming**
- Never edit a file the page imports while a film or a sweep runs: vite reloads
  the page under it. Files nothing imports, and commits, are safe.
- Two lanes at once: set `SCENES_URL` (your port) and `SCENES_SESSION` (your
  browser session). Without them the tools use port 5308 and `bc-scenes`.
- `--js` takes one expression, with no `;` at the end. `console.warn` prints.
- A stand has to move the quest: use `quest(g, id, step)` in `stands.js`.
- Look at the phone picture first. What matters sits in rows 175 to 698 of 874.
  `tall` in a shot holds what changes on a phone.
- The films run on a fixed 60 Hz clock, so a fault of 20 to 30 frames a second
  does not show in them. `start.mjs` films a new game by the real clock.
- After some steps the Bugle's card for the next chapter comes up and stops the
  game for 3 s, with the story's black waiting under it. A player taps it away.

**Sets**
- Change the world only through the helpers in `sets/set.ts` (`add`, `lamp`,
  `grade`, `away`, `hideDrifter`) or `after(undo)`. `strike` then puts it back,
  whenever the scene ends. `leave` must put the drifter in the same place
  whether it was watched, skipped or ended by a blow.
- On a skip every event still to come fires at once, in the same frame.
- `free` scenes cannot be skipped: a step or a look takes the lens back.
  `yields` scenes end at a blow, 0.7 s in or later.
- A scene that holds the player runs on real time, as its sound does, through
  hit-stop and slow motion. A `free` one runs on the game's time.
- Whoever stands about in the world is still there: `away(id)` for people,
  `noWalkers()` for the street, `noCrew()` for the train (hidden, and held:
  one that was only hidden went on swinging, and left a ring in the picture).
  For a boss, hide the real one each frame and show it again in `after`.
- A line may be said twice: look for it in `heard.ts` and in the boss's own
  `say` script before you give it to a scene.

- In a `free` scene never turn the view while the player walks: they walk the
  way it looks, and go round in a ring. Film it once with the stick held.

**Bodies**
- The good body arrives late and replaces the first (`Actor.become`). Read
  `a.human` and `a.anim` each frame, never keep them, and call `feel` each
  frame. `lastWord` survives the change.
- `anim.still` stops a body's own idling (a hand to the brow, a look at the
  ground). Sets switch it on for everybody they bring and for the drifter.
- Motion's clips: `play` once, then `scrub(name, seconds / length)` each frame.
  Hang props on `anim.acting.marks`, take them off before the actor goes, and
  `stop` on leaving. `hobb_fuse` seats her itself: leave `anim.seat` alone.
- To walk somebody, set `anim.speed` and move the root yourself.

**Light and the train**
- Print the lamps near a face before you blame the sun: a train lamp that
  comes on under rock had whitened one, and I had guessed wrong twice.
- A phone bakes every lamp that stays, once, as it is when lit. `lamp()` makes
  live ones on every tier. `worldLamps()` bakes again.
- A phone has twelve live places. Put a lamp you are not using at 0 and it
  takes none. `film.mjs --lamps new` prints who got no place, frame by frame.
- Scene lamps throw no shadows and shine through walls. Give each picture its
  own, and turn them off for the next. Stop down for a white page or coat.
- In the cab, add the scene's id to `CLOSE_CAB` in `rolling-view.ts`, or the
  real fittings stand in front of the close-up ones.
- Set `train.quiet` and `train.scripted`, or the crew walks into the lens. Undo
  both in `after`. `train.jump` carries along whoever is riding.

## State

| Scene                   | State                                   |
| ----------------------- | --------------------------------------- |
| First picture           | in; lantern and maul mended, swept      |
| Arrival                 | in; new chimney smoke not seen yet      |
| River, the bench        | in; new seat and eyes not filmed yet    |
| The lift                | filmed on a simulated phone             |
| Jim and the hat         | filmed; its last two changes were not   |
| Rim                     | filmed and swept on a simulated phone   |
| It is only a dollar     | in; two new shots not filmed yet        |
| Bell                    | in; its new people not filmed yet       |
| Chain, Daylight         | new shots filmed, not swept again       |
| Count                   | in, swept on a simulated phone          |
| Icon, share card        | files looked at, not on a page          |

The Director's eight (Deacon to the fall) are merged: `director-*.jpg` and
`director-sound.md` in `choices/scenes/`.
