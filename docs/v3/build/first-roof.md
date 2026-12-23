# What the first playable roof costs

For the next two builds see the [paired phone timings and completed bytes](quiet-start.md).

On the tenth release with fixes through `395fe3ef`, **43 completed responses
totalled 7,079,063 bytes**. The 4,000,000-byte goal remains open. This includes
the title, sound and first drifter. It predates the next prop encoding.
The same check before the field and JavaScript changes counted 7,602,946 bytes.

Run `JUDGE_URL=http://127.0.0.1:5314/ node docs/v3/checks/first-frame.mjs --choice15 --json`
after a production build. It starts its own Vite preview on the unused port.
This is a cold simulated phone at 1.6 Mbit/s with 150 ms latency. The main
thread is slowed 4×. Workers run at host speed in this diagnostic. The host
load was 353 before and 268 after, so use this sample for bytes and ordering
only. The Judge's quiet ninth-release reference with both main and worker
threads slowed 4× was 7.5 s from choice without a bandwidth limit, and
44 s from opening on the slow line.

The count sums encoded response bodies completed by the GPU-ready frame.
It includes the navigation and worker scripts. A partial response in flight
does not count as a complete file. In particular, the 657,685-byte
`track.bin.gz.bin` request starts **after** that mark, before the next poll
can see it. The 299,140-byte `bounce.bin.gz.bin` travels alongside it.
Neither blocks the first step. Continue waits for the complete terrain.

## Files in descending order

Hashed bundle suffixes are omitted. A file being used at boot today does
not imply its entire contents are indispensable.

| File | Encoded bytes | First use | Current treatment |
| --- | ---: | --- | --- |
| `physics.gz.bin` | 1,176,707 | First movement, falls and camera collision | Stream the installed Rapier binary separately. |
| `ride.bin.gz.bin` | 986,342 | First steps and falls | Keep the first 48 chunks and full safety margin. |
| `game.js` | 864,613 | Before posing and input | Load synchronous builders only on worker failure or direct tool starts. |
| `place-thread.js` | 504,303 | Before assembling scenery and solids | Fetch with the maps. Post the survey when both inputs arrive. |
| `fields.bin.gz.bin` | 486,324 | Placement and nearby lighting | Delta-code heights. Keep all sky and bounce within 120 m. |
| `plants.pack` | 428,032 | First placement | Permanent batches need the actual vertex data. |
| `locks.ktx2` | 333,066 | First pose | Keep the shared compressed hair texture. |
| `key.js` | 302,550 | First rendering setup | Keep the shared Three.js runtime and backend fallback. |
| `drifter-h.bin` | 240,499 | First pose | Use the middle body. Fetch the near body after the first picture. |
| `halt.pack` | 203,542 | Train and crane scenery | Keep the moving pieces intact. |
| `street.ride.pack` | 195,152 | Scenery and placement | Keep the ride shapes. Defer eligible close detail. |
| `drifter-h-color.ktx2` | 145,344 | First pose | Use the regular ASTC atlas. |
| `door.mp3` | 134,232 | Title and choice | Keep the audio that plays under the loading screen. |
| `creatures.js` | 127,699 | World assembly and actors | Currently constructed during boot. |
| `drifter-h-detail.ktx2` | 117,000 | First pose | Keep normal detail. Close-up textures load separately. |
| `loading-p.jpg` | 107,770 | Title | Show the phone image at first paint. |
| `lift.ride.pack` | 103,353 | Scenery and placement | Keep the ride shapes. Defer eligible close detail. |
| `humanAnim.js` | 99,832 | First pose | Keep the opening animation set. |
| `graves.ride.pack` | 57,776 | Scenery and placement | Keep the ride shapes. Defer eligible close detail. |
| `lamps.ride.pack` | 56,348 | Scenery and placement | Keep the ride shapes. Defer eligible close detail. |
| `livery.ride.pack` | 55,498 | Scenery and placement | Keep the ride shapes. Defer eligible close detail. |
| `wagons.ride.pack` | 49,758 | Scenery and placement | Keep the ride shapes. Defer eligible close detail. |
| `gfx.js` | 42,234 | GPU setup | Load after the first title paint. |
| `mine.ride.pack` | 40,046 | Scenery and placement | Keep the ride shapes. Defer eligible close detail. |
| `silver.ride.pack` | 35,413 | Scenery and placement | Keep the ride shapes. Defer eligible close detail. |
| `saloon.ride.pack` | 34,827 | Scenery and placement | Keep the ride shapes. Defer eligible close detail. |
| `game.css` | 25,371 | Before input | Load HUD and story styles with the game. |
| `perdition.ride.pack` | 22,691 | Scenery and placement | Keep the ride shapes. Defer eligible close detail. |
| `drifters.js` | 16,920 | Choice and player setup | Share the drifter data. |
| `meshopt_simplifier.module.js` | 14,590 | Rock assembly | Simplify visible far blocks. |
| `manifest.json.gz.bin` | 14,201 | Before field and mesh requests | Use the compressed bake manifest. |
| `paper.ride.pack` | 11,783 | Scenery and placement | Keep the ride shapes. Defer eligible close detail. |
| `scree.pack` | 10,646 | Scenery | Keep the small permanent pack. |
| `index.css` | 8,407 | Entry | Serve the title shell and controls before the game. |
| `folk.js` | 7,894 | First pose | Request the chosen body only. |
| `mission.ride.pack` | 7,322 | Scenery and placement | Keep the ride shapes. Defer eligible close detail. |
| `index.js` | 5,533 | Entry | Serve the title shell and controls before the game. |
| `surface-thread.js` | 1,396 | Material setup | Prepare surfaces during the title. |
| `grain.worker.js` | 1,196 | Material setup | Build grain off the main thread. |
| `lost.js` | 1,038 | GPU setup | Keep device recovery available. |
| `index.html` | 881 | Entry | Serve the title shell and controls before the game. |
| `lost.css` | 714 | GPU setup | Keep device recovery available. |
| `rolldown-runtime.js` | 220 | Entry | Shared module runtime. |
| **Total** | **7,079,063** | | |

