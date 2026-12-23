# Time to the first playable train frame

On 23 December 2026 we tested two production builds on the same Mac. Each
cell gives **seconds from the choice / seconds from opening / completed bytes**.
The clocks start at the touch on the first drifter and at navigation.
The endpoint is the first poll with a game frame. The phone tier ran at 4×
CPU slowdown with worker replies delayed too.

| Build | Uncapped, early | 1.6 Mbit/s, early | 1.6 Mbit/s, choice at 15 s |
| --- | ---: | ---: | ---: |
| 11 `8c67af2d` | 8.395 / 8.916 / 7,588,665 | 38.675 / 39.536 / 6,838,089 | 24.545 / 39.558 / 7,588,665 |
| 12 `8eecc88b` | 8.210 / 8.743 / 6,158,900 | 34.220 / 35.091 / 6,158,900 | 20.027 / 35.043 / 6,158,900 |

The twelfth saves **4.455 s** after an early tap on the slow line and
**4.518 s** after a 15 s choice. The uncapped clocks used different
worker calibrations. Their raw difference of 0.185 s cannot rank the builds.
All nine twelfth starts completed 6,158,900 bytes, 2,158,900 above the
4 MB target. Both builds met the 12 s uncapped wait target on this Mac.

The time pair comes from the middle wait of three fresh profiles. The byte
count is the independent median of the three completed totals. The two
medians can belong to different runs. On the eleventh build, the complete
750,576-byte gang file sometimes arrived after the frame. The game asked
for it on every run. The twelfth waits for the 150,464-byte cutthroat and
brings in the other eight later. The two builds differ in multiple places,
including late body changes and Big Mags. The time difference measures the
whole change.

## Every measured start

Wait in milliseconds with the rounded one-minute load average before and
after in parentheses. Spread is the longest wait less the shortest.
The last column lists encoded body bytes in run order.

| Build | Line | Run 1 | Run 2 | Run 3 | Spread, ms | Completed bytes |
| --- | --- | ---: | ---: | ---: | ---: | --- |
| 11 | Fast | 8,470 (6–6) | 8,395 (6–6) | 8,384 (6–6) | 86 | 7588665, 7588665, 7588665 |
| 11 | 1.6 early | 38,675 (6–5) | 38,674 (5–5) | 38,689 (5–5) | 15 | 6838089, 6838089, 6838089 |
| 11 | 1.6 late | 24,495 (5–6) | 24,609 (6–5) | 24,545 (5–5) | 114 | 7588665, 7588665, 6838089 |
| 12 | Fast | 8,271 (5–5) | 8,176 (5–5) | 8,210 (5–5) | 95 | 6158900, 6158900, 6158900 |
| 12 | 1.6 early | 34,220 (5–5) | 34,251 (5–5) | 34,092 (5–5) | 159 | 6158900, 6158900, 6158900 |
| 12 | 1.6 late | 19,990 (5–5) | 20,027 (5–5) | 20,116 (5–6) | 126 | 6158900, 6158900, 6158900 |

### Progress on the slow line

Seconds from navigation for the early tap on each middle-wait run, from
the game's own performance marks. The browser poll follows GPU completion.

| Build | Physics | Fields | Worker ready | World ready | Player | GPU ready |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 11 | 16.463 | 29.531 | 33.323 | 34.060 | 36.918 | 39.444 |
| 12 | 13.342 | 25.727 | 29.546 | 30.291 | 32.417 | 34.978 |

## Which bytes changed

All three uncapped runs on each build finished the same 51 responses. On
the slow line, totals of 6,838,089 contain all the same responses as
the eleventh uncapped run except the gang. The table includes the
navigation, first sound and worker scripts. A response with bytes still
in flight at `boot:frame` contributes zero. Headers are excluded.

