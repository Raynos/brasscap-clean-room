# Brasscap's Rapier build

Production uses the two checked-in files in this directory. No Rust tools
or network access are needed to use them. Run `VITE_STOCK_RAPIER=1 npm run build`
to use the complete npm package instead. Development and ordinary Vitest runs
always use that package. The two builds each have their own matching
JavaScript and WASM. Never mix them.

Both builds use Rapier JS 0.21.0. The source is
[Dimforge Rapier js-v0.21.0](https://github.com/dimforge/rapier/tree/js-v0.21.0)
at `b716d375efc0201003f0cd9ef7168eee0b62c177`, including the Rapier 3D
0.36.0 engine. See LICENSE-RAPIER, LICENSE and THIRD-PARTY.txt. Vite includes
these notices in `rapier-LICENSE.txt` in the trimmed distribution.

## Reproduce and verify

Run from the repository root in a path without spaces. The reference host
was Apple Silicon macOS with Node 26.13.1, esbuild 0.28.2 from the npm lock,
Python 3.9.6, Rust and Cargo 1.100.1, and wasm-bindgen CLI 0.2.130.
Rust reports commit `20ddd01716a87c0fcf06ae4752d85a4abc15bcdf` and LLVM 23.1.5.

```sh
npm ci
rustup toolchain install 1.100.1 --target wasm32-unknown-unknown
cargo +1.100.1 install wasm-bindgen-cli --version 0.2.130 --locked
nice -n 19 bash tools/rapier/build.sh
node tools/rapier/compare.mjs
```

The build script checks the source revision and tool versions, copies the
pinned Cargo manifest and lock, and builds the three-dimensional bindings
in `tmp/rapier-min` with two jobs. It strips local paths from panic messages.
The TypeScript generator uses the upstream DIM3 filter and packages the
new wasm-bindgen glue with the matching high-level classes. The last step
checks both rebuilt files against SHA256SUMS without updating this directory.
The asset test and the production build independently check the same hashes.

`physics.lzma` is the same binary packed for a slow line (src/base/unlzma.ts).
Make it again after a rebuild with `python3 tools/pack-lzma.py
vendor/rapier/rapier_wasm3d_bg.wasm vendor/rapier/physics.lzma`; the
production build stops if the two differ.

| File | SHA-256 |
| --- | --- |
| rapier.mjs | `527dc6a85fcf0b199271d8b89b513aa82cbfd5f4e81e25bef1493b00ceb63acf` |
| rapier_wasm3d_bg.wasm | `d61f2c92b916513b6f1041e0eebfa8f91eb14ebfa107654de743cf8b831d2ec4` |

## What changed

The source transformation is in `tools/rapier/trim.py`. It retains the
character controller, rigid bodies, colliders, ray and shape casts, contact
queries, profiling and world step. It omits FEM, serialization, debug drawing,
PID and vehicle controllers, joint creation and soft-body authoring. The
solver still receives real empty joint and soft-body sets. The two unused
pipelines retain constructors because the upstream World creates and frees
them. New calls into removed APIs require the stock switch or a revised build.

The comparison runs the step, stride, fence, way-on and train-gap tests twice.
It compares hashes of ordered binary64 values from movement, collision queries
and each body's translation, rotation and velocities after every world step.
On the eleventh-next train repair at `6a95495d`, all 43 tests passed on each
build and all five hashes matched over 80,378,808 bytes. This covers those
scenarios only. Before updating either file, repeat the comparison, run
the shared world suite and check the production phone ride.
