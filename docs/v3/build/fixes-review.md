# Startup and review notes

## How to reproduce

After a fresh bake, run the production build, then the check from the tree root.

```sh
BAKE_THREADS=2 nice -n 15 npm run bake
BAKE_THREADS=2 nice -n 15 npm run build
JUDGE_URL=http://127.0.0.1:5314/ nice -n 15 node docs/v3/checks/startup.mjs --ride
```

Use the lane's own free port. The check starts and stops Vite preview itself.
Each speed starts a new muted, headless Chromium profile, a simulated phone
at 402 × 874 and 3× pixel density. The check taps a hittable button and requires a usable
drifter picker. It charges the full title image even if the controls worked
before the picture finished. Limits are 10,000,000 encoded bytes, 60 seconds
at 1.6 Mbps and 12 seconds at 10 Mbps. Both runs add 150 ms latency.

With `--ride`, the second visit also picks the first drifter. The CPU
slows to 4× only at the choice. Add `--normal` for normal CPU speed. The 50 ms
limit covers each timed slice of lossless mesh decode, excluding waits.
The train time is sampled after four frames.
Wire sizes below count encoded bodies in decimal MB. Host load varied.

| Simulated phone, 1× CPU, 1.6 Mbps | New game | MB |
| --- | ---: | ---: |
| Integration f4a72c3 with caps and payouts | 113.63 s | 21.274 |
| 722f042, horizon after title | 81.97 s | 15.103 |
| deb3a85, horizon gzip | off path | unchanged |
| d072ab0, separate Rapier binary | 80.00 s | 14.675 |
| Fourth merge with Scenes entry | 0.449 s | 0.1205 |

The fourth merge at 10 Mbps, 1× CPU, took 0.388 s to the same button. On the slower
network the simulated phone had 129 of 408 chunks on the roof, 408 while
still aboard. At 1× CPU four frames took 65.52 s from navigation,
including 8.282 MB of completed bodies. Decode took 66 ms in 14 slices.
With 4× CPU from the choice the first reading was 80.32 s and decode across both packs
took 279 ms in 50 slices, the longest 8.3 ms.

## What loads

- Entry HTML, JS, CSS and the matching loading picture. Preload and display
  shared one transfer. No duplicate successful request in the cold trace.
- Graphics and game code can arrive while the player chooses. The large
  game chunk carried 4.109 MB of base64. Rapier 0.21.0's own standalone
  binary matched the embedded one byte for byte. Its 1.177 MB gzip stream
  compiled as it came in, finishing at 1× CPU 4.9 ms after the last network byte.
- Height, probe, manifest, opening rock and lighting, then simplifier, street
  and wagon packs, drifter body and textures. Other people stream later.
  Source art, the bake's debug map and developer cameras were absent from
  the title trace. Raw backups cost disk space without a second good fetch.
- The old compressed mesh was 9.410 MB. New packs were 2.531 and 3.765 MB.
  Tests unpack the actual bake and compare every byte and the rock digest.
  Continue needs both. Only a new ride may defer the second. At the river,
  a slow download holds the game before the player can leave the corridor.
  Horizon data fell from 6.170 to 3.333 MB, including the map from 4.194
  to 1.958 MB. Its arrival waits out the opening, then fades for 3.5 s.

## Hooks

- World and bake, 722f042, deb3a85, 87cb2b1, 9bf6c02. The horizon shader
  and loader, mesh codec, terrain blocks, stamp and bake completion changed.
  Regenerate the packs after geometry changes. Keep ledges, pack-ground and
  mesh-pack in the bake inputs when merging the new portal work.
- Physics and build, d072ab0. Vite verifies the installed binary and replaces
  the embedded transport only in release builds. A package change must pass
  the byte comparison. The Node simulation keeps the original bindings.
- Screens and Scenes, e118d7c and 686bc56. The entry uses Scenes 959deec
  with the later save warning fix. The title reads only the save envelope,
  checks again for another tab's writes, and leaves migration to the game.
  Save & Quit still resets a running world on a new drifter choice.
- Checks, de041da. The cold title now waits for a choice. A check at the
  bare URL that needs a player must answer before waiting for game frames.

## Side findings sent to the owners during round two

The catalogue contains 15 side jobs, four activity introductions and twelve
posters. The following reproductions used the game rules and event handlers.

- Medium. Wyrm Weather can be turned in after selling all three teeth for
  $96. The script takes none and pays another $80 and a charm. Check the
  required quantity again at turn-in.
