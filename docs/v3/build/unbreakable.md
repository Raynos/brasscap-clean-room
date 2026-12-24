# Unbreakable: every way to break it

The rule is the same for every row: within a few seconds the player is back in
the game, in the same spot, with what they had. The picture is never still or
black without words on it that say what is happening.

"Proof" is what breaks it on purpose. `U name` is a run of
`docs/v3/checks/unbreak.mjs name`, in a browser at the full window. A name with
a dot is a unit test. "Not yet" means nobody has seen it work.

## The page is put away

| What happens                | What must happen              | Proof          |
|-----------------------------|-------------------------------|----------------|
| Hidden 10 s                 | goes on, the sound too        | not yet        |
| Hidden 10 minutes           | the same                      | not yet        |
| Hidden over an hour         | the same, or comes back alone | not yet        |
| Tab thrown out by Chrome    | in play again, not the title  | not yet        |
| Laptop sleep, card kept     | no jump in the world          | not yet        |
| Laptop sleep, card gone     | comes back by itself          | not yet        |
| Sound gone after a sleep    | back by itself or at a key    | not yet        |

## The window

| What happens                | What must happen              | Proof          |
|-----------------------------|-------------------------------|----------------|
| Resized or zoomed           | picture fits, nothing stops   | not yet        |
| Dragged to other pixels     | as sharp as it should be      | not yet        |
| Phone turned                | picture fits                  | not yet        |
| A window of no size         | nothing throws                | not yet        |

## The graphics card is taken away

| What happens                | What must happen              | Proof          |
|-----------------------------|-------------------------------|----------------|
| On the street               | same spot, what he had        | not yet        |
| In a boss fight             | same spot, same quest step    | not yet        |
| In a cutscene               | in play, its outcome kept     | not yet        |
| On the train                | on the same car               | not yet        |
| While it loads              | loads again by itself         | not yet        |
| Twice in a row              | comes back, a little softer   | not yet        |
| Three times or more         | comes back after 12 s         | not yet        |
| No WebGPU                   | WebGL 2, or words if neither  | not yet        |

## Reloaded by hand

| What happens                | What must happen              | Proof          |
|-----------------------------|-------------------------------|----------------|
| In play                     | same spot, same facing        | not yet        |
| In a cutscene               | outcome kept, or it replays   | not yet        |
| On the roofs of the opening | on the same roof              | not yet        |
| In a boss fight             | same spot, step kept          | not yet        |
| In a fall                   | on the ground he left         | not yet        |
| In a talk or a shop         | beside them, nothing lost     | not yet        |
| In the saddle               | in the saddle                 | not yet        |
| On the moving train         | on the same car               | not yet        |
| In the last scene           | the ending is still reached   | not yet        |
| After Save & Quit           | the title                     | not yet        |

## The save

| What happens                | What must happen              | Proof          |
|-----------------------------|-------------------------------|----------------|
| Cut off anywhere            | the one before it             | not yet        |
| Empty, or not a save at all | the one before, or a new game | not yet        |
| From an older version       | brought up, or a clean start  | not yet        |
| From a newer version        | left alone, and said so       | not yet        |
| Nonsense in any field       | clamped, never NaN            | not yet        |
| A place inside rock         | the nearest open ground       | not yet        |
| Two tabs on one save        | the newer wins, said so       | not yet        |
| Storage full or forbidden   | play goes on, said once       | not yet        |
| The same, and the card lost | nothing lost all the same     | not yet        |

## The net and the code

| What happens                | What must happen              | Proof          |
|-----------------------------|-------------------------------|----------------|
| A late piece does not come  | asked for until it is here    | not yet        |
| No net at the start         | says so, goes on when back    | not yet        |
| A file is not there at all  | a stand-in, play goes on      | not yet        |
| Code of an older build gone | loads afresh by itself        | not yet        |
| A system throws once        | picture goes on, named once   | not yet        |
| A system throws every frame | set aside, saved, tried again | not yet        |
| The hero's own step throws  | comes back by itself          | not yet        |
| One thing throws when drawn | left out, the rest is drawn   | not yet        |
| All drawing throws          | comes back by itself          | not yet        |
| An upload throws            | that list waits, rest drawn   | not yet        |
| The card refuses each frame | comes back by itself          | not yet        |
| No frame for 6 seconds      | comes back by itself          | not yet        |

## Two hours

`tools/bots/run.mjs --count` counts once a minute, `tools/bots/flat.mjs` judges:
after the first ten minutes nothing may climb from quarter to quarter.
`.github/workflows/long.yml` runs it on GitHub, without drawing.

| Count                       | Where                         | Result         |
|-----------------------------|-------------------------------|----------------|
| JS heap after collection    | GitHub, 135 minutes           | not yet        |
| Bodies, shapes, looks       | GitHub, 135 minutes           | not yet        |
| Sound nodes, DOM nodes      | GitHub, 135 minutes           | not yet        |
| Textures, buffers, bytes    | here, full window             | not yet        |
| Longest frames              | here, full window             | not yet        |
