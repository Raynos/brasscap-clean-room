# Underhalt: 49 people and one train

The page for the scene `aboard`. Written by Scenes from the code and from
`docs/v3/art/places/underhalt.jpg`; built and filmed by Director. Nothing here
has been stood up in the game yet: every place is worked out from `layout.ts`,
`mines-south.ts` and `rolling.ts`, and is a first guess for the lens.

**The one thing it must say:** everybody goes, and they wait for you.

## How places are written

`a` is metres along the line, east is plus. `o` is metres out from the middle
of the rails, plus is the platform side. `y` is metres over the rail. `a 0` is
the middle of the strip, `s 775.0` on the loop. Build it with
`trackFrame(775 + a)`: the line bends, so a straight frame is 1.5 m out at the
engine. The strip is `a -7.5..7.5`, `o 1.95..6.24`, `y 1.15`; the floor is at
`y -0.24`.
A lens that looks west has the train on its left and the deck on its right, as
in the painting.

## Where the train stands

| Mark | Head at           | What is at the strip              |
| ---- | ----------------- | --------------------------------- |
| A    | a 12.5, s 787.5   | engine, tender, end of boxcar 1   |
| B    | a 45.5, s 820.5   | the coach, `a -6.6..6.2`          |

At A the engine waits at the red signal (`a 13.6`), and the blades of the points
(`a 18.4..23.9`) are still in front of it. At B the two rear cars are at
`a -37.2..-17.8`, and the coach's front platform is at `a 4.8..5.9`.

## Who is where, by quest step

The same function sets this after the scene, after a skip and after a reload.

| Step              | Train       | The 49                          |
| ----------------- | ----------- | ------------------------------- |
| mq12 10, mq13 0-1 | stands at A | waiting on the platform         |
| mq13 2            | stands at B | 48 aboard, Sam on the step      |
| mq13 3-4          | at B, until | all aboard; Sam and Wen on the  |
|                   | you board   | coach's front platform          |
| mq13 5            | the Count's | the Count has its own people    |

**Waiting (49).** Whole: Sam `a 5.6 o 3.4`; Wen `a 1.5 o 5.6`; three on the
main stairs, two of them carrying the third; one with a bag, `a -2 o 3`. Far
form: 20 on the strip in four knots, 17 on the deck (some sit on the bench and
the crates), 6 at the main stairs. Sato, who is not one of the 49, stands by
the cab, `a 4.0 o 2.7`. Keep both stairs and the edge of the strip clear.

**Aboard (49).** Coach 21: nine on the benches, twelve standing. Boxcars 13
and 13, of whom three show in each open door and the rest are not drawn. Sam
and Wen. Nobody on the roofs, the tender or the front flatcar: that is where
she is fought. Nobody at all in the rear flatcar and the caboose.

All 49 are grown people, and no two near the lens share a hat and a coat.

## Before the scene, in play

`wakes` ends with the player on the strip, `a 6.6 o 5.2`, facing Sam: step 10
ticks by itself and Sam is in reach. Sam and Sato say 12.50 to 13.03 at the
hand-in, 27.7 s if nobody taps. Then 13.04, and it is 12 m to the lever.

## The scene: `aboard`, 16.4 s, starts when the points are thrown

Angles are for a wide screen / a phone held upright.

1. **0.0 The points go over.** Lens `a 24.6 o 2.3 y 0.55` looks at
   `a 13 o 1 y 1.9`, 44 / 60. The blades slide across the bottom of the frame.
   The drifter lets go of the lever at `a 18.4 o 3.6`. The arm drops, red goes
   green, and the engine behind it breathes out.
   *0.3, drifter, 13.05: "And if she catches the train?"*
2. **2.0 Sato drives.** Lens `a 21.5 o 4.6 y 1.9` looks at `a 8 o 1.4 y 2.6`,
   34 / 50, past the drifter's shoulder. The engine comes on at 2.4 m/s with
   Sato leaning out of the cab, and he says it down to them as he draws level.
   *2.1, Sato, 13.06: "Then you will be the first person to see the Silver
   Queen up close. Do not let that be the last thing you are."* (6.0 s)
