# Fight labels and the drifter’s railway car

## What works

The foe named across the top has a diamond at the head. At most three
other names appear, nearest first. They clear the hat, both thumbs and
each other. A number and mark follow the animated head, easing a change
of pose by 95% in 0.2 seconds. Train movement carries them at once.

The spur across from Brasscap Halt takes a 12.8 m C10. Buying a stage
changes the paint and furniture on one frame. Enter from either end.
One warm light serves the lamps. The windows look out from inside.

On an unseen slow pass, more than 150 m from the player, the coach
leaves the siding and car 5 takes its colours. When the player returns
it can come home on the next unseen pass. The freight car keeps its
10.6 m running frame, decks, jump and guard post. Crew, the payroll run,
the opening and quests 1, 8, 12 and 13 require the ordinary boxcar.
The consist always has eight cars.

## Measured

Simulated phone at 402 by 874 and 3x, with the phone tier.
One and four foes, 32 samples each. Three overlapping samples in a row
before the change. None in either replay after it.

| Stage | Near triangles | Far triangles | Geometry bytes |
|---|---:|---:|---:|
| Salvage | 8,196 | 228 | 227,824 |
| Bunk | 8,596 | 228 | 238,416 |
| Workshop | 9,608 | 240 | 266,064 |
| Parlour | 12,296 | 336 | 344,272 |
| Home | 12,954 | 430 | 367,664 |

Two draws near, one far. The far geometry is included in memory.
The travel change saves 338 triangles near and adds 358 far.
The simulated player entered, turned and left at all five stages.
Both end approaches also passed the foot controller test.
See choices/car and tools/media/railway-study.mjs.

## Limits and follow-up

The storm and station roof hide some of the wheels from behind the Halt.
The full side is visible from the platform. Check the long view again
after World changes the haze. The handcar prompt appears near the foot
of the rear steps. The travelling car has the boxcar roof and no room
inside. The brake wheels turn on local Y with a grip_r on the rim.
Scenes supplies the turn and hand motion.
