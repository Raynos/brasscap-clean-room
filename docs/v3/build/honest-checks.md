# Checks that could be green without the thing they claim

Looked at in the night of 24 December 2026, after 8 of 10 boss fights were green
on GitHub although the bot had not won. Each line says what the check claimed,
how it could be green without it, what was changed, and how it was seen to fail.
"Not seen to fail" means just that: the change is read and parsed, not proved.

Three rules came out of it, and are built in:

- **A bot's run ends 0 only if the game's own quest log says it is done**
  (`tools/bots/verdict.ts`).
- **A test that asked nothing fails**: no `expect` reached, skipped on GitHub,
  or no baked world there (`tools/honest-tests.ts`, `vite.config.ts`).
- **A check says which build it measured in its first line, and gives no number
  when the game was not in play** (`build` and `inPlay` in
  `docs/v3/checks/lib/chrome.mjs`).

## 1. Jobs on GitHub

- `tools/bots/run.mjs` (bots, whole, long). Claimed: the quest was played. It always ended 0: out of time, given up, page gone. Now ends 1 with every reason, read from the quest log at the start and the end. Seen: six tests in `src/checks/verdict.test.ts`, one of them for each way to fall short. On GitHub, run 51533809355 with 7 minutes for each: quest 06 green ("it did what was asked"), quest 05 red ("not done: mq05 (active); its time was up").
- `whole.yml`, last step. Claimed: all thirteen quests played. It asked only that the file `run.done` was there. Now the file holds what the bot ended with, and the step ends with that. Seen: the step's own lines run here with 0, 1, 143, an empty file and none: only 0 is green. Not yet run on GitHub.
- `whole.yml`, the list. Claimed: every run on the list is played. An empty or missing list gave no jobs, and green. Now that fails. Seen: `[]` ends 5.
- `tests.yml`. Claimed: the tests passed. Tests that need the baked world were skipped, and green, when it was missing. Now it stops before the first test and names the files. Seen: world taken away, `CI=1`: ends 1 and names four files.

### Mended by their owners, on what this search told them

Read, not run by me. All are on `v31/next` since 04:03.

- `bosses.yml`, the matrix step: `echo "matrix=$(jq ..)"` hid that jq failed, and an empty list was green.
- `bosses.mjs`: a fight not won was green. Since cbd6a9ae it fails, and so does a win with more than one fall, where the check itself puts the bot back on its feet. Still green: a `--speed` run in which no wild moment came.
- `boss-strip.mjs`: printed BROKE and ended 0, and left the last build's pictures lying.
- `long.yml`, `flat.mjs`: "two hours" could be 26 minutes. Now the minutes are asked for, and it fails under them.
- `unbreak.mjs`: a name it does not know said "all well"; `hidden` never asked whether the page was hidden; `talk` only printed whether the talk was open. All three ask now.

### Mended here, in files that came to `v31/next` this night

- `tools/bots/flat.mjs`. A count that was not a number was left out without a word, and a game that stood still was "flat". Now both end 1. Seen: on the counts of the 40 minutes of run 51543104512, made level: 0; without `geometries`, 1; with the frames stopped, 1.
- `sound-leak.mjs`. A wrong name ran nothing and ended 0. And **its "ok calls" had never made a call**: it stops the game's own sound update before the drifter is in his place, so the ears stayed 200 m off, and a call carries 90. Now the ears are set where he stands, and what makes fewer nodes than times it was done is SILENT, and ends 1. Seen: a wrong name, 1; the effects taken out, SILENT; the calls as they were, SILENT. In the running game calls are heard. It could also be red for nothing, when a train whistled as it counted (57 nodes): now it clears away what has ended and counts again. Seen: as it is, lines, calls and stings 0; a leak made on purpose, 1. One run of each.
- `ending-strip.mjs`. Printed BROKE and ended 0. Now 1. Not seen to fail.
- `hung.mjs`. With no bodies in the picture nothing was wrong. Now it says so and ends 1. Not seen to fail.

