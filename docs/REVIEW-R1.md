# Zone review, round 1: Brasscap

> Written by: Claude (Opus 5.5 merger lane)

A review of this game as an MMO zone, made 2026-12-01 at commit
`6bb9a5f`. Two reviewers played it separately and scored 56 criteria
out of 10 in six groups (G graphics, W zone and content, M a good and
fun MMO, A animation and detail, U UI and HUD, P polish); a third
merged the two. A `?` means nobody had the evidence to score it. Read
"Top ten gaps" and "Fix-first" for what to do next; `BORROW-R1.md`
beside this file is the build brief that follows from it.

**Evidence paths.** `O/` and `C/` are the Opus reviewer's shots and
logs and the Codex reviewer's captures and logs; they are kept outside
this repo. `CS/` and `Z/` are this repo at the commit above, and `M/`
is its `docs/media/`.

## Score table

`?` means not measured. O and C are the drafts; M is merged.

| Id  |  O |  C |  M | Criterion (short)                          |
|-----|---:|---:|---:|--------------------------------------------|
| G1  |  7 |  8 |  8 | Look and feel, own style, wow              |
| G2  |  6 |  7 |  6 | Detail of the zone, set dressing           |
| G3  |  7 |  8 |  7 | Light and image                            |
| G4  |  5 |  7 |  5 | Composition, road and edges                |
| G5  |  7 |  8 |  8 | Biomes distinct                            |
| G6  |  6 |  7 |  6 | Effects                                    |
| W1  |  7 |  7 |  7 | First five minutes                         |
| W2  |  8 |  8 |  8 | Zone depth                                 |
| W3  |  7 |  8 |  7 | Zone quests                                |
| W4  |  7 |  8 |  7 | Zone enemies, rares, elites                |
| W5  |  7 |  8 |  7 | Special bosses                             |
| W6  |  7 |  7 |  7 | Combat activities                          |
| W7  |  8 |  8 |  8 | Non-combat activities                      |
| W8  |  6 |  7 |  6 | Exploring pays                             |
| W9  |  7 |  6 |  6 | Density and flow (timed)                   |
| W10 |  5 |  5 |  5 | Built well, traverse cleanly               |
| W11 |  8 |  7 |  7 | Happenings                                 |
| W12 |  8 |  8 |  8 | Pillars, signature moment                  |
| M1  |  4 |  5 |  4 | Feels alive like an MMO                    |
| M2  |  7 |  8 |  7 | Levels, bands, con colours, givers         |
| M3  |  8 |  8 |  8 | A hub                                      |
| M4  |  6 |  6 |  6 | Quests, chat, shops as systems             |
| M5  |  6 |  6 |  6 | Loot and economy                           |
| M6  |  6 |  7 |  6 | Core loop                                  |
| M7  |  4 |  5 |  4 | Combat is fun and fair                     |
| M8  |  6 |  7 |  6 | Movement and mounts                        |
| M9  |  6 |  7 |  6 | Camera controls (the camera rule (third person, first person while the bow is drawn))                      |
| M10 |  7 |  8 |  7 | Audio (coverage only)                      |
| M11 |  4 |  6 |  5 | World systems and return                   |
| M12 |  6 |  7 |  6 | Verdict: play another zone?                |
| A1  |  6 |  7 |  6 | Main character model                       |
| A2  |  5 |  7 |  6 | Main character motion                      |
| A3  |  6 |  7 |  6 | Combat animations                          |
| A4  |  7 |  7 |  7 | Enemy models                               |
| A5  |  6 |  7 |  7 | Enemy animations                           |
| A6  |  5 |  7 |  6 | NPC models                                 |
| A7  |  4 |  5 |  4 | NPC animations                             |
| A8  |  6 |  7 |  7 | Mounts and creatures                       |
| U1  |  2 |  2 |  2 | Title screen                               |
| U2  |  3 |  4 |  3 | Loading screen                             |
| U3  |  5 |  4 |  4 | HUD minimal                                |
| U4  |  ? |  ? |  ? | HUD on the phone                           |
| U5  |  6 |  7 |  6 | HUD on desktop                             |
| U6  |  7 |  7 |  7 | Minimap                                    |
| U7  |  7 |  7 |  7 | World and zone map                         |
| U8  |  7 |  7 |  7 | Character and inventory                    |
| U9  |  7 |  8 |  7 | Quest HUD and log                          |
| U10 |  4 |  5 |  4 | Chat and shop UI                           |
| U11 |  6 |  7 |  7 | Hints once, no dev chrome                  |
| P1  |  7 |  7 |  7 | No placeholder                             |
| P2  |  6 |  7 |  6 | No slop                                    |
| P3  |  ? |  7 |  6 | Every seen m², 360° orbit                  |
| P4  |  5 |  6 |  5 | Physics                                    |
| P5  |  7 |  6 |  6 | Stability                                  |
| P6  |  ? |  ? |  ? | Frame rate at phone size                   |
| P7  |  6 |  7 |  6 | Sanity check of done                       |

## Category scores

| Category                      | Score | ? count |
|-------------------------------|------:|--------:|
| G Graphics                    |  6.67 |       0 |
| W Zone, content, world        |  6.92 |       0 |
| M Good and fun MMO            |  5.92 |       0 |
| A Animated and detailed       |  6.12 |       0 |
| U UI and HUD                  |  5.40 |       1 |
| P Polished, no slop           |  6.00 |       1 |
| **Overall**                   |  6.17 |       2 |

## Disagreements

Only one row differed by 3 or more or had a single `?`. U4 and P6
were `?` in both drafts, as the anchors ask, and stay `?`.

| Id | Opus | Codex | Merged | What settled it                    |
|----|-----:|------:|-------:|------------------------------------|
| P3 |    ? |     7 |      6 | Merger's eight-bearing orbits      |

P3: Codex's 7 rested on a four-bearing orbit at the spawn on Main
Street, the zone's hero view; Opus shot no orbit. The merger orbited
seven places off and on the road (the Lazy K, Brasscap Halt, Perdition,
Underhalt, behind Pruitt's, the open range, behind Main Street). The
Lazy K, Perdition and Pruitt's held in every direction, but building
backs are plain, the range is dust and scrub, Underhalt is murky all
round, and two Halt bearings were wall. That is decent, finished, and
not everywhere polished: 6.

Rows that differed by 2 (G4, M11, A2, A6) were settled from the evidence
too: G4 at 5 because the merger's orbits reproduced the camera in rock
and wall; A6 at 6 after Opus's talk close-up (clean costumes, slab
faces); A2 at 6, between Opus's stills and Codex's clip; M11 at 5,
reasons to return against no day, night or second weather.

## Notes per criterion

### G: Graphics

