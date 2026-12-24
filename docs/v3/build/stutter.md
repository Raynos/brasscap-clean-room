# The stutter lane, as it stood on 24 December 2026

Branch `v3/fps-stutter`. All numbers are of this Mac, under load; the phone is
simulated (processor slowed 4 times). No real phone has run any of it.

## What was slow, and what was done

| Where                       | Before        | After       | Commit     |
|-----------------------------|---------------|-------------|------------|
| First 10 s, full window     | one of 117 ms | none over 34 | `5c43bca4` |
| Rider's sheet, full window  | 183 and 167   | 33 and none | `2d2870de` |
| Phone, first ride: longest  | 2,800 ms      | 300 ms      | `3c2c9dd4` |
| Same, frames over 150 ms    | 13            | 11          | `3c2c9dd4` |

The phone rows are one run each, and not a fair pair: the later build ran for
the first time, with nothing in the shader cache.

- **Sheets:** the browser compiles its own programs for each new way of
  painting. They are painted unseen over the title (`src/ui/ways.ts`).
- **The 2.8 s freeze on the phone:** the far rock was thinned on the page's
  thread. A worker does it now (`src/world/coarse.ts`), one lot at a time.
- **Memory:** a window on a shared list goes to a worker with the *whole* list.
  Always send a copy of the piece (`3c2c9dd4`).
- **Late answers:** one that is late, doubled, out of turn, or for a block that
  changed meanwhile is thrown away (`1812a877`, tested in `coarse.test.ts`).
- **What the land hides, bodies, prints:** done a piece at a time.

## For release 4: on the branch, not merged

`076aec66` and the commit before it: gzip undone in a worker
(`src/core/unzip.ts`), and the country's blocks joined one at a time.

- For: phone's first ride 167 ms at the longest, 2 frames over 150 ms.
- Against: 13 s into the ride memory is 134 MB above what it was at `ready`;
  without them, 2 MB. One run each. Find where it goes before merging.

## Not done

- Phone sheets on `5c43bca4`: 83 to 217 ms at first opening, 83 to 150 at the
  second. No run of the old build beside it. The map's first opening is worst.
- `ready` on the phone may have become half a second later: one pair of runs,
  not repeated.
- The far rock thin and full, at one spot with the clock held: no pictures yet
  (`?farlod=0` is full).
- `npm run dev` has not been measured again after the last changes.
- Still long on the phone: an outlaw's shader built in the frame that shows it
  (`src/render/firsts.ts`), steps of `ahead` of 56 to 60 ms, a chunk's
  collider 25 to 35 ms.
- `3c2c9dd4` with only `1812a877` on top was built, and not run in a browser.

## The torn rock in Ma Hobb's last scene

Not the thin lists: every triangle of all 69 far blocks lies in its own block,
and the 31 that had been drawn were the same on the card as in the page. The
rock was drawn through the sun's camera: a shadow map drawn in the middle of
the picture wrote to the camera's numbers, and `src/render/still.ts` took them
for up to date. Mended by the shadow lane in `171d4a71`.

## Checks

    JUDGE_URL=.. node docs/v3/checks/hitches.mjs
    JUDGE_URL=.. node docs/v3/checks/panels.mjs --screen=phone --slow=4 --title

A fresh build's first run is slower than its later ones (shader cache): compare
by turns, in both orders. The profiler's stop makes one false long frame at the
very end of a run.
