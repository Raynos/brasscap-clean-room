# Screens

## What works

- Pocketbook by default. The owner can compare `?trim=red` and `?trim=teal`.
  The leather, paper and ink drawings use CSS and inline SVG. No new fonts.
- The opening direction owns its space and shrinks after three seconds.
  In play the goal has a soft shade. The desktop bar sleeps, wakes on input
  and shows timed effects on both sides. Talk, offer and reward panels scroll.
- The saddlebag and ledger compare both guns. A receipt shows the wallet
  before and after. A held row survives a queued redraw. Rare sales ask first.
  Daily notices show the quarry, place, bullet marks, count and pay.
- Rider uses the game's rigs with independent poses. Turn by dragging,
  tapping or activating the portrait. Skills show cost, cooldown and effect.
- Settings and controls are printed as a timetable. The loading line follows
  the existing weighted stages and gives the last percent to the first
  rendered frame. Death takes the next message slot even just out of pause.
- Existing bot selectors and panel APIs remain. Solid owns the input holds.
  No title, camera, quest, shop economy, map or scene changes here.

## Checks

- Staged game captures under `choices/screens`, including the original audit,
  in desktop 1440×900 and simulated portrait 402×874 and landscape 874×402
  at 3× with touch and the phone render tier. All review JPEGs under 60 KB.
  The arrival proof holds a copy of the actual completion card for capture.
- In a simulated portrait shop, holding a row through a redraw kept it live.
  Buying once took $412 to $402. Selling two took $402 to $414, as quoted.
  Tab, arrows, Enter, simulated pad direction and the 48 px slider were
  checked. An arrow changed touch look speed from 1.0× to 1.1×.
- WebGPU at all three sizes. WebGL2 simulated landscape turned 0.912 radians
  on drag and released the preview on close. No extra renderer. The target
  is capped at 800×660, with up to 20 redraws/sec at rest and none when
  closed. Reduced motion draws on changes only.
- Street samples before the HUD changes, triangles / calls, in order
  desktop, simulated portrait and simulated landscape, were 880284 / 327,
  524768 / 259 and 711459 / 291. After the HUD change they were 876245 / 326,
  528466 / 260 and 711455 / 291. These are snapshots, sensitive to camera,
  streaming and timing. They do not measure sustained speed or peak memory.

- Full run on 969ed15 with the screens commits passed 118 files, 1100 tests,
  two skipped. The touch-only mouse setting change also passed tsc and the
  six panel tests. Touch proof was repeated after the change.

- After the fourth merge the new mare turned with the rider on both
  simulated phone layouts. The WebGPU portrait used nine visible meshes,
  31,492 triangles. Both canvas and preview released on close. See
  `choices/screens/final/{portrait,landscape}-turn.jpg`.
- `bash tools/screens/hit-test.sh` on port 5313 checks for invisible
  overlays after closing the legend, selected detail, alert and dialogue.
  It caught both the legend and the portrait detail before the fix.

## Limits and next checks

- Clothing follows the live model. Some inventory swaps have no matching
  change to that model yet. People owns those visual changes.
- Long comparisons, contracts and controls scroll on short glass. Check
  sunlight, touch and notch clearance on a real device, then use a physical
  gamepad. No real iPhone or hardware controller was used here.
- The existing street still covers startup until there is a live world to
  show. Check first-frame timing again when the final title camera lands.
