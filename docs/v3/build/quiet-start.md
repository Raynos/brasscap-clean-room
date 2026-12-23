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
**4.518 s** after a 15 s choice. It saves 0.185 s on the fast line.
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
