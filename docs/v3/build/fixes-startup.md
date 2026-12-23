# The first frame on the simulated phone

23 December 2026, fixed production build 538d90b5 on efc71dc6.
The same bake, browser version, device profile and assets served all runs.
Fresh muted headless Chrome each time, cache disabled, 402 × 874 at 3×,
Chrome slowed the main thread 4× before navigation. The GPU and worker
threads ran at host speed. Startup waits for the placement worker, so
the unlimited-line timings are best cases for this simulated phone.
The lead reported that Spotify occupied one CPU core throughout.
Load is the host's one-minute average, rounded before and after each run.

## Immediate choice with no network limit

Judge c546ecd6, `docs/v3/checks/phone.mjs load --times=5 --net=0`.
The matching lib/serve.mjs served JavaScript without compression. That
made the separate 1.6 Mbit/s trial unrepresentative of compressed delivery,
so it is excluded. Title, choice and first game frame are milliseconds
from navigation. Wait runs from choice to the first poll
of game.frames above zero, after the GPU queue completes. The authored
scene fade can still cover the view. The title time includes tapping New
game. The repeat gives five samples starting below host load 60.

| Run | Title | Choice | Frame | Wait | Load |
| --- | ---: | ---: | ---: | ---: | ---: |
| Open 1 | 211 | 568 | 6319 | 5751 | 62 → 54 |
| Open 2 | 204 | 545 | 5085 | 4540 | 54 → 50 |
| Open 3 | 179 | 531 | 5220 | 4689 | 50 → 46 |
| Open 4 | 185 | 523 | 5166 | 4643 | 46 → 43 |
| Open 5 | 197 | 522 | 5222 | 4700 | 43 → 40 |
| Repeat 1 | 192 | 521 | 5055 | 4534 | 4 → 4 |
| Repeat 2 | 151 | 483 | 5060 | 4577 | 4 → 4 |
| Repeat 3 | 188 | 521 | 5036 | 4515 | 4 → 3 |
| Repeat 4 | 197 | 535 | 5016 | 4481 | 3 → 3 |
| Repeat 5 | 192 | 536 | 5029 | 4493 | 3 → 3 |

The first unlimited median wait was 4.689 s. The repeat gave a best-case
median of **4.515 s** (5.036 s from navigation). This cannot establish
the 12 s target on a device whose placement worker also runs slower.
The two AudioContext autoplay warnings per visit did not block gameplay.
The browser was muted. No inference about audible playback follows.

## Choice at 15 s with compressed delivery

Run `docs/v3/checks/first-frame.mjs --choice15 --json` five times on an
unused JUDGE_URL port. Vite preview compresses JavaScript. The simulated
phone uses 4× main-thread slowdown, host-speed workers, a 1.6 Mbit/s line
and 150 ms latency. The clock runs from the actual click to boot:frame.
The line, server and choice time all differ from the unlimited runs.
All times below are ms.

| Run | Choice | Frame | Wait | Network | CPU | Shaders | Gap | Load |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | 15018 | 39799 | 24781 | 37152 | 4807 | 1066 | 81 | 3 → 4 |
| 2 | 15028 | 39833 | 24805 | 37142 | 4908 | 1086 | 91 | 4 → 4 |
| 3 | 15031 | 39793 | 24762 | 37134 | 4815 | 1069 | 96 | 4 → 4 |
| 4 | 15022 | 39794 | 24772 | 37158 | 4885 | 1065 | 78 | 4 → 4 |
| 5 | 15029 | 39829 | 24800 | 37150 | 4835 | 1098 | 80 | 4 → 3 |

The median wait was **24.781 s**. All five used 24 prepared pipelines
with zero misses. The longest interactive title gap was 96 ms. This is
the gap between animation callbacks until the choice. It excludes work
behind the loading screen and says nothing about slow frames elsewhere.

Every run completed **7,190,148 encoded bytes** by the first frame, over
the 4 MB goal. Resource timing counts completed bodies only. The close
drifter mesh can still be in flight. A busier trial finished it before
the frame and recorded 7,673,583 bytes. The Judge's request count can
include the next whole track file even if it has only just been requested.

Median network time was 37.150 s (union of completed request intervals),
main thread time 4.835 s (CDP TaskDuration with threadTicks to the poll)
and shader preparation 1.069 s (elapsed compileAsync). They overlap.
See [review notes](fixes-review.md) for the delayed-track and skip checks,
the busy samples, the native audio stall and the full test result.
