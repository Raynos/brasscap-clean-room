#!/usr/bin/env python3
# Packs one file for src/base/unlzma.ts:  python3 tools/pack-lzma.py vendor/rapier/rapier_wasm3d_bg.wasm vendor/rapier/physics.lzma
# Run it again when the file changes (the build checks that the two are the same: tools/rapier-asset.ts).
import lzma
import sys

raw = open(sys.argv[1], 'rb').read()
best = None
for lc, lp, pb in [(lc, lp, pb) for lc in range(5) for lp in range(3) for pb in range(3) if lc + lp <= 4]:
    how = [{'id': lzma.FILTER_LZMA1, 'preset': 9 | lzma.PRESET_EXTREME, 'lc': lc, 'lp': lp, 'pb': pb, 'dict_size': 1 << 22, 'nice_len': 273}]
    data = bytes([(pb * 5 + lp) * 9 + lc]) + len(raw).to_bytes(4, 'little') + lzma.compress(raw, format=lzma.FORMAT_RAW, filters=how)
    if best is None or len(data) < len(best):
        best = data
open(sys.argv[2], 'wb').write(best)
print(len(raw), '->', len(best))
