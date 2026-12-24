# Unbreakable: every way to break it

The rule is the same for every row: within a few seconds the player is back in
the game, in the same spot, with what they had. The picture is never still or
black without words on it that say what is happening.

"Proof" is what breaks it on purpose. `U name` is a run of
`docs/v3/checks/unbreak.mjs name`, in a browser at the full window. A name with
a dot is a unit test. "Not yet" means nobody has seen it work. The turned phone
is a window of the phone's size on a computer, not a phone in a hand.

## The page is put away

| What happens                | What must happen              | Proof          |
|-----------------------------|-------------------------------|----------------|
| Hidden for a minute         | goes on, the sound too        | U hidden       |
| Hidden 10 minutes           | the same                      | not yet        |
| Hidden over an hour         | the same, or comes back alone | not yet        |
| Tab thrown out by Chrome    | in play again, not the title  | not yet        |
| Laptop sleep, card kept     | no jump in the world          | U clock        |
| Laptop sleep, card gone     | comes back by itself          | not yet        |
| Sound gone after a sleep    | back by itself or at a key    | not yet        |

## The window

| What happens                | What must happen              | Proof          |
|-----------------------------|-------------------------------|----------------|
| Resized or zoomed           | picture fits, nothing stops   | U sizes        |
| Dragged to other pixels     | as sharp as it should be      | U sizes        |
| Phone turned                | picture fits                  | U sizes        |
| A window of no size         | nothing throws                | U sizes        |

## The graphics card is taken away

| What happens                | What must happen              | Proof          |
|-----------------------------|-------------------------------|----------------|
| On the street               | same spot, what he had        | U card         |
| In a boss fight             | same spot, same quest step    | U boss         |
| In a cutscene               | in play, its outcome kept     | U bess         |
| On the train                | on the same car               | U bess         |
| While it loads              | loads again by itself         | U cardload     |
| Twice in a row              | comes back, a little softer   | U card         |
| Three times or more         | comes back after 12 s         | U card         |
| No WebGPU                   | WebGL 2, or words if neither  | U webgl        |

## Reloaded by hand

| What happens                | What must happen              | Proof          |
|-----------------------------|-------------------------------|----------------|
| In play                     | same spot, same facing        | U reload       |
| In a cutscene               | outcome kept, or it replays   | U cut          |
| On the roofs of the opening | on the same roof              | U scene        |
| In a boss fight             | same spot, step kept          | not yet        |
| In a fall                   | on the ground he left         | U reload       |
| Placed by the game, no step | where he was placed           | U raid         |
| In a talk or a shop         | beside them, nothing lost     | U talk         |
| In the saddle               | in the saddle                 | U horse        |
| On the moving train         | on the same car               | U train        |
| In the last scene           | the ending is still reached   | U end          |
| After Save & Quit           | the title                     | U quit         |

## The save

| What happens                | What must happen              | Proof          |
|-----------------------------|-------------------------------|----------------|
| Cut off anywhere            | the one before it             | save-broken    |
| Empty, or not a save at all | the one before, or a new game | save-broken    |
| From an older version       | brought up, or a clean start  | save.test      |
| From a newer version        | left alone, and said so       | save.test      |
| Nonsense in any field       | clamped, never NaN            | save-broken    |
| A place inside rock         | the nearest open ground       | unstuck.test   |
| Two tabs on one save        | the newer wins, said so       | save-tabs.test |
| Storage full or forbidden   | play goes on, said once       | save.test      |
| The same, and the card lost | nothing lost all the same     | U storage      |

## The net and the code

| What happens                | What must happen              | Proof          |
|-----------------------------|-------------------------------|----------------|
| A late piece does not come  | asked for until it is here    | steady.test    |
| No net at the start         | says so, goes on when back    | U net          |
| A file is not there at all  | a stand-in, play goes on      | gear-look.test |
| Code of an older build gone | loads afresh by itself        | not yet        |
| A system throws once        | picture goes on, named once   | nets.test      |
| A system throws every frame | set aside, saved, tried again | U throw        |
| The hero's own step throws  | comes back by itself          | U hero         |
| One thing throws when drawn | left out, the rest is drawn   | U draw         |
| All drawing throws          | comes back by itself          | U draw         |
| An upload throws            | that list waits, rest drawn   | lean.test      |
| The card refuses each frame | comes back by itself          | nets.test      |
| No frame for 6 seconds      | comes back by itself          | U still        |

## Two hours

`tools/bots/run.mjs --count` counts once a minute, `tools/bots/flat.mjs` judges:
after the first ten minutes nothing may climb from quarter to quarter.
`.github/workflows/long.yml` runs it on GitHub, without drawing.

| Count                       | Where                         | Result         |
|-----------------------------|-------------------------------|----------------|
| JS heap after collection    | GitHub, 135 minutes           | 40 min: +32 MB |
| Bodies, shapes, looks       | GitHub, 135 minutes           | looks up 27%   |
| Sound nodes, DOM nodes      | GitHub, 135 minutes           | 40 min, flat   |
| Textures, buffers, bytes    | here, full window             | not yet        |
| Longest frames              | here, full window             | not yet        |

## Left for the next version

- Two hours in a row, with or without drawing, have not been played. The
  longest run that counted was 40 minutes on GitHub (run 51543104512, commit
  6b569c84): sound nodes flat, the heap from 105 to 137 MB, level for the last
  20 minutes. `long.yml` plays 135 minutes when `ci/long` is pushed.
- The heap grows with the chapters (mq05 109 MB, mq07 132 to 139). What is
  kept is not known. The build of 23 Dec held about 20 MB less in mq07.
- Chrome never let go of a decoding context: one is kept for each kind of file
  now (`src/audio/decode.ts`). `sound-leak.mjs` has not yet measured loops,
  calls, places, the train and stings one by one.
- Nobody has seen: a tab hidden for ten minutes or more, a tab the browser
  threw out, a real laptop sleep, page zoom, a card lost in a scene other than
  Bess's and Hobb's, Safari, Firefox, or a real phone.