- Medium. Abandoning Stampede, Raid or Wyrm Weather leaves requests in
  Happenings.wanted. Recompute requests when the objective disappears.
- Medium. Save during the dynamite countdown and reload. Five borrowed
  sticks remain. Keep the loan outside saved inventory.
- Medium. Killing Abel before Cain leaves the second poster step active.
  Abel needs 900 seconds and distance to respawn. Count either order.
- Low. The storm can award success on the frame the player dies. Resolve
  death before checking the completion condition.

No further blocker emerged in the shops, Sound's Queen changes or Motion's
stride and town updates. No real phone, audible review or complete visual
playthrough. The portal changes on World's next bake are outside these timings.

## Further passes

- At 1× CPU on a simulated phone, 1.6 Mbps, fetching the courier and props
  during world assembly brought the fifth merge to 59.175 s and 8.39 MB.
  The 2413ee9b bake uses 84 of 408 chunks at first, saving 944,364 bytes.
  Two busy-host rides at 1× CPU took 40.184 and 56.328 s, with 7.236 and
  7.717 MB complete. Those two runs do not establish a quiet-host median.
- Permanent kills include every spawn retired by a flag. The original
  ground-drop test caught 41. The payout rule is in 67307a6.
- Save hooks 4783287, 5ae9481 and 80e9dfe keep readable progress through
  quota failures, warn once, reset on recovery and protect a newer backup.
  A refused flush while hidden surfaces on return. The title fix e0fc7c1
  ignores repeated keys and blocks a second tap for the first 400 ms.
- Story hooks 73da81f and d0b01ca cover damage and reload during fades,
  rejected scenes, skip, errors and the ledger. On a simulated phone
  the real skip control kept Robin. Hand, River and Count reached their
  exits, including the mandatory Here response. The bet in 0afcfa2 pays
  before the actor speaks. No similar delay surfaced in the shop or board.
- 362e94d releases detail for all 19 hidden NPCs. ceaad81 keeps detached
  tools through reuse, then retires each along with the station mare.
  Source review of dialogue motion, work spots, effects and six new sites
  found no other confirmed blocker. It did not cover every pose or route.
- World hooks 68ceb7f and e69e3d1 control both bake pools and repair a
  shared scratch record that made rock joints depend on worker scheduling.
  Run `nice -n 15 node docs/v3/checks/bake-order.mjs` for the comparison.
  Both the original bad square and the mission butte matched between one
  and four threads. The lead verified 23 inputs and 25 fresh bake outputs.
- Placement worker 1a46aa4c and 6ec6e569 runs once using the two sampled
  fields from Terrain. The full test compares every array and solid, in
  order. The synchronous path also covers missing or stalled workers.
  On a simulated phone at 4× CPU, unlimited line, separate traces measured
  8.92 s then 3.49 s from terrain to world. The grain worker (1c3e3e6) and
  overlapping the drifter load took the player stage from 2.49 to 0.17 s.
  Renderer RSS samples peaked at 969–1135 MiB with the worker versus 1315
  without it. GPU peak was 231.16 MB in both. Sampling can miss brief peaks.

## Main Street uploads

Use `docs/v3/checks/lib/serve.mjs` on a production build and point JUDGE_URL
at it for `node docs/v3/checks/street-uploads.mjs`. WebGPU on a simulated
phone, 1× CPU, facing down Main Street at (228,46). After 60 settling frames,
count GPUQueue.writeBuffer source bytes for 60 stationary frames. These
numbers exclude texture uploads and GPU copies. Same bake, before Town.

| Bytes per frame | Before | After |
| --- | ---: | ---: |
| Median total | 3,253,944 | 61,336 |
| Mean total | 3,253,952 | 61,400 |
| Median index | 570,216 | 0 |

Repeat median 61,624. A live check empties and repopulates both shadow
lists and poses the lariat. Hooks 91af0a45, 638c656, 5bad13d and 520c29d
cover props and prints, faces, VFX and its WebGPU quads, steam, feet and
rope. Three r188 uploads DynamicDrawUsage even on an unchanged draw.
Every writer here now supplies a version and the span of the change.

## From the drifter choice to the first frame

