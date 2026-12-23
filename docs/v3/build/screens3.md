# Screens, third pass

Proofs live in [choices/screens3](choices/screens3/). The simulated phone was
402 × 874 and 874 × 402 at 3× with the phone tier. Desktop was 1440 × 900.

## Survey

- The paper map uses the game's heights, roads, river, rails, doors and
  workings. The pictures sit on the places they name. Nearby
  [labels](choices/screens3/survey-labels.jpg) move clear of the quest tag.
  Pencil turns to ink on discovery. The six railway flags follow the save.
- The same route search supplies the paper trail, compass and walking pin.
  A summit without a walkable top names the nearest reachable lookout.
- The paper and picture sheets are 38,122 and 52,750 bytes. The compressed
  route graph is 227,228 bytes. Rebuild it with `npx tsx tools/scenes/routes.ts`
  after changes to the baked walk.
- `tools/screens/survey.sh` checks a two-finger pinch, a drag, the Lazy K
  hit target, all six flags, the underground sheet and the High Rim lookout.

## Following the pin

- `npx tsx tools/bots/marker.ts` restored staged saves across 13 main quests.
  The real controller followed only the marker for 7,808 m. All 87 walking
  targets passed. A reach objective also checks the original quest radius.
  See [the walk](choices/screens3/marker-walk.txt).
- The 21 transfers resume at marked landings. Eight objectives have no
  walking target. This does not test driving, combat or playing the scenes.
  The first walk to the sheriff goes through Main Street, clear of the saloon.

## Rider and desk

- The rider and mare use posed copies of the live rigs. A thumb turns both.
  Trying an item leaves bags and stats alone. Wear commits the swap.
  `tools/screens/wardrobe.sh` also checks level locks, both gun slots and
  picking a second item while the first is open in the saddlebag.
- `gearLook` passes item IDs so hats of one shape can have different colours.
  Until People supplies `dressPreview`, the portrait uses the existing
  wardrobe. The pendant shows with either dresser. A comparison leaves
  the rider's outfit in the world alone.
- `tools/screens/desktop.sh` checks sleep and wake, the keys, both sides of a
  fight and advancing Fitch's conversation with Enter. Both simulated phone
  layouts say Tap. A held cooldown keeps the desktop bar awake.

## From the title to the first frame

- A punched railway ticket appears over Main Street once a rider is chosen.
  The same ticket carries over to the live view. The words and percentage
  follow six weighted stages of work. They predict neither seconds nor bytes.
- `tools/screens/boarding.sh` checked a new drifter and Continue. On all three
  layouts the ink, number and accessible value agreed. Progress never went
  backwards and first reached 100% on frame 1, after the GPU finished.
- Direct `?new` and `?ride&drifter=0` visits also showed the ticket and
  reached live play without opening the picker.
- When a scene opens in the dark, the ticket fades before Main Street.
  The rest of the world can load while the train runs. Continue waits for
  the whole world. On the simulated upright phone the lookout's line
  started 22 px below the objective, clear of the rider and the two foes.
- See [upright](choices/screens3/boarding.jpg),
  [sideways](choices/screens3/boarding-side.jpg) and
  [desktop](choices/screens3/boarding-desk.jpg).

## Checks for the handoff

TypeScript and 136 tests across 23 files passed, covering the title,
front door, UI, touch, mesh pack and boot files. The last changes affect
no world tests. The lead runs the full suite on the merged tree.
Next, check each drifter's colours when the detailed wardrobe lands.

## Flatcar

In `tools/screens/climb.sh`, Jump lands back on the flatcar and the hand
lifts the rider to the next roof. All three layouts passed on the simulated
phone [upright](choices/screens3/climb.jpg) and
[sideways](choices/screens3/climb-side.jpg). A car offering a new action
now refreshes the prompt in place. With `BESS=1` the same check follows
[Bess's line and the quest card](choices/screens3/bess.jpg) in order.
Loading and speech hold the banner queue. An interrupted card keeps its
remaining time. TypeScript and 187 focused tests passed for this follow-up.
