# Camera fixes for play2

The second blind critic scored the camera 3.5 on both devices. This note
covers its six camera faults (README.md, "Broken" 1 to 6). For each one it
gives the cause, the fix, and a before/after pair on desktop and phone.

## Summary

| # | Fault                | Status     | Why                                  |
|---|----------------------|------------|--------------------------------------|
| 1 | Hero leaves frame    | Fixed      | 0 hero-gone frames in both new runs  |
| 2 | Lunges in            | Fixed      | Arm never under 1.2 m in play        |
| 3 | Hat shot before talk | Fixed      | 0 top-down frames before 8 talks     |
| 4 | Posts, tents, cactus | Part fixed | Posts held off; tents still loom     |
| 5 | People in the lens   | Fixed      | They fade, and no longer push arm    |
| 6 | Foe behind the hero  | Part fixed | Side framing done; labels not mine   |

## How it was measured

- I ran the long first-play recorder (tools/look/firstplay.sh, `-l`) on
  desktop and phone. A probe in the page logged every frame of the camera.
- "Before" is the critic's own frames, `.shots/firstplay-r2-d` and
  `.shots/firstplay-r2-p`. One phone frame (item 1) comes from my own
  recording on the code before these fixes.
- "After" is a fresh run on the final code (commit 3b2283e).
- I scanned every contact sheet from both new runs: 44 desktop, 39 phone.
- Counts leave out the gun's first-person aim, talks, and the scripted fall
  off the rim. In each of those the hero is hidden or the arm is short on
  purpose.

The counts:

- Frames where the hero faded out of view:
  desktop 19 before, 0 after; phone 39 before, 0 after.
- Frames where the arm was under 1.2 m:
  desktop 55 before, 0 after; phone 49 before, 0 after.
- Frames where the arm was under 2.6 m (this includes the cliff fall):
  desktop 451 of 17404 before, 282 of 19741 after;
  phone 448 of 15435 before, 217 of 14174 after.

## 1. The hero leaves the frame

Pairs: `cam/1-d-before.jpg` (critic D112) and `cam/1-d-after.jpg`;
`cam/1-p-before.jpg` and `cam/1-p-after.jpg`.

Cause. The critic guessed the look point ran ahead on a fast turn. The
probe showed something else: the arm was stopped short, and when it is
under about 0.5 m the hero fades so the lens does not sit in his coat.
Four things stopped it:

- A wall running along the arm (the well, a building corner) pressed on the
  shoulder end of the arm, so the arm had no length from the start.
- Named townsfolk have a solid collider. Ada Larkin's held the arm at
  0.2 m beside her (D112).
- Turning away from the bounty board put its box at the shoulder.
- The world's edge is an undrawn wall 540 m high. Backed against it, the
  arm had no room up, back or aside.

Fix (src/game/camera.ts, src/game/camera-logic.ts, src/physics/physics.ts):

- The shoulder end of the arm keeps 0.14 m clear of walls on both sides. In
  a narrow gap it takes the middle.
- If the straight arm is short and the other shoulder gives 0.8 m more, the
  camera moves to that shoulder (`pickShoulder`). If the arm is under
  1.2 m it cuts there at once rather than easing (`SHOULDER.snap`).
- People's colliders are left out of the arm's sweep (`physics.people`).
- The edge walls are left out too (`physics.veils`).
- When the arm is under 1 m, the side turn that swings it along a wall runs
  at 4.5 rad/s, not the usual rate (`ARM.turnHurry`).

Now: no frame in either new run lost the hero outside the gun's aim and
the cliff fall.

## 2. The camera lunges in on open ground

Pairs: `cam/2-d-before.jpg` (D196), `cam/2-d-after.jpg`;
`cam/2-p-before.jpg` (P330), `cam/2-p-after.jpg`.

Cause. Every plant was a cylinder the arm stopped at. A plant that can fade
still held the arm at 2.2 m, and one built into the ground's cells at 1.2 m.
Crossing a field of yucca, juniper and sage, the arm went in and out with
each plant. A short arm also cranes up, so the lunge came with a tilt.
Townsfolk colliders did the same in town. Fence wire was already passed:
thin cylinders (radius up to 0.25 m) never held the arm.

Fix (src/game/lens.ts):

- Only a plant built into the cells holds the arm now. A plant that can
  fade fades out of the way instead.
- Plants from 0.45 m tall fade when the lens is within 0.9 m of them, or
  when one stands within 0.4 m of the line to the hero. That includes
  knee-high sage and bunch grass. The grass material, which was split off
  from the leaf material by the effects lane, got its own see-through copy.

Now: the arm never went under 1.2 m in play on either device. The worst
left is 1.5 m, for 0.4 s, by a built cactus in the rustler fight.

## 3. A top-down "hat shot" before every talk

Pairs: `cam/3-d-before.jpg` (D093), `cam/3-d-after.jpg`;
`cam/3-p-before.jpg` (P487), `cam/3-p-after.jpg`.

Cause. Walking up to a speaker, the hero's back came against the speaker's
own collider, or a plant, and the arm went short. A short arm cranes up to
keep the hero in the picture, so the last frame before the talk looked
straight down on his hat.

Fix:

- People's colliders no longer hold the arm (item 1), and plants that fade
  no longer hold it (item 2), so the arm stays long while he walks up.
- The talk camera (src/game/rpg/rpg.ts, `frameTalk`) now tests five rays
  to the speaker's face: middle, left, right, and two lower. It takes the
  first spot where all are clear. Before, one ray decided, and a post could
  stand in Fitch's shot.

Now: in both runs the frame before each talk (Larkin twice, Fitch, the
board) is level, and the talk opens on a face.