Still open: `bosses.mjs`, the last line of a fight. A lost fight ends 1, and `bosses.yml` passes that on (`shell: bash` there sets pipefail). But no line says it was lost: there is only `"dead":false`, which is the boss, `"deaths":3`, which is the drifter, and `"lost":0`, which is seconds without sight of the boss and reads like the opposite. For later, right before `process.exitCode` is set: `console.log(`${tag}: ${res.dead ? (res.falls > 1 ? 'NOT WON, put back up ' + res.falls + ' times' : 'WON') : 'LOST'} in ${res.secs} s, the drifter died ${res.deaths} times`)`, and `lost` renamed `unseenSecs`.

Still open: `unbreak.mjs`, `walks`. When a scene has him it is passed over with a line in brackets. After `boss` and `talk` that is a fault: `say(false, ..)`. Its lane is at work in the file, so it is left to them.

## 2. `npm test`

- Every test. A test whose loop ran over nothing, or that returned early, was green. Now a test in which no `expect` was reached fails (`requireAssertions`). Seen: a test with an empty loop failed.
- Every skipped test. On GitHub a skip was green. Now it is named, and ends 1 there; here it is only named. Seen: one skip with `CI=1` ends 1, without it 0. Three that only print tables are let off by name.
- `world/rails.test.ts`, `mobs/rock.test.ts`. Without the bake they returned at once, and were green. Now they are skipped, which GitHub does not let pass. Seen: world taken away.
- `chars/folk/folk.test.ts`, hats. Claimed: the hat sits whole on its bone **at every distance**. The place of the hat is written in the first file only, so all 29 close-up files were passed over. Now they are looked at with it. Seen: the first try failed for drifter, spike and survey, which have a hat in the close file. All are right.
- `chars/folk/folk.test.ts`, pictures. No pictures at all was green. Now there must be one a person or more. Seen: failed with the file ending spoiled.
- `data/activities.test.ts`, `data/quests.test.ts`, `data/integrity.test.ts`. Claimed: everything named in DESIGN.md is in the game. A heading or a quote mark changed there would have left an empty list, and green. Now the lists have a least length. Seen: a floor set too high failed in the first two.
- `data/quests.test.ts`, missing items. The list is empty today, so nothing was asked. Now it is compared whole. Seen: failed under the new rule.
- `data/hunts.test.ts`. A hunt at a place that does not exist was passed over. Now it is a fault. Seen: failed with the places' names spoiled.
- `data/walkthrough.test.ts`. With no old saves in the file, or no main quest that brings a bounty, two of its tests had nothing to ask. Now both must be there. Not seen to fail.
- `story/ahead.test.ts`. If no scene's people could be read from the source, it was green. Now more than three scenes must bring somebody. Seen: failed with the word it looks for changed.
- `game/frames.test.ts`. "The same at every frame rate" was true of 0 at every rate. Now the measure must not be 0. Seen: failed with every measure made 0.
- `gatestair`, `liftstair`, `minestair` and `runs` (world tests). Claimed: nobody falls off. Whoever is stuck in rock where he is put falls off nothing. Now he must get somewhere from every start. Seen: with a runner who does not move, the four tests of the three stairs were green as they stood last night, and fail now. `runs` not seen to fail.
- `places/roofs.world.test.ts`. Claimed: no way up onto a roof. With no free ground, or nothing on it, there was no way up. Now there must be both. Seen: failed with the roofs out of the ray's reach.
- `story/director.test.ts`. Claimed: every scene frames everyone in it, wide and on a phone. The shots are laid by hand now, its stage had no place to lay them in, and so nothing was shown and **nothing was ever asked**. Now it asks it of the director's own framing, with the people of every scene. Seen: red on GitHub under the new rule. The shots as they are laid are not covered: see the end.
- `world/round-normals.test.ts`. Compared, and threw if something differed; an empty bake was green. Now it counts the parts. Seen: red under the new rule.
- `data/dungeon-spawns.test.ts`, the listed few. The list is empty today, so nothing was asked. Seen: red under the new rule.
- `chars/speaking.test.ts`, `data/balance.test.ts`, `data/pacing.test.ts`: printers without a question. Each has one now.

