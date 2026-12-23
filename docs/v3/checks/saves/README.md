# Saves for the scoring

Save format 3, the game's own. To load one, serve the build and run

    PL_SAVE=docs/v3/checks/saves/quest-05.json tools/bots/player.sh 1

which plays it by bot. By hand: open any page of the build's address, run
`localStorage.setItem('brasscap.save.v2', '<the text of the file>')`, then open
the game with `?opening=none`.

| File            | What it is                                       |
|-----------------|--------------------------------------------------|
| `quest-05.json` | quest 5 just taken, level 6; saved by the bot    |
| `quest-08.json` | quest 8 just taken, level 13; saved by the bot   |
| `quest-10.json` | quest 10 just taken, level 15; saved by the bot  |
| `quest-13.json` | quest 13 just begun; **staged** (`stage-13.ts`)  |

The bot played to the first three from its own earlier saves, not in one
unbroken run. Where a save was written in an older bake, the game keeps the
progress and wakes the drifter at a hitching post, not on the saved spot.
