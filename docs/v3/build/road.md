# The road: what is left for release 4

Release 3 has the filled roads (`src/game/data/roadside.ts`), 112 small finds
(`src/game/data/wayside.ts`) and the starts of the eleven contests
(`src/game/extras/stands.ts`). This page holds what is still open.

## The longhorns, on branch v31/road-herd

Forty longhorns in the stampede, twenty on a phone, with necks that nod, tails
up and dust behind them. The branch (7b72262f) is v31/road as release 3 took it
(f578eec1) and the herd on top; merge v31/next into it and go on.

- **Tested:** tsc and 189 tests pass on it. All forty run clear of the pens,
  the posts, the cliffs and the poles of June's race, on both runs
  (`src/game/extras/herd.world.test.ts`).
- **Not seen:** the herd close up. The only pictures show it far off.
- **Not measured with the herd in view.** The one run stood facing a wall:
  about 0.6 ms more script a frame with forty on the Mac, 2.2 ms with twenty on
  the simulated phone. The phone had five coats then, and has two now.
- **To do:** pictures from the side and the front; both screens with the herd
  in view, the graphics chip's time too; no frame over 50 ms as they set off.

## First

- **The payroll won on screen.** Nobody has seen its end. By the code a win is
  a card with the money and some glitter; nothing is handed over. Play it,
  look, then decide what it needs.
- **Look at what was only tested.** The starts of the staircase, the handcar,
  the ore cart, the zipline and both train contests: the hint to the tub and
  the wire, and the time till the train. "Take the rings" on Boot Hill. The
  strongbox of the pump house blown open. Most of the finds: about ten of the
  112 were looked at.
- **The filled roads after the merges.** Gaps 2 to 6 were walked before them,
  and not since. `src/game/roads.test.ts` keeps every main road under 45 s by
  the model; the judge asks for 40, and the longest is 44 (mq04.to).

## Then

- **Finds in sight of enemies.** 78 of the 112 lie within some enemy's range of
  sight, walls and rocks left out of account, and a find keeps its prompt back
  while a fight is on. If players feel that as a fault, move the nearest.
- **June's race** belongs to the glass lane (v31/june). Its gates and ropes are
  final. The ropes must stay 4 m long: the stampede passes just beyond.

## The small finds on the phone: cost still open

Two runs at the Needles on the simulated phone, with and without the finds.

| Run | Without | With | Script, middle frame |
|---|---|---|---|
| before the saving | 33.4 fps | 31.8 fps | 24.2 / 25.7 ms |
| 24 Dec, 04:08 | 41.9 fps | 33.6 fps | 18.6 / 24.2 ms |

The second pair settles nothing: the Mac was loaded (34), and in one of the four
stretches with the finds 84 more draws were on the screen than in the one before
it. The finds add two kinds there. Their own work runs five times a second, so
it should not move the middle frame, but that is reasoned and not measured.
To do: the same pair on a quiet machine, with each stretch printed by itself
(the script pooled them).
