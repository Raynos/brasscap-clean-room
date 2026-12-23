# Solid: walking, camera, phone buttons, memory

"Phone" here is always a simulated one, 402 x 874 at 3x on this Mac. Nothing
below tells what a real iPhone does with memory, heat or speed. The test browser
is held to 30 frames a second, so no speed is quoted.

## What works

- **Walking** (`src/physics/stride.ts`): the player slides along, goes round
  ends, vaults 0.5 to 1.2 m. 80 routes on foot: 24 snags before, none now. The
  mare uses the same mover. A guard rail is never climbed as a step.
- **Never stuck** (`src/game/unstuck.ts`, `src/physics/way-on.ts`): one press
  leads to ground with a way on, or to the hitching post. A rider wedged for
  2.5 s is let out without a press.
- **One camera director** (`src/game/director.ts`), ranks from play up to scene.
  The thumb always wins.
- **Fights:** whoever you fight never fades; the arm goes round them. The view
  tilts for a foe overhead, and looks over a ledge for one below. Where no lens
  can see the foe, a mark at the lip says how far down ("4 m down").
- **Phone buttons** (`src/ui/thumbs.ts`): four at rest, seven with guns. The
  dodge button is Jump when something low is ahead or the hint says jump.
- **Memory and the graphics device:** mines load on going down and are given
  back 40 s after leaving; a lost device comes back where you stood.
- **Mouse:** after a panel or a talk the view turns again. The lock is asked for
  once Escape is up; if the browser refuses, "Click to look around" says so.
- **Guard rails** that lean with the ground have one solid of their own shape.
- **Talk camera** steps round a steer or a horse that stands in the way.

## Measured

| What                              | Before      | Now         |
|-----------------------------------|-------------|-------------|
| Vultures in view, phone           | 28 of 56    | 56 of 56    |
| Vultures in view, desktop         | 17 of 56    | 31-34 of 56 |
| Foe below, open ledge, phone      | 82 of 90    | 90 of 90    |
| Foe below, behind a lip, phone    | 0 of 60     | 35 of 60    |
| Foe below, behind a lip, desktop  | 0 of 60     | 40 of 60    |
| Near fill over 15%, desktop fight | 5 of 28     | 0 of 28     |
| Train through the lens, Halt      | 2-5 frames  | 0, 7 runs   |
| Garbage a frame, phone, walking   | 1,933 KB    | 454-462 KB  |
| Shaders built in a 15 s walk      | 59          | 13          |
| Hero see-through, back stair, down| 4 of 37     | 0 of 40     |

Memory over three tours of the map, phone, in MB. Growth was 135, 77 and 62
before the mend; it is 111, 7 and -7 now.

| Reading      | script | arrays | buffers | textures |   all |
|--------------|-------:|-------:|--------:|---------:|------:|
| Start        |   75.2 |  221.2 |    79.5 |    178.0 | 553.9 |
| After tour 1 |  108.9 |  246.9 |   128.2 |    180.8 | 664.8 |
| After tour 2 |  109.1 |  244.7 |   126.3 |    191.4 | 671.5 |
| After tour 3 |  109.5 |  247.3 |   127.1 |    180.8 | 664.7 |

Desktop vultures: most looks still missing the bird have it inside the butte.
It flies through rock (`mob.ts`, Beasts). Behind a lip only 34 of the 60 set-ups
can be seen without swinging the lens out over the drop.

## Still wrong

- Garbage: the goal of 50 KB a frame is not reached.
- Halt, view -2.21: the coat touches the right edge of the phone's picture.
- Halt, back stair, coming up toward the lens: see-through in 6 frames of 39
  (it was 1 of 41). The stair's hand rails are not solid.
- `unstuck.world.test.ts`, "every cage", failed once on a busy machine. Cause
  not found.
- `?aim=third` has no reload on the body.

## For other lanes

- Camera: `g.cam.director.ask(who, shot)`, `drop(who)`, `cutTo(yaw)`. `Shot`:
  `rank`; for the arm `arm`, `lift`, `second`, `tall`, `wide`, `round`; for a
  laid shot `subject`, `toward`, `dist`, `height`, `side`, `share`, `fov`,
  `blend`, `out`, or `from` with `fixed`.
- Mover: `new Stride(ph, {...}).step(feet, dx, dy, dz, {...})`. Example:
  `src/game/marerunner.node.ts`.
- Job line: `bus.emit('task', { by, title, text })`; `text: null` ends it.
- Input: `input.take('scene', true)`; `game.stop(who, on)`.
- Feet: use `checkSpot(...).y`, not `heightAt`, which is up to 1.1 m too high at
  the Needles' carved edges (World).

Switches: `?aim=third`, `?walk=far`, `?hud=2`, `?hud=3`, `?lean=0`. Pictures:
`docs/v3/build/choices/solid/`.

## Next

The Halt stair, a finger on Jump on the flat car, the wyrm's neck, the tunnel
fight's picture, then memory over three tours.