3. **8.2 They go aboard.** Behind the cut the train jumps to 4.5 m short of B
   and brakes from 4.8 m/s: it stands at 10.1. Lens `a 13.6 o 8.6 y 3.4` looks
   at `a 2 o 3.4 y 1.9`, 46 / 60. The coach stops in the lamplight, lit windows,
   heads in them. The whole ones walk; the rest are already queued at the doors.
4. **11.0 Hands.** Lens `a 8.6 o 3.9 y 2.55` looks at `a 5.6 o 1.5 y 2.4`,
   32 / 46. Sam, on the step, takes the wrist of the one who was carried, and
   pulls. Two faces and two hands, no hat brim across an eye.
5. **13.0 The two she may have.** Lens `a -14 o 4.6 y 2.4` looks at
   `a -29 o 0.6 y 1.9`, 40 / 56. The bare flatcar, then the caboose with its
   door open and a lamp burning for nobody. At 13.9 the rock breathes: dust
   comes down, and the lamp starts to swing.
6. **14.8 The last frame.** Lens `a 12.1 o 10.6 y 2.0` looks between the drifter
   and the coach door, 36 / 46. The platform is empty. The drifter stands at the
   foot of the side stairs, back to us, on the left. Sam is on the step, 8 m
   off, one hand on the rail, the other held out to us.

The far form never moves in a picture. The cuts move them.

**Handing back, 16.4.** Shot 6 is almost play's own view, so there is no cut:
set play's yaw to the shot's and ease over in 0.5 s. The player stands at
`a 10.6 o 7.4` on the floor (world 326.8, 20.36, 469.8, yaw -0.63), armed. The
train waits. Three steps, one tap on any car, and it leaves.

## What it needs from others

- **Train:** stand at A from mq12 step 10, put there while the player is below;
  at B in mq13 step 2, and after a reload in 3 or 4, until the player is aboard.
  Let that hold go at the boarding: `Holds` gives the train back to an older
  holder when the Queen lets go, and it would stop. Open the platform-side doors
  of both boxcars (they are drawn shut). On the coach in step 2 the label reads
  "Take Sam's hand".
- **Queen (`queen.ts`):** she comes as soon as somebody is aboard, so she would
  come at the platform. Hold her until the caboose is 40 m past the strip.
- **Story:** take 13.05 and 13.06 out of `heard.ts` (`mq13.2`), or they are
  said twice. `deep_line_points` is at `a 20.7 o 1.0`, on the rails: move it to
  dx 4.8, dz 2.9. The three platform posts are off the strip. With y 21.75:
  Sam dx -7.8 dz 4.2, Sato dx -9.4 dz 5.1, Wen dx -12.0 dz 2.4.
- **Story, to decide:** a reload in steps 0 to 2 puts the player on the last
  open ground, a long way from a story that says "no walk". I would wake them
  on the strip.
- **Beasts:** the `underhalt.*` guards can come back after ten minutes played.
  Bar them from mq12 step 10 to the boarding.
- **Town:** the signal's arm and lights, the lever and the blades are baked into
  the station. Shot 1 needs them as loose parts. Without them, shoot it low,
  with the arm out of frame and only the headlamp changing.
- **Motion:** nothing new asked. Try `step_helped` run backwards for shot 4;
  if it does not read, ask for a pull up a step.

## Limits, on the simulated phone

| What                                       | Triangles, most |
| ------------------------------------------ | --------------: |
| 43 in the far form, 700 each, no shadow    |          30,100 |
| Sam, Wen, Sato at the middle level         |          45,000 |
| Four whole ones in the older bodies        |          20,000 |
| Shadows of those seven                     |          27,500 |
| **Platform, all people**                   |     **122,600** |
| During the hunt: 27 far forms and Sam      |          33,900 |

These are the tests' upper limits, not counts. The far form does not exist yet:
a few posed bodies, thinned, tinted and drawn as instances. **Nobody has
measured this station with the train standing in it. Do that first:** the phone
aims at 700,000 for a whole frame, which leaves 577,000 for everything else.

## What the tests should prove

- 49 in every state, counted from the list and not from this page.
- Watched, skipped at any moment, and reloaded in each step: the same state.
- Nobody is solid, and nobody stands on a deck where she is fought.
- The train never leaves without the player, and any car ticks the step.