**G1, 8** (Look and feel, own style, wow). Strength: The first frame is
a real hook: a long gold sunset, violet shadows raking across the stage
road, the backlit BRASSCAP water tower, lamps under the boardwalk
awnings and a banded red mesa behind. The faceted low-poly Leone palette
holds from the town to the Mother Lode, the drifter belongs in the same
picture, and none of it reads as AI concept art. The merger's eight-
bearing orbits at the Lazy K and Perdition held the look in every
direction.
Weakness: People are the weak link of the look: talk close-ups show slab
faces with painted rectangle eyes and brick hands. Open range between
set pieces is flat dust and repeated scrub, sunlit windows bloom to
blocks of gold, and close combat can turn the opening composition into
the drifter's back and the nearest bush.
Evidence: o/p-load-1.png, o/h23-to-pruitt2.png, o/h04-talk.png,
c/04-fresh-trailhead.png, c/11-coyote-fight.png, media/golden/main-
street.jpg, m/orbit-lazy_k.jpg, m/orbit-perdition.jpg

**G2, 6** (Detail of the zone, set dressing). Strength: Built places are
dense and right: Main Street has wanted posters, barrels, wagons, wells,
telegraph wire and signage; Pruitt's homestead has log walls, a
woodpile, porch lamps and a windmill; Candlewick has lantern strings;
wheel spokes, rail sleepers and mine equipment tell how the town makes
its living. Perdition's Grand Hotel and gallows hold up close.
Weakness: Between places it is one dust colour with the same three scrub
and cactus props, and the mesa walls are one striped material at every
scale. Building backs off Main Street are plain plank boxes, crates at
the fence read as bare boxes, and the foreground foliage is far simpler
than the telegraph and rail fittings beside it.
Evidence: o/h11-oldscratch2.png, o/h25-fence-start.png, c/05-stage-
road.png, c/44-fence-approach.png, media/golden/town-from-above.jpg,
media/zone/sump.jpg, m/orbit-range.jpg, m/orbit-townback.jpg

**G3, 7** (Light and image). Strength: One long low sun gives every shot
long shadows, warm rim light and a gold-to-violet sky, and lamps and
windows glow. Mine practicals, the blue-lit silver of the Mother Lode
and the dust haze give places their own light sources, so height and
time of day read at once.
Weakness: The mines are dim and flat: the media's own captions mark the
Sump, Underhalt and Crowe as weak, and the merger's Underhalt orbit is a
murky purple-brown with lanterns as the only shape. Sunlit storefronts
bloom to uniform gold, deep spaces lose floor and enemies in one shadow,
and the storm is a beige wash rather than a front rolling in.
Evidence: o/p-load-1.png, o/sheet-ending.png, o/sheet-voss.png,
c/04-fresh-trailhead.png, media/golden/mother-lode.jpg,
media/golden/storm.jpg, media/zone/underhalt.jpg, m/orbit-underhalt.jpg

**G4, 5** (Composition, road and edges). Strength: The stage road from
the North Trailhead frames the town and water tower on purpose, Mission
Butte shows from the homestead, and the golden frames from the rim, the
trestle and the bench have clear near and far layers.
Weakness: The camera does not keep out of geometry. Walking into a slope
on Telegraph Hill filled the whole screen with flat orange; backing
toward a building left the drifter half-transparent against a wall; at
Brasscap Halt two of eight bearings were a station wall or canyon rock,
and by Pruitt's the boom pushed into the drifter's hat. Close fences and
vegetation collapse the camera, and the media index lists many angles
dropped because "rock filled the frame from every bearing".
Evidence: o/h36-climb.png, o/h40-look-north.png, c/11-coyote-fight.png,
c/44-fence-approach.png, media/README.md ("What is not here yet"),
m/orbit-brasscap_halt.jpg, m/orbit-pruittback.jpg

**G5, 8** (Biomes distinct). Strength: The three stacked worlds read at
a glance: gold mesa tops with boardwalk towns and ranches, the red
canyon with stratum walls, the green Sorrow and the railroad, and blue-
black mines with lantern strings or cold silver crystal. Mission Butte's
white church and Perdition's grey boards are their own places; the
merger's orbits at the Lazy K, Brasscap Halt, Perdition and Underhalt
are four different pictures.
Weakness: Inside each world the smaller regions blur: Telegraph Hill,
the Lazy K and the Needles share scrub, dust and the same wall, so the
stage road to Telegraph Hill border reads more from the region label
than the ground. The mine levels other than the Mother Lode share one
dark palette.
Evidence: o/media-golden-0.jpg, o/media-golden-1.jpg, c/40-pruitt-west-
road.png, media/golden/lazy-k.jpg, media/golden/canyon.jpg,
media/golden/mother-lode.jpg, m/orbit-lazy_k.jpg, m/orbit-
brasscap_halt.jpg, m/orbit-underhalt.jpg

