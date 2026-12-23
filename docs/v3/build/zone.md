# The zone remembers

## What changes

Guards count by spawn id. A save between kills keeps each one down. The
last kill opens the site on both maps. A report at the well and passing
remarks in town use the same saved history.

| Place | What comes back |
| --- | --- |
| East and west signals | Line crew, flag, stove smoke and light |
| Brasscap Halt | Passengers, platform lights, flag and smoke |
| Narrows, Widow’s Bend, Gate Rock | Freight wagon, crew, flag and fire |

- The next train brings people onto the street. Forty lines before
  Rope and Iron give way to forty more after it. The next day, someone may
  misremember a deed. A line rests for ten minutes of play across saves.
- A mounted drifter passing a happening can offer one heal below 60% HP.
  The player still gets every kill and the full reward.
- After taking the train, ask at the board for the payroll. Light pays
  $125, Guarded $245 and Fortified $425. Ten minutes between postings.
  Guards appear out of view on the train's crew slots. Boarding starts
  a 1.5 second warning. The private car stays off the line during the job.
- At Fitch’s, $90 buys a tighter aim, $125 a softer kick and $165 a
  quicker reload. Fits belong to the gun id in either slot. At the board,
  the five railway car prices are $250, $375, $550, $750 and $1,100.
  Train owns the travelling car and reads the saved stage.
- After the first job, listen at the well or in the street. Visit Lew
  east of the Longrope and Nell on the Lazy K rim in either order. Flash
  a move, then offer a draw. The bare grey grazes south of the cattle
  pen. Tame her and she answers your call there, or let her go.
  Both choices bring her to the coach when the train comes home.
- Sixteen faces use the existing wanted print page. Nine Bugle editions
  appear at the stand, on the porch and in the journal. Queen is on the
  back of the homecoming issue. Chapter cards skip or close after 3 s.

## Checks

Pictures in [choices/zone](choices/zone) use a simulated phone at
402 × 874, 3×. Scripts in `tools/screens` use Vite on port 5313.

- `rail-reload.sh` staged the story gate, dealt lethal damage to the
  twenty actual guards and reloaded. Six places stayed open. No extra
  meshes before clearance. A nearby opening used three or four meshes.
- `payroll.sh` staged level 12, equipment and the train's approach.
  From the Halt platform the touch bot boarded, aimed and won Light.
  The guard was over five metres from the ladder. No missed taps.
- `fittings.sh` checked Psalm and Verse. Aim went from 0.60° to 0.36°,
  kick from 1.20° to 0.84° and reload from 1.66 s to 1.245 s. The
  fittings add vertices to the existing gun draw.
- `trails.sh` and `trails.sh free` staged travel, chapter state and
  camera positions. The touch bot heard both clues, played both boards
  and chose the grey’s fate. She matched the moving coach at 10 m/s.
- `bugle.sh` checked the timer, skip, journal and both print sites.
  The portraits total 52,837 bytes. Each news cut is under 24 KB.
- `items.sh` counted one sheet request across bag, shop, ledger and
  reward, none before opening the bag. All 54 paintings fit in 206,754
  bytes, at 128 px apiece. Every catalogue item has a painting. Pickups
  with the same name use the rarity colour to distinguish their frames.
- With the small map hidden in first person the pointer showed 87 m to
  Pruitt’s. It retires at 10 m. A mouse event on the touch layout kept
  the dialogue cue reading “Tap to finish”.
- `wheel.sh` staged the chase cue and bay. A slide to the horse head
  mounted, Dismount stepped down and Mount returned. The grey reward
  button becomes brass when a reward is picked. Tests cover six slots,
  both hands and orientations in each of the three layouts.

TypeScript passed. The two-worker run passed 170 files. Two files needed
the new split terrain packs and one had a misplaced test fixture. After
packing the existing bake and fixing the fixture, all three passed on
rerun. The final focused run passed 273 tests across 38 files.

## Limits and next checks

The ending cuts to a stopped train. The grey waits opposite the platform
and runs on departure. She never replaces the player's mount. The three
other finds await the next brief. Verify the homecoming camera during a
full story ride and the low-memory case on a physical phone.
