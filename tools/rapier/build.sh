#!/usr/bin/env bash
# From the repo root. Only writes to tmp. Compare against the reviewed files.
set -eu
version=1.100.1
rev=b716d375efc0201003f0cd9ef7168eee0b62c177
test "$(wasm-bindgen --version)" = 'wasm-bindgen 0.2.130'
test "$(node -p "require('esbuild/package.json').version")" = '0.28.2'
if [ ! -d tmp/rapier-js ]; then
  git clone --depth 1 --branch js-v0.21.0 https://github.com/dimforge/rapier.git tmp/rapier-js
fi
test "$(git -C tmp/rapier-js rev-parse HEAD)" = "$rev"
test -z "$(git -C tmp/rapier-js status --porcelain)"
python3 tools/rapier/trim.py
(
  cd tmp/rapier-min
  export RUSTC="$(rustup which --toolchain "$version" rustc)"
  # Rust panic messages otherwise embed the builder's absolute paths.
  export RUSTFLAGS='--cfg getrandom_backend="wasm_js"'
  RUSTFLAGS+=" --remap-path-prefix=$(cd .. && pwd -P)=/src"
  RUSTFLAGS+=" --remap-path-prefix=${CARGO_HOME:-$HOME/.cargo}=/cargo"
  RUSTFLAGS+=" --remap-path-prefix=$("$RUSTC" --print sysroot)=/rust"
  rustup run "$version" cargo build --locked --target wasm32-unknown-unknown --release -j 2
  wasm-bindgen --target web --out-dir pkg --no-typescript target/wasm32-unknown-unknown/release/rapier_wasm3d.wasm
)
node tools/rapier/bindings.mjs
(cd tmp/rapier-min/pkg && shasum -a 256 -c ../../../vendor/rapier/SHA256SUMS)
