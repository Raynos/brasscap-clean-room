# Brasscap Mesa · revolver draw

**Use hand keys for V3.** Wan supplied a readable rise to eye level.
It missed the pickup in both takes. I had to build the part that makes
this a draw, and the fitted result still lacks A’s shift of weight.
I would use real slow-motion footage for reference if more detail matters.

| Way | Min to first result | Grip cm | Foot slide cm |
|-----|--------------------:|--------:|--------------:|
| A · hand keys | 1.8 | <0.01 | <0.01 |
| B · game today | 1.3 | 52.32 | 0.45 |
| C · Wan + fit | 8.0 | <0.01 | <0.01 |

Wall clock on Dec 22, local time. A ran 17:04:10–17:05:58, B ran
17:02:51–17:04:08, C ran 17:01:35–17:09:32 including the key render.
The clock starts at the first work on each method and stops at its first
capture. Times overlap while Wan runs. The two generations took 305 and
278 seconds under the shared lock. Including the second take and final
fit, C spanned 11.3 min. All three rounds ran 17:00:14–17:13:05 including
setup and recaptures. These are elapsed times, not artist-hour estimates.

## What the frames show

- A rocks back, pulls the elbow up, then drops into the front knee.
  The muzzle goes 4.2° high and settles at 550 ms. The forearm folds
  tightly at clearance and the long barrel peeks below the short pouch.
- B is responsive. The maul becomes a revolver well ahead of the hip,
  then comes back on the return. The boots barely move.
- C keeps the chin dip and high finish of take 1. Its stiff trunk and
  raised forearm hide the lower face. The source grows a huge gun out
  of the glove and throws a stray streak across frame 25. Take 2 loses
  the coat and smears the hand across frames 10–12. Neither shows a return.

## Method and limits

Wan 2.2 TI2V-5B q8, 640×480, 33 frames at 24 fps, 24 steps, guidance 5,
seeds 42 and 137. Both used the same side render. I marked take 1 frames
0–9 by hand from shoulder, elbow, cuff, collar, belt and brim. The rest
holds. I stretched 375 ms to 550 ms, inferred depth and kept rig lengths.
I keyed contact and the lift, blending back to the traced arm over frames
15–23. The contact score therefore measures the correction, not Wan.

A and C share one gun per body. Finger closure transfers it from hip to
hand at frame 8. It travels 25.1 cm along the pouch axis before turning.
Both return along a slower reverse path from 45, seat at 71 and rest at
88. The column names follow A. Grip is the hand socket’s distance to the
same seated gun origin on the right thigh, independent of parenting.
B has no pickup, so I measured its first rendered swap at frame 1. The
earlier 43.86 cm reading used the deeper stock socket one tick later.
Slide is the largest horizontal distance from start across both heels
and forefeet, sampled on all 89 ticks at 60 Hz.

## Replay

The patch adds a stationary study and leaves combat timing unchanged.
The game view is a crop from CameraRig on Main Street, orbited 56° with
the media kit holding third person. Normal play hides the body on draw.
The porch posts sometimes obscure the gun from this angle.

Apply draw.patch at the project root. With Vite on 5281, draw-test.html
shows the Wan input setup. A or C plays a loop, Space pauses and arrows
step. For the actual game rows, use a muted headless WebGPU agent-browser
session named draw5281 and run these from the root with Pillow available.

    node tools/look/draw-study.mjs .draw/shots
    python3 tools/look/draw-sheets.py .draw/shots

TypeScript and all 28 character tests passed, including both transfers,
foot planting, axial travel, overshoot, aim and return to rest.
