# The doors and the first ten minutes: what is left for release 4

The rooms are described in `town.md`, the newcomer's list with its hashes in
`newcomer.md`. This page holds only what release 3 leaves open.

## First

- **Look at what was only tested.** The line where they stand after a load
  (`wakeYaw`), the darker cross, the click of a gun kept in hand, the fence at
  the end of the country, the coyotes that wait after a fall. Each has a test,
  none has been watched in the game.
- **Watch a talk in motion.** The drifter is in the picture or out of it from
  one cut to the next, by test. Nobody has yet looked at the moment itself, on
  a real phone, with a thumb leaning the lens.
- **What a talk costs at its cut.** The lens tries up to thirty places in one
  frame, and stops asking once none can be better. It was timed only in a test
  on a busy machine, 6 to 9 ms on average, which says little. Measure it on a
  phone; if it shows, spread the search over the frames before the talk, while
  the prompt is up.
- **What the rooms cost from the street.** The first comparison was void. It
  should be rooms open against rooms shut, twice each, at one spot.

## Then

- **Bodies in the rooms.** Beside Amos and Sato the keepers are plain: flat
  hair, one colour to a coat. In a close picture of a face that shows now.
  Constance Ivey, Lemuel Pike and Lottie Bass first.
- **Keepers who look up.** Done for whoever speaks (3f22d83e). Those behind a
  counter who are not spoken to still do not look at who comes in.
- **A talk watched to its end.** The faces are measured and seen in single
  pictures. Nobody has watched one in motion. Not measured in the game:
  strangers on the road, the shop staff, the draughts board.
- **The bank keeper from the side.** The bars leave no better place. A teller's
  window as wide as a face would.
- **The green post at the bench.** From the seat and from before it the post is
  at the edge of the picture. With the drifter behind the bench, or right
  beside it, it still stands right of the middle.
- **The diamond.** It leads round corners, and a run off its way makes a new
  one, so it jumps. It should keep its corner until that is passed.
- **A fight half done is not saved.** After Continue the rustlers at the farm
  come again with whole health.
- **"What kettle, who is Crowe?"** Two recorded lines ask what nobody has told
  yet. New words for them, with the sound lane.
- **The bandit over the boxcar.** The jump down to the flatcar, caught in the
  middle, still reads as hanging in the air. With the train's lane.

## If a talk looks wrong

`src/game/talks.world.test.ts` writes every bad picture to the file named in
`TALKS_OUT`; `TALKS_ONLY=<part of a name>` asks only them. The rule is `talkShot`
(`src/game/rpg/logic.ts`) and `pickFace` (`src/game/director.ts`); its numbers
are `FACES` and `TALKS` (`src/game/director-logic.ts`). Never mend one place by
hand: whoever is wrong there is wrong somewhere else as well.

Where they look who speak is `gazeYaw` (`logic.ts`, its numbers in `GAZE`) and
`Rpg.gaze`; the head is held there by `HumanAnim.attend`, because the idle
motion alone turns it by 40 degrees and more. The test allows 35 degrees
between face and lens, for everybody. It works the angle out from the
drifter's skeleton, so a body built otherwise has to be looked at as well.