## What reaches the player

The placement worker is created alongside its inputs and receives the
survey as soon as both the maps and packs arrive. Its 30-second computation
deadline starts on dispatch. If the worker is blocked the game requests the
113,564-byte fallback chunk. A blocked-worker run reached the detailed roof
with 78,636 placements. On the ordinary path the fallback did not load.

The train used to choose its distant model using the previous camera
position. At the opening cut the camera starts on the rider with a 2.1 m
arm, before the train chooses detail. The first 61 poses were inspected
at 60 Hz on the simulated phone at 1×. The ladder, roof and lamps were present
from the first pose. The 4× check read frame one with zero curtain opacity,
the detailed consist and all 25 colour pipelines warm. It takes no
additional simulation tick or render. A quiet A/B timing for the extra
pipeline is still outstanding.

On a 200,000-byte/s link, 15 s can carry at most 3,000,000 bytes, before
latency and contention. The title can use that interval for the renderer,
game code and physics. The first drifter is known only after the choice.
At least 4,079,063 bytes, or 20.4 s of transfer, remain after 15 s in
this build even at continuous full throughput. This is a lower bound on
transfer time for this set of files. The measured byte count includes
the title interval.

The player starts 0.8 m from the end of the roof, with only 1.3 m to
either side. A sprint can reach 7.9 m/s. The train carries the rider
before movement, then the capsule controller, moving-car contacts,
camera casts, enemy queries and fall recovery can all matter on the first
step. Rapier alone needs at least 5.88 s of line time. A temporary flat
platform cannot preserve those actions for that long. The delayed-track
check covered 48, 84 and finally 408 chunks. It kept the train moving,
then held an immediate skip under black until the river bank was solid.

## Compression and renderer experiments

V3 has no deployed host. Gzip is the budget assumption. The two Brotli
columns are local estimates using Node Brotli quality 6, retaining the
smaller representation of each file. The first compresses files as
served today. The second unwraps internally gzipped data before compression.
That would require host negotiation and loaders that accept the decoded
bodies. The test browser accepted gzip and rejected Brotli and Zstandard in
`DecompressionStream`.

| Group | Current | Brotli on current files | Brotli on raw bodies |
| --- | ---: | ---: | ---: |
| Title, audio, HTML and CSS | 277,375 | 273,622 | 273,622 |
| All scripts including workers | 1,990,018 | 1,831,367 | 1,831,367 |
| Physics | 1,176,707 | 1,176,707 | 1,007,567 |
| Prop packs | 1,312,187 | 1,312,088 | 1,184,544 |
| Ground, fields and manifest | 1,486,867 | 1,486,867 | 1,415,907 |
| Rider | 835,909 | 835,909 | 824,023 |
| **Total** | **7,079,063** | **6,916,560** | **6,537,030** |