## 3. The checks we quote numbers from

- All that open a page (`lib/chrome.mjs`). Nothing said which build was measured, and with `JUDGE_URL` forgotten they measured whatever stood on port 5310. Now the commit, what was changed and not committed, and the time it was built come first; a build of another folder is refused if no address was given. Seen: refused another agent's build that stood there tonight, and refused when nothing was served.
- All that ask for `play` (`P.open`). A page that stood at the title was measured. Now refused. Seen: a page made to show the title was refused.
- `fps.mjs`. Gave a number whether he was dead, in a menu, stopped, or 100 m off. Now refused before and after each spot. Seen: refused on the front page, 100 m off, with the pause menu up, stopped, and dead; a number in play and again after the menu was shut.
- `script.mjs`. A place it did not know was measured as `stand` under the name typed; a ride not in the saddle, a walk against a wall and a fight with nobody counted; 0.00 ms when every stretch was left out. Each now ends 1. Seen: a wrong name stops it; numbers in play. The ride, the wall, the empty fight and the left-out stretches not seen to fail.
- `panels.mjs`. Never asked whether the sheet asked for was the one that opened. Now it does, and each miss is BAD. Seen: on a loaded Mac the bags had not opened when their time was taken, and the check said so; the old one would have printed a time. A stop of 3.65 s had been written down to the next sheet: now each is waited for, with the same limits.
- `arrivals.mjs`. Always ended 0; a foe, a talk, a scene or a saddle that never came was only printed. Now NOT DONE, and ends 1. Seen: with nobody spawned it said "foes: none of them came", over 90 pictures and 1134 good frames.
- `hitches.mjs`. The same for the walk, the shop, the sheets, the ride, the fight and the scenes. Seen: with the key of the bags spoiled, and with a scene there is none of, NOT DONE and 1.
- `early.mjs`. Counted frames for a gun that was not drawn and a mare not mounted. Seen: with the key of the gun spoiled, NOT DONE for each gun and 1; as it is, 0.
- `menus.mjs`. A menu that did not open had no faults in it. Now it stops. Seen: with the shops kept shut it stops at the first.
- `live.mjs`. Named parts it no longer has, which ran nothing. No fight at any camp gave "0 bad". Now both stop it. Seen: a wrong name stops it.
- `long.mjs`, `gallery.mjs`, `takes.mjs`, `phone.mjs`, `menus.mjs`, `world.ts`. A wrong name ran nothing and ended 0. Seen: each stops at a wrong name.
- `long.mjs`, `phone.mjs`. "Ride" was measured on foot when he had not mounted. Now it stops. Not seen to fail.
- `long.mjs`, `leak.mjs`. A tour of no camps showed no growth. Now five at least. Not seen to fail.
- `still.mjs`. Printed "3 differ" and ended 0; a part with nothing to try said "all the same". Now ends 1, and a port that another build has is refused. Seen: with a change that changes nothing, 1; as it is, "all the same, 4 looks", 0.
- `sound.mjs`. "No sound", "the rule is off, the rest proves nothing" and no Continue all ended 0. Now 1. Seen: with the ear stopped, NOT HEARD and 1; as it is, heard in 34 of 35 looks, 0.
- `first-lit.mjs`, `profile.mjs`, `chipcost.mjs`, `chippair.mjs`, `govlive.mjs`. Gave a time or a cost when the screen was never seen dark, no frame ran, the chip had no clock, or he was not in play. Now refused. Not seen to fail.
- `tools/bots/reload.mjs`. Always ended 0, whatever it found. Now 1 if there is anything to look at or no save was loaded. Seen: with no saves, 1; with a good one, 0. A bad save not seen to fail.
- `tools/budget.sh`. A view that could not be measured was left out, and so under every ceiling. Now ends 1. Not seen to fail.

