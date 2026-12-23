# Solid: walking, camera, phone buttons, memory

"Phone" here is always a simulated one, 402 x 874 at 3x on this Mac. Nothing
below tells what a real iPhone does with memory, heat or speed. The test browser
is held to 30 frames a second, so no speed is quoted.

## What works

- **Walking** (`src/physics/stride.ts`): slides along, goes round ends, vaults
  0.5 to 1.2 m. 80 routes on foot: 24 snags before, none now. The mare uses it
  too. A guard rail is never climbed as a step.
- **Never stuck** (`src/game/unstuck.ts`, `src/physics/way-on.ts`): one press
  leads to ground with a way on, or to the hitching post.
- **Off a rim** (`src/game/setback.ts`): a fade, and he stands some 4 m in from
  the edge, his back to it, a quarter of full health gone, never below 1.
- **One camera director** (`src/game/director.ts`), ranks from play up to scene.
  The thumb always wins. Its talk shot steps round a steer or a horse.
- **Fights:** whoever you fight never fades; the arm goes round them. The view
  tilts for a foe overhead, and looks over a ledge for one below. Where no lens
  can see the foe, a mark at the lip says how far down ("4 m down").
- **Porches:** the lens stays under the roof, which is a solid that only the
  camera's arm meets (`dress.ts` `awning`).
- **What he stands on never fades:** nothing under his knees leaves the picture
  (`lensMask` in `base/mat.ts`). Check: `node tools/ground/boots.mjs`.
- **Up the end of a car** the arm starts behind him, not inside the wall.
- **Phone buttons** (`src/ui/thumbs.ts`): four at rest, seven with guns. The
  dodge button is Jump when something low is ahead or the hint says jump.
- **Memory and the graphics device:** mines load on going down and are given
  back 40 s after leaving; a lost device comes back where you stood.
- **Mouse:** after a panel or a talk the view turns again. If the browser
  refuses the lock, "Click to look around" says so.

## Measured

| What                              | Before      | Now         |
|-----------------------------------|-------------|-------------|
| Vultures in view, phone           | 28 of 56    | 56 of 56    |
| Vultures in view, desktop         | 17 of 56    | 31-34 of 56 |
| Foe below, open ledge, phone      | 82 of 90    | 90 of 90    |
| Foe below, behind a lip, phone    | 0 of 60     | 35 of 60    |
| Near fill over 15%, desktop fight | 5 of 28     | 0 of 28     |
| Lens over the Halt's porch, phone | 19 of 48    | 0 of 48     |
| Picture gone round his boots      | up to 34%   | up to 0.4%  |
| Hero gone, jumps off a flat car   | 4 of 26     | 0 of 26     |
| Hero see-through, back stair, up  | 6 of 39     | 0 of 42     |
| Garbage a frame, phone, walking   | 1,933 KB    | 454-462 KB  |
| Shaders built in a 15 s walk      | 59          | 13          |

Memory over three tours of the map, phone: 554 MB at the start, then 665, 672
and 665. Growth was 135, 77 and 62 MB before; it is 111, 7 and -7 now.

Desktop vultures: most looks still missing the bird have it inside the butte.
It flies through rock (`mob.ts`, Beasts).

## Still wrong

- Garbage: the goal of 50 KB a frame is not reached.
- Set-back: tried at one rim only (the Needles), 8 falls, never with the mare.
- A thin post between the lens and him keeps its lowest half metre.
- Halt: the back stair's hand rails are not solid. View -2.21, where the coat
  touched the picture's edge, is not looked at again yet.
- `unstuck.world.test.ts`, "every cage", failed once on a busy machine. Cause
  not found.
- `?aim=third` has no reload on the body.

## For other lanes

- Camera: `g.cam.director.ask(who, shot)`, `drop(who)`, `cutTo(yaw)`. `Shot`:
  `src/game/director-logic.ts` names every field.
- Mover: `new Stride(ph, {...}).step(feet, dx, dy, dz, {...})`. Example:
  `src/game/marerunner.node.ts`.
- Job line: `bus.emit('task', { by, title, text })`; `text: null` ends it.
- Input: `input.take('scene', true)`; `game.stop(who, on)`.
- Feet: use `checkSpot(...).y` or `physics.groundY`, not `heightAt`: that is the
  top surface, metres too high under an overhang (Perdition's coach road).

Switches: `?aim=third`, `?walk=far`, `?hud=2`, `?hud=3`, `?lean=0`. Pictures:
`docs/v3/build/choices/solid/`.