| Response group | Eleventh | Twelfth | Change in bytes |
| --- | ---: | ---: | ---: |
| Physics | 1,176,707 | 558,614 | -618,093 |
| Prop packs | 1,077,773 | 839,039 | -238,734 |
| Opening terrain | 979,678 | 979,678 | 0 |
| Game JS and CSS | 938,800 | 931,903 | -6,897 |
| Train fighters | 750,576 | 150,464 | -600,112 |
| Other JS and CSS | 669,520 | 670,562 | +1,042 |
| Placement worker | 533,151 | 566,178 | +33,027 |
| Drifter mesh and textures | 509,968 | 509,968 | 0 |
| Height and sky fields | 486,044 | 486,044 | 0 |
| Document, title images and sound | 339,646 | 339,648 | +2 |
| Hair | 112,674 | 112,674 | 0 |
| Terrain manifest | 14,128 | 14,128 | 0 |
| Total | 7,588,665 | 6,158,900 | -1,429,765 |

The placement worker in the frozen twelfth build includes Rapier glue.
The world builders read collision group constants through the physics
module. The installed package declares itself free of import side effects
and the vendored copy lacked that declaration. See [first roof](first-roof.md)
for the streaming paths, fallbacks and physics replay.

## Method and calibration

Both builds used the same files from the eleventh land bake. Every output
in `dist/world` matched by SHA-256. The twelfth already contained `0b117881`
and `667ae3b0`. Later branch changes are outside this measurement.

We ran the Judge's `41642d3f` checks beside each build. The original
`quiet.mjs --runs=1` completed on the eleventh. The first-lit checks sampled
no black interval on either build. They run separately, with 4× page
slowdown and native workers. Then we ran one pilot per
case and build, followed by the measured three runs in each case on the
eleventh and then the twelfth. One muted headless Chrome ran at a time.
The display was 402 × 874 at 3× with touch and the HTTP cache disabled.
The local server used its default gzip settings. The slow line adds
150 ms latency with 200,000 bytes/s down and 125,000 bytes/s up.

With `lib/serve.mjs` running against the chosen build, the three case
commands in the measurement copy of `quiet.mjs` were

```sh
node docs/v3/checks/phone.mjs load --workers --times=3 --tag=fast
node docs/v3/checks/phone.mjs load --workers --times=3 --net=1.6 --tag=early
node docs/v3/checks/phone.mjs load --workers --times=3 --net=1.6 --wait=15 --tag=late
```

To reproduce the completed count, after `P.front` has timed the frame and
before closing the page, evaluate the `wire()` function from
`docs/v3/checks/first-frame.mjs` on that same page. Its `encodedCompleted`
sums nonzero `encodedBodySize` on navigation and resource entries whose
`responseEnd` is at or before `boot:frame`. The server counts requests
separately. The game can issue more requests before the poll returns.

Each case first measures the workers at full speed. The harness delays
the final answer to four times that measured interval, including startup
and copying. It leaves progress messages alone. The busy-loop ratios
below compare the three modes to native speed.

| Build | Page | Chrome worker alone | Worker with delayed reply |
| --- | ---: | ---: | ---: |
| 11 | 4.2 | 1.0 | 4.2 |
| 12 | 4.2 | 1.0 | 4.2 |

This simulates worker latency. It does not impose CPU contention, slow
the GPU, simulate thermal limits or prove performance on a real phone.

### Matched pilots excluded from the medians

| Build | Line | Wait, ms (load before–after) | From opening, ms |
| --- | --- | ---: | ---: |
| 11 | Fast | 8,206 (4–5) | 8737 |
| 11 | 1.6 early | 38,789 (5–5) | 39668 |
| 11 | 1.6 late | 24,534 (6–6) | 39566 |
| 12 | Fast | 7,836 (5–6) | 8366 |
| 12 | 1.6 early | 34,128 (6–5) | 35005 |
| 12 | 1.6 late | 20,062 (5–5) | 35094 |

## What grew between the ninth and eleventh

**7.504 s and 8.395 s are not directly comparable.** Each series learns
each worker's turnaround from one native start and reuses it in three
slowed starts. Even the unchanged surface worker got a new allowance.
The busy loop checks the multiplier, not the calibration sample.

