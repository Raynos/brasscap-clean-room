# Fixes and release checks

The fixes branch starts at 16b3563 and includes Story's repair 6e27d80.
I read its three repaired files against main. Both full-bag recoveries, stale
saves, the Halt return, Jim's poster and Sam's six lines passed. All 344 old
saves loaded. A legal old town spot can still load in town. The lift descends.

## Changes

- 10. The bake checks the byte counts for the ground and distant country.
  The renderer supplies the ground material without a 48-byte re-export.
- 11 and 15. People load below the deployment base. Only the latest close-up
  owns the textures, including when one image fails or a late request fails.
- 12. Save & Quit stays open on failed, stale, disabled or memory-only saves.
- 13. Owners release draws, geometry, skeletons and private materials together.
  Camera, swings, aim and hit tests forget retired foes. Detached pistols owned
  by Duels and the people preview carry a kept mark. Hidden reload parts,
  lariats, bombs, other projectiles and effects stay attached. Development
  warns after 25 seconds. Job tools retire when the round ends.
- 14. The hunt reads its step without quest views. Tasks bypass tracked quests.
  A steady boss needs one lookup across 60 frames. The buttons reuse their
  facts and visible set. These tests count calls. Frame time was not measured.
- 16. Settings credits only a nonempty voice set. Vite rejects missing or empty
  voice, effects, music and prop files. No recorded speech ships here.

## Files at startup

- One loading-d.jpg or loading-p.jpg. A missing picture leaves the gradient.
- world/manifest.json and terrain.{pos,idx,att,west}.bin, height.bin and
  probe.bin each try gzip (.gz.bin), then the original on failure. The mesh
  arrives as ride, track and country, with opening as a corridor fallback.
  Raw buffers back those up. With no copy of required ground, stop.
- Missing far metadata, both copies of far.{pos,idx,att,map}.bin or farmat means
  no horizon. Missing meshopt keeps full blocks. Both leave play available.
- Packs load independently. A lost ride pack retries the full file. Missing
  detail keeps the available middle or far shape. A wholly missing pack can
  leave pieces bare. The first download always includes permanent batches.
- people/drifter-h.bin, drifter-h-{color,detail} and locks (.ktx2 or .webp)
  fall back to the old body as a unit, as does a missing folk chunk. Near
  geometry and close-up pictures stream later and fall back to middle detail.
  Both parts of staged hair retry the original locks.ktx2 on failure. If
  the upgrade and the original both fail, the existing mips stay visible.
- The new phone ride waits for the cutthroat before spawning the lookouts.
  Either missing part of tin-hand.gang retries the whole file. If both
  sources fail, fighters already delivered stay available and the old bodies
  cover anyone missing. Continue requests the complete gang up front.
- HTML, CSS and Vite's static imports are required. Rapier 0.21.0 streams
  physics.gz-*.bin with a plain .wasm fallback on a missing response. Losing
  both stops play. Vite checks the binary against the bindings before build.
- Missing grain, surface or placement workers use the same calculations locally.
- Missing audio/door.mp3 leaves the title silent. The game can still start.

## Combat memory

Same 16b3563, same bake and Judge 33356d67. Simulated phone, 402 × 874 at 3×.
All readings after 8 seconds back in town. Counts include renderer helpers.

| Cleanup | JS heap MiB at start, tour 1, tour 2 | Loose objects |
| --- | --- | --- |
| Sweep | 254.5 / 281.5 / 278.0 | 85 / 827 / 509 |
| Immediate | 254.3 / 275.0 / 276.7 | 85 / 159 / 238 |
| Both | 254.8 / 274.5 / 275.7 | 85 / 216 / 216 |

The first tour warmed caches. All three gained under 10 MiB on tour two.
Immediate disposal left fewer objects loose while the sweep was waiting.
Adding the sweep saved only 1 MiB after two tours, within run variation.

With Judge 559e2f5 on 96dceec, simulated phone at 40 seconds back in town,
heap measured 261.4 / 272.0 / 278.7 / 278.2 MiB. The first tour added 10.6,
the next two +6.7 and −0.5. The later aim cleanup is outside this reading.

## Later reviews

First Survey counts distinct saved finds. Full bags leave rejected finds
available. One-time rewards, including permanent kills, bank cash and owe
overflow. Old sales leave no trace, so ambiguous payouts stay untouched.
Save failures surface on return. A newer backup survives rotation. The
title explains newer saves and requires a fresh press to replace an old one.
Held scenes guard the fade. Refused scenes retry. The ledger keeps the name.
Hidden NPCs release their detail. The bet saves its outcome and cash together.

On a simulated phone, 1× CPU, 1.6 Mbps, New Game fell from 113.63 s and
21.274 MB to 0.449 s and 0.1205 MB. The opening reached 40.2–56.3 s
at 1× CPU under heavy host load. See [integration notes](fixes-review.md)
for commands, hooks and limits. The [fixed-build runs](fixes-startup.md)
give the 4× main-thread medians, host loads and worker-speed limitation.
