# Zone review, round 2: Brasscap

> Written by: Claude (Opus 5.5 merger lane)

A review of this game as an MMO zone, made 2026-12-03 at commit
`55cc218`. Two reviewers played it separately and scored 56 criteria
out of 10 in six groups (G graphics, W zone and content, M a good and
fun MMO, A animation and detail, U UI and HUD, P polish); a third
merged the two. A `?` means nobody had the evidence to score it. Read
"Top ten gaps" and "Fix-first" for what to do next; `BORROW-R2.md`
beside this file is the build brief that follows from it.

**Evidence paths.** `O/` and `C/` are the Opus reviewer's shots and
logs and the Codex reviewer's captures and logs; they are kept outside
this repo. `CS/` and `Z/` are this repo at the commit above, and `M/`
is its `docs/media/`.

## Scores

| Id  | Opus | Codex | Merged | Criterion                          |
|-----|-----:|------:|-------:|------------------------------------|
| G1  |    7 |     8 |      7 | Look and feel                      |
| G2  |    6 |     7 |      7 | Detail of the zone                 |
| G3  |    7 |     8 |      8 | Light and image                    |
| G4  |    5 |     7 |      6 | Composition                        |
| G5  |    8 |     8 |      8 | Biomes distinct                    |
| G6  |    6 |     7 |      6 | Effects                            |
| W1  |    7 |     7 |      7 | First five minutes                 |
| W2  |    8 |     8 |      8 | Zone depth                         |
| W3  |    7 |     8 |      8 | Zone quests                        |
| W4  |    8 |     8 |      8 | Zone enemies                       |
| W5  |    7 |     8 |      7 | Special bosses                     |
| W6  |    7 |     7 |      7 | Combat activities                  |
| W7  |    7 |     8 |      8 | Non-combat activities              |
| W8  |    7 |     7 |      7 | Exploring pays                     |
| W9  |    7 |     6 |      7 | Density and flow                   |
| W10 |    6 |     7 |      6 | Built well                         |
| W11 |    8 |     7 |      8 | Happenings                         |
| W12 |    8 |     8 |      8 | Pillars and signature              |
| M1  |    6 |     7 |      6 | Feels alive                        |
| M2  |    7 |     7 |      7 | Levels and bands                   |
| M3  |    8 |     8 |      8 | A hub                              |
| M4  |    8 |     8 |      8 | Systems                            |
| M5  |    6 |     7 |      6 | Loot and economy                   |
| M6  |    7 |     8 |      7 | Core loop                          |
| M7  |    6 |     6 |      6 | Combat fun and fair                |
| M8  |    7 |     7 |      7 | Movement and mounts                |
| M9  |    7 |     8 |      7 | Camera controls                    |
| M10 |    7 |     7 |      7 | Audio (coverage only)              |
| M11 |    6 |     6 |      6 | World systems and return           |
| M12 |    7 |     8 |      7 | Verdict                            |
| A1  |    6 |     7 |      7 | Main character model               |
| A2  |    6 |     6 |      6 | Main character motion              |
| A3  |    6 |     7 |      7 | Combat animations                  |
| A4  |    7 |     7 |      7 | Enemy models                       |
| A5  |    6 |     7 |      7 | Enemy animations                   |
| A6  |    7 |     7 |      7 | NPC models                         |
| A7  |    6 |     6 |      6 | NPC animations                     |
| A8  |    6 |     7 |      6 | Mounts and creatures               |
| U1  |    7 |     8 |      8 | Title screen                       |
| U2  |    6 |     7 |      6 | Loading screen                     |
| U3  |    5 |     6 |      5 | HUD minimal                        |
| U4  |    ? |     ? |      ? | HUD on the phone                   |
| U5  |    6 |     7 |      6 | HUD on desktop                     |
| U6  |    7 |     7 |      7 | Minimap                            |
| U7  |    7 |     7 |      7 | Zone map (cap 8)                   |
| U8  |    7 |     8 |      7 | Character and inventory            |
| U9  |    7 |     7 |      7 | Quest HUD and log                  |
| U10 |    7 |     7 |      7 | Chat and shop UI                   |
| U11 |    7 |     7 |      7 | Hints once, no dev chrome          |
| P1  |    6 |     8 |      7 | No placeholder                     |
| P2  |    5 |     7 |      6 | No slop                            |
| P3  |    5 |     7 |      6 | Every seen m2, 360 orbit           |
| P4  |    5 |     6 |      5 | Physics                            |
| P5  |    7 |     7 |      7 | Stability                          |
| P6  |    ? |     ? |      ? | Frame rate at phone size           |
| P7  |    6 |     7 |      7 | Sanity check of done               |

## Category and overall scores

| Category                          | Opus | Codex | Merged | `?` |
|-----------------------------------|-----:|------:|-------:|----:|
| G Graphics                        | 6.50 |  7.50 |   7.00 |   0 |
| W Good zone, content, world       | 7.25 |  7.42 |   7.42 |   0 |
| M Good and fun MMO                | 6.83 |  7.25 |   6.83 |   0 |
| A Well animated, well detailed    | 6.25 |  6.75 |   6.62 |   0 |
| U UI and HUD                      | 6.60 |  7.10 |   6.70 |   1 |
| P Polished, no slop               | 5.67 |  7.00 |   6.33 |   1 |
| **Overall**                       | 6.52 |  7.17 |   6.82 |   2 |

A category is the mean of its measured rows; the overall is the mean
of the six categories.

## Disagreements

None to settle. No criterion split by 3 or more, and the only `?` rows
(U4, P6) are `?` in both drafts, as the anchors require. Both drafts
reviewed the same SHA.

Four rows split by exactly 2. They needed no ruling, but the merger
opened the captures both sides cited before choosing:

| Id | Opus | Codex | Merged | What the captures showed             |
|----|-----:|------:|-------:|--------------------------------------|
| G4 |    5 |     7 |      6 | Road views frame well (arrival,      |
|    |      |       |        | Longrope); in play the lens sits in  |
|    |      |       |        | tent and shack walls (p-22, d-04)    |
| P1 |    6 |     8 |      7 | No grey or grids, but a beige tent   |
|    |      |       |        | slab, block ruins and a yellow cube  |
| P2 |    5 |     7 |      6 | One style; a prompt under reload,    |
|    |      |       |        | splayed guns, Fitch talk on nothing  |
| P3 |    5 |     7 |      6 | Lazy K orbit holds; high-rim shows   |
|    |      |       |        | an empty plain and flat box mesas    |