These are medians from the Judge's `load_q4w` on `973c8e84` and the
uncapped runs above. Times are milliseconds. The ninth waits and rounded
loads were 7,504 (28–24), 7,503 (24–23) and 7,543 (21–20).

| Uncapped, 4× page | Ninth | Eleventh | Twelfth |
| --- | ---: | ---: | ---: |
| Recorded choice to poll | 7,504 | 8,395 | 8,210 |
| Surface and placement, added delay | 2,869 | 3,872 | 3,675 |
| Same added delays, estimated choice to poll | 7,516 | 7,392 | 7,404 |
| Same calibration targets, estimated choice to poll | 7,504 | 7,424 | 7,435 |
| Worker ready to world assembled | 876 | 744 | 763 |
| World assembled to shader warm-up | 918 | 937 | 927 |
| Shader warm-up | 1,182 | 1,343 | 1,329 |
| Warm-up done to GPU-ready frame | 440 | 492 | 480 |
| External opening clock less in-page frame mark | 216 | 28 | 90 |

For each run subtract the two logged `held` values from the wait, add the
same 427 ms for surfaces and 2,442 ms for placement, then take the middle.
The other estimate replaces both `took + held` intervals with the ninth's
573 ms and 3,464 ms. In every run the grain reply finished over a second
before placement, so its delay overlaps. Surfaces gate renderer setup,
and the placement reply gates assembly. This arithmetic holds all other
intervals fixed. A rerun could change contention and overlap. It establishes
no speed ranking. The last row includes the two clocks' different start
points and the time to observe the game. It is not a GPU measurement.

Between the ninth and eleventh, shader warm-up and drawing the first frame
grew by 161 and 52 ms. World assembly shortened by 132 ms. These are
elapsed stages including waits. They do not measure CPU instructions.

## The floor with today's files

After the timed comparison, `e5864cb8` restored the package's import
side-effect declaration. On a separate build of `8eecc88b`, the placement
script fell from 566,178 to 533,150 compressed bytes. The 83 references
to `rawrigidbodyset` disappeared there and remained in the game.

On the next twelfth snapshot, `3e61c824` moved shared dimensions and
drawing helpers out of the place builders. With the placement worker
blocked at construction on a simulated phone at 1×, the game loaded the
328,305-byte fallback once. It drew the detailed train, counted 78,809
placements and entered play with world stamp `c596d701f9dd159f`.
The game script fell from 910,876 to 693,676 bytes,
and the 18 startup scripts together fell by 217,012. The build checks
that the game chunk does not absorb the builders again.

With the smaller rider textures, the same 51 paths as the quiet run,
adjusted for new hashes and staged filenames, cost **5,643,071 bytes**.
This is a file budget using the Judge's gzip level 6 and the first drifter.
It is not another timed run. On the frozen twelfth the same calculation
reproduced the browser's 6,158,900 exactly. The ninth's reported 9.11 MB
was a request upper bound and cannot measure a completed-byte saving.

| Six binary groups, largest first | Gzip today | Brotli on raw payloads |
| --- | ---: | ---: |
| Ten seconds of terrain | 979,678 | 920,932 |
| Prop packs | 839,039 | 807,839 |
| Physics | 558,614 | 500,523 |
| Fields and manifest | 500,172 | 488,226 |
| Drifter and initial textures | 350,508 | 347,831 |
| Train fighters | 150,464 | 147,330 |
| **Binary subtotal** | **3,378,475** | **3,212,681** |
| JavaScript including workers | 1,889,652 | 1,737,267 |
| Title images, HTML, CSS and sound | 374,944 | 371,349 |
| **Total** | **5,643,071** | **5,321,297** |

With today's binary files, the placement worker (533,577) and renderer
entry (303,781) bring the subtotal to **4,215,833 bytes** before counting
any other code or the title. Under 4 MB therefore needs a change in what
is delivered or how it is encoded. This lower bound applies only to these
files. The rest of JavaScript includes the game (693,680), human animation
(104,682), the Three.js module (90,279) and 163,653 in other scripts.

### Rider picture check