**G6, 6** (Effects). Strength: Telegraphs are big dashed rings with "GET
CLEAR", rifle shots leave tracers, revolvers flash, footfalls kick dust,
the maul's quake ring reads and the Queen's death throws silver glitter.
The storm changes the depth of the whole canyon, and train and Queen
clips share one soft smoke and spray treatment.
Weakness: The player's hit flash turns the whole drifter into a flat
white silhouette (seen again in the merger's orbit fights), damage
numbers pile into a cloud, and thick combat effects can hide small
targets in first person. The dust storm is a static haze and water is a
flat tint.
Evidence: o/sheet-sorrow.png, o/h07-fight1.png, o/u-voss-1.png,
c/38-gallery-live.png, media/combat/maul-quake.jpg, media/clips/silver-
queen.mp4, m/orbit-range.jpg

### W: Zone, content, world

**W1, 7** (First five minutes). Strength: You spawn on the stage road
looking at the town with "End of the Line" on the tracker; within 30 s
four places are discovered, Larkin gives the hunt a reason in a close-
up, and the hint says what the thumbs do. Both runs had a coyote hunt,
hand-in and Fitch's offer inside the first three minutes.
Weakness: The hunt sends you back out after a strong arrival, then asks
for six of the same kill. The first fight sits 100 m from a rustler camp
and the elite Old Scratch with a pack (Opus died at 141 s, still level
1), and there is no horse until mq03, so the first ten minutes are on
foot.
Evidence: o/sheet-boot.png, o/h04-talk.png, o/h11-oldscratch2.png,
c/04-fresh-trailhead.png, c/08-sheriff-talk.png, c/19-sheriff-
reward.png, W9 tables

**W2, 8** (Zone depth). Strength: Three stacked worlds, 18 banded
regions, three mini dungeons (Mission, Hanging Houses, Mother Lode), the
train loop, 13 main quests, 20 side quests, 4 activity intros and 12
bounties, all in one cube. Between them the reviewers fought in nine
regions from the stage road to Underhalt and found none of it filler;
the route works all three heights.
Weakness: The links between levels are harder to see than the
destinations, the open range between camps is thin, and long stretches
became repeated approaches. Later bands were reached with level flags,
so the natural pace between them rests on the zone's own QA; the
dungeons were seen in media only.
Evidence: src/game/data/quests.ts, src/game/rpg/logic.ts (REGION_BANDS),
o/sheet-draw-sorrow.png, o/sheet-voss.png, c/band-13-15-live.png,
c/band-16-18-live.png, c/86-longrope-stairs.png

**W3, 7** (Zone quests). Strength: The main quest is a 13-chapter arc
from the sheriff's dollar a day through ranch, mines and railroad to the
Silver Queen, with written voices ("They pull left. Everything out here
pulls left."), offer cards with objectives and rewards, and a reward
card with XP, money and an item. Side quests have givers with reasons
(Pruitt's cattle, the Doc's venom), and Fitch's gun lesson pays into the
next step.
Weakness: Both reviewers played only mq01 and part of mq02; the chain
end to end is proven only by the zone's teleporting storyrun bot. Six
coyotes then six rustlers is a broad opening, kill counts are region-
scoped without saying so (rustlers north of town did not count), and the
bottle drill needed a post found, an unassigned gun equipped and nearby
enemies worked around.
Evidence: o/h15-collect.png, o/h19-accept-offer.png, c/19-sheriff-
reward.png, c/21-fitch-offer.png, c/33-navy-detail.png, c/44-fence-
approach.png, NEXT.md

**W4, 7** (Zone enemies, rares, elites). Strength: 29 common types, 29
rares, 14 named elites and 8 bosses, banded by region. Camps mix roles
(cutthroats with gunhands, riflemen with dynamiters, bruisers with
shotgunners), and play met coyotes, rattlers, the Ghost Coyote,
Roughrider Captain, riders, burrowing wyrms, sappers and Tinplate
gunners each in their own place.
Weakness: Bands leak: level 7 to 9 Tin Hand Riflemen stand 60 m from the
level 1 to 3 homestead and killed Opus there, and Old Scratch (level 5)
sits on the starting road. Camp borders overlap roads and activities,
and the hardest rares land like event bosses in lesson areas, so elites
are less a soft gate than a hazard you walk into.
Evidence: src/game/data/enemies.ts, o/h11-oldscratch2.png,
o/h43-lowhp.png, c/band-04-06.txt, c/band-07-09.txt,
c/band-10-12-elite.png, media/combat/tinplate-guards.jpg

**W5, 7** (Special bosses). Strength: The Silver Queen is a true set
piece: a segmented silver wyrm hunting the moving train, the engineer
shouting "She is under us. The trestle.", side changes after damage and
a final phase on the trestle; both reviewers killed her (224 s and 245.7
s). Lariat Lou's mounted escort and Voss with ten Tinplates are real
elite fights, the duel with Dandy Jim is letterboxed Leone, and each
boss has a place and a wanted poster.
Weakness: By NEXT.md Boiler Bess has no clean real fight and the Deacon
kills a player who stands still in 14 s. The elite Old Scratch is fought
by accident on the starting road. In the Queen fight the train runs long
tunnels with her underground, and first person spent many frames on
tunnel walls and carriage roofs.
Evidence: o/sheet-queen.png, o/clip-duel.jpg, c/queen-on-train-live.png,
c/queen-phase-two-live.png, c/queen-defeat.png, c/queen-win.txt,
c/band-10-12-elite.png, media/combat/boss-silver-queen.jpg, NEXT.md

**W6, 7** (Combat activities). Strength: Fights come in several shapes:
camps, bounties, timed happenings (Wanted Man, Stranded Stage, Tin Hand
Raid), duels, Fitch's pop-up range, the train-roof fight, three dungeons
and the Queen hunt. The range and a live Wanted hunt each changed what
the player aimed at and why.
Weakness: In play most of these become the same pull of three to nine
enemies. Happenings land on top of ordinary camps so it is hard to tell
what counts; the range treated a zero as a first record and paid more
than Larkin's job. No duel or bounty hand-in was played by hand.
Evidence: o/media-features.jpg, c/38-gallery-live.png, c/39-gallery-
result.png, c/45-ghost-coyote-approach.png, c/manual-raw.txt

**W7, 8** (Non-combat activities). Strength: Three were played by hand:
Pruitt's Fence (countdown, bronze 10.4 s, best kept), Rim Run (five
gates, silver 21.6 s, saved result) and the Old Wire zipline across the
homestead. The media adds a shooting gallery, horse race, handcar, ore
cart, the Longrope bridge, the Long Drop lift, train driving and a
powder range; Codex found two vista lookouts (Long Drop, Longrope) in 15
minutes.
Weakness: Rim Run runs through coyote and rifle range, so a pastime
turns into an escape, and the Old Wire landing ended in a death. Near
the Long Drop the pin and the usable approach are far apart. Most of the
eleven are media only, and Opus's route met no vista in 13 minutes.
Evidence: o/sheet-bottles.png, o/media-features.jpg, c/79-rim-run-
live.png, c/85-rim-run-result.png, c/106-old-wire-use.png, c/65-long-
drop-catwalk.png, media/features/zipline.jpg

**W8, 6** (Exploring pays). Strength: Dime novels (Opus found 2 of 10,
one titled "Deadshot Dan Among the Tin Men"), a Brass Survey Cap in the
Needles, pasture saddlebags at a physical bag west of Pruitt, the Long
Drop lookout, nine collectible kinds and `?` fog pins on the map for the
unexplored.
Weakness: Both reviewers found their finds by accident: the cap by
crossing its radius while dodging. The interface says what you found,
but the world gives faint clues before it, and nothing was hinted by a
trail or a silhouette.
Evidence: o/s-map-p.png, c/88-needles-under-fire.png,
c/97-saddlebag.png, c/65-long-drop-catwalk.png, c/manual-raw.txt

**W9, 6** (Density and flow (timed)). Strength: Both runs had notices
every 5 to 50 s through the opening burst, interactions every 1 to 2
minutes, and two set pieces inside 10 minutes (Stranded Stage at 170 s
and Wanted Man at 557 s for Opus; Long Drop and Rim Run for Codex). It
ebbs: menus and the fence are calm, then a camp, then a race or the
wire.
Weakness: Both runs broke on deaths and retries: four deaths in 13
minutes for Opus, repeated homestead returns and falls for Codex, with
gaps of 60 to 100 s and a single rustler grind from 458 to 557 s. Two of
Opus's notices (Stagecoach Draw, the Sorrow) came from falling off the
mesa.
Evidence: W9 tables below, o/ play log, c/manual-raw.txt, tmp/zone-
review/brasscap-cleanroom-codex/route-notes.md

**W10, 5** (Built well, traverse cleanly). Strength: Town streets and
the stage road read, collision makes the well and buildings solid, and
the waypoint, minimap and map always point somewhere real with NPCs
where the waypoint says. The changes of height give the canyon a real
drop.
Weakness: Mesa edges near quest areas have no lip: walking north out of
town and backing up on Telegraph Hill killed Opus ("A long way down",
"Hard landing"), and the ground below the Long Drop looked walkable
until it sloped into a fatal fall for Codex. Slopes on Telegraph Hill
crawl (4 m in 9 s), the direct line south of town runs into the well,
the Lazy K camp has a 25 m cleft it cannot follow you into, and the map
does not show the lift approach or routes between heights.
Evidence: o/h36-climb.png, o/h37.png, o/sheet-lazyk2.png,
c/53-depot.png, c/65-long-drop-catwalk.png, c/66-canyon-first-look.png

**W11, 7** (Happenings). Strength: Happenings fire on their own with a
banner, a timer card and a fail branch: Stranded Stage ended "out of
time", Wanted Man (Diamondback King, 2:02 to 2:30) ended on the player's
death, and nine kinds are in data, including a dust storm, a raid, a
stampede and a silver strike. Wanted Man also fired for the merger on
the open range.
Weakness: Neither reviewer saw a signal from afar: the event is noticed
from its HUD card with the quarry out of sight. After a fail, the
event's pack stayed and attacked with no card, which confused the
failure state and blocked the gun lesson.
Evidence: o/h36-climb.png, o/media-features.jpg, c/44-fence-
approach.png, c/46-wanted-fight.png, c/51-wanted-remnant.png, m/orbit-
range.jpg

**W12, 8** (Pillars, signature moment). Strength: The brief's pillars
are here and playable: the looping train, a locomotive to drive, the
Queen hunting the rails, quick-draw duels, mines under the mesa, Leone
light, a ridge race and a rope crossing. The Queen on the trestle and
the duel are moments someone would share.
Weakness: Lariat onto the moving train was never built (NEXT.md). The
signature moments sit behind level gates and are easier to enjoy from
staged starts than to reach in the opening, and the rim, canyon and
mines have fewer clear links than landmarks.
Evidence: o/clip-duel.jpg, c/85-rim-run-result.png, c/106-old-wire-
use.png, c/queen-trestle-live.png, media/clips/silver-queen.mp4, NEXT.md

### M: Good and fun MMO

**M1, 4** (Feels alive like an MMO). Strength: Happenings and storms run
without you, the train loops while you are elsewhere, NPCs bark lines on
a cooldown, and an unasked-for Wanted Man made the homestead feel like
it has its own trouble.
Weakness: The 17 named NPCs stand on their marks with no routines, Main
Street has no passers-by, and there are no other adventurers, ghosts,
leaderboards or chat. It feels like a well-dressed single-player town.
Evidence: src/game/rpg/npcs.ts, o/h16-mainstreet.png, c/07-sheriff.png,
c/system-screen.txt, media/clips/train-ride.mp4

**M2, 7** (Levels, bands, con colours, givers). Strength: Levels come
from kills and quests (level 1 to 3 in 13 minutes), the first hand-in
gives level 2 and opens Fitch's offer, region banners name the band
("Telegraph Hill, Lv 1-3"), nameplates lead with the level, givers show
yellow and grey markers, and shops lock gear by level.
Weakness: The world does not respect the bands (see W4): an elite can be
far above the commons beside it. The marker colours take some inference,
and Opus saw no grey versus yellow difference in play.
Evidence: o/h23-to-pruitt2.png, o/h07-fight1.png, c/10-west-stage-
coyotes.png, c/19-sheriff-reward.png, c/40-pruitt-west-road.png,
src/game/rpg/logic.ts

**M3, 8** (A hub). Strength: Brasscap is a full hub: sheriff, bounty
board with wanted posters, saloon, gunsmith, Quint Mercantile, Doc
Halloran's, Reed Livery, the depot and the Long Drop, all found within
30 s, a hitching post for travel, and Larkin, Fitch and Hester speaking
in character.
Weakness: It is quiet: the staff stay at their posts and there is no
crowd. The bounty board said it had nothing at level 1 although its
poster prop looks open for business.
Evidence: o/l-town.png, c/07-sheriff.png, c/09-bounty-board.png,
c/20-gunsmith-street.png, c/22-shop-buy.png

**M4, 6** (Quests, chat, shops as systems). Strength: Accept (offer
card), track (tracker and map line), turn in (reward card), talk (close-
up with typewriter text), equip, buy and sell (quantity stepper) all
worked by hand for both reviewers.
Weakness: There is no chat system at all, half of what this row asks.
Full bags refuse a hand-in (NEXT.md), and the first gun arrives in the
bags with a separate two-slot equip choice before its lesson.
Evidence: o/h19-accept-offer.png, o/s-sell-detail.png, c/23-pelt-
sold.png, c/24-knife-bought.png, c/27-journal.png, c/33-navy-detail.png

**M5, 6** (Loot and economy). Strength: Drops are thematic (pelts,
rattler skin, tin scrap, a Tin Hand badge, a Miner's Pick), pelts sell,
quest pay is dollars, XP and tonics, the gunsmith's list shows upgrades
by level, and race money bought and equipped Quint's Camp Hatchet.
Weakness: Early money is tight ($5 to $46 in 13 minutes; a pelt is $3)
and competes with the free quest gun. NEXT.md says shops stop stocking
upgrades at level 17, so the late sink runs dry. Loot toasts are the
only loot feedback.
Evidence: o/s-shop-p.png, o/s-sell-p.png, c/12-coyote-kill.png,
c/113-hatchet-comparison.png, c/114-hatchet-equipped.png, NEXT.md

**M6, 6** (Core loop). Strength: The loop exists: kill, level, sell
pelts, buy or equip the Navy pair, take harder camps. Activities end on
a medal and a best, and Codex's session had a clean Rim Run payoff.
Weakness: Opus's 13-minute session ended in a death to a level 7 to 9
rifleman, not a payoff; the climb from level 1 is slow and punishing.
The second main step stalled the loop on a gun slot, a fence prompt and
a nearby event.
Evidence: W9 tables, c/19-sheriff-reward.png, c/33-navy-detail.png,
c/85-rim-run-result.png, o/h43-lowhp.png

**M7, 4** (Combat is fun and fair). Strength: Telegraphs are drawn and
named ("GET CLEAR"), the roll clears them, there are hurt-direction
marks and coach lines ("Under fire, keep moving"), and the Bowie lunge,
recoil, armour and tonic cooldowns ask for different play. The zone's
roll bot beat Voss and the Queen.
Weakness: The two-attacker rule is broken everywhere: five on Opus at
level 1 (Old Scratch's pack), five rustlers at level 2, four Tin Hands
at the Lazy K, six to nine at the Narrows, ten Tinplates with Voss;
Codex drew the Ghost Coyote, its escort and rattlers at the gun lesson.
Opus died four times by hand in 13 minutes, a level 5 geared drifter
died in 20 s to a band-correct camp, and ranged aim is hard on animals
at your feet.
Evidence: o/h11-oldscratch2.png, o/h32-gunfight.png, o/sheet-lazyk.png,
c/45-ghost-coyote-approach.png, c/51-wanted-remnant.png, c/52-wanted-
remnant-after.png

**M8, 6** (Movement and mounts). Strength: Run, sprint, roll, jump,
ladders, cliff lifts, ziplines, ore carts, a handcar, the horse and the
train are all in. On foot the drifter crosses Main Street in seconds,
the Old Wire takes over the body plausibly, and a staged horse test
vaulted into the saddle, turned and jumped on the same inputs.
Weakness: No horse for the first ten minutes, slopes slow the drifter to
a crawl (4 m in 9 s on Telegraph Hill), the mounted sprint stalled
against the ranch porch, and melee target-follow needs care near cliffs.
Evidence: o/h36-climb.png, o/clip-gallop.jpg, c/106-old-wire-use.png,
c/horse-mounted-live.png, c/horse-mounted.mp4, c/horse.txt

**M9, 6** (Camera controls (the camera rule (third person, first person while the bow is drawn))). Strength: The camera rule (third person, first person while the bow is drawn) is met: drawing the
revolvers swings to first person with both guns up and a crosshair in
about a second, holstering returns to third person, melee stays third
person, and ADS is a clear step beyond the draw.
Weakness: On desktop, aim is held on the right button, not toggled
(kbm.ts sets aim on mousedown and clears it on mouseup; the hint says
"hold"). First person at melee range fills the screen with an enemy's
torso.
Evidence: o/h21-draw-1.2s.png, o/l-aim.png, c/34-pistol-portrait.png,
c/126-desktop-right-held.png, c/127-desktop-right-released.png,
c/desktop-aim.txt, src/input/kbm.ts

**M10, 7** (Audio (coverage only)). Strength: Coverage only, not heard.
Music states for explore, town, mine, combat, duel, boss and victory;
about 95 synthesised effects with firearm classes and surface footfalls
mapped to cues; ambience beds for wind, canyon, cave, storm, town, river
and fire; the trailers carry the game's own score.
Weakness: All of it is procedural, and NEXT.md says nobody has heard a
whole session; weight, mix and transitions are unmeasured until Jake
listens.
Evidence: src/audio/music.ts, src/audio/sfx.ts, src/audio/ambience.ts,
src/game/audiobridge.ts, NEXT.md

**M11, 5** (World systems and return). Strength: Reasons to return
exist: personal bests on every course (Codex went back and lifted the
gallery from 0 to 20), Old Thunder and Gentleman Ash at level 20,
bounties, dime novels and the survey caps, repeat happenings, hitching-
post travel, and the ending toast names them.
Weakness: No day and night by design (the sun never moves) and the dust
storm is the only weather. No resets or meta clock, and once vendor
upgrades run out the economy gives repeat play little to spend on.
Evidence: media/README.md, src/game/queen.ts, c/118-gallery-retry-
result.png, c/93-travel-arrival.png, media/golden/storm.jpg, NEXT.md

**M12, 6** (Verdict: play another zone?). Strength: Both reviewers
would: the railroad chase, the vertical spaces and the Western fantasy
are strong enough to want another zone built this way.
Weakness: Both would want the opening fixed first: unfair pulls, band
leaks, event remnants on the tutorial and edge deaths in the first
quarter hour would lose many players before the train and the Queen.
Evidence: the play as a whole, c/129-quit-result.png, c/queen-defeat.png

### A: Animated and detailed

**A1, 6** (Main character model). Strength: The drifter reads at once,
even from behind: wide hat, red kerchief, bandolier, split duster,
holsters, on style; the drawn Navies have their own first-person models.
Weakness: The face is a dark block with no features and the hands are
bricks (plain again in the merger's pause capture). Neither reviewer saw
gear change the model, though hat, coat and boot slots exist.
Evidence: o/h23-to-pruitt2.png, o/s-character-p.png, c/29-rider.png,
c/34-pistol-portrait.png, m/m-pause-0.png

**A2, 6** (Main character motion). Strength: Starts are prompt, run,
roll, jump and land poses read, the duster swings, landings kick dust
and dip the camera, and the Old Wire has its own climb and hang pose.
Weakness: Close turns in the hatchet fight carry the drifter much
farther than the first step suggests, slopes slow to a crawl, and on
slopes and by props the camera tucks in until feet and ground are out of
frame, so feet on slopes went unjudged. The white hit flash hides the
body.
Evidence: o/h07-fight1.png, c/05-stage-road.png, c/106-old-wire-use.png,
c/119b-hatchet-fight.png, c/hatchet-motion.mp4

**A3, 6** (Combat animations). Strength: Hit-stop on heavy hits and the
Queen's death, camera shake, a maul quake, fanned revolvers, two-handed
first-person guns with recoil and a reload, Bowie hits that make enemies
flinch, a hatchet chain that drives the body forward, and a slowed beat
on death.
Weakness: First-person arms and guns are coarse blocks, the sabre arc
"does not read in a still" by the media's own caption, and fast slashes
blur into aim correction and lunges whose reach is hard to judge.
Evidence: o/sheet-bottles.png, media/combat/revolvers-fan.jpg,
c/11-coyote-fight.png, c/hatchet-motion.mp4, media/clips/revolvers.mp4

**A4, 7** (Enemy models). Strength: Types are distinct by silhouette:
coyotes, rattlers, knife rustlers, Tin Hands in tin breastplates and red
bandanas, bucket-helmed Tinplate guards, riders, wyrms, scorpions,
cougars and the Silver Queen as a huge segmented crystal tower.
Weakness: Human enemies share one faceless body and proportions, so
hats, gear and nameplates do the work on a small screen; rustlers are
dark featureless shapes up close, and mine darkness hides the
differences.
Evidence: o/media-combat-0.jpg, o/media-combat-2.jpg,
o/h32-gunfight.png, c/band-10-12-elite.png, media/combat/tinplate-
guards.jpg, media/combat/deep-wyrms.jpg

**A5, 7** (Enemy animations). Strength: Wind-ups are telegraphed with
rings, coyotes run and lunge, riders circle, wyrms burrow and surface,
the Queen dives and rises, and enemies flinch to hits; Codex's clip
shows the coyote motion in play.
Weakness: Stacked animals make individual tells hard to track (two wyrms
converged on one point at Perdition), and at the Lazy K enemies stood on
the lip and never tried to reach the drifter in the cleft below.
Evidence: c/hatchet-motion.mp4, c/band-07-09-b.png, c/band-07-09.txt,
o/sheet-sorrow.png, o/sheet-lazyk2.png, media/clips/silver-queen.mp4

**A6, 6** (NPC models). Strength: Each named NPC is recognisable by
costume and role: the sheriff's star and hat, Fitch's apron and beard,
Hester Pruitt's blue dress, Dandy Jim's red coat and feather, Kenji Sato
at the halt; faces and hats share the drifter's and the town's
construction.
Weakness: The talk close-up pushes into faces that are flat slabs with
rectangle eyes, and at that distance they look unfinished; bodies share
proportions and simple hands.
Evidence: o/h04-talk.png, o/h15-collect.png, o/h17-fitch.png, o/clip-
duel.jpg, c/08-sheriff-talk.png, c/43-pruitt-talk.png

**A7, 4** (NPC animations). Strength: NPCs turn toward the drifter, talk
close-ups give a gesture (the sheriff's raised hand), and NPCs bark
lines; Hester's porch and Fitch's doorway give the idles context.
Weakness: No routines, errands or walking townsfolk: NPCs stand on their
marks between visits and do not react together to the world. NEXT.md
notes the talk camera fails for Wen in her cage.
Evidence: o/h04-talk.png, c/07-sheriff.png, c/43-pruitt-talk.png,
src/game/rpg/npcs.ts, NEXT.md

**A8, 7** (Mounts and creatures). Strength: The bay has a readable seat
and head, moves its legs through a turn, and comes with vault and
dismount poses (ridden by Codex); Lariat Lou rides in a fight, and
coyotes, perched birds, articulated wyrms and the Silver Queen each move
their own way.
Weakness: The bay's large facets read better at a distance than against
a porch, and vultures circle above the frame and never read (the media
dropped them).
Evidence: c/horse-mounted-live.png, c/horse-mounted-turn.png, c/horse-
mounted.mp4, o/clip-gallop.jpg, o/sheet-draw-sorrow.png, media/README.md

### U: UI and HUD

**U1, 2** (Title screen). Strength: The loading card names the zone in a
good serif on an ember gradient, and the pause screen is branded.
Weakness: There is no title screen: the game boots straight from the
loading card into play, with no continue, new game or settings first.
"Save & Quit to Title" opens a confirm whose Quit button is invisible
and inert (opacity 0, pointer-events none; Codex on desktop, the merger
again on phone portrait), so even the way back to a title is broken.
Evidence: o/p-boot-1.png, o/sheet-boot.png, c/02-loading.png,
c/128-quit-modal.png, c/quit-css.txt, c/title-check.txt, m/m-quit-
modal.png

**U2, 3** (Loading screen). Strength: Frontier flavour lines ("Saddling
up", "Raising the mesa", "Laying track", "Ride out") and a gold progress
rule in the zone's type.
Weakness: A plain gradient with two words and a bar: nothing to look at,
far from "the detailed loading screen".
Evidence: o/p-boot-1.png, c/01-title.png, c/02-loading.png,
src/game/game.ts

**U3, 4** (HUD minimal). Strength: Exploring in portrait is fairly
light: a plate, the minimap, one tracker line and four small menu
buttons. Region cards time out, activities take over one card, and
combat targeting and ammo appear with play.
Weakness: HP and its number are always on, even in town; region and
"Discovered" banners and the event timer card sit mid-screen; quest,
loot and discovery toasts stack five deep; and the first-person fight
HUD grows to ten or more buttons.
Evidence: o/h23-to-pruitt2.png, o/sheet-lazyk.png, o/sheet-voss.png,
c/04-fresh-trailhead.png, c/38-gallery-live.png, m/orbit-range.jpg

**U4, ?** (HUD on the phone). Strength: `?` per the anchors. Measured in
emulation: every visible button is at least 44 CSS px and no boxes
overlapped in either reviewer's layouts; the melee kit shows six to
seven actions, landscape puts the minimap top-left and menus top-right
with no overlaps, and the core slots (primary, jump, roll, skills) hold
between stances.
Weakness: With the Navy pair drawn there are nine buttons, and the late
kit adds up to twelve; the weapon buttons swap slots on draw and reload
and aim appear, which Opus read as buttons moving. The landscape primary
is 92 px, about 23 % of the height. Touch feel and safe areas need an
iPhone.
Evidence: o/h21-draw-1.2s.png, o/sheet-ld.png, c/120-portrait-gun.png,
c/122-landscape-gun.png, c/portrait-gun-layout.json, c/landscape-gun-
layout.json, m/check-hud-faces.jpg

**U5, 6** (HUD on desktop). Strength: Desktop has its own HUD: a keyed
bottom hotbar with HP above it, minimap and tracker top-right, panels as
centred windows with a side nav and a full zone map; the phone's stick
and second trigger drop away.
Weakness: The bar and type are small for 1440x900, the tray and stat
readout stay on when nothing is fighting, aim is a right-button hold,
and it is a light HUD rather than GW2 or Black Desert density (no target
of target, buffs, party or chat frames).
Evidence: o/media-hud-d.jpg, c/124-desktop-idle.png, c/125-desktop-
map.png, c/126-desktop-right-held.png, c/desktop-layout.json

**U6, 7** (Minimap). Strength: A round parchment minimap with contour
shading, `?` and `!` pins, the tracked objective, the player arrow and
the region name below; tapping it opens the map, and it showed which
side of town held the next step.
Weakness: The parchment is low contrast, dots crowd around Main Street,
enemies are not shown, it says nothing about height, and at Underhalt it
is a brown smear.
Evidence: o/h23-to-pruitt2.png, o/sheet-voss.png, c/20-gunsmith-
street.png, c/44-fence-approach.png, src/ui/minimap.ts

**U7, 7** (World and zone map). Strength: A parchment zone map with
contours, the tracked objective as a labelled pin with a dotted route,
`?` fog pins, hitching posts, a full legend, zoom, pan and centre.
Single-zone clean room, so capped at 8.
Weakness: Labels collide with pins, the three stacked worlds share one
top-down sheet with no height, so mine and canyon routes are hard to
plan, the portrait crop hides context until zoomed out, and the open
legend covers part of the map.
Evidence: o/s-map-p.png, o/sheet-ld.png, c/25-map.png, c/26-map-
legend.png, media/hud/map-d.jpg

**U8, 7** (Character and inventory). Strength: Clean, consistent panels:
20-slot saddlebags with counts, rarity, sort and stat comparisons, item
detail with Equip I and II and Drop, and a rider sheet with gear slots
round a silhouette, records and the XP bar; equipping the Navy pair
changed the combat HUD.
Weakness: The rider shows a flat paper figure, not the drifter; stats
sit below the fold on a phone; and two unlabelled ranged slots are extra
work for a first gun.
Evidence: o/sheet-screens-p.png, o/s-item-detail-p.png, c/29-rider.png,
c/32-equip-navy.png, c/33-navy-detail.png

**U9, 7** (Quest HUD and log). Strength: The tracker always names the
next step with a count ("Run the rustlers off Telegraph Hill 5/6"), the
journal splits Active, Available and Done, the offer card explains
objectives and rewards, and the map draws the route.
Weakness: Region-scoped kill steps do not say so, the tracker went blank
after a hand-in until the next giver was found, journal secondary text
is low contrast, and an objective can leave you hunting for the
actionable post.
Evidence: o/s-quests-p.png, c/16-coyotes-cleared.png, c/21-fitch-
offer.png, c/27-journal.png

**U10, 4** (Chat and shop UI). Strength: The shop is quick and good: buy
and sell tabs, level locks, prices, a quantity stepper, money and slots
up top, feedback on both transactions, and vendor access from the
dialogue.
Weakness: There is no chat at all: no icon, badge, channel or log, on
the HUD or in the menus (the bubble-like button bottom left is the
lariat). Detail and amount add a tap or two on portrait.
Evidence: o/s-shop-p.png, o/s-sell-detail.png, c/22-shop-buy.png,
c/30-system.png, c/system-screen.txt

**U11, 7** (Hints once, no dev chrome). Strength: Hints come once, in
context, and match the device ("Left thumb walks. Right thumb looks
around.", "Hurt: tap the bottle to drink a tonic.", "Tap the round
map..."), and no dev chrome shows in the player build.
Weakness: Opus saw arrival at Underhalt by travel show the wrong banner
("The Stage Road, Lv 1-3"); the merger's travel there showed "Underhalt
Lv 16-18", so it is intermittent. After an input switch the gun hint
gave desktop words on the portrait HUD, and on desktop it teaches a
hold.
Evidence: o/sheet-boot.png, o/u-underhalt-arrive.png, c/11-coyote-
fight.png, c/40-pruitt-west-road.png, src/game/coach.ts, m/orbit-
underhalt.jpg

### P: Polished, no slop

**P1, 7** (No placeholder). Strength: No grids, stencils or grey stand-
ins anywhere the reviewers or the merger's orbits went; signs, windows,
wheels and the wanted board are finished game assets in one palette.
Weakness: Some props are bare boxes (crates at the fence), building
backs and foliage read schematic beside the dressed fronts, the first-
person gun arms are primitive, and the rider's paper figure says little
about a wardrobe.
Evidence: o/h25-fence-start.png, o/h29-bottles-fp.png, c/44-fence-
approach.png, c/29-rider.png, m/orbit-townback.jpg

**P2, 6** (No slop). Strength: One style from the trailhead to the
Queen: storefronts, text, the shop and the bronze HUD share materials
and language, inside the mines too.
Weakness: Camera inside rock, an intermittent wrong travel banner,
stacked toasts, a purple slab across the Pump House golden frame, black-
purple mine corners and orange bloom that hides form, a plain view by
the well and behind the depot, and a dead Quit button in the system
menu.
Evidence: o/h36-climb.png, o/u-underhalt-arrive.png, c/53-depot.png,
media/golden/pump-house.jpg, media/zone/underhalt.jpg, m/m-quit-
modal.png

**P3, 6** (Every seen m², 360° orbit). Strength: Eight-bearing orbits at
the Lazy K, Perdition and the back of Pruitt's hold up in every
direction: dressed buildings, mesas, poles and props with nothing
missing or broken; Codex's four-bearing orbit of Main Street had detail
on the upper facades away from the hero view.
Weakness: Off the hero routes the polish thins: building backs behind
Main Street are plain plank boxes, the open range is dust and scrub with
dark blob trees against the sun, and Underhalt is murky and flat in
every direction. Near walls the boom fills frames with flat rock or
station wall (two of eight bearings at Brasscap Halt).
Evidence: c/orbit.jpg, m/orbit-lazy_k.jpg, m/orbit-perdition.jpg,
m/orbit-pruittback.jpg, m/orbit-townback.jpg, m/orbit-range.jpg,
m/orbit-underhalt.jpg, m/orbit-brasscap_halt.jpg

**P4, 5** (Physics). Strength: Bodies and the train behave: the drifter
rode the roof for four minutes in the Queen fight with no falls; the
well, wagon and walls collide solidly; falls are recorded as hard
landings or fatal impacts.
Weakness: Camera collision with terrain and trees is poor (screen full
of rock, boom into the hat). A 25 m drop at the Lazy K was survivable
and left the camp unable to follow, the walk snagged on the water tower
legs, and angled contacts by the homestead stopped movement.
Evidence: o/h36-climb.png, o/sheet-lazyk2.png, o/h01-stuck.png,
c/11-coyote-fight.png, c/53-depot.png, m/orbit-pruittback.jpg

**P5, 6** (Stability). Strength: No console errors in any session, no
soft locks; death and respawn always worked, the save survived deaths
and a reload, tsc is clean and 528 tests pass.
Weakness: The Save & Quit confirm button is invisible and pointer-inert
(seen on desktop and phone portrait), unguarded edges kill, and NEXT.md
lists an open edge at the Mission forecourt. Debug teleports into
unloaded interiors fell through the world; that is a debug artefact, as
is the stuck loading card of a raw `vite` run on an unbaked archive
(`npm run dev` bakes first).
Evidence: c/128-quit-modal.png, c/quit-css.txt, m/m-quit-modal.png,
c/loaded-save.txt, c/launch-first-console.txt, Opus build and test
output

**P6, ?** (Frame rate at phone size). Strength: `?` until an iPhone.
Headless on a shared desktop GPU: about 60 fps at every layout. Brasscap
at 402x874: 816 draw calls, 1.94 M triangles, 209 textures, 108 MB heap;
with a gun out about 930 calls and 2.11 M triangles, landscape 1,367
calls and 2.60 M.
Weakness: Those counts are heavy for a phone (NEXT.md agrees), the
samples were short and mostly stationary, and it has never run on a
device.
Evidence: Opus renderer.info notes, c/portrait-gun-layout.json,
c/landscape-gun-layout.json, NEXT.md

**P7, 6** (Sanity check of done). Strength: Death and restart work: seen
many times, respawn at the nearest hitching post with full HP and the
"Gone to Boot Hill" card, gear and quest kept through deaths and a
reload. The Queen fell to real damage for both reviewers ("The Silver
Queen Falls"), and the ending roll exists (crane shots, "Brasscap Mesa:
the line runs free", "Thank you for riding").
Weakness: No fresh run from level 1 to the boss was seen: both boss
fights were debug-boosted (level 20 kit, staged boarding), the zone's
storyrun bot walks by teleport with cheat kills, and the ending was
fired from the page, not reached in play.
Evidence: o/h43-lowhp.png, o/sheet-ending.png, c/19-sheriff-reward.png,
c/loaded-save.txt, c/queen-win.txt, c/queen-defeat.png, c/ending-
preview-thank-you.png, NEXT.md

## W9 timings

Opus: game clock, fresh save, phone portrait, 0 to 800 s.

| t (s) | What                                             | Kind      |
|------:|--------------------------------------------------|-----------|
|     0 | Stage road; town and water tower ahead; quest    | notice    |
|   3-9 | Telegraph Office, Bounty Board, Sheriff, Saloon  | notice    |
|    24 | Sheriff Ada Larkin, close-up talk                | interact  |
|    75 | Coyote pack; fight                               | interact  |
|   116 | Old Scratch (elite), Ghost Coyote (rare)         | notice    |
|   141 | Died to Old Scratch                              | death     |
|   145 | Fitch's Guns discovered on respawn               | notice    |
|   170 | Stranded Stage happening, timed                  | set piece |
|   210 | Turn in to Larkin, reward card                   | interact  |
|   260 | Fitch talk, shop, sell pelts, equip guns         | interact  |
|   294 | Stranded Stage fails, out of time                | notice    |
|   323 | Shooting Gallery discovered                      | notice    |
|   336 | Pruitt Homestead, Telegraph Hill Lv 1-3          | notice    |
|   353 | Hester Pruitt talk                               | interact  |
|   424 | Dime novel 2 of 10                               | notice    |
|   458 | Pruitt's Fence, bronze 10.4 s, best kept         | interact  |
|   491 | Telegraph Hill rustlers, five at once            | interact  |
|   557 | Wanted Man: Diamondback King, 2:02               | set piece |
|   620 | Fell into Stagecoach Draw; Wanted Man failed     | death     |
|   624 | Mercantile, Doc, Depot, the Long Drop            | notice    |
|   644 | Walked off the town edge into the Sorrow         | death     |
|   675 | Reed Livery discovered                           | notice    |
|   755 | Level 3                                          | notice    |
|   790 | Killed by a Tin Hand Rifleman at the homestead   | death     |

Codex: game clock, fresh save, 0:00 to 15:00, in 2.5 minute bins.

| Bin         | Notices, interactions and set pieces             |
|-------------|--------------------------------------------------|
| 0:00-2:30   | town 0:05, Larkin 0:16, coyotes 0:31 and 1:07    |
|             | hand-in 1:55, Fitch and Quint 2:00, gallery 2:15 |
| 2:30-5:00   | gallery run, Pruitt's 3:49, Wanted Man 4:00      |
|             | Hester 4:05; failed and died 4:29                |
| 5:00-7:30   | remnant retry, death 5:32; depot 6:19            |
|             | Long Drop 7:00, canyon vista 7:18 (set piece)    |
| 7:30-10:00  | fall 7:51, gunhand death, Halloran's 8:43        |
|             | Rim Run post 9:48                                |
| 10:00-12:30 | Rim Run silver 10:14 (set piece), Stranded Stage |
|             | Needles cap 10:29, travel, saddlebags 11:26      |
|             | dime novel 11:44, Old Wire 12:13, death 12:23    |
| 12:30-15:00 | hatchet, gallery 0 to 20, Wanted Man 14:36       |

Read together: notices every 5 to 50 s in each opening burst,
interactions every 1 to 2 minutes, two set pieces inside 10 minutes in
both runs, but gaps of a minute or more whenever a death or a retry sent
the player back over the same ground. Opus died four times in 13
minutes; Codex died or fell about six times in 15.

## Top five strengths

1. A nailed Leone sunset look from the first frame, held in a 360° orbit
   at the Lazy K and Perdition, with three stacked worlds that read at a
   glance (G1, G3, G5, P3).
2. Deep content for one zone: 18 banded regions, a 13-chapter main
   quest, 20 side quests, 12 bounties, 8 bosses, 14 elites and 29 rares
   (W2, W4).
3. Movement as play: Pruitt's Fence, Rim Run and the Old Wire played by
   hand with medals and bests, and eight more activities in the media
   (W7).
4. The Silver Queen hunting the moving train, killed by both reviewers:
   a real set piece, with the letterboxed duel beside it (W5, W12).
5. A working quest, trade and gear loop and a full hub: hunt, hand in,
   sell pelts, equip the Navy pair, buy the hatchet (M3, M4, M5).

## Top ten gaps

Ranked by how much fixing each would raise W and M.

1. Fair fights (M7, W1, M6): camps pull three to nine at once and an
   elite with a pack sits on the first quest road. Cap attackers at two
   and stagger the rest.
2. Band leaks and event remnants (W4, M2, W11): level 7 to 9 riflemen
   reach the level 1 to 3 homestead, and a failed Wanted Man's pack
   stays on the gun lesson. Keep bands apart and clear failed packs.
3. Unguarded edges (W10, P4, P5): town, Telegraph Hill and the Long Drop
   drop to death with no lip or warning; add rails, slopes or a ledge
   catch, and mark the safe approaches on the map.
4. The world is not alive (M1, A7): give the 17 NPCs routines, add
   passers-by on Main Street and some async presence.
5. No chat (U10, M4): add the light icon-and-badge chat (NPC lines,
   quest and loot log).
6. Camera in geometry (G4, P4): pull the boom in against rock, walls and
   slopes; never fill the screen with flat wall.
7. No title screen, a bare loading card, a dead Quit (U1, U2, P5): add a
   title with continue and new game, a detailed loading scene, and fix
   the invisible confirm.
8. No day and night, one weather, a dry late sink (M11, M5): even a slow
   dusk-to-lanterns cycle and a few late purchases would add reasons to
   return.
9. Faces and hands (A1, A6): the talk close-up is the worst place for
   slab faces; carve features or pull the camera back.
10. Combat HUD clutter (U3, U4): HP always on, mid-screen banners, five
    stacked toasts and up to twelve buttons in first person; cut to the
    action budget and one toast slot.

## Fix first

No P row scored 0 to 2. Broken or unfair mechanics:

- Save & Quit to Title: the confirm's Quit button (`pb danger`) is
  opacity 0 and pointer-events none, so the player cannot quit from the
  menu (desktop and phone portrait).
- Unguarded mesa edges kill in town, on Telegraph Hill and below the
  Long Drop on the first quest routes; NEXT.md lists one more at the
  Mission forecourt.
- A failed Wanted Man pack stays and blocks the main-story gun drill at
  Pruitt's Fence.
- Level 7 to 9 Tin Hand Riflemen reach the level 1 to 3 homestead, and
  camps pull far more than two attackers.
- Travel arrival sometimes names the wrong region ("The Stage Road, Lv
  1-3" at Underhalt); not reproduced by the merger.
- Desktop aim is a hold, not the the camera rule (third person, first person while the bow is drawn) toggle.
- Boiler Bess has no clean real fight (NEXT.md).

## Verdict

Brasscap Mesa is the deepest clean room either reviewer could picture
for one zone: a nailed sunset Western look that holds in a 360° orbit,
three worlds stacked in a cube, a train you ride, fight on and drive, a
Queen that hunts it, duels, eleven activities with bests, and happenings
with timers. It is close to the bar as a world and below it as a fun
MMO. What stops it is the first quarter hour: camps pull three to nine
at once, bands and failed events leak onto the tutorial, edges kill, and
both reviewers died again and again before level 3, so the payoff sits
behind punishment. Around that, it is a beautiful single-player set (no
crowd, no routines, no chat, no day and night), and the front door (no
title, a bare loading card, a dead Quit button) and the slab faces
undersell what is inside.

## Launch

The reviewers played a copy of this repo at `6bb9a5f` (`git archive`
into a scratch folder, an install there, then `npx vite` on a free
port), at 402x874 portrait with touch and on desktop.