The game already uses `three/webgpu` and `three/tsl`. In a disposable
build with the WebGL backend selection and fallback removed, the six
affected or shared entry chunks fell from 1,442,461 to 1,416,947 bytes
gzip. Dropping fallback entirely would save just 25,514 bytes and strand
WebGL users. The shipped build keeps it.

The installed Rapier 0.21.0 binary has 3,082,103 bytes and 902 exports.
It has no name or debug sections. The sole custom section is a 72-byte
producer record. Standard gzip at level 9 gives 1,175,669 bytes.
`wasm-opt --all-features -Oz` followed by gzip at level 9 gives 1,159,682
bytes. The experiment saved 17,025 bytes against the shipped asset and
would change the binary. The tenth release kept the installed module.

Names containing vehicle, joint and softbody account for 51, 64 and 241
exports respectively. These counts do not measure dead code. Empty joint
and soft-body sets still participate in a world step, even without a
vehicle controller, articulated bodies or deformable objects. Movement
and camera collision call shape and ray queries directly.

## Staging on the eleventh release and its successor

The eleventh release splits hair. The twelfth also stages props and the gang. Build with
`VITE_RIDE_STAGING=0` to use the original prop packs, hair and gang.
The terrain has its own streaming policy. Continue waits for the whole
map, prop requests and the complete gang request before entering play.

Placement still runs once. It receives all placement metadata and all
shapes used to build permanent batches. The worker returns the same ordered
list of solids for the world stamp. Only replaceable shapes can arrive
later. The route guard checks every placed piece against the reach of the
finest missing levels, with 16 m for the camera, deck and sampling. In
particular the three prickly pears and skirt are close enough to keep.

On a simulated phone at 1× CPU, holding the top hair mip back left a
510-pixel texture on the first frame. Both the rider and the material
used the full 1020-pixel texture after release. The initial transfer
fell from 333,066 to 112,674 bytes. The two parts reassemble the exact
original mip data.

The train spawns cutthroats. Their stream contains the vertex and index
data used at all four levels. The second stream fills the holes in the
same pools for everyone else. The full gang remains available as a
fallback. To check the first pose, run `first-frame.mjs` as above. To
hold individual responses open and exercise recovery, run
`JUDGE_URL=http://127.0.0.1:5314/ node docs/v3/checks/ride-stream.mjs`
against the default production build.

On the same eleventh-next inputs, the first portion of the original prop
packs is 1,071,646 bytes. The new one is 839,039, saving 232,607.
This includes 7,779 bytes to retain the trackside skull at close range.
Plants contribute 76,617 of that reduction. The cutthroat uses 150,464
bytes up front and the other eight use 608,231 later. The original
750,576-byte gang could race the first spawn and arrive too late for it.
The extra 8,119 bytes across both requests include the partitioned headers.

### Twelfth release physics

An isolated build from Rapier tag `js-v0.21.0` at `b716d375` produced
1,459,415 bytes of WASM, or **554,758 bytes at gzip level 9**. The build
used Rapier 3D 0.36.0 with profiling, Rust 1.100.1, size optimization
`z`, LTO, one code generation unit and wasm-bindgen 0.2.130. It omits FEM,
serialization and debug rendering, the vehicle and PID bindings, joint
creation and most soft-body bindings. It keeps the solver's empty sets
and bare constructors for the two unused pipelines.

The installed JavaScript glue cannot load the new module. Its generated
imports differ. The [release recipe](../../../vendor/rapier/README.md)
pairs the rebuilt glue with the new module and removes local build paths.
The resulting 1,450,135-byte binary costs **558,614 bytes** with the
production gzip settings, saving 618,093. Build with `VITE_STOCK_RAPIER=1`
to restore the original package. Either build can fetch its matching raw
WASM when gzip is unavailable.

On `6a95495d` the five physics and train test files passed on both builds,
43 tests each. Movement, casts, rigid-body state and controller results
matched across 80,378,808 trace bytes. Run `node tools/rapier/compare.mjs`
to repeat. These checks cover the tested paths, including the moving
train, and do not establish equivalence for arbitrary simulations.
