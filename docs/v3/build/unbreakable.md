# Unbreakable: every way to break it

The rule is the same for every row: within a few seconds the player is back in
the game, in the same spot, with what they had. The picture is never still or
black without words on it that say what is happening.

"Today" is what the code did on 24 December, before this work. "Proof" is the
test or check that breaks it on purpose; a row without one is not proven.

## The page is put away

| What happens             | Must happen                 | Today       | Proof |
|--------------------------|-----------------------------|-------------|-------|
| Hidden 10 s              | goes on, sound too          | reads right |       |
| Hidden 10 min            | same                        | reads right |       |
| Hidden over an hour      | same, or comes back alone   | reads right |       |
| Tab thrown out by Chrome | back in play, not the title | title       |       |
| Laptop sleep, card kept  | no jump in the world        | reads right |       |
| Laptop sleep, card gone  | comes back by itself        | reads right |       |
| Sound gone after sleep   | comes back, or at first key | reads right |       |

## The window

| What happens          | Must happen             | Today       | Proof |
|-----------------------|-------------------------|-------------|-------|
| Resized, dragged      | picture fits, no stop   | reads right |       |
| Other pixel ratio     | picture as sharp again  | not heard   |       |
| Phone turned          | picture fits            | reads right |       |
| Page zoomed           | picture fits            | reads right |       |
| Window of no size     | nothing thrown          | not known   |       |

## The graphics card is taken away

| When                | Must happen                    | Today         | Proof |
|---------------------|--------------------------------|---------------|-------|
| In a boss fight     | same spot, same quest step     | last safe spot|       |
| In a cutscene       | in play, nothing lost          | reads right   |       |
| On the train        | on the train                   | beside line   |       |
| While loading       | loads again by itself          | nobody hears  |       |
| Twice in a row      | comes back, a little softer    | reads right   |       |
| Three times or more | comes back after a short wait  | a button only |       |
| No WebGPU           | WebGL 2, or words if neither   | not known     |       |

## Reloaded by hand

| When               | Must happen                      | Today         | Proof |
|--------------------|----------------------------------|---------------|-------|
| In play            | in play, same spot, same facing  | title         |       |
| In a cutscene      | its outcome kept, or it replays  | title         |       |
| In a boss fight    | near the fight, step kept        | title         |       |
| In a fall          | the ground he left               | title         |       |
| In a talk, a shop  | beside them, nothing lost        | title         |       |
| On the train       | on the train                     | title         |       |
| In the last scene  | the ending can still be reached  | title         |       |
| After Save & Quit  | the title                        | title         |       |

## The save

| What it is                | Must happen                  | Today     | Proof      |
|---------------------------|------------------------------|-----------|------------|
| Cut off in the middle     | the backup                   | backup    | save.test  |
| Empty                     | the backup, else a new game  | to check  |            |
| Older version             | brought up, or a clean start | done      | save.test  |
| Newer version             | left alone, said so          | done      | save.test  |
| Nonsense numbers          | clamped, never NaN           | in part   | save.test  |
| A place inside rock       | nearest open ground          | done      | unstuck    |
| Two tabs                  | the newer one wins, said so  | done      | save-tabs  |
| Storage full or forbidden | play goes on, said once      | done      | save.test  |
| Card lost, storage full   | not thrown back to old save  | lost      |            |

## The net and the code

| What happens                   | Must happen                  | Today         | Proof |
|--------------------------------|------------------------------|---------------|-------|
| A late piece does not come     | asked for again, then online | stops for good|       |
| A file is missing for good     | stand-in, play goes on       | mixed         |       |
| Code of an older build is gone | page loads afresh            | red text      |       |
| One system throws once         | picture goes on, named once  | frame skipped |       |
| One system throws every frame  | set aside, saved, tried again| picture stops |       |
| The hero's own step throws     | the page comes back alone    | picture stops |       |
| Drawing throws every frame     | the page comes back alone    | picture stops |       |
| An upload throws               | that piece waits, rest drawn | lean.ts agent |       |
| No frame for some seconds      | the page comes back alone    | nothing       |       |

## Two hours

Counted once a minute; the last hour may not be higher than the first by more
than its own noise.

| Count                     | Where                        | Result |
|---------------------------|------------------------------|--------|
| JS heap after collection  | GitHub bot, here overnight   |        |
| Bodies, geometries        | GitHub bot, here overnight   |        |
| Sound nodes, DOM nodes    | GitHub bot, here overnight   |        |
| Textures, buffers (bytes) | here overnight, full window  |        |
| Frame gaps, watchdog      | here overnight, full window  |        |
