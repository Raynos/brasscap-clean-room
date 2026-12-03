# Motion: the strips, the breaks, what was fixed

Motion cannot be judged from one still. Every action here is shot as a strip:
a row of consecutive frames of the one action, side-on at body height, on the
game's frozen 60 Hz clock, played through the game's own input.

- `r1/` the strips before any fix (41 sheets).
- `r2/` the same strips after the fixes below.
- Same file name in both, so `r1/walk.jpg` sits against `r2/walk.jpg`.

## The tool

    NOHMR_PORT=5206 npx vite --config tools/vite.nohmr.mjs      # a server
    node tools/look/strip.mjs list                               # the actions
    node tools/look/strip.mjs walk run slash-1                   # some
    node tools/look/strip.mjs --out docs/look/motion/r3 all      # a round
    node tools/look/strip.mjs --frames whirl                     # + full frames

`tools/look/strip.mjs` is the media kit with a different lens: the kit's
clock (`tools/media/init.js`), runner and adapter, a fresh page and a fresh
save per strip. `tools/look/strips.js` is the list: each strip sets the scene,
plays the action with `A.stick`, `A.tap`, `A.hold`, and names its cell count
and step (2 frames for a hit, 5 for a walk cycle, 30 for the idle). The
header line of each sheet gives the distance covered and the slide of the
sole that bore the body; every cell is stamped with its frame number and a
tag (speed, `air`, `swing`, `stop` for hit-stop, a foe's state).

- Ground: Brasscap's main street, the one stretch that is dead flat and bare.
  Scrub and cactus (the dresser's instanced plants) are not drawn. A tape lies
  behind the body: a tick each half metre, a post every two.
- `--pre "<js>"` runs in the page before the action.
  `--pre "g.player.anim.constructor.planted = false"` gives the legs as they
  were before the feet were planted: a before beside an after from one build.
- `--at x,z,yaw` moves the mark; `--tag s` names the sheet; `--cell`, `--cols`.
- Browser session `MEDIA_SESSION` (default `brasscap-motion`), closed at the
  end unless `MEDIA_KEEP=1`. Needs ImageMagick.

The slide number: of the four points heel and ball of each foot, the lowest
one within 4 cm of the ground bears the body, and while the same point bears
it, what it travels over the ground is slide. A foot that rolls from heel to
ball does not count, a foot that skates does. (The captions printed on the
`r1/` sheets used an older count, by the ankle; the table below is one count
for both rounds.)

## Round 1: the breaks, ranked

| #  | Break                                             | Strips            |
|----|---------------------------------------------------|-------------------|
| 1  | Feet slide: legs swing on a clock, not the ground | walk run sprint   |
| 2  | Starts and stops glide; no step to settle         | *-start-stop      |
| 3  | Whirl does not turn: a leaning plank for 0.7 s    | whirl             |
| 4  | Cuts on locked legs: no knee, no step, feet sink  | slash-1 -2 stab   |
| 5  | A one-frame twist of the hips in a sprint         | sprint-back       |
| 6  | Coat tails and coat fronts spread like wings      | sprint-back run-b |
| 7  | Idle is a statue: 5 s with nothing to see         | idle              |
| 8  | Nobody looks at anything: heads fixed ahead       | all               |
| 9  | Charge: one frozen stride pose slid at 17 m/s     | charge            |
| 10 | Landing has no give; jump has no wind-up          | jump jump-stand   |
| 11 | Death is a board tipping over                     | tin-flinch death  |
| 12 | Reload: an empty screen for a second              | *-reload          |
| 13 | Hit flash whites the body out through the hit     | hit tin-flinch    |
| 14 | Foe stands frozen in `notice`, then snaps to run  | tin-walk          |
| 15 | Gun on the body: locked knees, no kick, no brace  | *-body            |
| 16 | Townsfolk slide worst of all (124%)               | townsperson       |
| 17 | Mount is a vault through the air, feet skating    | mount dismount    |

Row 5 was found while fixing, on a sheet shot between the rounds, and traced
to single odd frames in the travel the body reports. The old hip turn read
the same raw number, but the twist was not picked out on a round 1 sheet.

Good in round 1 and left alone: the dodge roll (tuck, the coat wraps, the
tails are thrown out as he rises), the third cut (wind-up, strike, hold),
hit-stop on every blow that lands, the bay's trot and gallop and the rider's
seat on them, the coyote's bound, the lever being worked after a rifle shot.

## What was done

1. **Feet stay where they land** (`src/chars/stride.ts`, tested in
   `stride.test.ts`; `plantLegs` in `humanAnim.ts`). The cadence is still the
   clock, but each foot is a point on the ground: down, it stays put while the
   body passes over it; up, it is carried to where the next one must land, so
   the stride is as long as the ground covered. It leaves the ground still
   going back and lands already coming back, so neither end jerks. It rolls
   heel, flat, toe. At a walk the feet overlap on the ground; at a run there
   is a flight in every step, with no gait switch: it falls out of how far a
   leg reaches. The hips come down as far as the planted legs need (that is
   the bob). Leg angles are solved in the pose itself: about a dozen sines per
   body, no matrices, no allocation, no new draw. Every body with the human
   rig gets it: the drifter, townsfolk, the Tin Hand.
2. **A stop settles in a step**; a start lifts a foot at once. Stopped feet
   step back onto their marks, the further one first.
3. **Whirl turns**: one whole turn of the body about the upright over the
   clip (`spin` on a clip). The yaw the game knows is untouched.
4. **A cut bends the knees and steps in**: a clip that moves only the hips
   now moves them over planted feet, and hips thrown forward take the left
   foot a step forward with them.
5. **One odd frame is not a change of direction**: the legs go by the middle
   of the last three frames of measured travel (see the asks: the travel the
   body reports has single-frame spikes).
6. **Tails lie in the wake**: the split between the duster's tails and
   between the coat fronts opens a third as far, and sideways swing is capped.
7. **The idle breathes** twice as deep, shifts its weight about every 9 s
   instead of every 15, and every so often gives something off to one side a
   proper look, chest following.
8. **Heads look**: the drifter's toward where the camera looks, as far as a
   neck turns; a foe's at the drifter once it has seen him.
9. **Charge**: the third cut's standing lunge legs give way to the stride as
   the body gets going, so the dash is a long bound, not a slid pose.
10. **A landing folds the knees**: half as much again from the same fall, and
    the planted legs take it.
11. **Death buckles first**: the knees go, he sits back over feet that have
    not moved, and then goes over.
12. **Reload stays on screen**: the muzzle tips up and the gun cants in, and
    it dips and twists once for each round fed.

No gameplay timing moved: clip lengths, hit events, dodge, speeds and the
reload's seconds are as they were, and `npx vitest run` is green.

## Round 2: the numbers

Slide of the sole that bears the body, as a share of the body's speed.

| Strip        | Round 1 | Round 2 |
|--------------|---------|---------|
| walk         | 84%     | 3%      |
| run          | 41%     | 13%     |
| sprint       | 69%     | 20%     |
| townsperson  | 124%    | 26%     |
| tin-walk     | 58%     | 36%     |
| tin-swing    | 104%    | 45%     |

Round 1's column is today's build with the planted legs switched off
(`--pre "g.player.anim.constructor.planted = false"`), which is the old swung
cycle, counted the same way; `tin-swing`'s 104% is from before the foe's body
was told the speed of its lunge. A probe of the ankle frame by frame at a jog:
the foot lands, and for every frame it is flat its place over the ground
reads the same to the millimetre, while the body goes 0.79 m over it.

Read on the round 2 sheets:

- `walk`, `run`, `sprint`: a heel strike ahead of the hip, the body over the
  foot, the heel up behind, a flight at the run. The ticks of the tape stay
  under the standing foot.
- `walk-start-stop`, `run-start-stop`: a foot is off the ground in the first
  frames of a start; a stop ends on one settling step, not a glide.
- `slash-1`, `slash-2`, `stab`, `combo`: the knees bend into the cut and the
  left foot goes forward with the hips; before, a rigid body leaned.
- `whirl`: back to the lens at +20, round by +36.
- `charge`: a bound with the legs at full reach, then a wide braking stance.
- `jump`, `jump-stand`: a visible fold of the knees on landing.
- `tin-flinch`, `death`: the knees go before the body does.
- `revolver-reload`, `rifle-reload`: the gun is on screen the whole time.
- `sprint-back`: no more single frames with the hips wrenched round.

How round 2 was shot, so nothing is taken for more than it is. The last
full pass on the final code was stopped at `mount` (31 of 41 sheets, and
`r2/log.txt` has those 31 lines). The other ten sheets are from passes a few
minutes earlier in the same round: `tin-swing`, `tin-flinch` and
`coyote-bite` on code that differs from the final only by a constant (how
far the hips may sink onto a braced knee, 0.12 m then, 0.10 m now);
`townsperson`, `tin-walk`, `tin-shot`, `coyote-run` from before the foe's
lunge speed reached its body (which touches none of those four actions);
`dismount`, `trot`, `gallop` from the first pass of the round. The
townsperson sheet still has porch posts in front of the walker: the tool now
prefers a walker out on the street, and that pick has not been shot.
Not every round 2 sheet was read cell by cell: `mount`, `dismount`, `trot`,
`gallop`, the two `-body` sheets, the two draws and the two `-fire` sheets
were read in round 1 only, and nothing in the fixes was aimed at them.

## Row 9 of the play notes: coat tails like wings at a sprint

Part fixed, and it is marked so in `docs/look/play/README.md`. What is true
on `r2/sprint-back.jpg` and `r2/run-back.jpg`: the two tails no longer spread
to both sides at once, and the split between them opens about a third as far
as it did. What is still there: at a sprint one tail kicks out to its own
side with each stride, first the left and then the right, as its leg throws
it back. From the side (`r2/sprint.jpg`) the coat streams behind in one
piece. It has not been looked at again from the game's own chase camera, the
view the play sheets were shot from, so the row stays short of fixed.

## What remains, plainly

Ranked by how much it shows.

1. **The hit flash hides the hit.** A body struck goes flat white for the
   whole hit-stop and a while after, and the drifter's death plays white from
   first frame to last (`r2/death.jpg`): the flash fades on game time, which
   hit-stop and the death's slow motion stretch. The flinch and the buckle are
   under it and cannot be seen. Not an animation fault; see the asks.
2. **A foe's swing** is now a deep coil and a leap onto the blow
   (`r2/tin-swing.jpg`). Its feet keep up with the lunge (slide 104% down to
   45%), but the coil is deeper than a man swinging a pick would sit, and the
   feet still skate for part of the lunge.
3. **Run and sprint still slip** 13% and 20%: at toe-off the leg behind
   runs out of reach, and the foot skims low before it lands. It does not read
   as skating on the sheets; it is there on the count.
4. **Coat tails** no longer spread like wings but still kick out to one side
   and then the other at a sprint (`r2/sprint-back.jpg`), and each is two
   stiff boards: no fold, no wrap round the leg.
5. **Jump has no wind-up and no push-off.** The body leaves the ground on
   the frame of the press; a crouch first would move gameplay timing, so only
   the landing was touched.
6. **Foes freeze in `notice`** for a third of a second and then run at full
   stride (`r2/tin-walk.jpg`). The first step is a real step now, but there is
   no turn of the body toward the drifter, no start-up lean worth the name.
7. **The idle** breathes and looks about, but at strip scale it is still a
   quiet figure: no fidget, no hand to the hat, no shift of grip.
8. **Gun on the body** (`r2/revolver-body.jpg`, `rifle-body.jpg`): locked
   knees, no brace, no kick through the trunk. Left alone because the player
   never sees it (guns are first person); foes use the same poses.
9. **First person**: the draw has no anticipation, the off hand does not
   visibly feed the rounds in a reload, and the arm is still the old fist
   (the people round's open ask).
10. **Mount and dismount** untouched: a vault through the air, legs trailing.
11. **Clips that pose the legs themselves** (third cut standing, the heavy
    overhead, the slam, the Whirl's own stance, stagger) still slide the feet
    a few centimetres into and out of the pose; the Whirl pivots on the spot
    without stepping round.
12. **Feet are planted on a flat plane** under the body. On stairs and
    slopes they float or sink exactly as before.
13. **A body shoved by a blow** (knockback) slides: it is moved without
    being told its speed.
14. **Townsfolk** improved from 124% to about a quarter; the rest was not
    chased down (their reported speed and their path's turns disagree a
    little). Long skirts hide it.
15. No secondary motion was added to the hat brim or the holster.

Not judged here: the coyote, the bay and the vulture are other rigs
(`creatures.ts`, `steed.ts`); their strips looked right and were left alone.

## Group G of the manual, as these strips show it

The clip critic judges group G; this is the lane's own reading, for it.

| #  | Technique                   | Reading after round 2                    |
|----|-----------------------------|------------------------------------------|
| 59 | Walk by distance            | Yes on the human rig; 13-20% at a run    |
| 60 | Weight                      | Part: knees take landings, hips bob      |
| 61 | Feet, hands, eyes on target | Feet and eyes yes; hands as before       |
| 62 | Blends that never pop       | Part: start, stop, cut; clip legs slide  |
| 63 | Attack anatomy              | Part: step-in added; cut 2 has no windup |
| 64 | The hit chain               | Stop and flinch exist; flash hides them  |
| 65 | Mass sets timing            | Not touched                              |
| 66 | Nothing idles frozen        | Part: breath, weight, glance             |
| 67 | Response                    | A foot lifts on the first frame          |

## Asks

- **Lead, `src/base` (the lit material's `uFlash`)**: a hit flash that leaves
  the body readable (a rim or an additive tint, not a flat white fill), or a
  lower ceiling; and have the flash fade on real time, not on the game time
  that hit-stop and the death slow down (`combat.ts` line ~444,
  `mobs/body.ts` `update`). Today it whites out the very frames the hit-stop
  holds up to be looked at.
- **Lead, `src/base`**: a cloth option worth having for the duster would be
  more hinges per tail (it has two) or a vertex bend along the panel in the
  lit material; the springs are there to drive it.
- **Whoever owns the character controller (`src/game/player.ts`,
  `src/physics`)**: the drifter's measured travel has single-frame spikes. In
  240 frames of a straight sprint down the bare main street, five frames read
  70 degrees off course at full speed, or 0 m/s. The animation now takes the
  middle of three frames, but the camera, the dust and the footsteps read the
  same number, and the body itself may be hitching.
- **Opus lane, `src/game/rpg`**: `HumanAnim.lookYaw` is live now and nobody
  sets it for townsfolk: a head turned to the drifter as he passes is one
  line per actor. And `anim.speed` should be the speed they actually move.
- **Mobs' brains (`src/game/mobs/brains.ts`)**: `notice` could turn the body
  and take a step instead of standing; the animation will follow whatever
  speed it is given.
- **Jump**: if a few frames of crouch before the take-off are ever allowed,
  the animation side is a spring away (`HumanAnim.land` already folds the
  planted legs; the same fold run backwards is the wind-up).

## How the feet work, for whoever touches them next

- `src/chars/stride.ts` is pure arithmetic in the body's frame, with tests
  (`stride.test.ts`): a down foot must not move over the ground at an amble,
  a walk, a run, a sprint, backwards and sideways; the feet take turns; a walk
  always has a foot down and a run has a flight; a stop settles.
- `HumanAnim.plantLegs` runs last in the pose: it reads the hips wherever the
  idle, the cycle, the clips and the landing spring have put them, and writes
  thigh, shin and foot angles to reach the stride's feet. Weight `plantW` is 0
  in the air, in the saddle, and under any clip that poses the legs itself.
  At 0 the stride is told where the pose has the feet, so the next step
  starts from there.
- A clip flagged `stride: true` (the third cut, the heavy overhead) gives its
  standing leg pose up to the stride as the body gets moving.
- `HumanAnim.planted = false` switches all of it off, for comparison.