In `22c15ab1`, the chosen drifter's three opening textures total 102,884
bytes, down from 375,018. The body still costs 247,624. The 255 live pixels
occupy 43 six-pixel ASTC blocks. WebGPU rejected a width of 255, so the
texture exposes 258 pixels and the shader samples the live area. As the
remaining blocks arrive, filtering restores detail over 0.32 s of updates.
A late base texture cannot replace a live close-up.

These pairs show the original files on the left and staged files on the
right. The simulated phone ran at 1× with a controlled clock. Both profiles
used the placement worker. Neither produced a WebGPU or page error.

- [Chooser](choices/fixes/choice.jpg) — all three 480 × 600 portraits
  decoded. The two original screenshots matched byte for byte.
- [First roof frame](choices/fixes/first.jpg) — the camera sees the braid
  from behind. All three detail downloads were held on the right.
- [First update after delivery](choices/fixes/swap.jpg) — no visible jump
  in the braid. The base maps returned to 510, 510 and 1,020 pixels.
- [First close shot](choices/fixes/close.jpg) — the director's `hand`
  scene at 3.4 s. Both profiles bound the two 1,024-pixel close maps and
  1,020-pixel hair. The gameplay captures differ slightly at pixel level.

To repeat after a production build, with the port free, run

```sh
JUDGE_URL=http://127.0.0.1:5314/ node docs/v3/checks/ride-pictures.mjs
```

The check writes original pairs to `.shots/checks/ride-pictures`. It
selects the first drifter and calls the real scene directly after the
swap. Unit tests reconstruct the original blocks for all three drifters.

### What else could move

- Repacking only the final shape of every replaceable prop would save
  271,758 bytes. It loses close street and plant shapes seen from the train.
  Shortening the initial terrain to seven seconds saves nothing. At five
  seconds it saves 127,692 but the next 779,433 bytes take at least 3.90 s
  at 1.6 Mbit/s. The ten-second strip and all nearby props stay.
- In an isolated source-map estimate, removing all extras, quest logic,
  scene sets, panels and map code together freed about 114 kB gzip. This
  is an upper estimate. Play uses some of it immediately, including opening
  scenes, and Continue must restore its saved systems.
- Brotli quality 6 with the smaller representation per file gives 5,487,091
  bytes on existing files. The 5,321,297 figure above also unwraps inner
  gzip before compression. The host would have to negotiate Brotli and
  serve decoded payloads to matching readers. No V3 host is assumed.
  The two reductions are worth at most 0.78 or 1.61 s of saturated transfer
  at 1.6 Mbit/s. They are alternatives. Browser decode cost is unmeasured.

### Ground and field study

The current encoding already differences the bit patterns and separates
byte planes. The scratch experiment maps signed differences to unsigned
integers by alternating signs (zigzag) before separating the planes.
The first row reproduced the original packed bytes. The field column
excludes the 14,128-byte manifest. Brotli here acts on the raw payload.

| Representation | Mesh gzip | Fields gzip | Mesh Brotli | Fields Brotli |
| --- | ---: | ---: | ---: | ---: |
| Current | 979,678 | 486,044 | 920,932 | 474,507 |
| Exact zigzag | 945,122 | 466,385 | 887,746 | 455,500 |
| Second differences and zigzag | 972,517 | 466,616 | 916,019 | 454,910 |
| 1 mm lattice and zigzag | 775,029 | 370,192 | 717,113 | 356,140 |
| 5 mm lattice and zigzag | 705,728 | 334,682 | 661,349 | 317,108 |
| 10 mm lattice and zigzag | 673,739 | 321,752 | 622,105 | 300,953 |

Exact zigzag saves 54,215 bytes at gzip, or 0.27 s of wire. It adds a
shift, mask and sign recovery for each position or height word. The phone
decoder still needs profiling before accepting it. For scale, the frozen
twelfth's uncapped 4× run took a median 102 ms from physics to fields
and 429 ms from 60% ground progress to terrain ready. Those intervals
include other work and cannot be attributed solely to decoding.