## 4. Posts, walls, tents and cactus block the lens

Pairs: `cam/4-d-before.jpg` (D129), `cam/4-d-after.jpg`;
`cam/4-p-before.jpg` (P269), `cam/4-p-after.jpg`.

Cause. A thin post (porch post, telegraph pole) never held the arm, so the
lens could end right behind one and a post filled the picture. Tents and
walls hold the arm, but the lens could sit pressed along their face. No
part of a building fades.

Fix (src/game/camera.ts, src/physics/physics.ts):

- A new sweep looks only at posts (cylinders up to 0.6 m across). If a post
  is within 2.0 m of where the lens would be (2.6 m on a phone, whose
  picture is narrow), the arm stops short of the post. A post far from the
  lens does not hold it, so passing poles does not pump the arm.
- At the lens, a short cast each side finds a wall that is too near. The
  lens steps away from it by half the shortfall.
- When walls hem the lens on both sides (between tents), the arm cranes up
  a little, if the arm up there is as long as the straight one.
- Instanced cactus fade like other plants (item 2).

Now: the probe counted frames with a post within 0.9 m of the lens: 3 on
desktop and 11 on phone, all brief. In the contact sheets the hero is whole
in every frame by a tent, a pole or a porch.

Left:

- A tent face still fills a third to half of the picture when the hero
  stands against it (`4-d-after.jpg`). He is seen, but the tent is not
  faded.
- One desktop frame (a5 244) has a telegraph pole near the lens, and one
  (253) a cactus trunk at the right edge. Cactus and junipers built into
  the ground's cells cannot fade, so they hold the arm instead.
- Material-side change needed, not made (src/base is not this lane's). Cell
  objects are drawn whole, one mesh per cell. To fade one post or one cactus
  the renderer needs a per-object dither: a world-space "fade sphere"
  uniform (centre, radius) in the cell material. Pixels inside it, and
  between the lens and the hero, get discarded on a screen-door pattern. The
  trees use their own instanced proxy, which cells cannot use. The camera
  would set that uniform each frame from the lens and his chest.

## 5. People walk between the camera and the hero

Pairs: `cam/5-d-before.jpg` (D306), `cam/5-d-after.jpg`;
`cam/5-p-before.jpg` (P477), `cam/5-p-after.jpg`.

Cause. Nothing faded a body. Named folk had colliders that pushed the arm
in (item 1). Townsfolk, riders and foes had none, so the lens passed
through them.

Fix (src/game/bodies.ts, new; rules in camera-logic.ts `bodyAlpha`):

- Each frame it takes named folk, townsfolk, riders and living foes within
  9 m of the lens.
- A body fades by distance from the lens to its surface: gone at 0.3 m,
  whole at 1.5 m.
- A body across the line from the lens to the hero's chest goes down to
  0.28. Someone at his elbow does not count: they are beside him in the
  picture, not in front.
- Fades out in 0.14 s, back in 0.4 s. Under 0.04 the body leaves the
  picture. A gun from a shared rack goes while the body is under half.
- In a set talk shot only a body at the lens fades. The one he talks to
  is the picture.

Now: bodies faded in 368 desktop frames and 149 phone frames. No body
covered the hero in either run. The see-through woman in `5-p-after.jpg`
stood between the lens and him.

Left: while reading the bounty board (a talk shot), a townswoman stood at
the right edge of the desktop picture (a5 396). She did not cover him.

## 6. The foe hides behind the hero (camera half)

Pairs: `cam/6-d-before.jpg` (D134), `cam/6-d-after.jpg`;
`cam/6-p-before.jpg` (P206), `cam/6-p-after.jpg`.

Cause. The fight camera turned the view toward the foe, and the arm sat
straight behind the hero, so the foe stood behind his body.

Fix (src/game/fightcam.ts, src/game/camera.ts, `sideSwing`):

- The fight camera now hands its foe to the rig (`cam.foe`). Bosses and
  burrowed foes are left out.
- When the foe is within 0.45 rad of straight ahead, the arm swings up to
  0.62 rad round the hero. The swing falls to nothing at 1.0 rad off, and
  less of it is used as the foe gets near 11 m away. The side holds once
  chosen.
- The look turns 42% of the way to the foe, so both stand in the picture,
  as in fight-d.
- Only the view swings. The stick's forward stays where it was.

Now: in the coyote and rustler fights the foe stands beside the hero in
the contact sheets, not behind him.

Left: plates, bars and damage numbers that land on him, and their contrast
on the cream coat, are the HUD and effects lanes' work. They are not done
here.

## What did not work first

- Easing from one shoulder to the other still hid the hero for about 0.2 s
  by a wall. The cut (under 1.2 m) fixed it.
- In one phone run the world's edge wall held the arm in his collar for
  35 s. That run found the edge walls. They are now passed.
- The recorder's walker gets stuck on a tent for about 20 s in the coyote
  ground. That is the script's path, not the camera. The camera keeps him
  whole the whole time.

## Where the rules live

- src/game/camera-logic.ts: `SHOULDER`, `pickShoulder`, `POST`, `postHold`,
  `SIDE`, `sideSwing`, `BODY`, `bodyAlpha`, `segSegDist`, `ARM.turnHurry`.
  Tests in camera-logic.test.ts.
- src/game/camera.ts: the arm root, shoulder pick, post hold, the lens
  step-aside and hem crane, and the fight swing.
- src/game/bodies.ts: the body fade.
- src/game/lens.ts: plant sweep and fade.
- src/physics/physics.ts: `people`, `veils`, `posts`, `sphereCastPosts`.
- src/game/rpg/rpg.ts: `frameTalk` face rays.

Commits: 8580854, 3b2283e.
