# Scenes lane: report

## Traps, for whoever builds a scene here

**Filming**
- Never edit a file the page imports while a film or a sweep runs: vite reloads
  the page under it. Files nothing imports, and commits, are safe.
- Two lanes at once: set `SCENES_URL` (your port) and `SCENES_SESSION` (your
  browser session). Without them the tools use port 5308 and `bc-scenes`.
- `--js` takes one expression, with no `;` at the end. `console.warn` prints.
- A stand has to move the quest: use `quest(g, id, step)` in `stands.js`. Mine
  once wrote an old save format, and the sweeps passed without testing that.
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
- Whoever stands about in the world is still there. Use `away(id)` for people.
  For a boss, hide the real one each frame and show it again in `after`.
- A line may be said twice: look for it in `heard.ts` and in the boss's own
  `say` script before you give it to a scene.

**Bodies**
- The good body arrives late and replaces the first (`Actor.become`). Read
  `a.human` and `a.anim` each frame, never keep them, and call `feel` each
  frame. `lastWord` survives the change.
- Motion's clips: `play` once, then `scrub(name, seconds / length)` each frame.
  Hang props on `anim.acting.marks`, take them off before the actor goes, and
  `stop` on leaving. Cues are in `ACTING_CLIPS`. `hobb_fuse` seats her itself:
  do not set `anim.seat` as well.
- To walk somebody, set `anim.speed` and move the root yourself.

**Light and the train**
- Scene lamps throw no shadows and shine through walls. Give each picture its
  own, and turn them off for the next.
- The world's own lamps burn out a close face on desktop (Amos on the porch).
- In the cab, add the scene's id to `CLOSE_CAB` in `rolling-view.ts`, or the
  real fittings stand in front of the close-up ones.
- Set `train.quiet` and `train.scripted`, or the crew walks into the lens. Undo
  both in `after`. `train.jump` carries along whoever is riding.

## Waiting to be finished

Drafts for the Deacon, Bess and Hobb are in `src/story/sets/` with their props.
Nothing imports them. `tools/scenes/drafts/deacon-bess-hobb.patch` adds the
shots, triggers, name cards and stands. It was cut on v3/integrate 5ed6f18d.
Not one of the three has a kept picture, a skip sweep or a judged look. Filming
the Deacon closed the browser three times and I did not find out why.

| Scene             | Lane     | State                           |
| ----------------- | -------- | ------------------------------- |
| First picture, arrival | Scenes | in; no chimney smoke seen yet |
| River, the bench  | Scenes   | filmed; the skip sweep is owed  |
| It is only a dollar | Scenes | in; desktop face too bright     |
| Rim, bell, Daylight | Scenes | wired, never run                |
| Empty chain, count | Scenes  | wired, never run                |
| Deacon, Bess, Hobb | Director | drafts, see above              |
| Wall has scales, Crowe | Director | not begun                  |
| She wakes, rises, falls | Director | not begun                 |

For Crowe, Props wants the winch's final yaw. Sam's back is to the wall, the
crank's axle level and left to right across Sam (`marks.winch`).

## Title

`src/title/title.ts` stands alone: 7 kB with its styles, before compression.
Still to come: portraits of the three drifters, the icon, the share picture and
the three `?title=` versions.