On one-point splits the merger kept the score the stronger evidence
backed: for example A3 went to 7 because the code does call hit-stop
on hits (Codex's reading), and M5 to 6 because the room's own NEXT.md
says late-game money has little to buy (Opus's reading).

## Launch

The reviewers played a copy of this repo at `55cc218` (`git archive`
into a scratch folder, an install there, then `npx vite` on a free
port), at 402x874 portrait with touch and on desktop.

## The criteria

### G: Graphics

**G1 Look and feel: 7** (opus 7, codex 8).

Strength: The art direction is set and held: a faceted, warm Leone
sunset with a purple sky and shadow, banded copper-red rock with white
strata, a gold sky and lantern-lit timber. The title is a live drift
down Main Street that gives a first-frame lift, the canyon walls under
the Queen fight are the best rock in the game, and the step into the
blue-white crystal Mother Lode still reads as the same handmade zone.

Weakness: Mesa faces close up wear a cellular "flagstone" pattern that
reads as a tiled stencil, not layered rock, and it is in most daylight
frames; the far mesas are pale stacked boxes on a ruled haze (checked in
the high-rim golden). The first playable view is a plain walk down a
graded road, so the wow fades after the title.

Evidence: opus/cap/p-02-title.png, opus/cap/p-52-fp.png,
opus/cap/p-82-queen-end-strip.jpg, codex/portrait-title.png,
codex/arrival.png, room:docs/media/golden/main-street-d.jpg,
mother-lode-d.jpg, high-rim-d.jpg

**G2 Detail of the zone: 7** (opus 6, codex 7).

Strength: Built places are dense and right for the style: the Hollow's
lantern strings and tiered shacks, Underhalt's forges and tin camp, Main
Street's porches, signs, barrels and wagons, boardwalks, hitching rails,
spools, the windpump and plank bridges, and the Pruitt homestead's well,
coop and fence. Gravel and cliff strata give even the road surface and
the big walls some structure.

Weakness: The open mesa top thins out fast: one kind of cactus, grass
and dry shrub scattered evenly at predictable intervals, an empty plain
behind town, and little to read on distant ground. Many built faces are
one flat colour; hay bales, lift drums and some cliff faces resolve as
broad flat shapes close up, and the canyon water is a flat teal with
drawn white swirls.

Evidence: room:docs/media/golden/hollow-d.jpg, town-from-above-d.jpg,
lazy-k-d.jpg, high-rim-d.jpg, opus/cap/p-47-pruitt.png,
opus/cap/d-10-sorrow-grid.jpg, opus/cap/d-20-underhalt-grid.jpg,
codex/coach-bridge-head.png, codex/fence-post.png,
codex/long-drop-shaft.png

**G3 Light and image: 8** (opus 7, codex 8).

Strength: Long raking late sun throws long shadows down the street and
picks the bridge cables out of the sky; the warm grade, emissive windows
and lanterns hold one late-afternoon image everywhere. A dark cave light
model makes the Hollow's lantern pools and the Mother Lode's cool light
glow, and each reads its depth its own way.

Weakness: The phone tier has no ambient occlusion, so the drifter's feet
and some props have weak ground contact and float a little in portrait.
Caves go near black where bats fly, so targets are hard to read, and at
the Needle and in the dust storm the big shapes squeeze into a narrow
value range.

Evidence: opus/cap/p-10-walk.png, opus/cap/p-12-talk.png,
opus/cap/p-91-sawbones.png, codex/coach-bridge-head.png,
codex/portrait-native-tier.png,
room:docs/media/golden/mother-lode-d.jpg, hollow-d.jpg, storm-d.jpg,
widows-needle-d.jpg

**G4 Composition: 6** (opus 5, codex 7).

Strength: From the road the views are framed: the stage road puts the
tower and town ahead, the two bridge approaches use their cables and
portals to lead the eye across the canyon, and the Longrope with its
pennants over the drop is a real picture even mid-crossing. The fixed
golden lenses and the talk close-ups (Larkin with the street behind her)
are composed with care.

Weakness: In play the third-person lens often sits inside things: a bare
tent wall fills the screen, the camera tucks under the bank's porch
roof, Perdition's shack walls fill a whole fight, and cactus, timber or
rails take the foreground when the player swings round. The Fitch
close-up framed an empty street and a post with no Fitch in it, a slope
off route at the Lazy K gave a wall of rock with no hint which way to
go, and distant backdrops are flat box mesas on a ruled haze.

Evidence: opus/cap/p-22-tostage.png, opus/cap/p-77.png,
opus/cap/d-04-wyrm-grid.jpg, opus/cap/p-37-fitch-talk.png,
opus/cap/p-71-east-strip.jpg, codex/arrival.png,
codex/longrope-span.png, codex/coach-bridge-head.png,
codex/coyote-first-contact.png, codex/lazy-k-anvil.png

**G5 Biomes distinct: 8** (opus 8, codex 8).

Strength: Each world reads at a glance by shape, colour and light: the
sunlit mesa town on its broad dusty street, the red canyon with its teal
river and trestles, Perdition's pale facades, the Hollow's amber lantern
cavern, the Mother Lode's blue crystal cavern, the adobe mission ruin
and the dust storm's orange haze.

Weakness: The mesa-top regions (Stage Road, Telegraph Hill, the Needles,
Lazy K) share one red-orange ground and one time of day and blur into
one plain with the same scatter. Once the big cliffs leave the frame,
the smaller surface regions lean on a named building or a level label to
tell them apart.

Evidence: opus/cap/m-golden-d.jpg, opus/cap/p-90-hollow-strip.jpg,
opus/cap/d-20-underhalt-grid.jpg, codex/east-rim-road.png,
room:docs/media/golden/main-street-d.jpg, canyon-d.jpg, perdition-d.jpg,
hollow-d.jpg, mother-lode-d.jpg

**G6 Effects: 6** (opus 6, codex 7).

Strength: Muzzle flashes, knife-contact sparks, a dust burst when a wyrm
erupts, forge fire, a red vignette with "GET CLEAR" for a telegraphed
blow, damage numbers, the dust storm's haze, the Queen's rising spray
and a light pillar over a wanted man all match the faceted style and
punch through the models.

Weakness: Hits on flesh and tin are small sparks with little weight, and
several attack cues and hit glyphs are brighter than the creatures they
mark. The river is a static pattern of repeated white strokes and the
storm one even, muddy veil (the room's own critic says so too).

Evidence: opus/cap/d-04-wyrm-grid.jpg, opus/cap/p-90-hollow-strip.jpg,
opus/cap/p-61-pistolero.png, codex/first-coyote-fight.webm,
room:docs/media/clips/dust-storm.mp4, dynamite.mp4, silver-queen.mp4,
room:docs/media/golden/canyon-d.jpg

### W: Good zone, content, world

**W1 First five minutes: 7** (opus 7, codex 7).

Strength: New Game rides you onto Main Street, the quest is accepted and
a waypoint is up within seconds, and a cinematic close-up of Sheriff
Larkin gives the coyote job a purpose. Both played openings landed a
first fight, a collectible, a hand-in and level 2 in the first minutes
(Opus also met a timed happening by 2:40), and the way into town is
never unclear.

Weakness: The arrival is a plain auto-walk with cards over it, not a
moment, and the first job is a generic work order: kill coyotes and run
back to the trailhead. The hunt marker sits between two separate packs,
so it gives little direction after the first three kills.

Evidence: opus/cap/p-07-ridein-strip.jpg, opus/cap/p-12-talk.png,
opus/cap/p-20-coyote2.png, opus/w9-log.txt, codex/title-and-ride.webm,
codex/sheriff-talk.png, codex/coyote-sighting.png,
codex/mq01-reward.png, codex/w9-timings.md

**W2 Zone depth: 8** (opus 8, codex 8).

Strength: Three stacked worlds (mesa tops, canyon, mines) with about 30
named places, 246 open-world spawns in camps across five bands, three
dungeons and an endgame wyrm, used vertically: in one 15-minute sample
Codex went through town, out on a ridge course, across to a separate
ranch, back by hitching post and over a second bridge to the cemetery.
None of what either reviewer walked was filler.

Weakness: Mesa-top distances between places are wide, flat and sparse,
and some stretches offer little but pressure from foes several levels
ahead before the main route has taught the player to read the new bands.
The two early kill jobs repeat one split-pack pattern.

Evidence: opus/cap/m-golden-d.jpg, opus/cap/d-41-panels-grid.jpg
(records: 12 of 56 places), codex/longrope-crossing.webm,
codex/coach-bridge.webm, codex/travel-map-zoomed.png,
codex/w9-timings.md

**W3 Zone quests: 8** (opus 7, codex 8).

Strength: The main quest is thirteen chapters, each multi-step with
written dialogue, an offer card with objectives and rewards and a choice
of reward (sabre or lever-action), and it ties mechanics to people:
Larkin's coyotes, Fitch's gun, Hester's bottle fence, the rustlers. Both
played chapters 1 to 3 by hand, and Codex's assisted story check ran on
to chapter 13, the hand-in and the end roll. Side jobs and pastimes show
in the journal with their giver.

Weakness: Early steps are kill counts, go-there and retraced routes. Two
counters (the quest's 0/6 and a board contract's 1/8) count the same
coyotes, and after chapter two the tracker named a level-four gate while
the payable daily sat behind the board's "Nothing new on the board"
line.

Evidence: opus/cap/p-38-offer.png, opus/cap/p-34-questcomplete.png,
opus/cap/p-68-journal-avail.png, opus/cap/p-18-fight-grid.jpg,
codex/larkin-contract.png, codex/fitch-offer.png,
codex/pruitt-fence.webm, codex/mq02-collected.png,
codex/level3-board.png, codex/story-check.log,
codex/story-ending-card.png

**W4 Zone enemies: 8** (opus 8, codex 8).

Strength: Several types per band (coyotes, rattlers, rustlers; Tin Hand
cutthroats, gunhands, riders, bruisers; dust wyrms, cougars, scorpions;
claim jumpers, sappers, lode crawlers, tunnel wyrms, bats; tinplate
guards and marksmen), a rare for every common (Rustler Pistolero, Red
Wyrm, Rustler Foreman, Ghost Bat, an albino wyrmling) and named elites
as soft gates (Lariat Lou, Iron Voss). Both reviewers fought in every
band.

Weakness: Elites carry more health more than new moves, and the rare
wyrmling took several times a common's health on the same basic model.
Ranged humanoid packs reuse formations and kit, and band edges overlap
(a level-14 Lariat Lou in a 10 to 12 fight).

Evidence: opus/cap/p-58-gun-grid.jpg, opus/cap/d-04-wyrm-grid.jpg,
opus/cap/p-90-hollow-strip.jpg, opus/cap/d-20-underhalt-grid.jpg,
codex/needles-wyrmling.png, codex/band-4-6-result.json to
band-16-18-result.json

**W5 Special bosses: 7** (opus 7, codex 8).

Strength: The Silver Queen is a real set piece: a giant serpent hunting
the looping train, fought from the roofs through tunnels and over the
river, with Sato calling the dives, side swaps and a brake phase on the
trestle; both reviewers saw her die (with the room's bot helping). The
roster adds Lariat Lou among his riders, the Deacon in his bell tower,
Boiler Bess, Ma Hobb, Tinplate Crowe and Old Thunder.

Weakness: The Deacon, the first boss, stood in his tower above the nave
and took little from a shoot-and-roll bot in 100 s, the same wall the
room's own notes record. The Queen's long tunnel legs shut the fight off
for stretches, a tail-car first-person view loses her attack in rails
and glare, and up close she is a stack of pale boxes.

Evidence: opus/cap/p-80-queen-grid.jpg,
opus/cap/p-82-queen-end-strip.jpg, opus/cap/l-03-deacon-9.png,
codex/lariat-lou-live.webm, codex/queen-manual-opening.webm,
codex/queen-bot.log, codex/queen-retry-result.json,
codex/queen-kill.png, room:NEXT.md

**W6 Combat activities: 7** (opus 7, codex 7).

Strength: Timed happenings (Stranded Stage, Wanted Man), daily board
contracts ("TODAY: 6 Tin Hand in the Needles, $34"), the pop-up gallery,
the bottle line, waves in the Tin Hand Raid, quick-draw duels, hunts and
three dungeons, each a different shape that asks for different aim or
movement. A failed hunt changed the site and gave a reason to come back
stronger.

Weakness: Much of the main-route fighting is still thinning a pack to a
quota, and minor shooters can end a hunt before the featured foe becomes
the focus when an event overlaps a camp. The duel, raid and dungeons
were seen only in media or by teleport, and the board showed nothing new
until the contracts scrolled in.

Evidence: opus/cap/p-26-stage-strip.jpg, opus/cap/p-58-gun-grid.jpg,
opus/cap/p-69-board.png, codex/portrait-gallery-result.png,
codex/pruitt-fence.webm, codex/wanted-fight.webm,
codex/rustler-cover.webm, room:docs/media/clips/duel.mp4, raid.jpg

**W7 Non-combat activities: 8** (opus 7, codex 8).

Strength: A long list of play without a fight, each with a personal
best: Pruitt's fence (played, 21.6 s, "First run on the books"), Fitch's
gallery (played), Rim Run's five gates on the same rim you travel anyway
(played), the Longrope deck and the Coach Bridge crossed on foot, the
horse, the race, handcar, powder range, cage drop, ziplines, ore carts
and driving the train.

Weakness: Some starts need a particular route through yard props before
the action prompt comes up, and the small station posts say less than
the trails do. The handcar, race, carts and ziplines were seen only in
media.

Evidence: opus/cap/p-55-shoot.png, opus/cap/d-32-horse-grid.jpg,
opus/cap/m-features-p.jpg, codex/rim-run.webm, codex/rim-run-result.png,
codex/longrope-crossing.webm, codex/horse-live.webm,
codex/fence-post.png, room:docs/media/features/ore-cart-d.jpg

**W8 Exploring pays: 7** (opus 7, codex 7).

Strength: Twenty brass survey caps (both reviewers found some on the
way, each with a toast), 28 chests, a rim vista on the course, an
epitaph past the bridge, discoveries that add hitching posts, and a
records page that tracks finds. They reward taking the route through
their setting.

Weakness: The finds were not hinted in the world (walked over, named
only at their spot), so following an earlier clue to a small secret is
thin, and the plain gives little reason to leave the road. A chest by
the western coyotes gave nothing on the first try during the scrap.

Evidence: opus/w9-log.txt (97.9 s, 531.6 s), opus/cap/d-42-records.png,
codex/w9-game-clock.json, codex/portrait-coyote-west.png,
codex/rim-run-result.png, codex/coach-bridge.webm,
room:docs/media/features/chest-d.jpg

**W9 Density and flow: 7** (opus 7, codex 6).

Strength: Both timed by the game clock. Opus: a notice about every 30 s,
an interaction every 60 to 90 s, four set pieces in 12 minutes. Codex:
29 notices (31 s each, median 25 s), 21 interactions (43 s each) and 3
set pieces in 15 adjusted minutes. All three targets are met, and it
ebbs (walks, talk, gun lessons) and flows (fights, timers, rim views).

Weakness: The averages hide dry stretches and clusters: walks of 50 to
70 s on open plain (Opus) and 163 s with no new notice at the end of
Codex's sample, while two set pieces landed 151 s apart. HUD noise
(pelts, counters) is far denser than the real notices.

Evidence: W9 tables below, opus/w9-log.txt, codex/w9-timings.md,
codex/w9-game-clock.json

**W10 Built well: 6** (opus 6, codex 7).

Strength: Roads, telegraph lines and pennants lead to places, and the
waypoint and tracker always point true. Both long bridges went where the
skyline promised, the Longrope deck was crossed end to end without a
fall, and the Lazy K hitching post took a fresh character home.

Weakness: Straight lines snag on porches, tent walls and fences: a
gallop stopped dead at a fence by the Longrope, the bottle post needed a
jump over the yard fence, and the direct line to the butte at the east
ranch hit a sudden bank with no guidance back. Dust wyrms surface from
under Perdition's shacks, and the room's own note says a blind roll off
the mission forecourt drops about 34 m. Some snags are the reviewers'
straight-line steering.

Evidence: opus/cap/p-22-tostage.png, opus/cap/p-77.png,
opus/cap/d-32-horse-grid.jpg, opus/cap/d-04-wyrm-grid.jpg,
codex/longrope-crossing.webm, codex/coach-bridge.webm,
codex/travel-arrival.png, codex/fence-post.png, codex/lazy-k-anvil.png,
room:NEXT.md

**W11 Happenings: 8** (opus 8, codex 7).

Strength: Both reviewers saw all three parts in play: a timer (Stranded
Stage 1:51, Wanted Man 2:25), a fail branch (Stranded Stage "out of
time" when it expired or was left; Wanted Man failed on a death) and a
signal from afar (a light pillar over the Pistolero). They turned up on
their own, one during a conversation, and the media adds a raid, a
stampede, a silver strike, mail sacks and wyrm sign.

Weakness: The happening card sits in the middle of the screen over the
fight and is easier to spot than the way to the encounter. One hunt drew
in an ordinary camp, and the event's target got lost among names, the
tracker and nearby gunfire.

Evidence: opus/cap/p-20-coyote2.png, opus/cap/p-26-stage-strip.jpg,
opus/cap/p-61-pistolero.png, opus/w9-log.txt (155.8, 275.8, 628.1 s),
codex/wanted-prompt.png, codex/wanted-fight.webm, codex/wanted-map.png,
codex/longrope-foot.png

**W12 Pillars and signature: 8** (opus 8, codex 8).

Strength: The brief's pillars are real and played: the train that never
stops, the Queen fight on its roofs, mines inside the mesa, canyon
height, horses, quick-draw duels and a sunset that never ends. Both
named the same signature: firing at the huge silver serpent as the train
runs along the walls, then seeing her rise beside a stopped trestle. The
voice ("Gone to Boot Hill: the mesa keeps what it takes") is consistent
and charming.

Weakness: The train and the duel come late, after an opening of errands
and pack kills; a first-hour player sees the train only from a distance.
The dark, inactive tunnel stretches of the fight carry less of the
signature.

Evidence: opus/cap/p-80-queen-grid.jpg, opus/cap/d-04-wyrm-grid.jpg,
codex/portrait-main-street.png, codex/longrope-crossing.webm,
codex/queen-manual-opening.webm, codex/queen-assisted-phases.webm,
codex/queen-kill.png, room:docs/media/clips/train-ride.jpg

### M: Good and fun MMO

**M1 Feels alive: 6** (opus 6, codex 7).

Strength: Townsfolk cross Main Street and go in and out of doors, named
drifters ride the roads and cross the Coach Bridge, the sheriff moves
about, and the Talk log fills with overheard lines ("Mags is pouring
early") and answers a "News?" request. Creatures bark ("yip yip",
"*BONG*") and happenings fire without the player.

Weakness: No other adventurers fight beside you, and the plain between
places is empty of life. The chatter is authored local activity with
little sign of goals of its own: a townsman and a townswoman gave the
same saloon line, and quest givers reuse one summons.

Evidence: opus/cap/p-15-menus-strip.jpg (Talk),
opus/cap/p-26-stage-strip.jpg, opus/cap/p-02-title.png,
codex/portrait-main-street.png, codex/coach-bridge.webm,
codex/portrait-chat.png, codex/chat-reply.png

**M2 Levels and bands: 7** (opus 7, codex 7).

Strength: Levels came from kills and hand-ins, 1 to 4 in the first 11 to
15 minutes for both; plates show each foe's level with con colours, the
minimap and map show yellow "!" givers and "?" turn-ins, the journal
lists side jobs by level, and the bands read in combat.

Weakness: Big level steps also came from hand-ins and a daily payout,
not a kills-only ladder, and after chapter two the HUD named a level
gate without pointing at the payable board daily. No grey "!" for a
too-high job was seen.

Evidence: opus/w9-log.txt (265.5, 606, 659 s), opus/cap/p-73-dead.png,
opus/cap/p-68-journal-avail.png, codex/w9-game-clock.json,
codex/lazy-k-quest-offer.png, codex/level3-board.png, codex/w9-end.png,
codex/band-7-9-result.json

**M3 A hub: 8** (opus 8, codex 8).

Strength: Brasscap is one walkable street with a sheriff, a gunsmith, a
mercantile, a doctor, a saloon, a livery, a hitching post with fast
travel and a wanted board, all named on the map. From the town itself
you can tell where to buy, whom to see for story work and where to
collect the daily.

Weakness: The board opens with "Nothing new on the board" before the
day's contracts scroll in, and at level two it delivered the daily
through dialogue, so it looks empty until the player presses through.

Evidence: opus/cap/p-74-travel.png, opus/cap/p-69-board.png,
opus/cap/p-40-shop-strip.jpg, codex/portrait-main-street.png,
codex/sheriff-talk.png, codex/portrait-shop.png,
codex/bounty-board-posters.png, codex/level3-board-offer.png,
room:docs/media/zone/livery-d.jpg

**M4 Systems: 8** (opus 8, codex 8).

Strength: Every system worked first time for both: accept (Fitch's offer
card), track (the objective changed), turn in with a reward card and a
reward choice, talk (a "News?" reply), buy (a knife, auto-equipped; a
tonic for $8) and sell (a coyote pelt for $3), with bags and wallet
changing correctly.

Weakness: On portrait the shop's item sheet needs its own dismiss tap, a
tap right after selecting runs ahead of the slide and is swallowed, and
the sell quantity stepper did not take Opus's taps. Bought gear equips
with no prompt, and the board's dialogue adds clicks before a payable
daily.

Evidence: opus/cap/p-38-offer.png, opus/cap/p-34-questcomplete.png,
opus/cap/p-40-shop-strip.jpg, opus/cap/p-44-bought.png,
codex/fitch-offer.png, codex/mq02-collected.png, codex/chat-reply.png,
codex/shop-before-buy.png, codex/shop-after-buy.png,
codex/shop-after-sell.png, codex/shop-result.txt

**M5 Loot and economy: 6** (opus 6, codex 7).

Strength: Drops are themed vendor goods (coyote pelts, rattler skin, a
Marked Deck, wanted poster scraps), the first quest pays silver and
tonics that matter in later fights, and the gunsmith's and Quint's
level-gated stock gives affordable consumables and clear upgrades to
save for.

Weakness: Loot is mostly sell fodder, and early rewards lean on
consumables and the first free gun. The room's own NEXT.md says
late-game money has little to buy (shops stock gear only to level 17),
so the currency's sink runs dry.

Evidence: opus/cap/p-40-shop-strip.jpg, opus/cap/d-45-panels2-grid.jpg
(bags), codex/portrait-bags.png, codex/shop-after-sell.png,
codex/portrait-shop.png, codex/mq01-reward.png, room:NEXT.md,
room:src/game/data/shops.ts

**M6 Core loop: 7** (opus 7, codex 8).

Strength: Fight, reward, buy, go harder worked in one session for both:
a knife hunt to a payout and a borrowed gun, the gun on a fence before
facing shooters, then level 4 and two or three chapters by the end of
the sample, ending on a hand-in with a weapon choice or the daily that
paid the last step to level 4.

Weakness: The first upgrades are cheap and fast, so "stronger" is felt
more in numbers than in play. The second hunt took two trips with rough
fights and much return travel, and the chapter-two hand-in briefly looks
like a dead end if the daily credit is missed.

Evidence: opus/w9-log.txt, opus/cap/p-66-mq03.png,
codex/mq01-reward.png, codex/fitch-offer.png, codex/pruitt-fence.webm,
codex/rustler-cover.webm, codex/mq02-collected.png, codex/w9-end.png

**M7 Combat fun and fair: 6** (opus 6, codex 6).

Strength: Telegraphs (a ring, "GET CLEAR" with a red vignette),
off-screen threat arrows, a dodge roll with i-frames, a coach line when
you stand in fire, and an attack-slot system: Codex's trace logged at
most two active attack slots with 12 foes roused. Holding a safer angle
and switching aim, reload and movement cleared the rustlers.

Weakness: The lens often puts the foe behind the hero or a wall in the
way, and tells compete with red arrows, names and camera auto-turn.
Three to four foes hit at once at the Stranded Stage, the Wanted Man
barely became the subject with a camp active, and burrowed wyrms killed
a geared level-8 drifter in 12 s from under a building with no fair
read.

Evidence: opus/cap/p-26-stage-strip.jpg, opus/cap/d-04-wyrm-grid.jpg,
opus/cap/p-90-hollow-strip.jpg, codex/w9-game-clock.json,
codex/first-coyote-fight.webm, codex/wanted-fight.webm,
codex/rustler-cover.webm, codex/landscape-tin-hand.webm

**M8 Movement and mounts: 7** (opus 7, codex 7).

Strength: Run 5.4 m/s, sprint 7.9 and a 6 m roll feel quick, and the
gate course and fence jump use the same moves as everyday travel. The
horse comes when called, mounts cleanly, gallops at 13 m/s and lets you
fire in first person from the saddle; the zone adds a train, handcar,
carts, cage lifts and ziplines.

Weakness: A new save has no horse. Walls and fences stop you dead
instead of sliding you along, a gallop stalls on a fence line, short
routes by the ranch rock stop abruptly, and the mare carries momentum
further than expected after input stops.

Evidence: opus/cap/d-32-horse-grid.jpg, opus/cap/m-features-p.jpg,
codex/rim-run.webm, codex/fence-approach.png, codex/fence-post.png,
codex/lazy-k-anvil.png, codex/horse-live.webm,
codex/portrait-mounted-fight.png

**M9 Camera controls: 7** (opus 7, codex 8).

Strength: The camera rule (third person, first person while the bow is drawn) is met: a drawn gun goes to first person, melee and
holster go back to third, and on desktop the right click is a toggle
(Codex logged it staying aimed after release and dropping on the next
click).

Weakness: The first-person revolvers splay off the aim mark and the
touch buttons sit over the guns, and the swap is a cut, not the smooth
move the row asks for. On a phone the view turns fast toward melee
targets, so the heading has to be found again, and mounted first person
fills more of the foreground with gun and riding motion.

Evidence: opus/cap/p-52-fp.png, opus/cap/p-58-gun-grid.jpg,
opus/cap/d-10-sorrow-grid.jpg, codex/desktop-right-click-on.json,
codex/desktop-right-click-off.json, codex/desktop-gun-drawn.png,
codex/desktop-ads.png, codex/portrait-mounted-fight.png

**M10 Audio (coverage only): 7** (opus 7, codex 7).

Strength: A composed generative score with states for explore, town,
combat, boss, duel, mine and victory; about 100 one-shots (each gun,
reload, impact type, foot surface, hoofbeats, creature, train, pickups,
UI); five ambience beds (canyon, wind, cave, town and more) and 13
loops. The trailer carries game audio.

Weakness: Coverage only: the sound itself is `?` until Jake listens, and
the room's own note says nobody has heard a whole session. Surface
subregions largely share the exploration score, and synthesized
instruments may sound thin.

Evidence: room:src/audio/types.ts, room:src/audio/music.ts,
room:src/audio/ambience.ts, room:src/game/audiobridge.ts,
room:docs/media/trailer/brasscap-30s.mp4, room:NEXT.md

**M11 World systems and return: 6** (opus 6, codex 6).

Strength: Reasons to return: daily board contracts (one paid in play),
personal bests on eleven contests (one set in play), twenty caps and 28
chests, trophies, dungeon rules on a daily rotation, named encounters,
and Old Thunder as a level-20 boss after the credits.

Weakness: There is no day and night (by design, one long sunset), and
the dust storm is the only weather. The cross-day rotation and late
rematches come from the room's rules, not from play.

Evidence: opus/cap/d-42-records.png, opus/cap/p-69-board.png,
codex/level3-board-offer.png, codex/rim-run-result.png,
codex/w9-game-clock.json, room:src/game/rpg/daily-logic.ts,
room:docs/media/clips/dust-storm.mp4

**M12 Verdict: 7** (opus 7, codex 8).

Strength: Both would play another zone like this: the ridge travel and
the final train fight feel made for this place, the town gives the
travel and fighting a reason, and the Queen fell over the trestle with
Opus's drifter on 47 HP.

Weakness: The camera, the snags and long runs of shooters with hidden
tells wear on you, the early route repeats one small kind of fight, and
the Deacon wall in the middle of the main quest is where a real player
would stall. The Queen's best moments come between waits for the route
and a clear shot.

Evidence: opus/cap/p-82-queen-end-strip.jpg, opus/cap/l-03-deacon-9.png,
codex/w9-timings.md, codex/rim-run.webm,
codex/queen-manual-opening.webm, codex/queen-trestle-retry.webm

### A: Well animated, well detailed

**A1 Main character model: 7** (opus 6, codex 7).

Strength: A faceted drifter with a readable profile: a long split
duster, broad hat, scarf, a bandolier of dynamite, gun belt and paired
holsters. Gear shows (a bowler and canvas duster with better gear; a
higher-tier rider looks different), and weapon changes show in the
hands.

Weakness: Face and hands simplify sharply close up (the hands are
blocks), and the face is rarely seen. In first person the arms are flat
slabs and the revolver wrists and barrels are big wedges at the bottom
of the screen, so grip and aim read poorly.

Evidence: opus/cap/p-03.png, opus/cap/d-01-perdition.png,
opus/cap/p-52-fp.png, codex/portrait-main-street.png,
codex/fence-range.png, codex/desktop-gun-drawn.png,
codex/portrait-horse-mounted.png, room:docs/media/hud/character-d.jpg

**A2 Main character motion: 6** (opus 6, codex 6).

Strength: A gait with a lean into the run, readable starts and stops, a
roll and a jump that change the body's shape, a "Climb up" ledge prompt
and ladders; the fence jump, the suspended bridge and the mounted
hand-off exercised them on uneven ground.

Weakness: Feet slip or hang for a beat on fast turns, interrupted swings
and landings, and weak phone-tier ground contact makes the slide plain;
feet were not seen settling on slopes. The drifter stands inside NPCs at
talk range (Hester) and stops hard at walls.

Evidence: opus/cap/p-50.png, opus/cap/p-77.png,
opus/cap/p-18-fight-grid.jpg, codex/first-coyote-fight.webm,
codex/rim-run.webm, codex/longrope-crossing.webm, codex/horse-live.webm,
codex/fence-post.png

**A3 Combat animations: 7** (opus 6, codex 7).

Strength: Knife swings lunge to close distance, impacts hold a short
beat (the code calls hit-stop from combat, mobs, the lariat, duels and
the Queen), guns recoil, and reload timing differs from a slash. Hit
flashes, damage numbers and falls are easy to follow in the coyote and
Tin Hand fights.

Weakness: Repeated light attacks reuse a narrow set of moves, there is
little knockback, and bright feedback carries more of the impact than
the bodies do. Deaths fold to the ground without much of a beat, and in
a group the drifter can lunge past a target and show the camera his
back.

Evidence: opus/cap/p-18-fight-grid.jpg, opus/cap/p-26-stage-strip.jpg,
opus/cap/d-10-sorrow-grid.jpg, codex/first-coyote-fight.webm,
codex/landscape-tin-hand.webm, codex/pruitt-fence.webm,
room:docs/media/clips/maul-quake.mp4, room:src/game/combat.ts (hitstop)

**A4 Enemy models: 7** (opus 7, codex 7).

Strength: On theme and distinct by silhouette: coyotes, rustlers in
bandanas, the Tin Hand in hammered tin, tinplate guards in bucket helms,
a spiked Red Wyrm, curled wyrms, spiny lode crawlers, cougars, horses
under riders and the Queen; a gunhand and a knife carrier read apart
once near.

Weakness: The faceting is coarse up close (the Queen's pale boxes, the
wyrm's ring segments), and cave bats are dark shards on dark. Human
factions share proportions and costume forms, and rares often recolour
the same body, so the coyote and wyrm lines are less varied than their
names promise.

Evidence: opus/cap/d-20-underhalt-grid.jpg, opus/cap/d-04-wyrm-grid.jpg,
opus/cap/p-90-hollow-strip.jpg, opus/cap/p-81-queen-10.png,
codex/portrait-coyote-west.png, codex/needles-wyrmling.png,
codex/landscape-tin-hand.png, room:docs/media/combat/deep-wyrms-d.jpg,
boss-silver-queen-d.jpg

**A5 Enemy animations: 7** (opus 6, codex 7).

Strength: Coyotes back off and leap, cutthroats raise their weapon
before stepping in, gunmen raise and fire, riders gallop, wyrms burrow
and erupt, and telegraphs ring the blow. Hits stagger or flash the body,
and deaths have their own poses.

Weakness: Idles and some hit reactions are stiff, and fast strafes and
short-range reactions look abrupt. The Deacon in his tower does little
but stand and shoot, and small foes and off-screen shots lean on the HUD
for their tell.

Evidence: opus/cap/d-04-wyrm-grid.jpg, opus/cap/d-10-sorrow-grid.jpg,
opus/cap/l-03-deacon-9.png, codex/first-coyote-fight.webm,
codex/perdition-fight.webm, codex/landscape-tin-hand.webm,
room:docs/media/clips/fight-desktop.mp4

**A6 NPC models: 7** (opus 7, codex 7).

Strength: The close-ups hold up: Larkin's face, eyes and brows, star,
vest buttons and buckle; Fitch's apron and Kessler's hat and porch
posture name their roles before the plate does, and each named NPC has a
role tag and a look of their own.

Weakness: Hands are blocky claws in the close-ups, and front-lit faces
and clothes show broad flat planes. Many townsfolk share body
proportions, faces and garment shapes.

Evidence: opus/cap/p-12-talk.png, opus/cap/p-34-questcomplete.png,
opus/cap/p-48-hester.png, codex/sheriff-talk.png,
codex/fitch-dialogue.png, codex/lazy-k-kessler.png,
codex/mq02-collected.png, room:docs/media/zone/store-d.jpg

**A7 NPC animations: 6** (opus 6, codex 6).

Strength: Townsfolk walk, chat in poses and move about town on routines;
Larkin and Fitch get readable turns and hand gestures once the talk
camera pulls in, with typewriter dialogue tied to the close-up.

Weakness: Speech reuses a few hand and head moves with little face
articulation, and two townsfolk giving the same saloon line showed the
routine's repetition. The talk camera failed on Fitch at normal range
(an empty street; the room's notes name only Wen as failing, so this is
a new case), and Larkin walked off between visits so the waypoint chased
her.

Evidence: opus/cap/p-37-fitch-talk.png, opus/cap/p-31-return.png,
codex/sheriff-talk.png, codex/fitch-dialogue.png,
codex/portrait-chat.png, codex/coach-bridge.webm, room:NEXT.md (talk
camera)

**A8 Mounts and creatures: 6** (opus 6, codex 7).

Strength: The horse has a distinct silhouette, a mane, saddlebags and
reins, a convincing vault into the saddle and a readable gallop; coyotes
trot and lunge, vultures circle, and the big wyrm's rise reads in
motion.

Weakness: The creatures are chunkier than the people, and the Queen up
close is a column of flat pale boxes with crystal spikes (checked in the
capture). The horse's feet look light on rough ground, and its slow
turns blend abruptly into faster motion.

Evidence: opus/cap/d-32-horse-grid.jpg, opus/cap/p-18-fight-grid.jpg,
opus/cap/p-81-queen-10.png, codex/horse-live.webm,
codex/portrait-mounted-fight.png, codex/perdition-fight.webm,
room:docs/media/clips/horse-gallop.mp4

### U: UI and HUD

**U1 Title screen: 8** (opus 7, codex 8).

Strength: The title is the live town under a gold Leone sky, a slow push
down Main Street with "A long way from Fort Mercy", one big New Game
(Continue when there is a save) at thumb height and a second tap to
confirm overwriting a save; it goes straight into the ride-in with no
settings detour.

Weakness: The New Game button shows the browser's blue focus ring, and
the loading frame, title and ride-in all reuse the same stretch of Main
Street, so there is no reveal and the first transitions show little of
the zone's range.

Evidence: opus/cap/p-02-title.png, opus/cap/p-05-title.png,
opus/cap/p-06-newgame.png, codex/portrait-title.png,
codex/title-and-ride.webm, codex/arrival-board.jpg

**U2 Loading screen: 6** (opus 6, codex 7).

Strength: A painted, composed frame of the town with a thin progress bar
and themed stage words ("Laying track", "Lighting the lamps") that make
the wait part of the title treatment.

Weakness: It is not detailed: a still with no map, lore, tips or the
zone's people, and the same image the title then shows. Served from a
bare archive without the bake, the loader stalls with a parse error on
top of it (a launch issue, not a player one).

Evidence: opus/cap/p-04-loading.png, codex/loading.png,
codex/portrait-launch.webm, codex/archive-no-bake.png,
codex/archive-no-bake-console.txt

**U3 HUD minimal: 5** (opus 5, codex 6).

Strength: HP shows only in combat (gone in town, back in a fight), the
plate and hotbar quiet down after a fight, the tracker shrinks to a
short objective on the road, there is one minimap, and chat is an icon
with a badge.

Weakness: In a fight the middle of the portrait screen holds a happening
card, a toast, enemy plates, damage numbers and threat arrows over the
tracker, and the gun stance shows 10 to 13 thumb buttons against a
budget of seven. The interact pill draws under the reload button, health
also shows while armed outside a fight, and the portrait arrival banner
crowded the tracker.

Evidence: opus/cap/p-20-coyote2.png, opus/cap/p-58-gun-grid.jpg,
opus/cap/p-81-queen-10.png, opus/cap/p-55-shoot.png,
codex/portrait-main-street.png, codex/arrival.png,
codex/longrope-foot.png, codex/portrait-gallery-ads.png,
codex/landscape-tin-hand.png

**U4 HUD on the phone: ?** (opus ?, codex ?).

Strength: Per the anchors, `?` for every lane. Measured in emulation:
portrait keeps the stick bottom left and a large primary bottom right
(Opus: about 170 of 874 px, near 19 %; Codex: 88x88 CSS px in portrait,
92x92 in landscape), jump, dodge and skills in an arc, the tonic in the
corner and five menu buttons under the minimap. Every measured button
was at least 44 px, and the gun-up layouts reflowed with no
button-on-button overlap. Landscape mirrors it with the minimap top left
and the menu along the top right.

Weakness: Gun-up adds reload, aim, swap, melee, lariat, dynamite and a
second fire control, for 10 to 13 buttons. The interaction pill sits
under reload in both views, the portrait reload and landscape aim
buttons reach into the central rectangle, and safe area and thumb feel
on a real phone are unmeasured.

Evidence: opus/cap/p-03.png, opus/cap/p-52-fp.png,
opus/cap/l-01-mission.png, codex/hud-portrait-fight.json,
codex/hud-landscape-fight.json, codex/hud-landscape-ground.json,
codex/portrait-mounted-fight.png, codex/landscape-mounted-fight.png,
room:docs/media/hud/aiming-l.jpg

**U5 HUD on desktop: 6** (opus 6, codex 7).

Strength: A tidy desktop action bar with key caps (LMB, Q, E, C, Spc, X,
H, T), a menu row with keys, a target strip, a minimap and a tracker;
exploring leaves the lower centre clear until you fight or draw.

Weakness: It is lighter than a GW2 or Black Desert HUD: no buffs and no
chat window, and the menus open as a small window with small type and
large empty panes. Small labels read weakly against bright ground at
1440x900, and the right-hand group loses its order when the tracker, map
labels and an encounter show at once.

Evidence: opus/cap/d-01-perdition.png, opus/cap/d-40-rider.png,
opus/cap/d-41-panels-grid.jpg, opus/cap/d-45-panels2-grid.jpg,
codex/desktop-gun-drawn.png, codex/desktop-ads.png,
codex/perdition-arrival.png, codex/lariat-lou-fight.png,
room:docs/media/hud/shop-d.jpg

**U6 Minimap: 7** (opus 7, codex 7).

Strength: A round parchment minimap with a facing cone, "!" and "?"
givers, posts, camps and the place name beneath; the river and caves
change its colour, it reads at a glance, and on the phone it doubles as
the map button.

Weakness: Pins get small and crowded in town, it does not show the
happening site, it gave little help telling the two coyote packs apart,
and it is hard to read where landmarks above and below ground share one
spot.

Evidence: opus/cap/p-73-dead.png, opus/cap/p-20-coyote2.png,
opus/cap/p-80-queen-grid.jpg, codex/portrait-main-street.png,
codex/coyote-sighting.png, codex/longrope-foot.png,
codex/portrait-map.png, room:docs/media/hud/train-d.jpg

**U7 Zone map (cap 8): 7** (opus 7, codex 7).

Strength: A parchment zone map with contour shading, unexplored "?"
marks, pins, a dotted route to the tracked step, zoom and centre, a full
legend ("your business", "the country", "your marks") and hitching-post
pins that Codex used to travel. A single-zone room, so capped at 8.

Weakness: In portrait the map leaves an empty dark band above it and can
clip objective text at its edge, and on desktop it is a small window.
Many unknown pins share one "?", and the routes into the underground
layers are hard to tell from the surface.

Evidence: opus/cap/p-74-travel.png, opus/cap/d-44-map.png,
codex/portrait-map.png, codex/travel-map-zoomed.png,
codex/travel-brasscap-selected.png, codex/travel-confirm.png,
codex/travel-arrival.png, room:docs/media/hud/map-d.jpg

**U8 Character and inventory: 7** (opus 7, codex 8).

Strength: Rider and Saddlebags have slots by body and weapon, item cards
with flavour text and green stat deltas against what you wear, a sort
button, a compare layout in the vendor and a records page that is a
pleasure to read; pelt and tonic changes trace back to bag counts.

Weakness: The paper doll is a flat silhouette, not the drifter, beside a
large empty detail pane on desktop (checked in the capture). Many item
icons are generic discs or one stamp-like tile, and on portrait the
detail sheet needs its own dismiss and hides the list you compare
against.

Evidence: opus/cap/p-15-menus-strip.jpg, opus/cap/p-40-shop-strip.jpg,
opus/cap/d-40-rider.png, opus/cap/d-45-panels2-grid.jpg,
codex/portrait-rider.png, codex/portrait-bags.png,
codex/shop-before-buy.png, codex/shop-after-sell.png,
room:docs/media/hud/character-d.jpg

**U9 Quest HUD and log: 7** (opus 7, codex 7).

Strength: The tracker always named the next step with a live count and
the world waypoint matched it, switching from hunt to return; the
journal splits Active, Available and Done with main and side marked, and
offers show their steps and reward before you commit.

Weakness: Two counters for one kill (0/6 against 1/8), the first hunt
marker sits between separate packs, and the level gate after a chapter
does not link to the payable board daily. In fights the small objective
text competes with a big toast slot, the event card and target plates.

Evidence: opus/cap/p-18-fight-grid.jpg, opus/cap/p-68-journal-avail.png,
opus/cap/p-38-offer.png, codex/portrait-journal.png,
codex/fitch-offer.png, codex/coyote-sighting.png,
codex/telegraph-quest-ready.png, codex/lazy-k-quest-offer.png,
codex/level3-board.png

**U10 Chat and shop UI: 7** (opus 7, codex 7).

Strength: Chat is an icon with a "1 for you" badge; Talk has quick
replies (Howdy, News?, Where to?, Tip hat) and a separate loot ledger;
the shop is two tabs, one tap to an item card with compare, price and
quantity, and a big buy button.

Weakness: The sell quantity stepper did not answer taps, the portrait
detail sheet hides the list and can eat a tap during its slide, and the
room's notes record the phone's shop button reading "Not enough money"
after a buy. Talk has authored replies only, with no fuller channel
controls.

Evidence: opus/cap/p-15-menus-strip.jpg, opus/cap/p-40-shop-strip.jpg,
opus/cap/p-43-sell-qty.png, codex/portrait-chat.png,
codex/chat-reply.png, codex/shop-before-buy.png,
codex/shop-sell-confirm.png, codex/shop-after-sell.png, room:NEXT.md

**U11 Hints once, no dev chrome: 7** (opus 7, codex 7).

Strength: Coach hints appear once, when they matter ("Under fire, keep
moving", "Hurt: H drinks a tonic", and movement, gun and map hints), and
neither reviewer found dev chrome in the title or the play flow.

Weakness: Hint words follow the last input device, so a touch screen can
read "H" or "Click" (Opus's phone fight; the Fitch dialogue's "click to
continue"). A fight hint can linger in the lower strip beside key
controls, travel copy assumes a horse before one is owned, the board
says nothing new while it can pay a daily, and the console repeats a
"solid crowds" warning many times.

Evidence: opus/cap/p-18-fight-grid.jpg, opus/cap/p-58-gun-grid.jpg,
opus/cap/p-37-fitch-talk.png, codex/first-coyote-fight.webm,
codex/portrait-gallery.png, codex/travel-confirm.png,
codex/level3-board.png, codex/title-and-ride.webm

### P: Polished, no slop

**P1 No placeholder: 7** (opus 6, codex 8).

Strength: No grid floors, stencils or grey stand-ins anywhere either
reviewer went; road signs, rail ties, mine supports and every player
panel read as finished and meant.

Weakness: Some plain blocks remain: a tent side as a bare beige slab,
the mission's stacked-block ruins, box rocks, far box mesas, a few
repeated plant and rock islands, a flat glowing yellow cube marking the
fence contest, and very flat tin gallery targets close up.

Evidence: opus/cap/p-22-tostage.png, opus/cap/l-01-mission.png,
opus/cap/p-52-fp.png, codex/coach-bridge-head.png,
codex/portrait-gallery.png, codex/portrait-rider.png,
room:docs/media/golden/high-rim-d.jpg, west-portal-d.jpg

**P2 No slop: 6** (opus 5, codex 7).

Strength: One style throughout: wood, tin, dust and light carry through
houses, transport, kit and panels, and the fiction never drifts.

Weakness: Things that don't sit right add up: the stencil rock pattern,
harsh flat planes where the far land simplifies, the Fitch close-up of
nothing, a prompt under a button, the drifter standing in Hester,
splayed first-person guns with coarse wrists, two counters for one kill
and over-bright talk cards.

Evidence: opus/cap/p-37-fitch-talk.png, opus/cap/p-50.png,
opus/cap/p-55-shoot.png, opus/cap/p-73-dead.png,
codex/arrival-board.jpg, codex/fence-range.png,
codex/mq02-collected.png, room:docs/media/golden/town-from-above-d.jpg,
needles-d.jpg

**P3 Every seen m2, 360 orbit: 6** (opus 5, codex 7).

Strength: The set places (Main Street, the Hollow, Underhalt, the Pruitt
homestead) hold up, Codex's four-way turn at the Lazy K holds in every
direction, and the live Longrope crossing kept cliffs, cable and the far
ranch in view.

Weakness: Turn to a less composed bearing and the plain is empty, ground
cover is sparse and the far mesas are flat box cards; the lens inside
porches and tents shows the backs of things, and near obstructions read
plainer than the framed shots.

Evidence: opus/cap/p-77.png, codex/longrope-crossing.webm,
codex/coach-bridge.webm, codex/lazy-k-orbit.jpg, codex/lazy-k-anvil.png,
room:docs/media/golden/high-rim-d.jpg, town-from-above-d.jpg,
lazy-k-d.jpg

**P4 Physics: 5** (opus 5, codex 6).

Strength: The drifter, horse and train hold together: a moving car roof
keeps you on it through the Queen fight, the bridge decks hold, the yard
fence blocks and can be jumped, and mounting hands over cleanly.

Weakness: The camera passes through tents, porches and shack walls, the
drifter snags on porch edges, and wyrms surface inside Perdition's
buildings. The Queen bot fell off the train twice (it re-seats itself,
so the game's part is unclear), and a bad `?at` debug point under the
Pump House fell forever to y -650 (debug only).

Evidence: opus/cap/p-22-tostage.png, opus/cap/p-77.png,
opus/cap/d-04-wyrm-grid.jpg, opus queen log ("falls 2"),
codex/fence-post.png, codex/longrope-crossing.webm,
codex/horse-live.webm, codex/queen-manual-opening.webm,
codex/pump-house-debug-spawn-fall.json, codex/perdition-fight.png

**P5 Stability: 7** (opus 7, codex 7).

Strength: No page errors in Opus's sessions and no soft lock; deaths
woke cleanly at a hitching post with quest and bag state kept, a ride
home from the ranch kept state, and a 6-minute boss fight on a moving
train ran without a hitch.

Weakness: The Perdition "solid crowds" warning floods the console, and a
dialogue stayed open while the camera spun when steered during it.
Codex's assisted campaign stopped at Rosa's reward and before Wen's
chapter and went on only after reloading the save, and bare Vite stalls
on the loader until the world is baked.

Evidence: opus agent-browser errors (empty), opus/cap/p-73-dead.png,
opus/cap/d-04-wyrm-grid.jpg, codex/archive-no-bake.png, codex/wake.png,
codex/w9-end.png, codex/travel-arrival.png,
codex/final-browser-console.txt, codex/story-mq07-stall-state.json,
codex/story-mq11-stall-state.json, codex/story-check.log

**P6 Frame rate at phone size: ?** (opus ?, codex ?).

Strength: Headless, not a phone. Opus measured 59.9 fps at 402x874 DPR 2
under a box load of 15 to 19, with no hitches in the Queen fight.
Codex's phone renderer gave 60.1 fps, 235 draws, 316,603 triangles and
about 1.01 GB JS heap on a ranch portrait sample, and 60.2 fps, 193
draws, 460,819 triangles and about 570 MB in landscape combat. The
room's budget check puts the phone tier at 296 to 299 draws in its worst
views.

Weakness: A shared host and short samples over part of the zone;
sustained worst-view fps, heat and hitches on a real phone are
unmeasured, so `?`.

Evidence: codex/perf-portrait.json, codex/perf-landscape.json, opus
review notes (fps)

**P7 Sanity check of done: 7** (opus 6, codex 7).

Strength: All three parts seen, partly assisted. Death and restart
worked for both (the Boot Hill banner, a wake at the post, full health).
Codex's fresh run did chapters 1 and 2 by hand, then the room's story
checker took that real level-4 save to level 20, the Silver Queen
hand-in and all three shots of the closing roll ("Brasscap Mesa", "Thank
you for riding"); both saw the Queen die in a live fight ("The Silver
Queen Falls").

Weakness: No unassisted run reached the boss: the checker teleports and
scripts damage, XP and quest events and needed two save reloads (Rosa,
Wen), and both Queen fights used the room's `queen` flag and bot. The
Deacon, mid-campaign, was not beaten by Opus's shoot-and-roll bot.

Evidence: opus/cap/p-73-dead.png, opus/cap/p-82-queen-end-strip.jpg,
codex/death.png, codex/wake.png, codex/queen-kill.png,
codex/story-check.log, codex/story-final-state.json,
codex/story-ending-card.png, codex/story-final-chapter.webm,
room:src/game/queen.ts, room:NEXT.md

## W9 timings

Both by the game clock, tool pauses left out. Opus's first session
(its own stalls at 690 to 712 s and 770 to 880 s removed):

| t (s) | What                                           | Kind        |
|------:|------------------------------------------------|-------------|
|     0 | Ride-in, "Brasscap Mesa", quest accepted       | notice      |
|    20 | Brasscap "Safe", North Trailhead found         | notice      |
|    69 | Sheriff's Office and Bounty Board found        | notice      |
|    80 | Larkin close-up talk                           | interaction |
|    98 | Brass Survey Cap 1/20                          | notice      |
|   117 | First coyote fight                             | interaction |
|   156 | Stranded Stage happening, 1:51 timer           | set piece   |
|   206 | Rattlers in the wash                           | notice      |
|   256 | Rustler camp fight                             | interaction |
|   276 | Stranded Stage: out of time (fail)             | notice      |
|   305 | Saloon and Brasscap found                      | notice      |
|   366 | mq01 handed in, reward card                    | interaction |
|   375 | Gunsmith, store, doctor found                  | notice      |
|   388 | Fitch, shop, mq02 accepted                     | interaction |
|   410 | Shooting Gallery found                         | notice      |
|   422 | Pruitt Homestead, Telegraph Hill               | notice      |
|   461 | Guns drawn: first person                       | notice      |
|   494 | Pruitt's fence contest, personal best          | set piece   |
|   529 | Wanted Man happening, light pillar             | set piece   |
|   532 | Brass Survey Cap 2/20                          | notice      |
|   606 | Level 3 in a gunfight                          | interaction |
|   628 | Wanted Man done                                | notice      |
|   659 | mq02 handed in, level 4, mq03 offered          | interaction |
|   690 | Bounty board, "TODAY" contracts                | interaction |
|   736 | The Needles, the Longrope over the drop        | set piece   |
|   760 | Wyrmlings, Tin Hand: death, Boot Hill          | interaction |

Codex's sample (900.1 s adjusted from 953.5 s raw; repeated HUD
lines and kills inside a counted fight left out):

| Beat        | Count | Per beat | Median gap | Longest gap |
|-------------|------:|---------:|-----------:|------------:|
| Notice      |    29 |     31 s |       25 s |        2:43 |
| Interaction |    21 |     43 s |       37 s |        1:49 |
| Set piece   |     3 |     5:00 |       3:10 |        5:39 |

Codex's set pieces: Wanted Man at 5:38, the Longrope at 9:27, the
Coach Bridge and Boot Hill reveal at 11:58. Both runs meet all three
targets (a notice per 20 to 40 s, an interaction per 1 to 2 min, a set
piece per 5 to 15 min); the dry spells were 50 to 70 s walks (Opus)
and one 163 s stretch at the end (Codex).

## Top five strengths

1. **The Silver Queen on the train.** A real set piece: a serpent
   hunting the looping train through tunnels and over the river, with
   called dives, side swaps and a brake phase on the trestle. Both
   reviewers saw her die; Opus won with the drifter on 47 HP.
2. **The canyon is a route you play.** The Longrope deck, the Coach
   Bridge, Rim Run's gates on the rim and Pruitt's fence each ask for a
   different skill (aim, target switching, clean movement), and each keeps
   a personal best.
3. **Happenings with a clock, a fail branch and a signal.** Stranded
   Stage failed on time, Wanted Man paid out or failed on a death, each
   with a card, a timer and a light pillar, and they turned up on their own
   in the first ten minutes.
4. **A full MMO system set that works first time.** Larkin, Fitch,
   Pruitt and Quint each have a job; offer cards, reward choices, a shop
   with compare, the journal, a legend map, records and dailies form one
   working chain in one brass-and-leather skin.
5. **Worlds that read at a glance in one style.** The sunset town, the
   red canyon and river, Perdition, the lantern Hollow and the crystal
   Mother Lode change shape, colour and light, backed by five bands of foes
   with a rare for every common.

## Top ten gaps (ranked by what fixing them adds to W and M)

1. **The lens.** It sits inside tents, porches and shack walls and puts
   the foe behind the hero or a wall; it taxes every fight and every turn
   (M7, G4, P4, P3).
2. **Fights with no fair read.** Burrowed wyrms killed a geared level-8
   drifter in 12 s from under a building, three to four foes hit at once at
   the Stranded Stage, and the Wanted Man got lost in a neighbouring camp
   (M7, W6, W11).
3. **The Deacon wall.** The first boss stood out of reach in his tower
   and took little from a shoot-and-roll player in 100 s; a real player
   stalls here mid-campaign (W5, M7, M12).
4. **Snags.** Walls, fences, the Pruitt yard and the ranch bank stop the
   drifter and the horse dead; a slide-along and clearer paths would make
   travel clean (W10, M8).
5. **The opening's direction and the level-4 gate.** The hunt marker
   sits between packs, two counters count one kill, and the gate after
   chapter two does not point at the payable daily behind "Nothing new on
   the board" (W1, W3, M2, M3, M6, U9).
6. **The phone fight HUD.** 10 to 13 thumb buttons with guns out, cards
   and toasts in the middle, a prompt under reload, and first-person guns
   splayed under the buttons (U3, U4, M7, M9).
7. **The Queen's dead stretches.** Long tunnel legs and waits for a
   clear shot leave the roof player with nothing to do; give a real action
   while she is out of reach (W5, W12, M12).
8. **The empty plain and unhinted finds.** Even, sparse scatter and box
   mesas thin the walks; clues to caches and vistas before their prompt
   would pull players off the road (W8, W9, G2, P3).
9. **Danger that reads too late.** The higher-level sides of the rim and
   the Coach Bridge are not flagged from the road, and a low-level visitor
   has no safe pull-out (W2, W4, W10, M2).
10. **Town repetition, one hour, one weather.** The same saloon line
    from two people, a reused summons, no adventurers beside you, no day and
    night and one storm: fewer reasons the world feels alive or worth a
    return (M1, M11, A7).

## Fix first

- No P row scored 0 to 2.
- Talk camera: Fitch's close-up framed an empty street at normal range
  (the room's notes name only Wen).
- Shop on the phone: the sell quantity stepper did not take taps, and a
  tap during the item sheet's slide is swallowed.
- The interaction pill is drawn under the reload button in both phone
  layouts.
- The Deacon is not reachable for a shooter from the nave floor.
- Dust wyrms surface inside Perdition's buildings and kill with no read.
- Campaign stalls: Rosa's hand-in and Wen's first offer stopped the
  assisted run until the save was reloaded.
- The board says "Nothing new" while it can pay a daily, and the level-4
  gate does not point to it.
- Hint words follow the last input device, so touch players read "H" or
  "Click".
- Dev side, not player facing: bare Vite on an unbaked tree stalls the
  loader with a parse error (run the bake), and a `?at` point inside rock
  falls forever (validate it).

## Verdict

Brasscap Mesa plays like an MMO zone at the solid indie bar, with real
heart. A fresh save gets a sheriff, a job, a fight, a timed happening
and level 4 within fifteen minutes; the town's quests, shop, journal,
map, records and dailies all work in one handsome skin; the canyon
crossings and rim courses make the terrain itself play; and the Silver
Queen hunting the train is the clip someone would ask about. What keeps
it below the top band is how it feels from moment to moment: the camera
lives inside the scenery, the drifter and his horse snag on porches and
fences, group fights and burrowed wyrms give no fair read, the phone
fight HUD is crowded, the opening's hunts and level-4 gate point poorly,
the Deacon is a wall mid-campaign, and the open mesa between its fine
set places is thin. Fix the lens, the snags and the fight reads first;
most of the rest is polish on a zone that is already fun.

```json
{
 "zone": "Brasscap Mesa",
 "side": "cleanroom",
 "sha": "55cc2189f87db6da5b45f922bcb9060b8368cd9a",
 "author": "merged",
 "scores": {
  "G1": 7,
  "G2": 7,
  "G3": 8,
  "G4": 6,
  "G5": 8,
  "G6": 6,
  "W1": 7,
  "W2": 8,
  "W3": 8,
  "W4": 8,
  "W5": 7,
  "W6": 7,
  "W7": 8,
  "W8": 7,
  "W9": 7,
  "W10": 6,
  "W11": 8,
  "W12": 8,
  "M1": 6,
  "M2": 7,
  "M3": 8,
  "M4": 8,
  "M5": 6,
  "M6": 7,
  "M7": 6,
  "M8": 7,
  "M9": 7,
  "M10": 7,
  "M11": 6,
  "M12": 7,
  "A1": 7,
  "A2": 6,
  "A3": 7,
  "A4": 7,
  "A5": 7,
  "A6": 7,
  "A7": 6,
  "A8": 6,
  "U1": 8,
  "U2": 6,
  "U3": 5,
  "U4": null,
  "U5": 6,
  "U6": 7,
  "U7": 7,
  "U8": 7,
  "U9": 7,
  "U10": 7,
  "U11": 7,
  "P1": 7,
  "P2": 6,
  "P3": 6,
  "P4": 5,
  "P5": 7,
  "P6": null,
  "P7": 7
 },
 "opus": {
  "G1": 7,
  "G2": 6,
  "G3": 7,
  "G4": 5,
  "G5": 8,
  "G6": 6,
  "W1": 7,
  "W2": 8,
  "W3": 7,
  "W4": 8,
  "W5": 7,
  "W6": 7,
  "W7": 7,
  "W8": 7,
  "W9": 7,
  "W10": 6,
  "W11": 8,
  "W12": 8,
  "M1": 6,
  "M2": 7,
  "M3": 8,
  "M4": 8,
  "M5": 6,
  "M6": 7,
  "M7": 6,
  "M8": 7,
  "M9": 7,
  "M10": 7,
  "M11": 6,
  "M12": 7,
  "A1": 6,
  "A2": 6,
  "A3": 6,
  "A4": 7,
  "A5": 6,
  "A6": 7,
  "A7": 6,
  "A8": 6,
  "U1": 7,
  "U2": 6,
  "U3": 5,
  "U4": null,
  "U5": 6,
  "U6": 7,
  "U7": 7,
  "U8": 7,
  "U9": 7,
  "U10": 7,
  "U11": 7,
  "P1": 6,
  "P2": 5,
  "P3": 5,
  "P4": 5,
  "P5": 7,
  "P6": null,
  "P7": 6
 },
 "codex": {
  "G1": 8,
  "G2": 7,
  "G3": 8,
  "G4": 7,
  "G5": 8,
  "G6": 7,
  "W1": 7,
  "W2": 8,
  "W3": 8,
  "W4": 8,
  "W5": 8,
  "W6": 7,
  "W7": 8,
  "W8": 7,
  "W9": 6,
  "W10": 7,
  "W11": 7,
  "W12": 8,
  "M1": 7,
  "M2": 7,
  "M3": 8,
  "M4": 8,
  "M5": 7,
  "M6": 8,
  "M7": 6,
  "M8": 7,
  "M9": 8,
  "M10": 7,
  "M11": 6,
  "M12": 8,
  "A1": 7,
  "A2": 6,
  "A3": 7,
  "A4": 7,
  "A5": 7,
  "A6": 7,
  "A7": 6,
  "A8": 7,
  "U1": 8,
  "U2": 7,
  "U3": 6,
  "U4": null,
  "U5": 7,
  "U6": 7,
  "U7": 7,
  "U8": 8,
  "U9": 7,
  "U10": 7,
  "U11": 7,
  "P1": 8,
  "P2": 7,
  "P3": 7,
  "P4": 6,
  "P5": 7,
  "P6": null,
  "P7": 7
 },
 "notes": {
  "G1": {
   "s": "The art direction is set and held: a faceted, warm Leone sunset with a purple sky and shadow, banded copper-red rock with white strata, a gold sky and lantern-lit timber. The title is a live drift down Main Street that gives a first-frame lift, the canyon walls under the Queen fight are the best rock in the game, and the step into the blue-white crystal Mother Lode still reads as the same handmade zone.",
   "w": "Mesa faces close up wear a cellular \"flagstone\" pattern that reads as a tiled stencil, not layered rock, and it is in most daylight frames; the far mesas are pale stacked boxes on a ruled haze (checked in the high-rim golden). The first playable view is a plain walk down a graded road, so the wow fades after the title.",
   "e": "opus/cap/p-02-title.png, opus/cap/p-52-fp.png, opus/cap/p-82-queen-end-strip.jpg, codex/portrait-title.png, codex/arrival.png, room:docs/media/golden/main-street-d.jpg, mother-lode-d.jpg, high-rim-d.jpg"
  },
  "G2": {
   "s": "Built places are dense and right for the style: the Hollow's lantern strings and tiered shacks, Underhalt's forges and tin camp, Main Street's porches, signs, barrels and wagons, boardwalks, hitching rails, spools, the windpump and plank bridges, and the Pruitt homestead's well, coop and fence. Gravel and cliff strata give even the road surface and the big walls some structure.",
   "w": "The open mesa top thins out fast: one kind of cactus, grass and dry shrub scattered evenly at predictable intervals, an empty plain behind town, and little to read on distant ground. Many built faces are one flat colour; hay bales, lift drums and some cliff faces resolve as broad flat shapes close up, and the canyon water is a flat teal with drawn white swirls.",
   "e": "room:docs/media/golden/hollow-d.jpg, town-from-above-d.jpg, lazy-k-d.jpg, high-rim-d.jpg, opus/cap/p-47-pruitt.png, opus/cap/d-10-sorrow-grid.jpg, opus/cap/d-20-underhalt-grid.jpg, codex/coach-bridge-head.png, codex/fence-post.png, codex/long-drop-shaft.png"
  },
  "G3": {
   "s": "Long raking late sun throws long shadows down the street and picks the bridge cables out of the sky; the warm grade, emissive windows and lanterns hold one late-afternoon image everywhere. A dark cave light model makes the Hollow's lantern pools and the Mother Lode's cool light glow, and each reads its depth its own way.",
   "w": "The phone tier has no ambient occlusion, so the drifter's feet and some props have weak ground contact and float a little in portrait. Caves go near black where bats fly, so targets are hard to read, and at the Needle and in the dust storm the big shapes squeeze into a narrow value range.",
   "e": "opus/cap/p-10-walk.png, opus/cap/p-12-talk.png, opus/cap/p-91-sawbones.png, codex/coach-bridge-head.png, codex/portrait-native-tier.png, room:docs/media/golden/mother-lode-d.jpg, hollow-d.jpg, storm-d.jpg, widows-needle-d.jpg"
  },
  "G4": {
   "s": "From the road the views are framed: the stage road puts the tower and town ahead, the two bridge approaches use their cables and portals to lead the eye across the canyon, and the Longrope with its pennants over the drop is a real picture even mid-crossing. The fixed golden lenses and the talk close-ups (Larkin with the street behind her) are composed with care.",
   "w": "In play the third-person lens often sits inside things: a bare tent wall fills the screen, the camera tucks under the bank's porch roof, Perdition's shack walls fill a whole fight, and cactus, timber or rails take the foreground when the player swings round. The Fitch close-up framed an empty street and a post with no Fitch in it, a slope off route at the Lazy K gave a wall of rock with no hint which way to go, and distant backdrops are flat box mesas on a ruled haze.",
   "e": "opus/cap/p-22-tostage.png, opus/cap/p-77.png, opus/cap/d-04-wyrm-grid.jpg, opus/cap/p-37-fitch-talk.png, opus/cap/p-71-east-strip.jpg, codex/arrival.png, codex/longrope-span.png, codex/coach-bridge-head.png, codex/coyote-first-contact.png, codex/lazy-k-anvil.png"
  },
  "G5": {
   "s": "Each world reads at a glance by shape, colour and light: the sunlit mesa town on its broad dusty street, the red canyon with its teal river and trestles, Perdition's pale facades, the Hollow's amber lantern cavern, the Mother Lode's blue crystal cavern, the adobe mission ruin and the dust storm's orange haze.",
   "w": "The mesa-top regions (Stage Road, Telegraph Hill, the Needles, Lazy K) share one red-orange ground and one time of day and blur into one plain with the same scatter. Once the big cliffs leave the frame, the smaller surface regions lean on a named building or a level label to tell them apart.",
   "e": "opus/cap/m-golden-d.jpg, opus/cap/p-90-hollow-strip.jpg, opus/cap/d-20-underhalt-grid.jpg, codex/east-rim-road.png, room:docs/media/golden/main-street-d.jpg, canyon-d.jpg, perdition-d.jpg, hollow-d.jpg, mother-lode-d.jpg"
  },
  "G6": {
   "s": "Muzzle flashes, knife-contact sparks, a dust burst when a wyrm erupts, forge fire, a red vignette with \"GET CLEAR\" for a telegraphed blow, damage numbers, the dust storm's haze, the Queen's rising spray and a light pillar over a wanted man all match the faceted style and punch through the models.",
   "w": "Hits on flesh and tin are small sparks with little weight, and several attack cues and hit glyphs are brighter than the creatures they mark. The river is a static pattern of repeated white strokes and the storm one even, muddy veil (the room's own critic says so too).",
   "e": "opus/cap/d-04-wyrm-grid.jpg, opus/cap/p-90-hollow-strip.jpg, opus/cap/p-61-pistolero.png, codex/first-coyote-fight.webm, room:docs/media/clips/dust-storm.mp4, dynamite.mp4, silver-queen.mp4, room:docs/media/golden/canyon-d.jpg"
  },
  "W1": {
   "s": "New Game rides you onto Main Street, the quest is accepted and a waypoint is up within seconds, and a cinematic close-up of Sheriff Larkin gives the coyote job a purpose. Both played openings landed a first fight, a collectible, a hand-in and level 2 in the first minutes (Opus also met a timed happening by 2:40), and the way into town is never unclear.",
   "w": "The arrival is a plain auto-walk with cards over it, not a moment, and the first job is a generic work order: kill coyotes and run back to the trailhead. The hunt marker sits between two separate packs, so it gives little direction after the first three kills.",
   "e": "opus/cap/p-07-ridein-strip.jpg, opus/cap/p-12-talk.png, opus/cap/p-20-coyote2.png, opus/w9-log.txt, codex/title-and-ride.webm, codex/sheriff-talk.png, codex/coyote-sighting.png, codex/mq01-reward.png, codex/w9-timings.md"
  },
  "W2": {
   "s": "Three stacked worlds (mesa tops, canyon, mines) with about 30 named places, 246 open-world spawns in camps across five bands, three dungeons and an endgame wyrm, used vertically: in one 15-minute sample Codex went through town, out on a ridge course, across to a separate ranch, back by hitching post and over a second bridge to the cemetery. None of what either reviewer walked was filler.",
   "w": "Mesa-top distances between places are wide, flat and sparse, and some stretches offer little but pressure from foes several levels ahead before the main route has taught the player to read the new bands. The two early kill jobs repeat one split-pack pattern.",
   "e": "opus/cap/m-golden-d.jpg, opus/cap/d-41-panels-grid.jpg (records: 12 of 56 places), codex/longrope-crossing.webm, codex/coach-bridge.webm, codex/travel-map-zoomed.png, codex/w9-timings.md"
  },
  "W3": {
   "s": "The main quest is thirteen chapters, each multi-step with written dialogue, an offer card with objectives and rewards and a choice of reward (sabre or lever-action), and it ties mechanics to people: Larkin's coyotes, Fitch's gun, Hester's bottle fence, the rustlers. Both played chapters 1 to 3 by hand, and Codex's assisted story check ran on to chapter 13, the hand-in and the end roll. Side jobs and pastimes show in the journal with their giver.",
   "w": "Early steps are kill counts, go-there and retraced routes. Two counters (the quest's 0/6 and a board contract's 1/8) count the same coyotes, and after chapter two the tracker named a level-four gate while the payable daily sat behind the board's \"Nothing new on the board\" line.",
   "e": "opus/cap/p-38-offer.png, opus/cap/p-34-questcomplete.png, opus/cap/p-68-journal-avail.png, opus/cap/p-18-fight-grid.jpg, codex/larkin-contract.png, codex/fitch-offer.png, codex/pruitt-fence.webm, codex/mq02-collected.png, codex/level3-board.png, codex/story-check.log, codex/story-ending-card.png"
  },
  "W4": {
   "s": "Several types per band (coyotes, rattlers, rustlers; Tin Hand cutthroats, gunhands, riders, bruisers; dust wyrms, cougars, scorpions; claim jumpers, sappers, lode crawlers, tunnel wyrms, bats; tinplate guards and marksmen), a rare for every common (Rustler Pistolero, Red Wyrm, Rustler Foreman, Ghost Bat, an albino wyrmling) and named elites as soft gates (Lariat Lou, Iron Voss). Both reviewers fought in every band.",
   "w": "Elites carry more health more than new moves, and the rare wyrmling took several times a common's health on the same basic model. Ranged humanoid packs reuse formations and kit, and band edges overlap (a level-14 Lariat Lou in a 10 to 12 fight).",
   "e": "opus/cap/p-58-gun-grid.jpg, opus/cap/d-04-wyrm-grid.jpg, opus/cap/p-90-hollow-strip.jpg, opus/cap/d-20-underhalt-grid.jpg, codex/needles-wyrmling.png, codex/band-4-6-result.json to band-16-18-result.json"
  },
  "W5": {
   "s": "The Silver Queen is a real set piece: a giant serpent hunting the looping train, fought from the roofs through tunnels and over the river, with Sato calling the dives, side swaps and a brake phase on the trestle; both reviewers saw her die (with the room's bot helping). The roster adds Lariat Lou among his riders, the Deacon in his bell tower, Boiler Bess, Ma Hobb, Tinplate Crowe and Old Thunder.",
   "w": "The Deacon, the first boss, stood in his tower above the nave and took little from a shoot-and-roll bot in 100 s, the same wall the room's own notes record. The Queen's long tunnel legs shut the fight off for stretches, a tail-car first-person view loses her attack in rails and glare, and up close she is a stack of pale boxes.",
   "e": "opus/cap/p-80-queen-grid.jpg, opus/cap/p-82-queen-end-strip.jpg, opus/cap/l-03-deacon-9.png, codex/lariat-lou-live.webm, codex/queen-manual-opening.webm, codex/queen-bot.log, codex/queen-retry-result.json, codex/queen-kill.png, room:NEXT.md"
  },
  "W6": {
   "s": "Timed happenings (Stranded Stage, Wanted Man), daily board contracts (\"TODAY: 6 Tin Hand in the Needles, $34\"), the pop-up gallery, the bottle line, waves in the Tin Hand Raid, quick-draw duels, hunts and three dungeons, each a different shape that asks for different aim or movement. A failed hunt changed the site and gave a reason to come back stronger.",
   "w": "Much of the main-route fighting is still thinning a pack to a quota, and minor shooters can end a hunt before the featured foe becomes the focus when an event overlaps a camp. The duel, raid and dungeons were seen only in media or by teleport, and the board showed nothing new until the contracts scrolled in.",
   "e": "opus/cap/p-26-stage-strip.jpg, opus/cap/p-58-gun-grid.jpg, opus/cap/p-69-board.png, codex/portrait-gallery-result.png, codex/pruitt-fence.webm, codex/wanted-fight.webm, codex/rustler-cover.webm, room:docs/media/clips/duel.mp4, raid.jpg"
  },
  "W7": {
   "s": "A long list of play without a fight, each with a personal best: Pruitt's fence (played, 21.6 s, \"First run on the books\"), Fitch's gallery (played), Rim Run's five gates on the same rim you travel anyway (played), the Longrope deck and the Coach Bridge crossed on foot, the horse, the race, handcar, powder range, cage drop, ziplines, ore carts and driving the train.",
   "w": "Some starts need a particular route through yard props before the action prompt comes up, and the small station posts say less than the trails do. The handcar, race, carts and ziplines were seen only in media.",
   "e": "opus/cap/p-55-shoot.png, opus/cap/d-32-horse-grid.jpg, opus/cap/m-features-p.jpg, codex/rim-run.webm, codex/rim-run-result.png, codex/longrope-crossing.webm, codex/horse-live.webm, codex/fence-post.png, room:docs/media/features/ore-cart-d.jpg"
  },
  "W8": {
   "s": "Twenty brass survey caps (both reviewers found some on the way, each with a toast), 28 chests, a rim vista on the course, an epitaph past the bridge, discoveries that add hitching posts, and a records page that tracks finds. They reward taking the route through their setting.",
   "w": "The finds were not hinted in the world (walked over, named only at their spot), so following an earlier clue to a small secret is thin, and the plain gives little reason to leave the road. A chest by the western coyotes gave nothing on the first try during the scrap.",
   "e": "opus/w9-log.txt (97.9 s, 531.6 s), opus/cap/d-42-records.png, codex/w9-game-clock.json, codex/portrait-coyote-west.png, codex/rim-run-result.png, codex/coach-bridge.webm, room:docs/media/features/chest-d.jpg"
  },
  "W9": {
   "s": "Both timed by the game clock. Opus: a notice about every 30 s, an interaction every 60 to 90 s, four set pieces in 12 minutes. Codex: 29 notices (31 s each, median 25 s), 21 interactions (43 s each) and 3 set pieces in 15 adjusted minutes. All three targets are met, and it ebbs (walks, talk, gun lessons) and flows (fights, timers, rim views).",
   "w": "The averages hide dry stretches and clusters: walks of 50 to 70 s on open plain (Opus) and 163 s with no new notice at the end of Codex's sample, while two set pieces landed 151 s apart. HUD noise (pelts, counters) is far denser than the real notices.",
   "e": "W9 tables below, opus/w9-log.txt, codex/w9-timings.md, codex/w9-game-clock.json"
  },
  "W10": {
   "s": "Roads, telegraph lines and pennants lead to places, and the waypoint and tracker always point true. Both long bridges went where the skyline promised, the Longrope deck was crossed end to end without a fall, and the Lazy K hitching post took a fresh character home.",
   "w": "Straight lines snag on porches, tent walls and fences: a gallop stopped dead at a fence by the Longrope, the bottle post needed a jump over the yard fence, and the direct line to the butte at the east ranch hit a sudden bank with no guidance back. Dust wyrms surface from under Perdition's shacks, and the room's own note says a blind roll off the mission forecourt drops about 34 m. Some snags are the reviewers' straight-line steering.",
   "e": "opus/cap/p-22-tostage.png, opus/cap/p-77.png, opus/cap/d-32-horse-grid.jpg, opus/cap/d-04-wyrm-grid.jpg, codex/longrope-crossing.webm, codex/coach-bridge.webm, codex/travel-arrival.png, codex/fence-post.png, codex/lazy-k-anvil.png, room:NEXT.md"
  },
  "W11": {
   "s": "Both reviewers saw all three parts in play: a timer (Stranded Stage 1:51, Wanted Man 2:25), a fail branch (Stranded Stage \"out of time\" when it expired or was left; Wanted Man failed on a death) and a signal from afar (a light pillar over the Pistolero). They turned up on their own, one during a conversation, and the media adds a raid, a stampede, a silver strike, mail sacks and wyrm sign.",
   "w": "The happening card sits in the middle of the screen over the fight and is easier to spot than the way to the encounter. One hunt drew in an ordinary camp, and the event's target got lost among names, the tracker and nearby gunfire.",
   "e": "opus/cap/p-20-coyote2.png, opus/cap/p-26-stage-strip.jpg, opus/cap/p-61-pistolero.png, opus/w9-log.txt (155.8, 275.8, 628.1 s), codex/wanted-prompt.png, codex/wanted-fight.webm, codex/wanted-map.png, codex/longrope-foot.png"
  },
  "W12": {
   "s": "The brief's pillars are real and played: the train that never stops, the Queen fight on its roofs, mines inside the mesa, canyon height, horses, quick-draw duels and a sunset that never ends. Both named the same signature: firing at the huge silver serpent as the train runs along the walls, then seeing her rise beside a stopped trestle. The voice (\"Gone to Boot Hill: the mesa keeps what it takes\") is consistent and charming.",
   "w": "The train and the duel come late, after an opening of errands and pack kills; a first-hour player sees the train only from a distance. The dark, inactive tunnel stretches of the fight carry less of the signature.",
   "e": "opus/cap/p-80-queen-grid.jpg, opus/cap/d-04-wyrm-grid.jpg, codex/portrait-main-street.png, codex/longrope-crossing.webm, codex/queen-manual-opening.webm, codex/queen-assisted-phases.webm, codex/queen-kill.png, room:docs/media/clips/train-ride.jpg"
  },
  "M1": {
   "s": "Townsfolk cross Main Street and go in and out of doors, named drifters ride the roads and cross the Coach Bridge, the sheriff moves about, and the Talk log fills with overheard lines (\"Mags is pouring early\") and answers a \"News?\" request. Creatures bark (\"yip yip\", \"*BONG*\") and happenings fire without the player.",
   "w": "No other adventurers fight beside you, and the plain between places is empty of life. The chatter is authored local activity with little sign of goals of its own: a townsman and a townswoman gave the same saloon line, and quest givers reuse one summons.",
   "e": "opus/cap/p-15-menus-strip.jpg (Talk), opus/cap/p-26-stage-strip.jpg, opus/cap/p-02-title.png, codex/portrait-main-street.png, codex/coach-bridge.webm, codex/portrait-chat.png, codex/chat-reply.png"
  },
  "M2": {
   "s": "Levels came from kills and hand-ins, 1 to 4 in the first 11 to 15 minutes for both; plates show each foe's level with con colours, the minimap and map show yellow \"!\" givers and \"?\" turn-ins, the journal lists side jobs by level, and the bands read in combat.",
   "w": "Big level steps also came from hand-ins and a daily payout, not a kills-only ladder, and after chapter two the HUD named a level gate without pointing at the payable board daily. No grey \"!\" for a too-high job was seen.",
   "e": "opus/w9-log.txt (265.5, 606, 659 s), opus/cap/p-73-dead.png, opus/cap/p-68-journal-avail.png, codex/w9-game-clock.json, codex/lazy-k-quest-offer.png, codex/level3-board.png, codex/w9-end.png, codex/band-7-9-result.json"
  },
  "M3": {
   "s": "Brasscap is one walkable street with a sheriff, a gunsmith, a mercantile, a doctor, a saloon, a livery, a hitching post with fast travel and a wanted board, all named on the map. From the town itself you can tell where to buy, whom to see for story work and where to collect the daily.",
   "w": "The board opens with \"Nothing new on the board\" before the day's contracts scroll in, and at level two it delivered the daily through dialogue, so it looks empty until the player presses through.",
   "e": "opus/cap/p-74-travel.png, opus/cap/p-69-board.png, opus/cap/p-40-shop-strip.jpg, codex/portrait-main-street.png, codex/sheriff-talk.png, codex/portrait-shop.png, codex/bounty-board-posters.png, codex/level3-board-offer.png, room:docs/media/zone/livery-d.jpg"
  },
  "M4": {
   "s": "Every system worked first time for both: accept (Fitch's offer card), track (the objective changed), turn in with a reward card and a reward choice, talk (a \"News?\" reply), buy (a knife, auto-equipped; a tonic for $8) and sell (a coyote pelt for $3), with bags and wallet changing correctly.",
   "w": "On portrait the shop's item sheet needs its own dismiss tap, a tap right after selecting runs ahead of the slide and is swallowed, and the sell quantity stepper did not take Opus's taps. Bought gear equips with no prompt, and the board's dialogue adds clicks before a payable daily.",
   "e": "opus/cap/p-38-offer.png, opus/cap/p-34-questcomplete.png, opus/cap/p-40-shop-strip.jpg, opus/cap/p-44-bought.png, codex/fitch-offer.png, codex/mq02-collected.png, codex/chat-reply.png, codex/shop-before-buy.png, codex/shop-after-buy.png, codex/shop-after-sell.png, codex/shop-result.txt"
  },
  "M5": {
   "s": "Drops are themed vendor goods (coyote pelts, rattler skin, a Marked Deck, wanted poster scraps), the first quest pays silver and tonics that matter in later fights, and the gunsmith's and Quint's level-gated stock gives affordable consumables and clear upgrades to save for.",
   "w": "Loot is mostly sell fodder, and early rewards lean on consumables and the first free gun. The room's own NEXT.md says late-game money has little to buy (shops stock gear only to level 17), so the currency's sink runs dry.",
   "e": "opus/cap/p-40-shop-strip.jpg, opus/cap/d-45-panels2-grid.jpg (bags), codex/portrait-bags.png, codex/shop-after-sell.png, codex/portrait-shop.png, codex/mq01-reward.png, room:NEXT.md, room:src/game/data/shops.ts"
  },
  "M6": {
   "s": "Fight, reward, buy, go harder worked in one session for both: a knife hunt to a payout and a borrowed gun, the gun on a fence before facing shooters, then level 4 and two or three chapters by the end of the sample, ending on a hand-in with a weapon choice or the daily that paid the last step to level 4.",
   "w": "The first upgrades are cheap and fast, so \"stronger\" is felt more in numbers than in play. The second hunt took two trips with rough fights and much return travel, and the chapter-two hand-in briefly looks like a dead end if the daily credit is missed.",
   "e": "opus/w9-log.txt, opus/cap/p-66-mq03.png, codex/mq01-reward.png, codex/fitch-offer.png, codex/pruitt-fence.webm, codex/rustler-cover.webm, codex/mq02-collected.png, codex/w9-end.png"
  },
  "M7": {
   "s": "Telegraphs (a ring, \"GET CLEAR\" with a red vignette), off-screen threat arrows, a dodge roll with i-frames, a coach line when you stand in fire, and an attack-slot system: Codex's trace logged at most two active attack slots with 12 foes roused. Holding a safer angle and switching aim, reload and movement cleared the rustlers.",
   "w": "The lens often puts the foe behind the hero or a wall in the way, and tells compete with red arrows, names and camera auto-turn. Three to four foes hit at once at the Stranded Stage, the Wanted Man barely became the subject with a camp active, and burrowed wyrms killed a geared level-8 drifter in 12 s from under a building with no fair read.",
   "e": "opus/cap/p-26-stage-strip.jpg, opus/cap/d-04-wyrm-grid.jpg, opus/cap/p-90-hollow-strip.jpg, codex/w9-game-clock.json, codex/first-coyote-fight.webm, codex/wanted-fight.webm, codex/rustler-cover.webm, codex/landscape-tin-hand.webm"
  },
  "M8": {
   "s": "Run 5.4 m/s, sprint 7.9 and a 6 m roll feel quick, and the gate course and fence jump use the same moves as everyday travel. The horse comes when called, mounts cleanly, gallops at 13 m/s and lets you fire in first person from the saddle; the zone adds a train, handcar, carts, cage lifts and ziplines.",
   "w": "A new save has no horse. Walls and fences stop you dead instead of sliding you along, a gallop stalls on a fence line, short routes by the ranch rock stop abruptly, and the mare carries momentum further than expected after input stops.",
   "e": "opus/cap/d-32-horse-grid.jpg, opus/cap/m-features-p.jpg, codex/rim-run.webm, codex/fence-approach.png, codex/fence-post.png, codex/lazy-k-anvil.png, codex/horse-live.webm, codex/portrait-mounted-fight.png"
  },
  "M9": {
   "s": "The camera rule (third person, first person while the bow is drawn) is met: a drawn gun goes to first person, melee and holster go back to third, and on desktop the right click is a toggle (Codex logged it staying aimed after release and dropping on the next click).",
   "w": "The first-person revolvers splay off the aim mark and the touch buttons sit over the guns, and the swap is a cut, not the smooth move the row asks for. On a phone the view turns fast toward melee targets, so the heading has to be found again, and mounted first person fills more of the foreground with gun and riding motion.",
   "e": "opus/cap/p-52-fp.png, opus/cap/p-58-gun-grid.jpg, opus/cap/d-10-sorrow-grid.jpg, codex/desktop-right-click-on.json, codex/desktop-right-click-off.json, codex/desktop-gun-drawn.png, codex/desktop-ads.png, codex/portrait-mounted-fight.png"
  },
  "M10": {
   "s": "A composed generative score with states for explore, town, combat, boss, duel, mine and victory; about 100 one-shots (each gun, reload, impact type, foot surface, hoofbeats, creature, train, pickups, UI); five ambience beds (canyon, wind, cave, town and more) and 13 loops. The trailer carries game audio.",
   "w": "Coverage only: the sound itself is `?` until Jake listens, and the room's own note says nobody has heard a whole session. Surface subregions largely share the exploration score, and synthesized instruments may sound thin.",
   "e": "room:src/audio/types.ts, room:src/audio/music.ts, room:src/audio/ambience.ts, room:src/game/audiobridge.ts, room:docs/media/trailer/brasscap-30s.mp4, room:NEXT.md"
  },
  "M11": {
   "s": "Reasons to return: daily board contracts (one paid in play), personal bests on eleven contests (one set in play), twenty caps and 28 chests, trophies, dungeon rules on a daily rotation, named encounters, and Old Thunder as a level-20 boss after the credits.",
   "w": "There is no day and night (by design, one long sunset), and the dust storm is the only weather. The cross-day rotation and late rematches come from the room's rules, not from play.",
   "e": "opus/cap/d-42-records.png, opus/cap/p-69-board.png, codex/level3-board-offer.png, codex/rim-run-result.png, codex/w9-game-clock.json, room:src/game/rpg/daily-logic.ts, room:docs/media/clips/dust-storm.mp4"
  },
  "M12": {
   "s": "Both would play another zone like this: the ridge travel and the final train fight feel made for this place, the town gives the travel and fighting a reason, and the Queen fell over the trestle with Opus's drifter on 47 HP.",
   "w": "The camera, the snags and long runs of shooters with hidden tells wear on you, the early route repeats one small kind of fight, and the Deacon wall in the middle of the main quest is where a real player would stall. The Queen's best moments come between waits for the route and a clear shot.",
   "e": "opus/cap/p-82-queen-end-strip.jpg, opus/cap/l-03-deacon-9.png, codex/w9-timings.md, codex/rim-run.webm, codex/queen-manual-opening.webm, codex/queen-trestle-retry.webm"
  },
  "A1": {
   "s": "A faceted drifter with a readable profile: a long split duster, broad hat, scarf, a bandolier of dynamite, gun belt and paired holsters. Gear shows (a bowler and canvas duster with better gear; a higher-tier rider looks different), and weapon changes show in the hands.",
   "w": "Face and hands simplify sharply close up (the hands are blocks), and the face is rarely seen. In first person the arms are flat slabs and the revolver wrists and barrels are big wedges at the bottom of the screen, so grip and aim read poorly.",
   "e": "opus/cap/p-03.png, opus/cap/d-01-perdition.png, opus/cap/p-52-fp.png, codex/portrait-main-street.png, codex/fence-range.png, codex/desktop-gun-drawn.png, codex/portrait-horse-mounted.png, room:docs/media/hud/character-d.jpg"
  },
  "A2": {
   "s": "A gait with a lean into the run, readable starts and stops, a roll and a jump that change the body's shape, a \"Climb up\" ledge prompt and ladders; the fence jump, the suspended bridge and the mounted hand-off exercised them on uneven ground.",
   "w": "Feet slip or hang for a beat on fast turns, interrupted swings and landings, and weak phone-tier ground contact makes the slide plain; feet were not seen settling on slopes. The drifter stands inside NPCs at talk range (Hester) and stops hard at walls.",
   "e": "opus/cap/p-50.png, opus/cap/p-77.png, opus/cap/p-18-fight-grid.jpg, codex/first-coyote-fight.webm, codex/rim-run.webm, codex/longrope-crossing.webm, codex/horse-live.webm, codex/fence-post.png"
  },
  "A3": {
   "s": "Knife swings lunge to close distance, impacts hold a short beat (the code calls hit-stop from combat, mobs, the lariat, duels and the Queen), guns recoil, and reload timing differs from a slash. Hit flashes, damage numbers and falls are easy to follow in the coyote and Tin Hand fights.",
   "w": "Repeated light attacks reuse a narrow set of moves, there is little knockback, and bright feedback carries more of the impact than the bodies do. Deaths fold to the ground without much of a beat, and in a group the drifter can lunge past a target and show the camera his back.",
   "e": "opus/cap/p-18-fight-grid.jpg, opus/cap/p-26-stage-strip.jpg, opus/cap/d-10-sorrow-grid.jpg, codex/first-coyote-fight.webm, codex/landscape-tin-hand.webm, codex/pruitt-fence.webm, room:docs/media/clips/maul-quake.mp4, room:src/game/combat.ts (hitstop)"
  },
  "A4": {
   "s": "On theme and distinct by silhouette: coyotes, rustlers in bandanas, the Tin Hand in hammered tin, tinplate guards in bucket helms, a spiked Red Wyrm, curled wyrms, spiny lode crawlers, cougars, horses under riders and the Queen; a gunhand and a knife carrier read apart once near.",
   "w": "The faceting is coarse up close (the Queen's pale boxes, the wyrm's ring segments), and cave bats are dark shards on dark. Human factions share proportions and costume forms, and rares often recolour the same body, so the coyote and wyrm lines are less varied than their names promise.",
   "e": "opus/cap/d-20-underhalt-grid.jpg, opus/cap/d-04-wyrm-grid.jpg, opus/cap/p-90-hollow-strip.jpg, opus/cap/p-81-queen-10.png, codex/portrait-coyote-west.png, codex/needles-wyrmling.png, codex/landscape-tin-hand.png, room:docs/media/combat/deep-wyrms-d.jpg, boss-silver-queen-d.jpg"
  },
  "A5": {
   "s": "Coyotes back off and leap, cutthroats raise their weapon before stepping in, gunmen raise and fire, riders gallop, wyrms burrow and erupt, and telegraphs ring the blow. Hits stagger or flash the body, and deaths have their own poses.",
   "w": "Idles and some hit reactions are stiff, and fast strafes and short-range reactions look abrupt. The Deacon in his tower does little but stand and shoot, and small foes and off-screen shots lean on the HUD for their tell.",
   "e": "opus/cap/d-04-wyrm-grid.jpg, opus/cap/d-10-sorrow-grid.jpg, opus/cap/l-03-deacon-9.png, codex/first-coyote-fight.webm, codex/perdition-fight.webm, codex/landscape-tin-hand.webm, room:docs/media/clips/fight-desktop.mp4"
  },
  "A6": {
   "s": "The close-ups hold up: Larkin's face, eyes and brows, star, vest buttons and buckle; Fitch's apron and Kessler's hat and porch posture name their roles before the plate does, and each named NPC has a role tag and a look of their own.",
   "w": "Hands are blocky claws in the close-ups, and front-lit faces and clothes show broad flat planes. Many townsfolk share body proportions, faces and garment shapes.",
   "e": "opus/cap/p-12-talk.png, opus/cap/p-34-questcomplete.png, opus/cap/p-48-hester.png, codex/sheriff-talk.png, codex/fitch-dialogue.png, codex/lazy-k-kessler.png, codex/mq02-collected.png, room:docs/media/zone/store-d.jpg"
  },
  "A7": {
   "s": "Townsfolk walk, chat in poses and move about town on routines; Larkin and Fitch get readable turns and hand gestures once the talk camera pulls in, with typewriter dialogue tied to the close-up.",
   "w": "Speech reuses a few hand and head moves with little face articulation, and two townsfolk giving the same saloon line showed the routine's repetition. The talk camera failed on Fitch at normal range (an empty street; the room's notes name only Wen as failing, so this is a new case), and Larkin walked off between visits so the waypoint chased her.",
   "e": "opus/cap/p-37-fitch-talk.png, opus/cap/p-31-return.png, codex/sheriff-talk.png, codex/fitch-dialogue.png, codex/portrait-chat.png, codex/coach-bridge.webm, room:NEXT.md (talk camera)"
  },
  "A8": {
   "s": "The horse has a distinct silhouette, a mane, saddlebags and reins, a convincing vault into the saddle and a readable gallop; coyotes trot and lunge, vultures circle, and the big wyrm's rise reads in motion.",
   "w": "The creatures are chunkier than the people, and the Queen up close is a column of flat pale boxes with crystal spikes (checked in the capture). The horse's feet look light on rough ground, and its slow turns blend abruptly into faster motion.",
   "e": "opus/cap/d-32-horse-grid.jpg, opus/cap/p-18-fight-grid.jpg, opus/cap/p-81-queen-10.png, codex/horse-live.webm, codex/portrait-mounted-fight.png, codex/perdition-fight.webm, room:docs/media/clips/horse-gallop.mp4"
  },
  "U1": {
   "s": "The title is the live town under a gold Leone sky, a slow push down Main Street with \"A long way from Fort Mercy\", one big New Game (Continue when there is a save) at thumb height and a second tap to confirm overwriting a save; it goes straight into the ride-in with no settings detour.",
   "w": "The New Game button shows the browser's blue focus ring, and the loading frame, title and ride-in all reuse the same stretch of Main Street, so there is no reveal and the first transitions show little of the zone's range.",
   "e": "opus/cap/p-02-title.png, opus/cap/p-05-title.png, opus/cap/p-06-newgame.png, codex/portrait-title.png, codex/title-and-ride.webm, codex/arrival-board.jpg"
  },
  "U2": {
   "s": "A painted, composed frame of the town with a thin progress bar and themed stage words (\"Laying track\", \"Lighting the lamps\") that make the wait part of the title treatment.",
   "w": "It is not detailed: a still with no map, lore, tips or the zone's people, and the same image the title then shows. Served from a bare archive without the bake, the loader stalls with a parse error on top of it (a launch issue, not a player one).",
   "e": "opus/cap/p-04-loading.png, codex/loading.png, codex/portrait-launch.webm, codex/archive-no-bake.png, codex/archive-no-bake-console.txt"
  },
  "U3": {
   "s": "HP shows only in combat (gone in town, back in a fight), the plate and hotbar quiet down after a fight, the tracker shrinks to a short objective on the road, there is one minimap, and chat is an icon with a badge.",
   "w": "In a fight the middle of the portrait screen holds a happening card, a toast, enemy plates, damage numbers and threat arrows over the tracker, and the gun stance shows 10 to 13 thumb buttons against a budget of seven. The interact pill draws under the reload button, health also shows while armed outside a fight, and the portrait arrival banner crowded the tracker.",
   "e": "opus/cap/p-20-coyote2.png, opus/cap/p-58-gun-grid.jpg, opus/cap/p-81-queen-10.png, opus/cap/p-55-shoot.png, codex/portrait-main-street.png, codex/arrival.png, codex/longrope-foot.png, codex/portrait-gallery-ads.png, codex/landscape-tin-hand.png"
  },
  "U4": {
   "s": "Per the anchors, `?` for every lane. Measured in emulation: portrait keeps the stick bottom left and a large primary bottom right (Opus: about 170 of 874 px, near 19 %; Codex: 88x88 CSS px in portrait, 92x92 in landscape), jump, dodge and skills in an arc, the tonic in the corner and five menu buttons under the minimap. Every measured button was at least 44 px, and the gun-up layouts reflowed with no button-on-button overlap. Landscape mirrors it with the minimap top left and the menu along the top right.",
   "w": "Gun-up adds reload, aim, swap, melee, lariat, dynamite and a second fire control, for 10 to 13 buttons. The interaction pill sits under reload in both views, the portrait reload and landscape aim buttons reach into the central rectangle, and safe area and thumb feel on a real phone are unmeasured.",
   "e": "opus/cap/p-03.png, opus/cap/p-52-fp.png, opus/cap/l-01-mission.png, codex/hud-portrait-fight.json, codex/hud-landscape-fight.json, codex/hud-landscape-ground.json, codex/portrait-mounted-fight.png, codex/landscape-mounted-fight.png, room:docs/media/hud/aiming-l.jpg"
  },
  "U5": {
   "s": "A tidy desktop action bar with key caps (LMB, Q, E, C, Spc, X, H, T), a menu row with keys, a target strip, a minimap and a tracker; exploring leaves the lower centre clear until you fight or draw.",
   "w": "It is lighter than a GW2 or Black Desert HUD: no buffs and no chat window, and the menus open as a small window with small type and large empty panes. Small labels read weakly against bright ground at 1440x900, and the right-hand group loses its order when the tracker, map labels and an encounter show at once.",
   "e": "opus/cap/d-01-perdition.png, opus/cap/d-40-rider.png, opus/cap/d-41-panels-grid.jpg, opus/cap/d-45-panels2-grid.jpg, codex/desktop-gun-drawn.png, codex/desktop-ads.png, codex/perdition-arrival.png, codex/lariat-lou-fight.png, room:docs/media/hud/shop-d.jpg"
  },
  "U6": {
   "s": "A round parchment minimap with a facing cone, \"!\" and \"?\" givers, posts, camps and the place name beneath; the river and caves change its colour, it reads at a glance, and on the phone it doubles as the map button.",
   "w": "Pins get small and crowded in town, it does not show the happening site, it gave little help telling the two coyote packs apart, and it is hard to read where landmarks above and below ground share one spot.",
   "e": "opus/cap/p-73-dead.png, opus/cap/p-20-coyote2.png, opus/cap/p-80-queen-grid.jpg, codex/portrait-main-street.png, codex/coyote-sighting.png, codex/longrope-foot.png, codex/portrait-map.png, room:docs/media/hud/train-d.jpg"
  },
  "U7": {
   "s": "A parchment zone map with contour shading, unexplored \"?\" marks, pins, a dotted route to the tracked step, zoom and centre, a full legend (\"your business\", \"the country\", \"your marks\") and hitching-post pins that Codex used to travel. A single-zone room, so capped at 8.",
   "w": "In portrait the map leaves an empty dark band above it and can clip objective text at its edge, and on desktop it is a small window. Many unknown pins share one \"?\", and the routes into the underground layers are hard to tell from the surface.",
   "e": "opus/cap/p-74-travel.png, opus/cap/d-44-map.png, codex/portrait-map.png, codex/travel-map-zoomed.png, codex/travel-brasscap-selected.png, codex/travel-confirm.png, codex/travel-arrival.png, room:docs/media/hud/map-d.jpg"
  },
  "U8": {
   "s": "Rider and Saddlebags have slots by body and weapon, item cards with flavour text and green stat deltas against what you wear, a sort button, a compare layout in the vendor and a records page that is a pleasure to read; pelt and tonic changes trace back to bag counts.",
   "w": "The paper doll is a flat silhouette, not the drifter, beside a large empty detail pane on desktop (checked in the capture). Many item icons are generic discs or one stamp-like tile, and on portrait the detail sheet needs its own dismiss and hides the list you compare against.",
   "e": "opus/cap/p-15-menus-strip.jpg, opus/cap/p-40-shop-strip.jpg, opus/cap/d-40-rider.png, opus/cap/d-45-panels2-grid.jpg, codex/portrait-rider.png, codex/portrait-bags.png, codex/shop-before-buy.png, codex/shop-after-sell.png, room:docs/media/hud/character-d.jpg"
  },
  "U9": {
   "s": "The tracker always named the next step with a live count and the world waypoint matched it, switching from hunt to return; the journal splits Active, Available and Done with main and side marked, and offers show their steps and reward before you commit.",
   "w": "Two counters for one kill (0/6 against 1/8), the first hunt marker sits between separate packs, and the level gate after a chapter does not link to the payable board daily. In fights the small objective text competes with a big toast slot, the event card and target plates.",
   "e": "opus/cap/p-18-fight-grid.jpg, opus/cap/p-68-journal-avail.png, opus/cap/p-38-offer.png, codex/portrait-journal.png, codex/fitch-offer.png, codex/coyote-sighting.png, codex/telegraph-quest-ready.png, codex/lazy-k-quest-offer.png, codex/level3-board.png"
  },
  "U10": {
   "s": "Chat is an icon with a \"1 for you\" badge; Talk has quick replies (Howdy, News?, Where to?, Tip hat) and a separate loot ledger; the shop is two tabs, one tap to an item card with compare, price and quantity, and a big buy button.",
   "w": "The sell quantity stepper did not answer taps, the portrait detail sheet hides the list and can eat a tap during its slide, and the room's notes record the phone's shop button reading \"Not enough money\" after a buy. Talk has authored replies only, with no fuller channel controls.",
   "e": "opus/cap/p-15-menus-strip.jpg, opus/cap/p-40-shop-strip.jpg, opus/cap/p-43-sell-qty.png, codex/portrait-chat.png, codex/chat-reply.png, codex/shop-before-buy.png, codex/shop-sell-confirm.png, codex/shop-after-sell.png, room:NEXT.md"
  },
  "U11": {
   "s": "Coach hints appear once, when they matter (\"Under fire, keep moving\", \"Hurt: H drinks a tonic\", and movement, gun and map hints), and neither reviewer found dev chrome in the title or the play flow.",
   "w": "Hint words follow the last input device, so a touch screen can read \"H\" or \"Click\" (Opus's phone fight; the Fitch dialogue's \"click to continue\"). A fight hint can linger in the lower strip beside key controls, travel copy assumes a horse before one is owned, the board says nothing new while it can pay a daily, and the console repeats a \"solid crowds\" warning many times.",
   "e": "opus/cap/p-18-fight-grid.jpg, opus/cap/p-58-gun-grid.jpg, opus/cap/p-37-fitch-talk.png, codex/first-coyote-fight.webm, codex/portrait-gallery.png, codex/travel-confirm.png, codex/level3-board.png, codex/title-and-ride.webm"
  },
  "P1": {
   "s": "No grid floors, stencils or grey stand-ins anywhere either reviewer went; road signs, rail ties, mine supports and every player panel read as finished and meant.",
   "w": "Some plain blocks remain: a tent side as a bare beige slab, the mission's stacked-block ruins, box rocks, far box mesas, a few repeated plant and rock islands, a flat glowing yellow cube marking the fence contest, and very flat tin gallery targets close up.",
   "e": "opus/cap/p-22-tostage.png, opus/cap/l-01-mission.png, opus/cap/p-52-fp.png, codex/coach-bridge-head.png, codex/portrait-gallery.png, codex/portrait-rider.png, room:docs/media/golden/high-rim-d.jpg, west-portal-d.jpg"
  },
  "P2": {
   "s": "One style throughout: wood, tin, dust and light carry through houses, transport, kit and panels, and the fiction never drifts.",
   "w": "Things that don't sit right add up: the stencil rock pattern, harsh flat planes where the far land simplifies, the Fitch close-up of nothing, a prompt under a button, the drifter standing in Hester, splayed first-person guns with coarse wrists, two counters for one kill and over-bright talk cards.",
   "e": "opus/cap/p-37-fitch-talk.png, opus/cap/p-50.png, opus/cap/p-55-shoot.png, opus/cap/p-73-dead.png, codex/arrival-board.jpg, codex/fence-range.png, codex/mq02-collected.png, room:docs/media/golden/town-from-above-d.jpg, needles-d.jpg"
  },
  "P3": {
   "s": "The set places (Main Street, the Hollow, Underhalt, the Pruitt homestead) hold up, Codex's four-way turn at the Lazy K holds in every direction, and the live Longrope crossing kept cliffs, cable and the far ranch in view.",
   "w": "Turn to a less composed bearing and the plain is empty, ground cover is sparse and the far mesas are flat box cards; the lens inside porches and tents shows the backs of things, and near obstructions read plainer than the framed shots.",
   "e": "opus/cap/p-77.png, codex/longrope-crossing.webm, codex/coach-bridge.webm, codex/lazy-k-orbit.jpg, codex/lazy-k-anvil.png, room:docs/media/golden/high-rim-d.jpg, town-from-above-d.jpg, lazy-k-d.jpg"
  },
  "P4": {
   "s": "The drifter, horse and train hold together: a moving car roof keeps you on it through the Queen fight, the bridge decks hold, the yard fence blocks and can be jumped, and mounting hands over cleanly.",
   "w": "The camera passes through tents, porches and shack walls, the drifter snags on porch edges, and wyrms surface inside Perdition's buildings. The Queen bot fell off the train twice (it re-seats itself, so the game's part is unclear), and a bad `?at` debug point under the Pump House fell forever to y -650 (debug only).",
   "e": "opus/cap/p-22-tostage.png, opus/cap/p-77.png, opus/cap/d-04-wyrm-grid.jpg, opus queen log (\"falls 2\"), codex/fence-post.png, codex/longrope-crossing.webm, codex/horse-live.webm, codex/queen-manual-opening.webm, codex/pump-house-debug-spawn-fall.json, codex/perdition-fight.png"
  },
  "P5": {
   "s": "No page errors in Opus's sessions and no soft lock; deaths woke cleanly at a hitching post with quest and bag state kept, a ride home from the ranch kept state, and a 6-minute boss fight on a moving train ran without a hitch.",
   "w": "The Perdition \"solid crowds\" warning floods the console, and a dialogue stayed open while the camera spun when steered during it. Codex's assisted campaign stopped at Rosa's reward and before Wen's chapter and went on only after reloading the save, and bare Vite stalls on the loader until the world is baked.",
   "e": "opus agent-browser errors (empty), opus/cap/p-73-dead.png, opus/cap/d-04-wyrm-grid.jpg, codex/archive-no-bake.png, codex/wake.png, codex/w9-end.png, codex/travel-arrival.png, codex/final-browser-console.txt, codex/story-mq07-stall-state.json, codex/story-mq11-stall-state.json, codex/story-check.log"
  },
  "P6": {
   "s": "Headless, not a phone. Opus measured 59.9 fps at 402x874 DPR 2 under a box load of 15 to 19, with no hitches in the Queen fight. Codex's phone renderer gave 60.1 fps, 235 draws, 316,603 triangles and about 1.01 GB JS heap on a ranch portrait sample, and 60.2 fps, 193 draws, 460,819 triangles and about 570 MB in landscape combat. The room's budget check puts the phone tier at 296 to 299 draws in its worst views.",
   "w": "A shared host and short samples over part of the zone; sustained worst-view fps, heat and hitches on a real phone are unmeasured, so `?`.",
   "e": "codex/perf-portrait.json, codex/perf-landscape.json, opus review notes (fps)"
  },
  "P7": {
   "s": "All three parts seen, partly assisted. Death and restart worked for both (the Boot Hill banner, a wake at the post, full health). Codex's fresh run did chapters 1 and 2 by hand, then the room's story checker took that real level-4 save to level 20, the Silver Queen hand-in and all three shots of the closing roll (\"Brasscap Mesa\", \"Thank you for riding\"); both saw the Queen die in a live fight (\"The Silver Queen Falls\").",
   "w": "No unassisted run reached the boss: the checker teleports and scripts damage, XP and quest events and needed two save reloads (Rosa, Wen), and both Queen fights used the room's `queen` flag and bot. The Deacon, mid-campaign, was not beaten by Opus's shoot-and-roll bot.",
   "e": "opus/cap/p-73-dead.png, opus/cap/p-82-queen-end-strip.jpg, codex/death.png, codex/wake.png, codex/queen-kill.png, codex/story-check.log, codex/story-final-state.json, codex/story-ending-card.png, codex/story-final-chapter.webm, room:src/game/queen.ts, room:NEXT.md"
  }
 },
 "verdict": "Brasscap Mesa plays like an MMO zone at the solid indie bar, with real heart. A fresh save gets a sheriff, a job, a fight, a timed happening and level 4 within fifteen minutes; the town's quests, shop, journal, map, records and dailies all work in one handsome skin; the canyon crossings and rim courses make the terrain itself play; and the Silver Queen hunting the train is the clip someone would ask about. What keeps it below the top band is how it feels from moment to moment: the camera lives inside the scenery, the drifter and his horse snag on porches and fences, group fights and burrowed wyrms give no fair read, the phone fight HUD is crowded, the opening's hunts and level-4 gate point poorly, the Deacon is a wall mid-campaign, and the open mesa between its fine set places is thin. Fix the lens, the snags and the fight reads first; most of the rest is polish on a zone that is already fun.",
 "top_strengths": [
  "The Silver Queen on the train. A real set piece: a serpent hunting the looping train through tunnels and over the river, with called dives, side swaps and a brake phase on the trestle. Both reviewers saw her die; Opus won with the drifter on 47 HP.",
  "The canyon is a route you play. The Longrope deck, the Coach Bridge, Rim Run's gates on the rim and Pruitt's fence each ask for a different skill (aim, target switching, clean movement), and each keeps a personal best.",
  "Happenings with a clock, a fail branch and a signal. Stranded Stage failed on time, Wanted Man paid out or failed on a death, each with a card, a timer and a light pillar, and they turned up on their own in the first ten minutes.",
  "A full MMO system set that works first time. Larkin, Fitch, Pruitt and Quint each have a job; offer cards, reward choices, a shop with compare, the journal, a legend map, records and dailies form one working chain in one brass-and-leather skin.",
  "Worlds that read at a glance in one style. The sunset town, the red canyon and river, Perdition, the lantern Hollow and the crystal Mother Lode change shape, colour and light, backed by five bands of foes with a rare for every common."
 ],
 "top_gaps": [
  "The lens. It sits inside tents, porches and shack walls and puts the foe behind the hero or a wall; it taxes every fight and every turn (M7, G4, P4, P3).",
  "Fights with no fair read. Burrowed wyrms killed a geared level-8 drifter in 12 s from under a building, three to four foes hit at once at the Stranded Stage, and the Wanted Man got lost in a neighbouring camp (M7, W6, W11).",
  "The Deacon wall. The first boss stood out of reach in his tower and took little from a shoot-and-roll player in 100 s; a real player stalls here mid-campaign (W5, M7, M12).",
  "Snags. Walls, fences, the Pruitt yard and the ranch bank stop the drifter and the horse dead; a slide-along and clearer paths would make travel clean (W10, M8).",
  "The opening's direction and the level-4 gate. The hunt marker sits between packs, two counters count one kill, and the gate after chapter two does not point at the payable daily behind \"Nothing new on the board\" (W1, W3, M2, M3, M6, U9).",
  "The phone fight HUD. 10 to 13 thumb buttons with guns out, cards and toasts in the middle, a prompt under reload, and first-person guns splayed under the buttons (U3, U4, M7, M9).",
  "The Queen's dead stretches. Long tunnel legs and waits for a clear shot leave the roof player with nothing to do; give a real action while she is out of reach (W5, W12, M12).",
  "The empty plain and unhinted finds. Even, sparse scatter and box mesas thin the walks; clues to caches and vistas before their prompt would pull players off the road (W8, W9, G2, P3).",
  "Danger that reads too late. The higher-level sides of the rim and the Coach Bridge are not flagged from the road, and a low-level visitor has no safe pull-out (W2, W4, W10, M2).",
  "Town repetition, one hour, one weather. The same saloon line from two people, a reused summons, no adventurers beside you, no day and night and one storm: fewer reasons the world feels alive or worth a return (M1, M11, A7)."
 ],
 "fix_first": [
  "No P row scored 0 to 2.",
  "Talk camera: Fitch's close-up framed an empty street at normal range (the room's notes name only Wen).",
  "Shop on the phone: the sell quantity stepper did not take taps, and a tap during the item sheet's slide is swallowed.",
  "The interaction pill is drawn under the reload button in both phone layouts.",
  "The Deacon is not reachable for a shooter from the nave floor.",
  "Dust wyrms surface inside Perdition's buildings and kill with no read.",
  "Campaign stalls: Rosa's hand-in and Wen's first offer stopped the assisted run until the save was reloaded.",
  "The board says \"Nothing new\" while it can pay a daily, and the level-4 gate does not point to it.",
  "Hint words follow the last input device, so touch players read \"H\" or \"Click\".",
  "Dev side, not player facing: bare Vite on an unbaked tree stalls the loader with a parse error (run the bake), and a `?at` point inside rock falls forever (validate it)."
 ]
}
```