A 1 mm grid saves 320,501 bytes, or 1.60 s. It changes collision and height
queries by up to 0.5 mm per coordinate. A changed height can affect placement
and the save stamp. It also risks cracks against unmodified later chunks.
Do not apply that change just to the early payload.

### Could a ready-made strip replace the worker at startup?

I sampled the placement worker's real reply at the opening. The path runs
from 22 m behind the last coach to 110 m beyond its position ten seconds
later, with one sample every 3 m. The 88 samples start from the same mark
as `ridePath` (track distance 59 m, tunnel mouth 527 m). From 248 cells I
kept whole cells whose boxes reach the given distance on both horizontal
axes. The height cut also rejects cells entirely above or below the margin
around rail height, 20.6 m. These are candidates for transfer, not a
visibility test.

| Static meshes only | Cells | Bytes before gzip | Bytes after gzip |
| --- | ---: | ---: | ---: |
| 44 m | 37 | 18,530,040 | 4,341,126 |
| 44 m with height cut | 25 | 15,272,940 | 3,653,502 |
| 60 m | 43 | 21,777,495 | 5,077,158 |
| 60 m with height cut | 28 | 15,835,274 | 3,809,511 |
| 100 m | 89 | 37,419,529 | 8,200,639 |

The packet uses JSON metadata followed by typed arrays. For 16- and
32-bit words I took per-channel deltas, zigzagged and separated the byte
planes before gzip level 6. Plain gzip on the 44 m packet cost 6,202,729.
Adding nearby solids (1,595), placed props (419) and 27 instance batches
to the 60 m horizontal case brought it to **6,252,030 bytes**. Some batch
geometry could come from packs. This omits other items such as lights and
does not guarantee complete distant views or collision coverage.

Even the 44 m height cut adds 3,119,925 bytes over the worker alone,
**15.60 s extra** at 1.6 Mbit/s. The uncapped simulated 4× median from
survey to worker reply was 3.968 s, including the artificial worker delay
and overlapping terrain work. Assembly then took 0.763 s. A packet would
still need decoding and assembly. Starting the worker later would also
require a handoff without duplicate meshes, changed collider order or a
different save stamp. Continue needs the whole world. Keep the worker.

### Can physics wait for a scene?

In this build `Opening.start` allows movement on the first roof frame.
The first cue waits. The player does not. The game creates the physics
world before constructing the world, controller, opponents and moving
train. A new, noninteractive shot could hide the 558,614-byte module for
at least 2.79 s of saturated transfer plus setup. Skipping would have to
wait for contacts and casts. **Zero bytes move past the first playable
step** under this design. The measured interval from graphics to physics
was a median 30 ms uncapped and 2,966 ms on the early slow line, with
the page and workers slowed 4×. That interval excludes later world and
controller construction. Report an earlier picture separately if a new
shot is ever added.

## Two experiments to approve first

1. **Exact zigzag on positions and heights.** Save 54,215 bytes even when
   the host only serves gzip. Check every reconstructed word against the
   bake, including the boundary with later ground, and preserve old reads
   or version the format. At 1.6 Mbit/s the transfer gain buys at most
   271 ms of extra work. Keep each main-thread slice below 50 ms.
2. **Negotiate Brotli for raw payloads and scripts.** Save up to 321,774
   bytes with today's encoding. Use HTTP `Content-Encoding` and
   `Vary: Accept-Encoding` with a gzip fallback. Test the same decoded
   bytes on both paths, the old inner gzip and a cache hit. Otherwise the
   loader could decompress twice or a cache could serve the wrong variant.
   This requires host support. Browser-side HTTP decoding avoids relying
   on a Brotli `DecompressionStream`, which the test browser lacked.

These are studies only. The proposed decoders have no phone timings yet.
At quality 6, exact zigzag saves a further 52,193 bytes on the Brotli
case. Together they project **5,269,104 bytes**, still 1,269,104 over the
goal. The maximum transfer gain is 1.87 s on the slow line. The sizes
exclude any extra decoder code. A fresh run must measure latency and CPU
after approval.