For the Judge's measure use the same build throughout. Serve dist with
`docs/v3/checks/lib/serve.mjs` and point JUDGE_URL to that server. Run
`node docs/v3/checks/phone.mjs load --net=0 --times=5` with the Judge's
c546ecd6 harness. Each sample opens a new muted headless browser. CPU
throttling starts before navigation. The 20 ms poll stops when game.frames
is positive. This now requires the first posed scene to finish on the GPU.
An authored black fade can still cover it. No simulated phone run measures
real device heat, memory pressure or a throttled GPU. The CPU slowdown
also leaves workers at host speed. Startup waits for placement, so the
unlimited-line figures here are best cases.

Use `node docs/v3/checks/first-frame.mjs` for the pipeline check. Add
`--choice15` on an unused JUDGE_URL port for Vite preview, a simulated phone
at 4× CPU, 1.6 Mbps and 150 ms latency, picking 15 s from navigation.
The check counts completed encoded bodies through GPU readiness. A server
count can include an entire country file that just started downloading.
A body still in flight can have delivered some bytes. Network intervals,
main thread work and shader preparation overlap. Do not add them together.

The first posed colour pass used 24 pipelines. Before 54ef0b66, warm-up
could prepare 18 of the 24. Giving compileAsync the real pass and working
colour space prepared all 24. The trace also contained 13 shadow, three
mipmap, seven bloom and two output pipelines. A small write could wait
seconds behind those jobs. Yielding after the write did not fix that wait.

On a simulated phone at 4× CPU without a line limit, early traces took
10.05 and 9.20 s, then 16.86 and 12.62 s with higher host load. The
interactive title's longest gap dropped from 847 to 187 ms with ce81b573,
then to 97 ms in one run with 02cd632e. Other samples reached 107 and
126 ms. At 4× CPU and 1.6 Mbps, letting placement start on the fields
in d97c511d cut one 15-second choice wait from 34.44 to 30.21 s. That
build finished about 8.25 MB before the first frame.

## What the ride requests

The build splits the verified opening transport by chunk. It uses the
same rail survey as world placement to find the entrance to the tunnel.
The first part includes the train's first ten seconds, the Halt and the
initial trailhead. The rest of the loop has priority over the country.
A missing half retries the original opening. A missing original falls
back to the bake's ordinary buffers. Continue waits for the full ground.
Only the roof can start early. The train eases off if the track runs
late and the cut to black holds the bank transition for the country.
Use `node docs/v3/checks/ride-stream.mjs` on an unused JUDGE_URL port
to hold the responses separately and exercise both transitions.

On the simulated phone the street, wagon, lamp and lift packs retain
all lighter shapes and the close shapes in reach of the route. The Halt
keeps its crane, cart and markers. Plants build permanent meshes. After
the track arrives, each remaining detail pack fills its own ranges. A
damaged first part retries the full pack. A failed detail request keeps
the middle shape. The worker refuses to accept a draw added directly to
the placement group. Return data and build the draw during assembly.

On efc71dc6 the relevant commits are 9fd01708 (worker guard), 087d6179
(rail survey), 06c36508 (field and lift detail), ee3b89b7 (transport and
placement checks), 274ebe47 (terrain, opening and game) and 538d90b5
(checks). The build uses the verified ground. Its 1,643,950-byte opening
becomes 986,342 bytes up front and 657,685 later. The four staged packs
shrink from 1,388,246 to 399,817 bytes up front, before HTTP compression.
Vite 8 builds these assets. It warns that a future native config loader
will require explicit extensions on the imported world modules.

The 1× CPU simulated phone delay check saw 48, 84 and then 408 chunks.
Holding back the track for 730 frames left the train 106 m along the
130 m section, moving at 2.57 m/s. It returned to 13 m/s after delivery.
Skipping the cab scene during the country download held the dark cut.
The river scene started on complete ground. Separately, Continue with
full storage and a malformed primary recovered level 6 and 137 dollars
from the backup, with the memory-only warning and full ground.

The focused suite passed 119 tests in eleven files. On this fixed build
the full suite passed 1,780, skipped two and failed eight in four files.
Later integration commits address the stockade snapshot (5ed6f18d),
dungeon heights, the V2 text fixture and the holster stub (f01aaf02).
These commits are outside the fixed timing build.

The first title tap had a new stall on this merge. On three cold simulated
phones at 4× CPU, 1.6 Mbps, host load 160–187, a wrapper around the native
AudioContext constructor measured 10,012 / 270 / 730 ms synchronously.
Gaps between paints were 10,019 / 277 / 737 ms. The lead received the
finding for the audio lane. A timing from the drifter choice excludes that earlier tap.