## Looked at and found honest

`first-frame`, `ride-stream`, `startup`, `title-save`, `ledger-skip`,
`street-uploads`, `bake-order`, `quiet`, `workers-proof`, and the other steps of
`tests.yml`. Tests: `heard`, `packs`, `foe`, `gear`, `placement.world`,
`fences.world`, `roots.world`, `halt.world`, `signs.world`, `camera.world`,
`bodies`, `under.world`, `unseen`, `way-round`, `held-rooms.world`,
`town-stages.world`, `quests-complete`, `save`.

## Known, and not closed

- No test says whether a scene's people are in the picture: see "For release 4".
- `data/dungeon-spawns.test.ts` takes the floor of the built places from the plan of the props, not from the world as built.
- `world/rails.test.ts`: where there is no rock at a rail's feet it is taken to be a deck, and nobody asks whether the deck is there.
- `mobs/fair.test.ts`: that a foe strikes at all is asked only against a drifter who stands still.
- A test that looks at many things and passes over some says nothing of those. All that end in "the list of faults is empty" were listed (64) and read by eye; what was found is above.
- `menus.mjs` counts and does not judge: it ends 0 whatever it counts. The whole-screen `close` behind a shop is counted as a clash with every button, so a real clash is hard to see among them.
- `gallery`, `stops`, `takes` and `boss-strip` make pictures. That somebody looked at them no check can say.

## What the new rules found that is not the checks' fault

Run 51543497084, the whole suite on 69201571:

- `game/crowe-length.test.ts`: Crowe's fight takes 160 s on average, and is to take more than 165. The same number here and on GitHub. Mended since by its lane (0c0d0a9f, 74b9a0c8).

- `game/crowe-room.test.ts`, in the merge of 04:13: Crowe never opened. 616cccaf, by which the river bears the foes, lifted him in the test's bare room, which lies under the river's height. Mended in dae8edd1 by its lane; the hall in the game is dry.
- `game/queen-lift.test.ts`: two tests waited for a thing, and threw if it never came, without an `expect`. Honest, and red under the new rule. They ask aloud now.
- `long`, the 40 minutes of run 51543104512: red by its own rule, and rightly shown so: the things in the scene and their looks climb (7007 to 8091, 309 to 391). Not looked into.

Not run on GitHub as it is now: the last whole suite there was 51548106109, on db1bbb56, with five of six parts green and Crowe's length red. What came after was run here file by file, each test that is new or changed, on the state joined with `v31/next` 07358937: 34 files, 553 tests, green, and 39 files, 422 tests on the one before it.

## Results of the night that do not say what they seemed to

| Run         | Was   | What was really done                          |
|-------------|-------|-----------------------------------------------|
| 51521935816 | green | 05, 09, 10, 11 done; 12 stopped at mq12.5     |
| 51518658892 | green | 13 done; Old Thunder never begun              |
| 51508532380 | green | 05 to 08, 11, 13 done; 09, 10, 12 not         |
| 51523306496 | green | neither whole run ended (mq07.ready, mq06.5)  |
| 51525531245 | green | Thunder right and strong won; the other 10 not|
| 51524831095 | green | Crowe right and strong won; Lou, Crowe below  |
|             |       | not                                           |
| 51526715805 | green | true: the Queen beaten three times, no deaths |
| 51529404628 | red   | Hobb's two wins had 10 and 7 falls            |
| 51518640886 | red   | two of its runs played 69 and 61 minutes, not |
|             |       | 135                                           |

## For release 4

- **A check of the people in the frame, for the cameras laid by hand.** There is none. `director.test.ts` asks it only of the director's own framing. On 24 Dec 2026 20 of the 22 scenes were looked at by eye on the wide screen (by the people lane), and the names, Bess and "wakes" on the phone too. The check belongs in the browser run that walks through the scenes, wide and upright: at each shot, project the head of whoever speaks, and fail if it is off the screen or behind the lens. It should also fail if a scene showed no shot, or had nobody to project.
