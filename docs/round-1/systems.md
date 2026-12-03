# Round 1: systems lane

Quest logic, UI behaviour, the camera boom, input, movement and
colliders. Each item was confirmed broken first, then checked fixed in a
browser at phone portrait (402x874, `touch`) and on desktop (1600x900),
from a fresh save (`new`), on a no-reload server. Shots are in this
folder.

| Item                           | Status | Commits          | Shot        |
|--------------------------------|--------|------------------|-------------|
| 1 Save & Quit                  | done   | 3e8d44a, 4ec79cb | sys-1-*     |
| 2 Second main step, tracker    | done   | f4bda9e          | sys-2-*     |
| 3 Snags: well, slopes, porches | done   | 5dff507          | sys-3-*     |
| 4 Camera spring arm            | done   | 6be5209          | sys-4-*     |
| 5 Desktop aim, hint words      | done   | 5d1df0e          | sys-5-*     |
| 6 Full bags, gallery zero      | done   | f4bda9e, f4b782c | sys-6-*     |
| 7 Arrival region, train death  | done   | 971a69a          | sys-7-*     |

Story run: `tools/storyrun.sh -n mq01 mq13 540` passes. All thirteen
main quests are done, from level 1 to 20, with no stalls, in about 349 s
of the 540 s budget (at 4ec79cb plus the borrows).

## 1 Save & Quit

Was: the menu button did nothing. Now it saves, closes the panels,
pauses the world and shows a Continue / New game card. New game wipes
only on a second tap. Continue resumes on the same spot.

- **Function the title screen replaces:** `showTitle(game, view,
  onChoice)` in `src/game/front.ts`. `quitToTitle(game)` is the menu's
  entry and calls it.
- **Checked:** phone and desktop. Walk, then Pause, Save & Quit, OK. The
  card shows "Saved where you stood" with both buttons, the game is
  paused, and `brasscap.save` is written. Continue puts the drifter back
  0 m from where they quit.

## 2 Second main step, tracker

Was: after the first hand-in the tracker went blank, and the second main
step stalled with nothing saying whom to see. Now the tracker names who
gives the next main step, and at what level. The loaned Navies go
straight into an empty hand.

- **Tests:** `questlog.test.ts` (the next main quest is named in the
  tracker) and `tracker.test.ts`.
- **Checked:** a fresh run through mq01 to mq02 on the phone. Also
  `tools/storyrun.sh -n mq01 mq13 540` (above).

## 3 Snags: well, slopes, porches

Was: the well's square box and the water tower's solid block caught the
drifter and the horse on the approaches.

Now:

- The well is a round post.
- The water tower is solid only at its eight legs and its tank.
- The drifter and the horse look a step to each side when they walk
  into something, and step round it (`stride-logic.ts`, tested).

Slopes: the stall by the lineman's stair is a 53 to 64 degree cliff,
which is a wall by design. The stair itself climbs 44.8 m in 30 s with
0.15 s of stall. Porches: every step is under the 0.46 m auto-step.

- **Checked:** scripted walks and rides across the well, the tower and
  the stair, on phone and desktop.

## 4 Camera spring arm

The boom is a swept sphere. It cranes over the hat when a wall is close
behind, and never ends inside rock or a wall.

- **Checked:** the Halt, Underhalt, a porch, the Lazy K and Telegraph
  Hill, on phone and desktop.

## 5 Desktop aim, hint words

Right-click toggles aim on desktop. Button hints follow the device in
hand: they switch between keys and touch words as the input changes.

- **Checked:** desktop, with aim on and off and hints in both modes.

## 6 Full bags, gallery zero

A hand-in with full bags never blocks: what does not fit waits as owed,
and comes when there is room. A shooting-gallery round with nothing hit
pays nothing and counts for nothing.

- **Checked:** phone. A hand-in with the bags packed, and a gallery
  round with no shots.

## 7 Arrival region, train death

Arriving names only the place arrived at: one region card, with no
stale card queued behind it. Dying on the train wakes the drifter at the
Halt the train comes back through, not on a post the train has left
behind.

- **Checked:** phone and desktop. A train death wakes the drifter 2 m
  from the Halt, with the toast "The train comes back round through the
  Halt". Arriving at Underhalt shows a single card.

## Changed outside my own files

- `src/game/train.ts`: a respawn listener clears the riding state.
- `src/game/combat.ts`: wakes a death aboard at the Halt.
- `src/world/places/brasscap.ts`, `src/world/props/town.ts`: the
  colliders for the well and the water tower. Only the physics; the
  meshes are untouched.
- `src/ui/hud.ts`: dedupes soft banners and drops stale region cards.
- `src/ui/hud.css` (3e8d44a): the HUD's `.danger` fall warning no
  longer matches a red menu button (`.pb.danger`). It had been hiding
  the pause menu's Quit. No look change.
- `src/game/rules/player-state.ts`: rewards that do not fit the bags
  wait as owed.
