# Zone review, round 3: Brasscap

> Written by: Claude (Opus merger lane)

A review of this game as an MMO zone, made 2026-12-25 at commit
`5244717`. Two reviewers played it separately and scored 56 criteria
out of 10 in six groups (G graphics, W zone and content, M a good and
fun MMO, A animation and detail, U UI and HUD, P polish); a third
merged the two. A `?` means nobody had the evidence to score it. Read
"Top ten gaps" and "Fix-first" for what to do next; `BORROW-R3.md`
beside this file is the build brief that follows from it.

**Evidence paths.** `O/` and `C/` are the Opus reviewer's shots and
logs and the Codex reviewer's captures and logs; they are kept outside
this repo, as is `X/`, the merger's own shots. `docs/media/` and
`src/` paths are this repo's.

## Scores

**Overall 7.2** out of 10 (7.21), the average of the six categories. Two rows
are `?`: U4 and P6, which need a real iPhone.

| Id | Category                  |    Score | ? | Opus | Codex |
|----|---------------------------|---------:|--:|-----:|------:|
| G  | Graphics                  |     7.33 | 0 | 7.50 |  7.67 |
| W  | Good zone, content, world |     7.83 | 0 | 8.17 |  7.58 |
| M  | Good and fun MMO          |     7.42 | 0 | 7.75 |  7.33 |
| A  | Well animated, detailed   |     7.38 | 0 | 7.25 |  7.62 |
| U  | UI and HUD                |     6.80 | 1 | 7.10 |  7.00 |
| P  | Polished, no slop         |     6.50 | 1 | 6.67 |  6.83 |
|    | **Overall**               | **7.21** | 2 | 7.41 |  7.34 |

### All 56 at a glance

| Id  | Criterion              | Score | Opus | Codex |
|-----|------------------------|------:|-----:|------:|
| G1  | Look and feel          |     8 |    8 |     8 |
| G2  | Detail of the zone     |     7 |    7 |     8 |
| G3  | Light and image        |     8 |    8 |     8 |
| G4  | Composition            |     6 |    7 |     6 |
| G5  | Biomes look distinct   |     7 |    7 |     8 |
| G6  | Effects                |     8 |    8 |     8 |
| W1  | First five minutes     |     8 |    9 |     8 |
| W2  | Zone depth             |     8 |    9 |     8 |
| W3  | Zone quests            |     9 |    9 |     8 |
| W4  | Zone enemies           |     8 |    8 |     8 |
| W5  | Special bosses         |     8 |    8 |     8 |
| W6  | Combat activities      |     8 |    8 |     7 |
| W7  | Non-combat activities  |     8 |    8 |     8 |
| W8  | Exploring pays         |     6 |    6 |     7 |
| W9  | Density and flow       |     8 |    9 |     7 |
| W10 | Built well, traverse   |     6 |    7 |     6 |
| W11 | Happenings             |     8 |    8 |     7 |
| W12 | Pillars, signature     |     9 |    9 |     9 |
| M1  | Alive like an MMO      |     7 |    8 |     7 |
| M2  | Levels, bands, colours |     7 |    8 |     6 |
| M3  | The hub                |     8 |    9 |     8 |
| M4  | Quests, chat, shops    |     8 |    8 |     8 |
| M5  | Loot and economy       |     8 |    8 |     8 |
| M6  | Core loop              |     7 |    8 |     7 |
| M7  | Combat is fun          |     7 |    7 |     7 |
| M8  | Movement and mounts    |     7 |    7 |     7 |
| M9  | Camera controls        |     8 |    8 |     8 |
| M10 | Audio (coverage)       |     8 |    8 |     8 |
| M11 | World systems, return  |     6 |    6 |     6 |
| M12 | Verdict                |     8 |    8 |     8 |
| A1  | Hero model             |     8 |    8 |     8 |
| A2  | Hero motion            |     7 |    7 |     7 |
| A3  | Combat animations      |     8 |    7 |     8 |
| A4  | Enemy models           |     8 |    8 |     8 |
| A5  | Enemy animations       |     7 |    7 |     7 |
| A6  | NPC models             |     7 |    7 |     8 |
| A7  | NPC animations         |     7 |    7 |     8 |
| A8  | Mounts and creatures   |     7 |    7 |     7 |
| U1  | Title screen           |     8 |    8 |     8 |
| U2  | Loading screen         |     7 |    7 |     8 |
| U3  | HUD                    |     6 |    7 |     6 |
| U4  | HUD on the phone       |     ? |    ? |     ? |
| U5  | HUD on desktop         |     7 |    8 |     7 |
| U6  | Minimap                |     7 |    7 |     6 |
| U7  | Maps                   |     8 |    8 |     7 |
| U8  | Character, inventory   |     7 |    7 |     8 |
| U9  | Quest HUD and log      |     7 |    8 |     7 |
| U10 | Chat and shop UI       |     7 |    7 |     7 |
| U11 | Hints, no dev chrome   |     4 |    4 |     6 |
| P1  | No placeholder         |     6 |    6 |     8 |
| P2  | No slop                |     7 |    7 |     7 |
| P3  | Every m2 polished      |     6 |    6 |     7 |
| P4  | Physics works          |     6 |    6 |     6 |
| P5  | Stability              |     7 |    7 |     6 |
| P6  | Frame rate             |     ? |    ? |     ? |
| P7  | Sanity check of done   |     7 |    8 |     7 |

## Disagreements

No criterion differed by 3 or more. U4 and P6 were `?` in both drafts and
stay so. Four rows differed by 2, and those were settled on the evidence:

- **W9** (Opus 9, Codex 7, merged 8): both are true timings of the same 900
  s, and both meet the bar. The Opus run had help with walking to the mark,
  which hid the time lost near the shops; the Codex run did not. 8.
- **M2** (Opus 8, Codex 6, merged 7): levels, bands and coloured names work
  as Opus says. But the rubric asks for levels from kills, and the Codex log
  has 800 XP from a hand-in against 150 from fights, while the save after 13
  main quests and no side quest is already at the cap. 7.
- **U11** (Opus 4, Codex 6, merged 4): Codex took off less because it could
  not tell if every player sees the frame counter. The merge checked: a
  fresh profile on the plain address, 4 s into play, shows it in portrait
  and on a desk, and the default in the code is on. 4.
- **P1** (Opus 6, Codex 8, merged 6): Codex looked mostly at the town, which
  is as good as it says. The captures of the chest, the silver seam and the
  boulders, and the West Portal still, show plain shapes that read as
  stand-ins. 6.

The merged overall (7.21) is a little under both drafts (7.41 and 7.34).
Where they were one point apart, the lower score was kept when the other
draft's finding, or a media still, showed a fault the higher one had not
weighed: G4, W10, M6, U3 and P3 are the clearest. The higher was kept where
its evidence was better: W3, W6, W11, A3, U6, U7 and P5.

### Other checks by the merge

- **Boss moments that are off.** In this build Lou's ring, Bess tearing the
  train, Hobb's wharf, the Deacon's bell and the Queen's coach are on for
  players. Crowe's shut valve, the ride on Old Thunder and hanging from
  Bess's tender are off. The steam pipes on Crowe's back are part of the
  shipped fight. Opus saw the off moments only in the room's boss tool; no
  score here credits them, or marks them down as play.
- **What the boss tool proves.** It ran with every moment on, so its wins
  over Crowe, Old Thunder and Bess are not wins over the fights players get.
  Opus won the Deacon and the Queen by hand in the shipped game, and left
  Bess at 53 %, Hobb at 66 % and Crowe at 78 %. Those are hard fights, not
  dead ends: nothing was found that would stop a player.
- **Met only by the bot.** Codex's bot would not shoot the Queen's glowing
  coil or ring the caboose, and Codex set both off by hand to go on. Opus
  did both with real touches and won, so a real player is not stuck.
- **The unseen bag (Codex, P5).** Shop shut, bag opened after 0.02, 0.1,
  0.25 and 0.6 s, each on the held clock and live: seen all eight times
  (`X/bag-0.jpg` to `X/bag-7.jpg`). The shop was opened by script, not by
  the talk with Fitch, so a fault in that talk is not ruled out. Kept as a
  small note.
- **The narrow keyboard layout (Codex: map, shop, minimap overlap).** It
  comes from a 402 px window with no touch, which neither a phone nor a
  normal desk gives. Not counted in U3, U6, U7 or U10; the crowded town pins
  are, since Opus saw them on the phone layout too.
- **The five faults from the media lane.** All five hold. Boss titles are
  cut short in landscape (U3). Old Thunder's rope is a stiff bar, and is
  there in the shipped game too, `C/elder.png` (A4). Bess is cut off by the
  top bar (G4, P2). The Deacon leaves the portrait frame: on the fixed clock
  he is at the edge at 2.25 s, out at 2.75 s and back after the cut by 3.25
  s, and on a desk he stays in (G4). The West Portal has pale slabs and a
  saw-tooth edge (G2, P1, P3).

## The criteria, one by one

### G: Graphics, 7.33

#### G1 Look and feel: 8

**Strength.** A painted Western of its own: banded orange and violet rock, a
sun that never leaves, chunky timber and brass. The first frame is a rider
in a bright coat on a train roof in a dust storm, and the lift ride up the
canyon wall two minutes later is a second wow. With all the lettering gone
you would still know the game.

**Weakness.** The style holds best at middle distance. Up close, faces sit
between painted and waxy with visible grain, coat edges go stiff, and some
boulders and tunnel walls are flat facets that look like an earlier pass of
the same game.

**Evidence.** `O/open-a.jpg`, `O/up1.jpg`, `O/qe6.jpg`, `O/dk4.jpg`,
`C/open.png`, `C/arrival.png`, `C/box.png`.

#### G2 Detail of the zone: 7

**Strength.** Main Street, the Halt, the mission and the wharf are thick
with things that belong: signs, washing, bunting, a well ringed with
candles, rifles hung one by one beside a glowing stove, a store with a
ladder, jars and a staffed counter. The strata on the canyon walls carry
detail at every distance.

**Weakness.** The dressing thins off the main places. Rim and gulch boulders
are bare many-sided lumps, chests are flat orange boxes, the tunnels and the
Hollow are long bare sheets of rock between timber frames, and the cracked
canyon floor repeats. Over the West Portal, pale faceted slabs sit on the
painted cliff as if from another game (media library).

**Evidence.** `O/st1.jpg`, `O/dk2.jpg`, `O/ci1.jpg`, `O/qd95.jpg`,
`O/tv1.jpg`, `C/ticket.png`, `C/counter.png`, `C/mine2.png`,
`L/golden/west-portal-d.jpg`.

#### G3 Light and image: 8

**Strength.** The light does a painter's work: a warm key from the west,
violet shade, long shadows over the street, lantern pools in the tunnel and
bounced orange inside the mission. Lamplight makes the captive coach feel
small, and from the lift cage the whole palette opens into lavender sky.

**Weakness.** It is one evening for the whole game. Inside the butte and the
tunnels some views fall to near black with only the crosshair and HUD to
read, the ingots in Crowe's forge wash out, and a few faces are lost under a
hat brim.

**Evidence.** `O/qi2.jpg`, `O/ec26.jpg`, `O/dh2.jpg`, `O/dg1.jpg`,
`C/depot.png`, `C/rim.png`, `C/crowe.png`, `C/line.png`.

#### G4 Composition: 6

**Strength.** Set pieces are framed like film: the coach held up over the
trestle, the bell rope, the duel cuts, the lift cables leading out to the
buttes, the street opening under its banners. Road views usually have a
butte or a bridge in the right place, and even the gallery gets a sunset
behind its targets.

**Weakness.** The lens slips in scenes and in play. In portrait Sam's eyes
sit near the bottom of his own cut, the Deacon slides out of the left of the
frame for about half a second before his cut (checked on the fixed clock:
out at 2.75 s), and the top bar cuts Bess off at the shoulders in her scene
in landscape and on a desk (media library). In play a post hides Hobb at
firing range, the race banner fills the view, and the lens sits inside the
Queen for seconds.

**Evidence.** `O/qf7.jpg`, `O/du2.jpg`, `O/qg7.jpg`, `O/ed21.jpg`,
`C/rim.png`, `C/street.png`, `C/sam.png`, `C/hobb.png`, `C/gait.png`,
`C/thunderhit.png`, `X/deacon-phone-04.jpg`, `X/deacon-phone-05.jpg`,
`L/combat/boss-bess-apart-l.jpg`, `L/combat/boss-bess-apart-d.jpg`.

#### G5 Biomes look distinct: 7

**Strength.** The rim, the town, the ranch, Boot Hill, the inside of the
butte, the river floor, the hanging houses, Crowe's blue crystal hall and
the cold violet Underhalt can be told apart at a glance by shape and light.
The graveyard steps and the brass chapel give the high country its own
outline.

**Weakness.** Above ground the places share one rock, one sky and one
palette, with the same scrub, cacti and striped bluffs on several rim roads,
so two canyon floor places can read as one. The small mine drift has none of
the forge's identity.

**Evidence.** `O/dc10.jpg`, `O/br2.jpg`, `O/ha12.jpg`, `O/qd1.jpg`,
`O/ub0.jpg`, `O/uh3.jpg`, `C/crowestart.png`, `C/guard.png`, `C/deacon.png`,
`C/north.png`, `C/mine.png`.

#### G6 Effects: 8

**Strength.** Powder smoke that hangs, shell cases, star flashes on a
telegraph, burning decks, bells that knock walls down, spray and scales when
the Queen turns. Dust makes the far car roofs fade, and train steam gets in
the way of a real aiming choice.

**Weakness.** The red edge glow with the big orange ring floods the phone
screen in every heavy attack and hides what you should dodge. Blast rings
look pasted over upright posts, bright hit numbers cover the impact, and
flames are soft cards up close.

**Evidence.** `O/he11.jpg`, `O/dk3.jpg`, `O/ee10.jpg`, `O/qh2.jpg`,
`O/he9.jpg`, `C/fan.png`, `C/open.png`, `C/powder.png`, `C/deacon.png`.

### W: Good zone, content, world, 7.83

#### W1 First five minutes: 8

**Strength.** Control in seconds on a moving train, with Sam chained up
ahead as a concrete reason to move, a fight, a jump over the cars, and a
title card after a scene that says what the place does to people. By five
minutes you have ridden the lift, signed your name in the deputy's book and
lost your hat to a gunman.

**Weakness.** The way is not always clear. A handcar offer pops up in the
middle of the chase, one high car took several tries, and one reviewer
needed about two minutes of wrong turns behind the buildings to reach Ada.
At the Halt there is about a second and a half of black with the HUD already
up.

**Evidence.** `O/open-a.jpg`, `O/op-b2.jpg`, `O/op-c2.jpg`, `O/am1.jpg`,
`O/st1.jpg`, `C/open.png`, `C/roof.png`, `C/cross.png`, `C/next.png`,
`C/corner.png`, `C/play.log`.

#### W2 Zone depth: 8

**Strength.** Six level bands on five layers of one mesa, each with its own
places: town, ranch, graveyard and mission, gulch, canyon camps, hanging
houses, three mines and a buried station. The data hold 44 quests, 80 kinds
of enemy, 11 activities, 8 happenings and 56 finds, and one reviewer fought
by hand in every band. Going from a deep depot to the town overhead makes
the height real.

**Weakness.** Several canyon floor camps are the same palisade and tents,
the late bands lean on the same Tin Hand and Tinplate crews with new hats,
and a mine drift had far less in it than Main Street. Both reviewers reached
the far places from chapter saves and played few side quests, so even
density is not proven.

**Evidence.** `O/me0.jpg`, `O/br2.jpg`, `O/dk2.jpg`, `O/ha12.jpg`,
`O/qb1.jpg`, `O/ub0.jpg`, `C/ascent.png`, `C/queenstart.png`, `C/guard.png`,
`C/mine2.png`.

#### W3 Zone quests: 9

**Strength.** Thirteen main quests tell one story about counting people,
with turns you act in: the hat, the duel at the card table, the chase for
the foreman, the bell, the coach. A whistle lesson pays off when Sam is back
on the engine, a headcount is really paid for, and the ending reads your own
name from the book you signed. Bounties overlap the main job with their own
reward.

**Weakness.** Many steps are still go to the mark and shoot who is there,
and side work branches little. The journal speaks of the loaned guns before
Fitch has lent them, and the last scene asks for more than three minutes of
watching.

**Evidence.** `O/du3.jpg`, `O/cz1.jpg`, `O/sd3.jpg`, `O/qj15.jpg`,
`O/td9.jpg`, `C/kenji.png`, `C/journal.png`, `C/deacon.png`, `C/q1.png`,
`C/play.log`.

#### W4 Zone enemies: 8

**Strength.** Twenty-nine base types, a rare form for nearly each, and
fourteen named elites by band. In play they differ: cutthroats rush,
dynamiters lob, acolytes bless each other, stovepipe bruisers soak, jumpers
swing picks among bats, and a rider elite rides out of shotgun range and
closes again.

**Weakness.** Most fights are still men with a gun or a blade, told apart by
the name plate, and by the river the names change more than the behaviour.
Vultures circle out of a blade's reach, and level 8 and 9 shooters join a
fight beside a level 4 man.

**Evidence.** `O/ra4.jpg`, `O/dg4.jpg`, `O/he5.jpg`, `O/dc9.jpg`,
`O/uf0.jpg`, `C/low.png`, `C/wide.png`, `C/mine2.png`, `C/ring.png`,
`C/loushot.png`.

#### W5 Special bosses: 8

**Strength.** Two were won by hand in the game as shipped, and both are set
pieces: the Deacon's mission falls in and floods and you ring the bell to
live, and the Queen lifts a coach of 21 people who answer to their names
while you shoot her coil. Bess tears her train in two and Hobb's wharf burns
row by row, each met by hand in part. Every boss tells you its rule in one
line.

**Weakness.** Three finished moments are switched off for players: Crowe
shutting his own valve so the silver falls, the ride on Old Thunder, and
hanging from Bess's tender (src/game/boss-on.ts). No credit is given for
them here. The Queen starts with 88 seconds of nothing to do, Lou's entrance
plays just for walking into his land, and no reviewer beat Bess, Hobb, Crowe
or Lou by hand.

**Evidence.** `O/dk5.jpg`, `O/dm27.jpg`, `O/ee8.jpg`, `O/he11.jpg`,
`O/qe6.jpg`, `O/qf8.jpg`, `O/qg4.jpg`, `O/uh2.jpg`, `C/lou.png`,
`C/split.png`, `C/qfight.png`, `src/game/boss-on.ts`.

#### W6 Combat activities: 8

**Strength.** Played by hand: the bottle fence, Fitch's tin gallery (580
points, gold), the quick-draw duel, a three-wave raid on Main Street with a
clock and a shouted warning for each wave, and the siege of the Lazy K. A
roving elite with escorts and standing bounties add other reasons to draw,
and the raid makes you watch the road, not a marker.

**Weakness.** At level 20 the raid still sends level 10 men, so it is a
sweep, and its first wave is the usual cutters and shooters. The gallery's
prompt shows only about two metres from its lamp post, and it lets you start
with a knife in hand.

**Evidence.** `O/tn2.jpg`, `O/tn7.jpg`, `O/tf3.jpg`, `O/bq1.jpg`,
`O/dv0.jpg`, `C/raid.png`, `C/repel.png`, `C/lasso.png`, `C/galleryend.png`.

#### W7 Non-combat activities: 8

**Strength.** A foot race on the rim with a start line, clapping people and
light gates, a horse race with best times, a lift out of a storm, a faro
table, named lookouts, and an ore cart that drops 60 m on the curves, the
best two dozen seconds of travel in the game. They ask for quite different
attention, from a small change of aim to holding a line at speed.

**Weakness.** The races show the next gate and nothing between, and in Round
the Rim the second gate is behind the ranch house. The start prompt shares
its key with Dismount, so one reviewer got off the horse instead of racing.
Rustlers and a snake attack you in the middle of the foot race.

**Evidence.** `O/tp1.jpg`, `O/tp14.jpg`, `O/tu2.jpg`, `O/tu12.jpg`,
`O/uc3.jpg`, `C/duckshot.png`, `C/race2.png`, `C/race3.png`, `C/race4.png`,
`C/ascent.png`.

#### W8 Exploring pays: 6

**Strength.** Fifty-six finds in five sets, 31 chests, lookouts and three
question marks on the map give a reason to leave the road, and the records
page counts them. A whisper at the well and a joke on a pistol ticket made
one reviewer stop by choice, and the first brass cap starts a counter and
pays XP.

**Weakness.** What you find is often thin: the chest at the bunkhouse is a
plain orange box with $13 in it, for a hero with $5,900. Neither reviewer
reports following a hint to a find unaided, nothing near the chest hinted at
it, and small marks get lost among the town icons.

**Evidence.** `O/tv1.jpg`, `O/tj4.jpg`, `O/tp15.jpg`, `C/smith.png`,
`C/cap.png`, `C/pmap.png`, `C/play.log`.

#### W9 Density and flow: 8

**Strength.** Both timed runs of the first 900 seconds meet the bar: a
notice every 10 to 25 s in one and about every 35 s in the other, an
interaction about every 40 to 60 s, and three to six set pieces. It breathes
too, with the talk on the bench after the roofs and the walk home beside
Amos.

**Weakness.** Most of the spectacle is in the first three minutes. Around
the shops it stretches: a quiet run from 593 to 730 s in one play, and over
90 s looking for Fitch in the other, which ended with no coyote shot. Later
the ride to the Queen is 88 s with nothing to do.

**Evidence.** O/op-b2.jpg O/up1.jpg O/ra4.jpg O/lz4.jpg C/near.png
C/play.log (both W9 tables).

#### W10 Built well, traverse: 6

**Strength.** One mesa on five levels, tied by a lift, bridges, stairs, a
wire, an ore railway and a train that really runs, with trails drawn on the
map as far as your goal. The lift sign, rungs and station stairs say what
they are for, five or more houses on Main Street open, and a missed jump on
the train is put right.

**Weakness.** The mark is a straight line, so indoors, in town and by the
river it leads to a wall. Both reviewers lost minutes to it: 3:50 to 5:55 to
reach Ada, several more to find the right porch at Fitch's, and a long swim
under the wharf to the ladder. Posts, a trough and ranch fences snag you,
and boarding the train again means over a minute beside the line.

**Evidence.** `O/up3.jpg`, `O/uc2.jpg`, `O/tr1.jpg`, `O/hd93.jpg`,
`O/ld10.jpg`, `C/stairs.png`, `C/cross.png`, `C/corner.png`, `C/trough.png`,
`C/near.png`.

#### W11 Happenings: 8

**Strength.** The raid has three waves and a three minute clock with Mags
calling the direction, the Silver Strike throws a beam of light you can see
from the ranch, and the stage is held up on the road. They start by
themselves, run down in front of you and can be lost.

**Weakness.** Losing costs nothing: the clock goes, the raiders run, and
nobody on Main Street mentions it. Two of the eight started while one
reviewer was busy, and one put its card in the middle of the fight with Lou.

**Evidence.** `O/tf0.jpg`, `O/tf3.jpg`, `O/tt0.jpg`, `O/tt9.jpg`,
`O/bosses/lou-165.jpg`, `C/raid.png`, `C/waves.png`, `C/failed.png`,
`C/timeout.png`.

#### W12 Pillars, signature: 9

**Strength.** The game knows what it is: a railway, a ledger of names, a
whistle, and a town that will not be counted as stock. The first coach is
full of people you cannot reach; at the end they stand up and answer by
name, lanterns take the place of the dead, and a button lets you say Here.
Opus had not met that in another game.

**Weakness.** The charm lives in the main line; away from it the happenings
and camps could belong to any good Western. The opening cuts so fast that
you barely see who threw you off, and the ride back takes long to pay off.

**Evidence.** `O/qf8.jpg`, `O/qj2.jpg`, `O/qj16.jpg`, `O/te0.jpg`,
`C/depot.png`, `C/q2.png`, `C/fin.png`, `C/names.png`.

### M: Good and fun MMO, 7.42

#### M1 Alive like an MMO: 7

**Strength.** People sweep, dance, sit in the hotel lobby and talk as you
pass, a dog wanders the street, drifters with names and levels ride the
roads, events run on their own clock and the train keeps its timetable.
After the end the whole town hangs lanterns under a banner that says Welcome
home.

**Weakness.** There are no other players, only drifters written to look like
them, and neither reviewer saw one do a job of its own or answer a greeting
with more than a line. In a raid the hotel guests stay in their chairs while
the shooting goes on round them.

**Evidence.** `O/td1.jpg`, `O/tc6.jpg`, `O/tf1.jpg`, `O/st1.jpg`,
`O/me4.jpg`, `C/sheriffroad.png`, `C/chat.png`, `C/hello.png`.

#### M2 Levels, bands, colours: 7

**Strength.** Levels 1 to 20 over six bands, with the band on every place
card, foe names coloured by the gap, real XP on kills, and new skills and
gear locks as you climb. The jumps from 8 to 13 to 16 can be felt.

**Weakness.** The curve leans on the story, not on kills: the first hand-in
paid 800 XP against 150 from fighting, and a save with the 13 main quests
done and no side quest is already at the cap, so side work pays in money
only. A level 17 elite stands beside level 13 men with only a small gold
name to warn you, and grey givers turning yellow was not seen for sure.

**Evidence.** `O/tr1.jpg`, `O/uc5.jpg`, `O/lz4.jpg`, `O/lz5.jpg`,
`O/dg4.jpg`, `C/bot.log`, `C/mine2.png`, `C/wide.png`, `C/near.png`.

#### M3 The hub: 8

**Strength.** Main Street is a true hub: sheriff, gunsmith, store, saloon,
stable, telegraph, doctor and hotel, most open to walk into, each with a
person who has something to say. The bounty board has three jobs of today,
wanted posters with woodcut faces and a railway car to do up in five steps,
and a paper prints your last quest as its headline.

**Weakness.** Vendors leave their counters, so both reviewers had to hunt
for Fitch on the porch, and a counter does not tell you who is selling.
Pins, doors and jobs crowd the same small radius by the well.

**Evidence.** `O/st1.jpg`, `O/td1.jpg`, `O/tg2.jpg`, `O/tj6.jpg`,
`O/df2.jpg`, `C/main.png`, `C/ledger.png`, `C/near.png`, `C/doc.png`.

#### M4 Quests, chat, shops: 8

**Strength.** Accept, track, hand in, talk, buy, sell and fit all work and
share one look, and both reviewers did each by hand. Selling shows your
purse after it, a gun is compared with either of the two you carry, and a
bought restorative gave the 280 HP it promised.

**Weakness.** The tracker holds one job, so side work vanishes until you
open the journal. Buying is three taps and a pop-up per item, there is no
way to sell all pelts at once, trade hides behind going back through the
talk, and a greeting adds a line but no conversation.

**Evidence.** `O/th1.jpg`, `O/ti4.jpg`, `O/ti6.jpg`, `O/me1.jpg`,
`C/hello.png`, `C/sold.png`, `C/bought.png`, `C/medicine.png`,
`C/healed.png`.

#### M5 Loot and economy: 8

**Strength.** Five rarities, 54 weapons with traits, gun fittings, dynamite,
tonics, hats that show, and money with somewhere to go: a $90 lever gun as
an early goal, a $2,605 double gun, a name cut into it, a $700 tune of your
own from the fiddler. A list of wants for you and the town keeps the purse
useful.

**Weakness.** The first hour is poor, and the shop would take nearly all of
it for a second Bowie knife no better than yours. By the end story rewards
outrun the shops, with over $7,000 left after a treat, and most kills drop a
few dollars and a hide.

**Evidence.** `O/ti4.jpg`, `O/ti6.jpg`, `O/sh1.jpg`, `O/tc4.jpg`,
`O/tl0.jpg`, `C/shop.png`, `C/bought.png`, `C/fiddle.png`, `C/tune.png`.

#### M6 Core loop: 7

**Strength.** Fight, loot, level, talk, new gun, harder place: the loop
closes every few minutes, and one run's first 15 minutes ended on a won
siege, level 5 and a horse. Ada's reward opens level two and paired pistols,
a new way to play.

**Weakness.** The other run spent that momentum looking for the giver and
ended its 15 minutes with nothing done. In the first hour the story pays
more than the kills, danger is rare until Ma Hobb and then steep, and a
death in the Pump House puts you at the first station, a lift, a town and an
ore cart from the fight.

**Evidence.** `O/lz4.jpg`, `O/lz5.jpg`, `O/he14.jpg`, `O/uf3.jpg`,
`C/cars.png`, `C/payout.png`, `C/lesson.png`, `C/target.png`, `C/play.log`.

#### M7 Combat is fun: 7

**Strength.** Blade and gun swap by one button and play differently; the
roll has a perfect window, blades and mauls stagger, guns reload and fan,
and each hand weapon has two skills. Telegraphs are honest: a star at the
muzzle, a ring on the floor, a word on the glass, a red wedge for a shot
from behind.

**Weakness.** Crowds strain the two attackers rule: 3 to 10 roused at once,
five of mixed level at the Lazy K, though few strike together. A close post
can hide who is about to hit you, early fights are soft for a steady hand,
and on roofs and decks the blade swings at men it cannot reach.

**Evidence.** `O/dg4.jpg`, `O/ec22.jpg`, `O/he9.jpg`, `O/ci1.jpg`,
`O/ud1.jpg`, `C/wide.png`, `C/powder.png`, `C/maul.png`, `C/ring.png`,
`C/hobb.png`.

#### M8 Movement and mounts: 7

**Strength.** Running is quick, the roll covers ground, ledges and ladders
are climbed with little fuss, and the whistle brings a horse in about three
seconds. You can shoot from the saddle, jump fences, and take the train, the
lift, the wire and an ore cart.

**Weakness.** The horse takes the shortest way down anything, cliffs
included, and stands in the rock when it stops. It turns wide and hangs on
fence corners, Dismount fills the prompt slot for the whole ride and
competes with the race start, and a high boxcar is sticky at the side.

**Evidence.** `O/tq2.jpg`, `O/tu12.jpg`, `O/ch4.jpg`, `O/uc3.jpg`,
`C/box.png`, `C/aboard.png`, `C/gate.png`, `C/race2.png`.

#### M9 Camera controls: 8

**Strength.** Drawing a gun goes to first person at once and holstering
comes back, with hands, sights and reloads drawn for it, and blades and
mauls stay in third person. On a desk right click aims, stays when you let
go, and a second click ends it: both reviewers checked the toggle.

**Weakness.** The follow camera tips to look straight down when you stand on
a ledge or a slope, and left one reviewer staring at the hero's hat for a
minute in Crowe's cavern. On curves of the line it can look at rock instead
of down the cars, and indoors it needs constant help.

**Evidence.** `O/dr2.jpg`, `O/tn1.jpg`, `O/uj4.jpg`, `O/db0.jpg`,
`O/db1.jpg`, `C/draw.png`, `C/aim.png`, `C/unzoom.png`, `C/bess.png`.

#### M10 Audio (coverage): 8

**Strength.** Coverage only: 39 recorded music and effect files and 640
voice lines. There are tunes for the street, the canyon, the mine, Boot
Hill, the train, the fight and all seven named bosses, beds for street,
canyon and storm, and separate guns, blows, steps and cries. The page was
seen to load them during play.

**Weakness.** The sound itself is ? until Jake listens: nobody here could
judge the mix, the clearness of speech or whether a cue changes cleanly on a
cut. Every voice comes from one speech model, and lines without a recording
stay as text.

**Evidence.** `dist/audio`, `docs/v3/build/sound.md`, `C/audio.log`.

#### M11 World systems, return: 6

**Strength.** Many reasons to come back: three jobs a day on the board, a
rule of the day for the dungeons, 14 pastimes with medals, five sets of
finds, best times, a railway car to do up and a town to pay for. Dust storms
roll under the rim, and the town changes with the story.

**Weakness.** There is no day and no night. The game says it is one long
sunset, so the biggest world system on this list is missing by choice, and
weather is dust or no dust.

**Evidence.** `O/tj4.jpg`, `O/open-a.jpg`, `O/df2.jpg`, `C/cap.png`,
`C/race.png`, `C/open.png`, `C/top.png`, `src/render/atmosphere.ts`.

#### M12 Verdict: 8

**Strength.** Yes, from both. The coach over the trestle, the names, the
lamps that replace the last people in line and the button that says Here
land harder than any item reward, and then you walk into a street full of
people you brought home.

**Weakness.** What would hold a player back is wear in the middle: crowded
fights in red fog, a camera that loses the hero, unclear ways to the next
person, the long tunnel ride, and long walks back after a death in the
mines.

**Evidence.** `O/qf8.jpg`, `O/qk3.jpg`, `O/td1.jpg`, `O/uf3.jpg`,
`C/names.png`, `C/names4.png`, `C/q2.png`, `C/near.png`.

### A: Well animated, detailed, 7.38

#### A1 Hero model: 8

**Strength.** Three drifters with their own build, hair and clothes, and
gear that shows: coat, vest and bowler early, brass shoulder plates, a
miner's cap and a slung rifle by level 20. A red blanket reads from behind
even in dust, and the close-up at the roll call holds up to a full screen
face.

**Weakness.** The blanket and the long coat turn into rigid planes as the
shoulders turn, and the coat cuts through the legs in a wide stance. Brown
boots read as bare feet at phone size, hats hang off the back in fights, and
a small charm is only legible in the gear list.

**Evidence.** `O/qj17.jpg`, `O/qa20.jpg`, `O/hc2.jpg`, `O/dc9.jpg`,
`O/front-who.jpg`, `C/box.png`, `C/lift.png`, `C/outfit.png`, `C/reply.png`.

#### A2 Hero motion: 7

**Strength.** The run has weight and changes with slope, a committed crouch
carries through the roll and comes up in gun stance, and the hero climbs
ladders, hauls up on ledges, sits a horse and steadies in a cart. The hand
on the lift lever sells it even at close range.

**Weakness.** Starts and stops are quick rather than graceful, with a small
slide when turned on the spot. She runs on the spot against a wall, the step
from jump to ladder is hard to read, and boot contact on stairs is weaker
than the lean above it.

**Evidence.** `O/op-b2.jpg`, `O/tp4.jpg`, `O/uc2.jpg`, `O/tk4.jpg`,
`C/port.png`, `C/lift.png`, `C/box.png`, `C/stairs.png`.

#### A3 Combat animations: 8

**Strength.** The blade is on the target twelve frames into the cut and
through it nineteen frames later, the maul comes down with real weight, and
its contact flash leads into a stagger and a fallen body. The lever gun is
worked by hand, hits stop the frame for a moment, and beaten men drop, kneel
or fold.

**Weakness.** Attack buttons still fire with nobody in reach, so the hero
swings at the air on roofs and ledges. Hit numbers can hide the recoil,
first person arms are thick plain sleeves, and one hand hangs open in front
of you while wading.

**Evidence.** `O/ha12.jpg`, `O/hb1.jpg`, `O/qe12.jpg`, `O/hd93.jpg`,
`O/ee4.jpg`, `C/swing.png`, `C/follow.png`, `C/maul.png`, `C/fan.png`.

#### A4 Enemy models: 8

**Strength.** The Silver Queen is a real monster, plated and huge against
the train, and Old Thunder's ribbed plates and open jaw have a quite
different outline. The Deacon, Bess, Ma Hobb in her copper apron, the
stovepipe bruisers and the tin guards in the forge light all read by shape
alone.

**Weakness.** The rank and file share a body and a few coats, so at phone
size you tell a rifleman from a cutthroat by the label. Hobb's face is close
to a caricature, and the old rope on Old Thunder's horn hangs as a stiff
orange bar in mid-air; players of this build see it too (media library, and
a Codex capture).

**Evidence.** `O/qe7.jpg`, `O/qe6.jpg`, `O/dk2.jpg`, `O/ha10.jpg`,
`O/he5.jpg`, `C/elder.png`, `C/surf.png`, `C/guard.png`,
`L/combat/boss-old-thunder-d.jpg`.

#### A5 Enemy animations: 7

**Strength.** Wind-ups are clear and long enough: the star at the muzzle, a
pick raised against the tunnel light, the maul held high, Bess's arm over
the ring, the Deacon's raised arm before the bell. Bodies fall by the blow,
and beaten men sit down and give up.

**Weakness.** The Queen's heavy body slides more than it coils in close
shots, and up close a wyrm goes from below the sight to behind the camera
with no middle pose. Men at range stand still while they wait to fire, and
small riflemen are read by the flash more than by the pose.

**Evidence.** `O/ec22.jpg`, `O/dk3.jpg`, `O/dg3.jpg`, `O/qf9.jpg`,
`C/mine2.png`, `C/bess.png`, `C/rumble.png`, `C/worm.png`, `C/wide.png`.

#### A6 NPC models: 7

**Strength.** The named people are easy to know again: Ada and her book, Sam
and his whistle, Sato's cap, sideburns and scarf, Mags, Amos, the Deacon.
The people on the platform have different faces, ages and working clothes,
children among them.

**Weakness.** The sixty in the line share a few bodies, hats and faces in
new colours, and two people side by side can be twins. In close-up some eyes
stare past you, and hair and mouths are much harder than the painted
portraits promise, most of all on Mags and Amos.

**Evidence.** `O/qi2.jpg`, `O/qi7.jpg`, `O/qi12.jpg`, `O/qi13.jpg`,
`O/sd11.jpg`, `C/arrival.png`, `C/ledger.png`, `C/names.png`,
`C/names2.png`.

#### A7 NPC animations: 7

**Strength.** People lean, work, hammer, take off their hats and answer when
their name is read, and passengers carry luggage after the end. The
homecoming is a street of paired dancers, clapping onlookers and a fiddler
up on a crate, and talks have cuts, gestures and lip movement.

**Weakness.** Some poses clash: a hand goes through a chest or a hat in the
roll call, and many listeners stand with both arms down in the same pose.
After the ending play came back with the hero standing inside Sato, and
dialogue close-ups use the hands less than the staged scenes.

**Evidence.** `O/qi7.jpg`, `O/qi12.jpg`, `O/qk5.jpg`, `O/qk11.jpg`,
`C/kenji.png`, `C/names2.png`, `C/respond.png`, `C/parade.png`.

#### A8 Mounts and creatures: 7

**Strength.** The bay is a proper horse, with bridle, bags, a white blaze
and a mane that moves, and her stride carries rider and tack together; Lou
has a white horse of his own. Steers, coyotes, snakes, bats, vultures and
the wyrm family each move their own way, and the Queen is the best creature
in the game.

**Weakness.** From behind, the gallop's legs look short, and the rider
hardly shifts weight to steer. She parks across the lens when she comes to a
whistle, and bats and vultures are more nuisance than animal.

**Evidence.** `O/tl0.jpg`, `O/tq2.jpg`, `O/ts0.jpg`, `O/ub3.jpg`,
`O/qe7.jpg`, `C/ride.png`, `C/stride.png`, `C/gallop.png`, `C/lou.png`.

### U: UI and HUD, 6.80

#### U1 Title screen: 8

**Strength.** A wide painted street at dusk, a plain serif name, one New
game button and a Continue that says your horse is saddled. Three drifters
with short pitches stand under Who is it?, and one tap starts the story.

**Weakness.** It is a still; a drifting camera or smoke would sell a game
with this much movement better. Credits sit low against the dirt, and the
three portraits leave almost no room above Back.

**Evidence.** `O/title-p.jpg`, `O/title-cont.jpg`, `O/front-who.jpg`,
`C/loading.png`, `C/boot.png`.

#### U2 Loading screen: 7

**Strength.** The bar is a ticket stub on the title picture, in the game's
own brass, with short lines such as Raising Brasscap, Laying track and
Lighting the lamps. From New game to play took 6.6 s on a warm cache.

**Weakness.** It is the title picture again with one bar: no tip, and no art
of the place you are going to. The room's own figure for a slow line is 42
s, and there is nothing new to look at in that time.

**Evidence.** `O/load-0.jpg`, `O/load-1.jpg`, `O/load-2.jpg`,
`C/loading.png`, `C/load.png`.

#### U3 HUD: 6

**Strength.** Quiet by default: one line of quest with an arrow, a minimap,
and four or five faint buttons that wake when they matter. Health,
ammunition and the boss bar come with a fight and go again, a drawn gun
swaps the sword button, and quiet riding leaves the middle open.

**Weakness.** In a heavy fight the red edge, Get clear, the boss's line, a
boss bar and a foe bar stack in the top half, and the distance tag prints
over the boss bar. In phone landscape the boss's title is cut short: Boss of
th..., Wa..., Mother o... (media library). On a fresh start the first goal
card covers the edge of the caption band.

**Evidence.** `O/qi1.jpg`, `O/dk4.jpg`, `O/dk5.jpg`, `O/dm27.jpg`,
`O/hb6.jpg`, `O/ee4.jpg`, `C/wide.png`, `C/split.png`, `C/gallop.png`,
`X/fresh-phone.jpg`, `L/hud/boss-bar-l.jpg`, `L/combat/boss-crowe-l.jpg`,
`L/combat/boss-ma-hobb-wharf-l.jpg`,
`L/combat/boss-silver-queen-coil-l.jpg`.

#### U4 HUD on the phone: ?

**Strength.** Not scored: no real iPhone has run it. In emulation both
reviewers measured the same thing: at most seven thumb controls in a fight,
all icons, the main one 62 px (15 % of the landscape height, against 18 % in
the anchor) and the rest 48 px, over the same slots in portrait and
landscape.

**Weakness.** Not scored. Result cards, timer cards and Get clear sit in the
middle of the screen, which the rubric keeps for the game. The landscape
status label nearly meets the objective, and the buttons in the arc change
with the stance.

**Evidence.** `O/tf0.jpg`, `O/lf_2.jpg`, `O/ub1.jpg`, `O/dg_0.jpg`,
`C/port.png`, `C/swing.png`, `C/wide.png`, `C/powder.png`, `C/seat.log`.

#### U5 HUD on desktop: 7

**Strength.** A full desk layout and not a stretched phone: a hot bar of
eight to thirteen slots with keys and counts, health in numbers, level and
experience, purse, a big round minimap, the quest line under it, and six
windows each with its key. The objective stays up in a fight and the paper
panels have room for detail.

**Weakness.** The bar is small for the canvas, and in a quiet moment health
and bar fade out and leave a wide screen with a map and one line. There is
no place for a running chat or several jobs at once, the settings offer no
picture choices but the frame counter, and the talk window is a large empty
page.

**Evidence.** `O/da0.jpg`, `O/da1.jpg`, `O/dg_0.jpg`, `O/db2.jpg`,
`O/db6.jpg`, `O/db7.jpg`, `C/guard.png`, `C/raid.png`, `C/mapdesk.png`,
`C/hello.png`.

#### U6 Minimap: 7

**Strength.** A round brass minimap with the road, the river, the rails, the
engine and rings for foes, turned to your heading, with the place name under
it. It turns to a cave plan below ground and opens the big map at a tap.

**Weakness.** It is small and brown on brown, so on a bright wall only the
arrow reads. In town the pins cover one another round Fitch's, and in the
train chase the lines hide some of the track. It leaves the screen when a
gun is drawn, when you most want to know who is behind you.

**Evidence.** `O/dc10.jpg`, `O/ec26.jpg`, `O/qc1.jpg`, `O/dg1.jpg`,
`C/roof.png`, `C/cross.png`, `C/mine2.png`, `C/near.png`.

#### U7 Maps: 8

**Strength.** A hand drawn map of the mesa with tabs for rim, ledges, floor
and below, fog with question marks, a dotted route to the goal, a full
legend that folds on a phone, and place cards with level, distance and Ride
to. You can plan a whole evening on it.

**Weakness.** Capped at 8, as a single zone. Pins pile up over the town at
the first zoom, and a height you cannot walk straight up looks like open
ground.

**Evidence.** `O/me0.jpg`, `O/ma0.jpg`, `O/ma1.jpg`, `O/si3.jpg`,
`O/tr1.jpg`, `O/lb0.jpg`, `C/mapdesk.png`, `C/pmap.png`, `C/lmap.png`.

#### U8 Character, inventory: 7

**Strength.** Outfit shows nine slots with real item pictures and a figure
to turn beside her horse, skills have a page of their own, and the bags show
compare arrows, level locks, cooldowns and resale. Buying a tonic and using
it was plain sailing.

**Weakness.** Both reviewers caught the figure before it was there: a second
of empty frame, only a hat, and on a desk only a necktie hanging in the air.
Item names wrap to three lines in portrait, small icons in the grid look
alike, and the stats sit below the fold.

**Evidence.** `O/me3.jpg`, `O/me2.jpg`, `O/si1.jpg`, `O/tl0.jpg`,
`O/db3.jpg`, `C/rider.png`, `C/outfit.png`, `C/bagdesk.png`, `C/dose.png`,
`C/healed.png`.

#### U9 Quest HUD and log: 7

**Strength.** One line with an arrow says the next thing to do, and in a
boss fight it becomes the rule of the fight, such as Rope her tender, or
leap when the gap is small. The journal keeps the story, side jobs and wants
apart, and ticks off done steps.

**Weakness.** The arrow points straight at the goal, not along the path, so
in town, inside the butte and by the river it leads you into a wall. In
first person the only pointer left is a small distance tag at the edge, and
the journal ran ahead of the step where Fitch lends the guns.

**Evidence.** `O/ee7.jpg`, `O/dm27.jpg`, `O/dg6.jpg`, `O/hd0.jpg`,
`O/me1.jpg`, `C/journal.png`, `C/split.png`, `C/lastbrass.png`,
`C/dollar.png`, `C/play.log`.

#### U10 Chat and shop UI: 7

**Strength.** Buy, Sell and Fit gun are three tabs, prices you cannot pay
are red, a green number says how much better a gun is, and money before and
after is shown exactly with quantity controls. Talk is a log with quick
replies, a ledger tab and a badge that counts only lines meant for you.

**Weakness.** In a town of ten people the talk log fills with one line
barks, and your own part is a short menu of set lines. There is no sell all,
so a bag of pelts goes row by row.

**Evidence.** `O/si0.jpg`, `O/si1.jpg`, `O/sh1.jpg`, `O/me4.jpg`,
`O/ti4.jpg`, `C/hello.png`, `C/medicine.png`, `C/sold.png`, `C/bought.png`.

#### U11 Hints, no dev chrome: 4

**Strength.** Hints come once, in plain words and mostly at the right
moment: jump, parry, the second right click, climb back up by the ladder.
None comes back to nag.

**Weakness.** A developer's line with frame rate, worst frame, script time
and picture size sits at the bottom left for every player, on the plain
address, all game long. The merge confirmed it on a fresh profile in
portrait and on a desk; it can be turned off in Settings but is on by
default. The handcar hint appears in the middle of the chase.

**Evidence.** `X/fresh-phone.jpg`, `X/fresh-desktop.jpg`,
`src/ui/panels.ts:456`, `O/op-b2.jpg`, `O/qi1.jpg`, `C/open.png`,
`C/cars.png`, `C/lesson.png`.

### P: Polished, no slop, 6.50

#### P1 No placeholder: 6

**Strength.** No stencils, grey walls or missing art in anything either
reviewer met: shop fronts, scarred siding, real interiors, tools and
illustrated newspaper pages are made for their place, and item pictures
match the models.

**Weakness.** Some pieces are bare shapes next to rich ones, and they look
like stand-ins: the chest is a flat orange box with two black lines, the
silver seam is a pile of boxes, boulders and cave spikes are plain
many-sided lumps, and the slabs over the West Portal are pale bare facets
(media library).

**Evidence.** `O/tv1.jpg`, `O/tt0.jpg`, `O/to2.jpg`, `O/lf_4.jpg`,
`O/qd95.jpg`, `O/qe12.jpg`, `C/counter.png`, `C/board.png`, `C/mine.png`,
`L/golden/west-portal-d.jpg`.

#### P2 No slop: 7

**Strength.** One hand across the whole game: sign painting, brass, paper,
inks, colour and voice agree from the title to the end book, in town and at
the ranch. The writing is far better than the genre needs.

**Weakness.** The slips show at the best moments: a frame counter across
careful staging, a hero standing inside Sato after the ending, hands through
hats in the roll call, a boss cut off by the bar in her own scene. Close-up
shading on figures is coarser than the world round them.

**Evidence.** `O/qk5.jpg`, `O/qi12.jpg`, `O/qi1.jpg`, `O/st1.jpg`,
`C/town.png`, `C/race3.png`, `C/journal.png`, `C/answer.png`,
`L/combat/boss-bess-apart-d.jpg`.

#### P3 Every m2 polished: 6

**Strength.** Main Street holds up in a full turn beside the fiddler, with
furnished fronts, signs, children and dancing pairs on every side. Places
you are led to are good from all round, the canyon walls stay detailed as
you ride down past them, and the rim has real silhouettes past the playable
road.

**Weakness.** Off the line it thins: bare slopes above the river, soft
square rocks, a ground texture that repeats, long plain siding behind the
shops. At the West Portal the cracked floor meets the red ground in a hard
saw-tooth edge (media library), and turning near a wall or the race banner
often fills the screen with it.

**Evidence.** `O/hd93.jpg`, `O/mo2.jpg`, `O/ch5.jpg`, `O/dh2.jpg`,
`C/orbit0.png`, `C/orbit1.png`, `C/orbit2.png`, `C/orbit3.png`,
`C/gate.png`, `L/golden/west-portal-d.jpg`.

#### P4 Physics works: 6

**Strength.** Bodies fall and settle well, decks break under you, the train
and the lift carry you through curves and fights without a jitter, and you
can swim, wade and be hauled out. Jumps between decks of different height
work, and a miss can be put right.

**Weakness.** A horse slid down a cliff of about 100 m with no harm and
stood half in the rock at the foot. The camera cuts through walls, posts,
the Queen and Old Thunder, whose underside filled the whole frame, and the
hero overlaps people in talks and after scenes.

**Evidence.** `O/ch4.jpg`, `O/ch6.jpg`, `O/qg7.jpg`, `O/qk5.jpg`,
`O/he12.jpg`, `C/cross.png`, `C/ascent.png`, `C/hobb.png`,
`C/thunderhit.png`.

#### P5 Stability: 7

**Strength.** Well over an hour of game clock in one lane and a full opening
plus several staged chapters in the other, with no crash, no fall out of the
world and no page error but a missing favicon. Saves came back whole, and
Unstuck really works.

**Weakness.** A talk with Ada was cut off when the train ran the hero down
on the line, and on a desk the rider page once showed only her necktie. One
reviewer had the bag open but unseen, with the game paused, after a visit to
Fitch; Escape cured it. The merge could not bring it back in eight tries,
held and live, so it is put down to the loaded Mac and barely counts.

**Evidence.** `O/tb2.jpg`, `O/hd93.jpg`, `O/db3.jpg`, `C/bags.png`,
`C/knife.png`, `C/walk.png`, `C/errors.log`, `X/bag-0.jpg`, `X/bag-7.jpg`.

#### P6 Frame rate: ?

**Strength.** Not scored: no real iPhone has run it. In real time on a
shared Mac the game stayed playable enough to finish the opening, at about
21 to 30 frames a second.

**Weakness.** Not scored. The Mac was under heavy load, and the fixed clock
draws at any speed, so neither figure says anything about a phone. The
room's own notes give about 32 frames a second on a simulated phone.

**Evidence.** `C/open.png`, `C/cars.png`, `C/gunman.png`, `C/seat.log`,
`NEXT.md`.

#### P7 Sanity check of done: 7

**Strength.** Death and restart are clean: Gone to Boot Hill, then up at the
Halt in about four seconds, or hauled back aboard in the middle of the Queen
fight with her health kept. The end is a true zone complete: the roll call,
the street fair under Welcome home, credits, then play goes on. The last
quest was seen marked done.

**Weakness.** No single run to the end was seen. Each reviewer played the
opening from a fresh profile (one to quest 4) and the rest from chapter
saves, one of them with a bot and debug damage. The room's own record has
two whole runs, each in two legs on two builds, and none on this one.

**Evidence.** `O/hb9.jpg`, `O/qf13.jpg`, `O/qk4.jpg`, `O/td1.jpg`,
`O/te0.jpg`, `O/uf2.jpg`, `C/fallen.png`, `C/here.png`, `C/credits.png`,
`C/post.png`, `C/queenbot.log`, `docs/v3/build/whole-run.md`.

## W9 timings, first 900 s

Both unaided, from a fresh profile, by the game clock. The bar is a notice
per 20 to 40 s, an interaction per 1 to 2 min and a set piece per 5 to 15
min.

| Kind        | Opus             | Codex            | Longest gap      |
|-------------|------------------|------------------|------------------|
| Notice      | ~45, per 10-25 s | ~26, per 35 s    | 137 s; over 90 s |
| Interaction | 22, per ~40 s    | ~15, per 60 s    | 80 s; not given  |
| Set piece   | 6                | 3                | 230 s; not given |
| Ended at    | level 5, horse   | level 2, no kill |                  |

| Time      | Opus run                       | Codex run                    |
|-----------|--------------------------------|------------------------------|
| 0-64 s    | train roofs, arrival, title    | train roofs, thrown at 0:47  |
| 66-136 s  | Sato, the lift                 | Sam, Bess, Sato, the coach   |
| 149-266 s | Amos, the book, Jim, the badge | the lift, Amos, the book     |
| 296-355 s | coyotes, first person          | round the back of the street |
| 355-466 s | bottles, then rustlers         | Ada, reward, board, well     |
| 477-569 s | rare snake, scene on the rim   | Joss, gun shop, livery       |
| 593-730 s | Ada, shop, side jobs           | pistol ticket, finds Fitch   |
| 730-900 s | stage, Lazy K siege, the bay   | trade, gun drawn, no coyote  |

## Top five strengths

1. The story line. Thirteen quests about people being counted as stock, with
   turns you act in, and an ending that reads their names and lets you
   answer Here. (W3, W12)
2. The bosses. The mission falls in, the wharf burns, the train is torn in
   two and the Queen takes a full coach, and each fight tells you its rule
   in one line. (W5)
3. The opening. Control in seconds on a train roof, the lift from storm to
   sky, and a first quarter of an hour that meets the density bar in both
   timed runs. (W1, W9)
4. Main Street. Open houses, a board with jobs of the day, a paper that
   prints what you did, and a town that grows to a fair. (M3, M1)
5. Variety of play. Maul in a drift, two pistols in a nave, a tin gallery,
   races, an ore cart and a three-wave raid ask for different skills. (W6,
   W7, M7)

## Top ten gaps

Ranked by how much a fix would raise the world and the fun (W and M).

1. The way to the next person or door. The mark is a straight line and
   points into walls in town, in the butte and by the river; both reviewers
   lost minutes, most of all to Fitch, who is not at his counter. Route it
   to the usable door. (W10, U9, M6, M3)
2. Finished boss moments are switched off. Crowe shutting his own valve, the
   ride on Old Thunder and hanging from Bess's tender are built and off for
   players (src/game/boss-on.ts). Finish them and turn them on, or drop
   them. (W5)
3. Crowds and red fog. Three to ten foes are roused at once, higher levels
   join from the next band, and the red edge, the ring and Get clear cover
   the phone screen you need to read. (M7, G6, U3)
4. The camera near solid things. It goes inside the Queen and Old Thunder,
   behind posts at firing range, into the race banner, and tips straight
   down at the hero's hat. (G4, P4, M9)
5. Where you wake up. Die in the Pump House or under Ma Hobb's wharf and you
   stand at the first station, a lift, a town and an ore cart from the
   fight. The Queen and Crowe already do it right. (M6, W10)
6. Dead time on the line. 88 seconds of dark tunnel before the Queen shows
   herself, and over a minute beside the track to board the train again.
   Give the ride a task. (W9, W5, W10)
7. No day and night. One sunset for 20 levels, and weather that is only
   dust. (M11)
8. Prompts that fight each other. Dismount shares the race start's key and
   holds the slot all ride, and the handcar is offered during the chase. The
   horse also slides down cliffs and hangs on fences, and races draw no line
   between gates. (M8, W7, W1)
9. Extras with no weight. A lost happening is never spoken of, the raid
   sends level 10 men at level 20, a chest pays $13, and the named drifters
   do nothing of their own. (W11, W6, W8, M1)
10. Levels come from the story, not from fighting. The first hand-in pays
   800 XP against 150 from fights, and a save with only the main quests done
   is at the cap. (M2)

## Fix first

No row in P scored 0 to 2, and no mechanic is broken outright. Still, first:

1. Turn the frame counter off by default (fps: true, src/ui/panels.ts:456).
   It is on every new player's screen, phone and desk, all game.
2. Keep the camera out of the Queen, Old Thunder and posts in a fight
   (O/qg7.jpg, C/thunderhit.png, C/hobb.png).
3. Stop the horse sliding down cliffs of 100 m and standing in the rock
   (O/ch4.jpg, O/ch6.jpg).
4. Give the race start a key or a moment of its own, so it does not dismount
   the rider (C/race2.png).
5. Let boss titles fit in phone landscape (L/hud/boss-bar-l.jpg), keep the
   Deacon in the portrait frame (X/deacon-phone-05.jpg) and Bess's head
   under the top bar (L/combat/boss-bess-apart-d.jpg).
6. Do not leave the hero inside Sato after the ending (O/qk5.jpg), and do
   not show the rider page before the figure is there (O/db3.jpg).
7. Remake the plain pieces: the chest, the silver seam, boulders, cave
   spikes, the West Portal slabs and its saw-tooth ground, and Old Thunder's
   stiff rope.
8. Make one unassisted run from a new game to the credits on one build, and
   try it on a real iPhone.

## Launch

The reviewers played a copy of this repo at `5244717` (`git archive`
into a scratch folder, an install there, then `npx vite` on a free
port), at 402x874 portrait with touch and on desktop.

## Verdict

Yes, this is a fun MMO zone at the indie bar, and in its story, its bosses
and its signature moment it goes past it. Both reviewers would start a
second zone by the same hand, and both name the same reason: people you
could not reach at the start stand up at the end and answer to their names,
and so do you. What stops it going higher is everyday play between those
scenes: finding a man outside his own shop, crowded fights under a red
screen, a camera that ends up inside the monster, long ways back after a
death, and one endless evening. Polish is the weakest side. A developer's
frame counter sits in front of every player, a few plain boxes and boulders
stand beside rich work, and three finished boss moments are switched off.
How it sounds, how it feels under a thumb and how it runs on an iPhone are
still open, and nobody has yet played this build from start to end in one
go.

```json
{
 "zone": "Brasscap",
 "side": "cleanroom",
 "sha": "5244717b24a7ae473d43e263707be811fadf1738",
 "author": "merged",
 "scores": {
  "G1": 8,
  "G2": 7,
  "G3": 8,
  "G4": 6,
  "G5": 7,
  "G6": 8,
  "W1": 8,
  "W2": 8,
  "W3": 9,
  "W4": 8,
  "W5": 8,
  "W6": 8,
  "W7": 8,
  "W8": 6,
  "W9": 8,
  "W10": 6,
  "W11": 8,
  "W12": 9,
  "M1": 7,
  "M2": 7,
  "M3": 8,
  "M4": 8,
  "M5": 8,
  "M6": 7,
  "M7": 7,
  "M8": 7,
  "M9": 8,
  "M10": 8,
  "M11": 6,
  "M12": 8,
  "A1": 8,
  "A2": 7,
  "A3": 8,
  "A4": 8,
  "A5": 7,
  "A6": 7,
  "A7": 7,
  "A8": 7,
  "U1": 8,
  "U2": 7,
  "U3": 6,
  "U4": null,
  "U5": 7,
  "U6": 7,
  "U7": 8,
  "U8": 7,
  "U9": 7,
  "U10": 7,
  "U11": 4,
  "P1": 6,
  "P2": 7,
  "P3": 6,
  "P4": 6,
  "P5": 7,
  "P6": null,
  "P7": 7
 },
 "opus": {
  "G1": 8,
  "G2": 7,
  "G3": 8,
  "G4": 7,
  "G5": 7,
  "G6": 8,
  "W1": 9,
  "W2": 9,
  "W3": 9,
  "W4": 8,
  "W5": 8,
  "W6": 8,
  "W7": 8,
  "W8": 6,
  "W9": 9,
  "W10": 7,
  "W11": 8,
  "W12": 9,
  "M1": 8,
  "M2": 8,
  "M3": 9,
  "M4": 8,
  "M5": 8,
  "M6": 8,
  "M7": 7,
  "M8": 7,
  "M9": 8,
  "M10": 8,
  "M11": 6,
  "M12": 8,
  "A1": 8,
  "A2": 7,
  "A3": 7,
  "A4": 8,
  "A5": 7,
  "A6": 7,
  "A7": 7,
  "A8": 7,
  "U1": 8,
  "U2": 7,
  "U3": 7,
  "U4": null,
  "U5": 8,
  "U6": 7,
  "U7": 8,
  "U8": 7,
  "U9": 8,
  "U10": 7,
  "U11": 4,
  "P1": 6,
  "P2": 7,
  "P3": 6,
  "P4": 6,
  "P5": 7,
  "P6": null,
  "P7": 8
 },
 "codex": {
  "G1": 8,
  "G2": 8,
  "G3": 8,
  "G4": 6,
  "G5": 8,
  "G6": 8,
  "W1": 8,
  "W2": 8,
  "W3": 8,
  "W4": 8,
  "W5": 8,
  "W6": 7,
  "W7": 8,
  "W8": 7,
  "W9": 7,
  "W10": 6,
  "W11": 7,
  "W12": 9,
  "M1": 7,
  "M2": 6,
  "M3": 8,
  "M4": 8,
  "M5": 8,
  "M6": 7,
  "M7": 7,
  "M8": 7,
  "M9": 8,
  "M10": 8,
  "M11": 6,
  "M12": 8,
  "A1": 8,
  "A2": 7,
  "A3": 8,
  "A4": 8,
  "A5": 7,
  "A6": 8,
  "A7": 8,
  "A8": 7,
  "U1": 8,
  "U2": 8,
  "U3": 6,
  "U4": null,
  "U5": 7,
  "U6": 6,
  "U7": 7,
  "U8": 8,
  "U9": 7,
  "U10": 7,
  "U11": 6,
  "P1": 8,
  "P2": 7,
  "P3": 7,
  "P4": 6,
  "P5": 6,
  "P6": null,
  "P7": 7
 },
 "notes": {
  "G1": {
   "s": "A painted Western of its own: banded orange and violet rock, a sun that never leaves, chunky timber and brass. The first frame is a rider in a bright coat on a train roof in a dust storm, and the lift ride up the canyon wall two minutes later is a second wow. With all the lettering gone you would still know the game.",
   "w": "The style holds best at middle distance. Up close, faces sit between painted and waxy with visible grain, coat edges go stiff, and some boulders and tunnel walls are flat facets that look like an earlier pass of the same game.",
   "e": "O/shots/open-a.jpg O/shots/up1.jpg O/shots/qe6.jpg O/shots/dk4.jpg C/open.png C/arrival.png C/box.png"
  },
  "G2": {
   "s": "Main Street, the Halt, the mission and the wharf are thick with things that belong: signs, washing, bunting, a well ringed with candles, rifles hung one by one beside a glowing stove, a store with a ladder, jars and a staffed counter. The strata on the canyon walls carry detail at every distance.",
   "w": "The dressing thins off the main places. Rim and gulch boulders are bare many-sided lumps, chests are flat orange boxes, the tunnels and the Hollow are long bare sheets of rock between timber frames, and the cracked canyon floor repeats. Over the West Portal, pale faceted slabs sit on the painted cliff as if from another game (media library).",
   "e": "O/shots/st1.jpg O/shots/dk2.jpg O/shots/ci1.jpg O/shots/qd95.jpg O/shots/tv1.jpg C/ticket.png C/counter.png C/mine2.png docs/media/golden/west-portal-d.jpg"
  },
  "G3": {
   "s": "The light does a painter's work: a warm key from the west, violet shade, long shadows over the street, lantern pools in the tunnel and bounced orange inside the mission. Lamplight makes the captive coach feel small, and from the lift cage the whole palette opens into lavender sky.",
   "w": "It is one evening for the whole game. Inside the butte and the tunnels some views fall to near black with only the crosshair and HUD to read, the ingots in Crowe's forge wash out, and a few faces are lost under a hat brim.",
   "e": "O/shots/qi2.jpg O/shots/ec26.jpg O/shots/dh2.jpg O/shots/dg1.jpg C/depot.png C/rim.png C/crowe.png C/line.png"
  },
  "G4": {
   "s": "Set pieces are framed like film: the coach held up over the trestle, the bell rope, the duel cuts, the lift cables leading out to the buttes, the street opening under its banners. Road views usually have a butte or a bridge in the right place, and even the gallery gets a sunset behind its targets.",
   "w": "The lens slips in scenes and in play. In portrait Sam's eyes sit near the bottom of his own cut, the Deacon slides out of the left of the frame for about half a second before his cut (checked on the fixed clock: out at 2.75 s), and the top bar cuts Bess off at the shoulders in her scene in landscape and on a desk (media library). In play a post hides Hobb at firing range, the race banner fills the view, and the lens sits inside the Queen for seconds.",
   "e": "O/shots/qf7.jpg O/shots/du2.jpg O/shots/qg7.jpg O/shots/ed21.jpg C/rim.png C/street.png C/sam.png C/hobb.png C/gait.png C/thunderhit.png X/shots/deacon-phone-04.jpg X/shots/deacon-phone-05.jpg docs/media/combat/boss-bess-apart-l.jpg docs/media/combat/boss-bess-apart-d.jpg"
  },
  "G5": {
   "s": "The rim, the town, the ranch, Boot Hill, the inside of the butte, the river floor, the hanging houses, Crowe's blue crystal hall and the cold violet Underhalt can be told apart at a glance by shape and light. The graveyard steps and the brass chapel give the high country its own outline.",
   "w": "Above ground the places share one rock, one sky and one palette, with the same scrub, cacti and striped bluffs on several rim roads, so two canyon floor places can read as one. The small mine drift has none of the forge's identity.",
   "e": "O/shots/dc10.jpg O/shots/br2.jpg O/shots/ha12.jpg O/shots/qd1.jpg O/shots/ub0.jpg O/shots/uh3.jpg C/crowestart.png C/guard.png C/deacon.png C/north.png C/mine.png"
  },
  "G6": {
   "s": "Powder smoke that hangs, shell cases, star flashes on a telegraph, burning decks, bells that knock walls down, spray and scales when the Queen turns. Dust makes the far car roofs fade, and train steam gets in the way of a real aiming choice.",
   "w": "The red edge glow with the big orange ring floods the phone screen in every heavy attack and hides what you should dodge. Blast rings look pasted over upright posts, bright hit numbers cover the impact, and flames are soft cards up close.",
   "e": "O/shots/he11.jpg O/shots/dk3.jpg O/shots/ee10.jpg O/shots/qh2.jpg O/shots/he9.jpg C/fan.png C/open.png C/powder.png C/deacon.png"
  },
  "W1": {
   "s": "Control in seconds on a moving train, with Sam chained up ahead as a concrete reason to move, a fight, a jump over the cars, and a title card after a scene that says what the place does to people. By five minutes you have ridden the lift, signed your name in the deputy's book and lost your hat to a gunman.",
   "w": "The way is not always clear. A handcar offer pops up in the middle of the chase, one high car took several tries, and one reviewer needed about two minutes of wrong turns behind the buildings to reach Ada. At the Halt there is about a second and a half of black with the HUD already up.",
   "e": "O/shots/open-a.jpg O/shots/op-b2.jpg O/shots/op-c2.jpg O/shots/am1.jpg O/shots/st1.jpg C/open.png C/roof.png C/cross.png C/next.png C/corner.png C/play.log"
  },
  "W2": {
   "s": "Six level bands on five layers of one mesa, each with its own places: town, ranch, graveyard and mission, gulch, canyon camps, hanging houses, three mines and a buried station. The data hold 44 quests, 80 kinds of enemy, 11 activities, 8 happenings and 56 finds, and one reviewer fought by hand in every band. Going from a deep depot to the town overhead makes the height real.",
   "w": "Several canyon floor camps are the same palisade and tents, the late bands lean on the same Tin Hand and Tinplate crews with new hats, and a mine drift had far less in it than Main Street. Both reviewers reached the far places from chapter saves and played few side quests, so even density is not proven.",
   "e": "O/shots/me0.jpg O/shots/br2.jpg O/shots/dk2.jpg O/shots/ha12.jpg O/shots/qb1.jpg O/shots/ub0.jpg C/ascent.png C/queenstart.png C/guard.png C/mine2.png"
  },
  "W3": {
   "s": "Thirteen main quests tell one story about counting people, with turns you act in: the hat, the duel at the card table, the chase for the foreman, the bell, the coach. A whistle lesson pays off when Sam is back on the engine, a headcount is really paid for, and the ending reads your own name from the book you signed. Bounties overlap the main job with their own reward.",
   "w": "Many steps are still go to the mark and shoot who is there, and side work branches little. The journal speaks of the loaned guns before Fitch has lent them, and the last scene asks for more than three minutes of watching.",
   "e": "O/shots/du3.jpg O/shots/cz1.jpg O/shots/sd3.jpg O/shots/qj15.jpg O/shots/td9.jpg C/kenji.png C/journal.png C/deacon.png C/q1.png C/play.log"
  },
  "W4": {
   "s": "Twenty-nine base types, a rare form for nearly each, and fourteen named elites by band. In play they differ: cutthroats rush, dynamiters lob, acolytes bless each other, stovepipe bruisers soak, jumpers swing picks among bats, and a rider elite rides out of shotgun range and closes again.",
   "w": "Most fights are still men with a gun or a blade, told apart by the name plate, and by the river the names change more than the behaviour. Vultures circle out of a blade's reach, and level 8 and 9 shooters join a fight beside a level 4 man.",
   "e": "O/shots/ra4.jpg O/shots/dg4.jpg O/shots/he5.jpg O/shots/dc9.jpg O/shots/uf0.jpg C/low.png C/wide.png C/mine2.png C/ring.png C/loushot.png"
  },
  "W5": {
   "s": "Two were won by hand in the game as shipped, and both are set pieces: the Deacon's mission falls in and floods and you ring the bell to live, and the Queen lifts a coach of 21 people who answer to their names while you shoot her coil. Bess tears her train in two and Hobb's wharf burns row by row, each met by hand in part. Every boss tells you its rule in one line.",
   "w": "Three finished moments are switched off for players: Crowe shutting his own valve so the silver falls, the ride on Old Thunder, and hanging from Bess's tender (src/game/boss-on.ts). No credit is given for them here. The Queen starts with 88 seconds of nothing to do, Lou's entrance plays just for walking into his land, and no reviewer beat Bess, Hobb, Crowe or Lou by hand.",
   "e": "O/shots/dk5.jpg O/shots/dm27.jpg O/shots/ee8.jpg O/shots/he11.jpg O/shots/qe6.jpg O/shots/qf8.jpg O/shots/qg4.jpg O/shots/uh2.jpg C/lou.png C/split.png C/qfight.png src/game/boss-on.ts"
  },
  "W6": {
   "s": "Played by hand: the bottle fence, Fitch's tin gallery (580 points, gold), the quick-draw duel, a three-wave raid on Main Street with a clock and a shouted warning for each wave, and the siege of the Lazy K. A roving elite with escorts and standing bounties add other reasons to draw, and the raid makes you watch the road, not a marker.",
   "w": "At level 20 the raid still sends level 10 men, so it is a sweep, and its first wave is the usual cutters and shooters. The gallery's prompt shows only about two metres from its lamp post, and it lets you start with a knife in hand.",
   "e": "O/shots/tn2.jpg O/shots/tn7.jpg O/shots/tf3.jpg O/shots/bq1.jpg O/shots/dv0.jpg C/raid.png C/repel.png C/lasso.png C/galleryend.png"
  },
  "W7": {
   "s": "A foot race on the rim with a start line, clapping people and light gates, a horse race with best times, a lift out of a storm, a faro table, named lookouts, and an ore cart that drops 60 m on the curves, the best two dozen seconds of travel in the game. They ask for quite different attention, from a small change of aim to holding a line at speed.",
   "w": "The races show the next gate and nothing between, and in Round the Rim the second gate is behind the ranch house. The start prompt shares its key with Dismount, so one reviewer got off the horse instead of racing. Rustlers and a snake attack you in the middle of the foot race.",
   "e": "O/shots/tp1.jpg O/shots/tp14.jpg O/shots/tu2.jpg O/shots/tu12.jpg O/shots/uc3.jpg C/duckshot.png C/race2.png C/race3.png C/race4.png C/ascent.png"
  },
  "W8": {
   "s": "Fifty-six finds in five sets, 31 chests, lookouts and three question marks on the map give a reason to leave the road, and the records page counts them. A whisper at the well and a joke on a pistol ticket made one reviewer stop by choice, and the first brass cap starts a counter and pays XP.",
   "w": "What you find is often thin: the chest at the bunkhouse is a plain orange box with $13 in it, for a hero with $5,900. Neither reviewer reports following a hint to a find unaided, nothing near the chest hinted at it, and small marks get lost among the town icons.",
   "e": "O/shots/tv1.jpg O/shots/tj4.jpg O/shots/tp15.jpg C/smith.png C/cap.png C/pmap.png C/play.log"
  },
  "W9": {
   "s": "Both timed runs of the first 900 seconds meet the bar: a notice every 10 to 25 s in one and about every 35 s in the other, an interaction about every 40 to 60 s, and three to six set pieces. It breathes too, with the talk on the bench after the roofs and the walk home beside Amos.",
   "w": "Most of the spectacle is in the first three minutes. Around the shops it stretches: a quiet run from 593 to 730 s in one play, and over 90 s looking for Fitch in the other, which ended with no coyote shot. Later the ride to the Queen is 88 s with nothing to do.",
   "e": "O/shots/op-b2.jpg O/shots/up1.jpg O/shots/ra4.jpg O/shots/lz4.jpg C/near.png C/play.log (both W9 tables)"
  },
  "W10": {
   "s": "One mesa on five levels, tied by a lift, bridges, stairs, a wire, an ore railway and a train that really runs, with trails drawn on the map as far as your goal. The lift sign, rungs and station stairs say what they are for, five or more houses on Main Street open, and a missed jump on the train is put right.",
   "w": "The mark is a straight line, so indoors, in town and by the river it leads to a wall. Both reviewers lost minutes to it: 3:50 to 5:55 to reach Ada, several more to find the right porch at Fitch's, and a long swim under the wharf to the ladder. Posts, a trough and ranch fences snag you, and boarding the train again means over a minute beside the line.",
   "e": "O/shots/up3.jpg O/shots/uc2.jpg O/shots/tr1.jpg O/shots/hd93.jpg O/shots/ld10.jpg C/stairs.png C/cross.png C/corner.png C/trough.png C/near.png"
  },
  "W11": {
   "s": "The raid has three waves and a three minute clock with Mags calling the direction, the Silver Strike throws a beam of light you can see from the ranch, and the stage is held up on the road. They start by themselves, run down in front of you and can be lost.",
   "w": "Losing costs nothing: the clock goes, the raiders run, and nobody on Main Street mentions it. Two of the eight started while one reviewer was busy, and one put its card in the middle of the fight with Lou.",
   "e": "O/shots/tf0.jpg O/shots/tf3.jpg O/shots/tt0.jpg O/shots/tt9.jpg O/shots/bosses/lou-165.jpg C/raid.png C/waves.png C/failed.png C/timeout.png"
  },
  "W12": {
   "s": "The game knows what it is: a railway, a ledger of names, a whistle, and a town that will not be counted as stock. The first coach is full of people you cannot reach; at the end they stand up and answer by name, lanterns take the place of the dead, and a button lets you say Here. Opus had not met that in another game.",
   "w": "The charm lives in the main line; away from it the happenings and camps could belong to any good Western. The opening cuts so fast that you barely see who threw you off, and the ride back takes long to pay off.",
   "e": "O/shots/qf8.jpg O/shots/qj2.jpg O/shots/qj16.jpg O/shots/te0.jpg C/depot.png C/q2.png C/fin.png C/names.png"
  },
  "M1": {
   "s": "People sweep, dance, sit in the hotel lobby and talk as you pass, a dog wanders the street, drifters with names and levels ride the roads, events run on their own clock and the train keeps its timetable. After the end the whole town hangs lanterns under a banner that says Welcome home.",
   "w": "There are no other players, only drifters written to look like them, and neither reviewer saw one do a job of its own or answer a greeting with more than a line. In a raid the hotel guests stay in their chairs while the shooting goes on round them.",
   "e": "O/shots/td1.jpg O/shots/tc6.jpg O/shots/tf1.jpg O/shots/st1.jpg O/shots/me4.jpg C/sheriffroad.png C/chat.png C/hello.png"
  },
  "M2": {
   "s": "Levels 1 to 20 over six bands, with the band on every place card, foe names coloured by the gap, real XP on kills, and new skills and gear locks as you climb. The jumps from 8 to 13 to 16 can be felt.",
   "w": "The curve leans on the story, not on kills: the first hand-in paid 800 XP against 150 from fighting, and a save with the 13 main quests done and no side quest is already at the cap, so side work pays in money only. A level 17 elite stands beside level 13 men with only a small gold name to warn you, and grey givers turning yellow was not seen for sure.",
   "e": "O/shots/tr1.jpg O/shots/uc5.jpg O/shots/lz4.jpg O/shots/lz5.jpg O/shots/dg4.jpg C/bot.log C/mine2.png C/wide.png C/near.png"
  },
  "M3": {
   "s": "Main Street is a true hub: sheriff, gunsmith, store, saloon, stable, telegraph, doctor and hotel, most open to walk into, each with a person who has something to say. The bounty board has three jobs of today, wanted posters with woodcut faces and a railway car to do up in five steps, and a paper prints your last quest as its headline.",
   "w": "Vendors leave their counters, so both reviewers had to hunt for Fitch on the porch, and a counter does not tell you who is selling. Pins, doors and jobs crowd the same small radius by the well.",
   "e": "O/shots/st1.jpg O/shots/td1.jpg O/shots/tg2.jpg O/shots/tj6.jpg O/shots/df2.jpg C/main.png C/ledger.png C/near.png C/doc.png"
  },
  "M4": {
   "s": "Accept, track, hand in, talk, buy, sell and fit all work and share one look, and both reviewers did each by hand. Selling shows your purse after it, a gun is compared with either of the two you carry, and a bought restorative gave the 280 HP it promised.",
   "w": "The tracker holds one job, so side work vanishes until you open the journal. Buying is three taps and a pop-up per item, there is no way to sell all pelts at once, trade hides behind going back through the talk, and a greeting adds a line but no conversation.",
   "e": "O/shots/th1.jpg O/shots/ti4.jpg O/shots/ti6.jpg O/shots/me1.jpg C/hello.png C/sold.png C/bought.png C/medicine.png C/healed.png"
  },
  "M5": {
   "s": "Five rarities, 54 weapons with traits, gun fittings, dynamite, tonics, hats that show, and money with somewhere to go: a $90 lever gun as an early goal, a $2,605 double gun, a name cut into it, a $700 tune of your own from the fiddler. A list of wants for you and the town keeps the purse useful.",
   "w": "The first hour is poor, and the shop would take nearly all of it for a second Bowie knife no better than yours. By the end story rewards outrun the shops, with over $7,000 left after a treat, and most kills drop a few dollars and a hide.",
   "e": "O/shots/ti4.jpg O/shots/ti6.jpg O/shots/sh1.jpg O/shots/tc4.jpg O/shots/tl0.jpg C/shop.png C/bought.png C/fiddle.png C/tune.png"
  },
  "M6": {
   "s": "Fight, loot, level, talk, new gun, harder place: the loop closes every few minutes, and one run's first 15 minutes ended on a won siege, level 5 and a horse. Ada's reward opens level two and paired pistols, a new way to play.",
   "w": "The other run spent that momentum looking for the giver and ended its 15 minutes with nothing done. In the first hour the story pays more than the kills, danger is rare until Ma Hobb and then steep, and a death in the Pump House puts you at the first station, a lift, a town and an ore cart from the fight.",
   "e": "O/shots/lz4.jpg O/shots/lz5.jpg O/shots/he14.jpg O/shots/uf3.jpg C/cars.png C/payout.png C/lesson.png C/target.png C/play.log"
  },
  "M7": {
   "s": "Blade and gun swap by one button and play differently; the roll has a perfect window, blades and mauls stagger, guns reload and fan, and each hand weapon has two skills. Telegraphs are honest: a star at the muzzle, a ring on the floor, a word on the glass, a red wedge for a shot from behind.",
   "w": "Crowds strain the two attackers rule: 3 to 10 roused at once, five of mixed level at the Lazy K, though few strike together. A close post can hide who is about to hit you, early fights are soft for a steady hand, and on roofs and decks the blade swings at men it cannot reach.",
   "e": "O/shots/dg4.jpg O/shots/ec22.jpg O/shots/he9.jpg O/shots/ci1.jpg O/shots/ud1.jpg C/wide.png C/powder.png C/maul.png C/ring.png C/hobb.png"
  },
  "M8": {
   "s": "Running is quick, the roll covers ground, ledges and ladders are climbed with little fuss, and the whistle brings a horse in about three seconds. You can shoot from the saddle, jump fences, and take the train, the lift, the wire and an ore cart.",
   "w": "The horse takes the shortest way down anything, cliffs included, and stands in the rock when it stops. It turns wide and hangs on fence corners, Dismount fills the prompt slot for the whole ride and competes with the race start, and a high boxcar is sticky at the side.",
   "e": "O/shots/tq2.jpg O/shots/tu12.jpg O/shots/ch4.jpg O/shots/uc3.jpg C/box.png C/aboard.png C/gate.png C/race2.png"
  },
  "M9": {
   "s": "Drawing a gun goes to first person at once and holstering comes back, with hands, sights and reloads drawn for it, and blades and mauls stay in third person. On a desk right click aims, stays when you let go, and a second click ends it: both reviewers checked the toggle.",
   "w": "The follow camera tips to look straight down when you stand on a ledge or a slope, and left one reviewer staring at the hero's hat for a minute in Crowe's cavern. On curves of the line it can look at rock instead of down the cars, and indoors it needs constant help.",
   "e": "O/shots/dr2.jpg O/shots/tn1.jpg O/shots/uj4.jpg O/shots/db0.jpg O/shots/db1.jpg C/draw.png C/aim.png C/unzoom.png C/bess.png"
  },
  "M10": {
   "s": "Coverage only: 39 recorded music and effect files and 640 voice lines. There are tunes for the street, the canyon, the mine, Boot Hill, the train, the fight and all seven named bosses, beds for street, canyon and storm, and separate guns, blows, steps and cries. The page was seen to load them during play.",
   "w": "The sound itself is ? until Jake listens: nobody here could judge the mix, the clearness of speech or whether a cue changes cleanly on a cut. Every voice comes from one speech model, and lines without a recording stay as text.",
   "e": "dist/audio docs/v3/build/sound.md C/audio.log"
  },
  "M11": {
   "s": "Many reasons to come back: three jobs a day on the board, a rule of the day for the dungeons, 14 pastimes with medals, five sets of finds, best times, a railway car to do up and a town to pay for. Dust storms roll under the rim, and the town changes with the story.",
   "w": "There is no day and no night. The game says it is one long sunset, so the biggest world system on this list is missing by choice, and weather is dust or no dust.",
   "e": "O/shots/tj4.jpg O/shots/open-a.jpg O/shots/df2.jpg C/cap.png C/race.png C/open.png C/top.png src/render/atmosphere.ts"
  },
  "M12": {
   "s": "Yes, from both. The coach over the trestle, the names, the lamps that replace the last people in line and the button that says Here land harder than any item reward, and then you walk into a street full of people you brought home.",
   "w": "What would hold a player back is wear in the middle: crowded fights in red fog, a camera that loses the hero, unclear ways to the next person, the long tunnel ride, and long walks back after a death in the mines.",
   "e": "O/shots/qf8.jpg O/shots/qk3.jpg O/shots/td1.jpg O/shots/uf3.jpg C/names.png C/names4.png C/q2.png C/near.png"
  },
  "A1": {
   "s": "Three drifters with their own build, hair and clothes, and gear that shows: coat, vest and bowler early, brass shoulder plates, a miner's cap and a slung rifle by level 20. A red blanket reads from behind even in dust, and the close-up at the roll call holds up to a full screen face.",
   "w": "The blanket and the long coat turn into rigid planes as the shoulders turn, and the coat cuts through the legs in a wide stance. Brown boots read as bare feet at phone size, hats hang off the back in fights, and a small charm is only legible in the gear list.",
   "e": "O/shots/qj17.jpg O/shots/qa20.jpg O/shots/hc2.jpg O/shots/dc9.jpg O/shots/front-who.jpg C/box.png C/lift.png C/outfit.png C/reply.png"
  },
  "A2": {
   "s": "The run has weight and changes with slope, a committed crouch carries through the roll and comes up in gun stance, and the hero climbs ladders, hauls up on ledges, sits a horse and steadies in a cart. The hand on the lift lever sells it even at close range.",
   "w": "Starts and stops are quick rather than graceful, with a small slide when turned on the spot. She runs on the spot against a wall, the step from jump to ladder is hard to read, and boot contact on stairs is weaker than the lean above it.",
   "e": "O/shots/op-b2.jpg O/shots/tp4.jpg O/shots/uc2.jpg O/shots/tk4.jpg C/port.png C/lift.png C/box.png C/stairs.png"
  },
  "A3": {
   "s": "The blade is on the target twelve frames into the cut and through it nineteen frames later, the maul comes down with real weight, and its contact flash leads into a stagger and a fallen body. The lever gun is worked by hand, hits stop the frame for a moment, and beaten men drop, kneel or fold.",
   "w": "Attack buttons still fire with nobody in reach, so the hero swings at the air on roofs and ledges. Hit numbers can hide the recoil, first person arms are thick plain sleeves, and one hand hangs open in front of you while wading.",
   "e": "O/shots/ha12.jpg O/shots/hb1.jpg O/shots/qe12.jpg O/shots/hd93.jpg O/shots/ee4.jpg C/swing.png C/follow.png C/maul.png C/fan.png"
  },
  "A4": {
   "s": "The Silver Queen is a real monster, plated and huge against the train, and Old Thunder's ribbed plates and open jaw have a quite different outline. The Deacon, Bess, Ma Hobb in her copper apron, the stovepipe bruisers and the tin guards in the forge light all read by shape alone.",
   "w": "The rank and file share a body and a few coats, so at phone size you tell a rifleman from a cutthroat by the label. Hobb's face is close to a caricature, and the old rope on Old Thunder's horn hangs as a stiff orange bar in mid-air; players of this build see it too (media library, and a Codex capture).",
   "e": "O/shots/qe7.jpg O/shots/qe6.jpg O/shots/dk2.jpg O/shots/ha10.jpg O/shots/he5.jpg C/elder.png C/surf.png C/guard.png docs/media/combat/boss-old-thunder-d.jpg"
  },
  "A5": {
   "s": "Wind-ups are clear and long enough: the star at the muzzle, a pick raised against the tunnel light, the maul held high, Bess's arm over the ring, the Deacon's raised arm before the bell. Bodies fall by the blow, and beaten men sit down and give up.",
   "w": "The Queen's heavy body slides more than it coils in close shots, and up close a wyrm goes from below the sight to behind the camera with no middle pose. Men at range stand still while they wait to fire, and small riflemen are read by the flash more than by the pose.",
   "e": "O/shots/ec22.jpg O/shots/dk3.jpg O/shots/dg3.jpg O/shots/qf9.jpg C/mine2.png C/bess.png C/rumble.png C/worm.png C/wide.png"
  },
  "A6": {
   "s": "The named people are easy to know again: Ada and her book, Sam and his whistle, Sato's cap, sideburns and scarf, Mags, Amos, the Deacon. The people on the platform have different faces, ages and working clothes, children among them.",
   "w": "The sixty in the line share a few bodies, hats and faces in new colours, and two people side by side can be twins. In close-up some eyes stare past you, and hair and mouths are much harder than the painted portraits promise, most of all on Mags and Amos.",
   "e": "O/shots/qi2.jpg O/shots/qi7.jpg O/shots/qi12.jpg O/shots/qi13.jpg O/shots/sd11.jpg C/arrival.png C/ledger.png C/names.png C/names2.png"
  },
  "A7": {
   "s": "People lean, work, hammer, take off their hats and answer when their name is read, and passengers carry luggage after the end. The homecoming is a street of paired dancers, clapping onlookers and a fiddler up on a crate, and talks have cuts, gestures and lip movement.",
   "w": "Some poses clash: a hand goes through a chest or a hat in the roll call, and many listeners stand with both arms down in the same pose. After the ending play came back with the hero standing inside Sato, and dialogue close-ups use the hands less than the staged scenes.",
   "e": "O/shots/qi7.jpg O/shots/qi12.jpg O/shots/qk5.jpg O/shots/qk11.jpg C/kenji.png C/names2.png C/respond.png C/parade.png"
  },
  "A8": {
   "s": "The bay is a proper horse, with bridle, bags, a white blaze and a mane that moves, and her stride carries rider and tack together; Lou has a white horse of his own. Steers, coyotes, snakes, bats, vultures and the wyrm family each move their own way, and the Queen is the best creature in the game.",
   "w": "From behind, the gallop's legs look short, and the rider hardly shifts weight to steer. She parks across the lens when she comes to a whistle, and bats and vultures are more nuisance than animal.",
   "e": "O/shots/tl0.jpg O/shots/tq2.jpg O/shots/ts0.jpg O/shots/ub3.jpg O/shots/qe7.jpg C/ride.png C/stride.png C/gallop.png C/lou.png"
  },
  "U1": {
   "s": "A wide painted street at dusk, a plain serif name, one New game button and a Continue that says your horse is saddled. Three drifters with short pitches stand under Who is it?, and one tap starts the story.",
   "w": "It is a still; a drifting camera or smoke would sell a game with this much movement better. Credits sit low against the dirt, and the three portraits leave almost no room above Back.",
   "e": "O/shots/title-p.jpg O/shots/title-cont.jpg O/shots/front-who.jpg C/loading.png C/boot.png"
  },
  "U2": {
   "s": "The bar is a ticket stub on the title picture, in the game's own brass, with short lines such as Raising Brasscap, Laying track and Lighting the lamps. From New game to play took 6.6 s on a warm cache.",
   "w": "It is the title picture again with one bar: no tip, and no art of the place you are going to. The room's own figure for a slow line is 42 s, and there is nothing new to look at in that time.",
   "e": "O/shots/load-0.jpg O/shots/load-1.jpg O/shots/load-2.jpg C/loading.png C/load.png"
  },
  "U3": {
   "s": "Quiet by default: one line of quest with an arrow, a minimap, and four or five faint buttons that wake when they matter. Health, ammunition and the boss bar come with a fight and go again, a drawn gun swaps the sword button, and quiet riding leaves the middle open.",
   "w": "In a heavy fight the red edge, Get clear, the boss's line, a boss bar and a foe bar stack in the top half, and the distance tag prints over the boss bar. In phone landscape the boss's title is cut short: Boss of th..., Wa..., Mother o... (media library). On a fresh start the first goal card covers the edge of the caption band.",
   "e": "O/shots/qi1.jpg O/shots/dk4.jpg O/shots/dk5.jpg O/shots/dm27.jpg O/shots/hb6.jpg O/shots/ee4.jpg C/wide.png C/split.png C/gallop.png X/shots/fresh-phone.jpg docs/media/hud/boss-bar-l.jpg docs/media/combat/boss-crowe-l.jpg docs/media/combat/boss-ma-hobb-wharf-l.jpg docs/media/combat/boss-silver-queen-coil-l.jpg"
  },
  "U4": {
   "s": "Not scored: no real iPhone has run it. In emulation both reviewers measured the same thing: at most seven thumb controls in a fight, all icons, the main one 62 px (15 % of the landscape height, against 18 % in the anchor) and the rest 48 px, over the same slots in portrait and landscape.",
   "w": "Not scored. Result cards, timer cards and Get clear sit in the middle of the screen, which the rubric keeps for the game. The landscape status label nearly meets the objective, and the buttons in the arc change with the stance.",
   "e": "O/shots/tf0.jpg O/shots/lf_2.jpg O/shots/ub1.jpg O/shots/dg_0.jpg C/port.png C/swing.png C/wide.png C/powder.png C/seat.log"
  },
  "U5": {
   "s": "A full desk layout and not a stretched phone: a hot bar of eight to thirteen slots with keys and counts, health in numbers, level and experience, purse, a big round minimap, the quest line under it, and six windows each with its key. The objective stays up in a fight and the paper panels have room for detail.",
   "w": "The bar is small for the canvas, and in a quiet moment health and bar fade out and leave a wide screen with a map and one line. There is no place for a running chat or several jobs at once, the settings offer no picture choices but the frame counter, and the talk window is a large empty page.",
   "e": "O/shots/da0.jpg O/shots/da1.jpg O/shots/dg_0.jpg O/shots/db2.jpg O/shots/db6.jpg O/shots/db7.jpg C/guard.png C/raid.png C/mapdesk.png C/hello.png"
  },
  "U6": {
   "s": "A round brass minimap with the road, the river, the rails, the engine and rings for foes, turned to your heading, with the place name under it. It turns to a cave plan below ground and opens the big map at a tap.",
   "w": "It is small and brown on brown, so on a bright wall only the arrow reads. In town the pins cover one another round Fitch's, and in the train chase the lines hide some of the track. It leaves the screen when a gun is drawn, when you most want to know who is behind you.",
   "e": "O/shots/dc10.jpg O/shots/ec26.jpg O/shots/qc1.jpg O/shots/dg1.jpg C/roof.png C/cross.png C/mine2.png C/near.png"
  },
  "U7": {
   "s": "A hand drawn map of the mesa with tabs for rim, ledges, floor and below, fog with question marks, a dotted route to the goal, a full legend that folds on a phone, and place cards with level, distance and Ride to. You can plan a whole evening on it.",
   "w": "Capped at 8, as a single zone. Pins pile up over the town at the first zoom, and a height you cannot walk straight up looks like open ground.",
   "e": "O/shots/me0.jpg O/shots/ma0.jpg O/shots/ma1.jpg O/shots/si3.jpg O/shots/tr1.jpg O/shots/lb0.jpg C/mapdesk.png C/pmap.png C/lmap.png"
  },
  "U8": {
   "s": "Outfit shows nine slots with real item pictures and a figure to turn beside her horse, skills have a page of their own, and the bags show compare arrows, level locks, cooldowns and resale. Buying a tonic and using it was plain sailing.",
   "w": "Both reviewers caught the figure before it was there: a second of empty frame, only a hat, and on a desk only a necktie hanging in the air. Item names wrap to three lines in portrait, small icons in the grid look alike, and the stats sit below the fold.",
   "e": "O/shots/me3.jpg O/shots/me2.jpg O/shots/si1.jpg O/shots/tl0.jpg O/shots/db3.jpg C/rider.png C/outfit.png C/bagdesk.png C/dose.png C/healed.png"
  },
  "U9": {
   "s": "One line with an arrow says the next thing to do, and in a boss fight it becomes the rule of the fight, such as Rope her tender, or leap when the gap is small. The journal keeps the story, side jobs and wants apart, and ticks off done steps.",
   "w": "The arrow points straight at the goal, not along the path, so in town, inside the butte and by the river it leads you into a wall. In first person the only pointer left is a small distance tag at the edge, and the journal ran ahead of the step where Fitch lends the guns.",
   "e": "O/shots/ee7.jpg O/shots/dm27.jpg O/shots/dg6.jpg O/shots/hd0.jpg O/shots/me1.jpg C/journal.png C/split.png C/lastbrass.png C/dollar.png C/play.log"
  },
  "U10": {
   "s": "Buy, Sell and Fit gun are three tabs, prices you cannot pay are red, a green number says how much better a gun is, and money before and after is shown exactly with quantity controls. Talk is a log with quick replies, a ledger tab and a badge that counts only lines meant for you.",
   "w": "In a town of ten people the talk log fills with one line barks, and your own part is a short menu of set lines. There is no sell all, so a bag of pelts goes row by row.",
   "e": "O/shots/si0.jpg O/shots/si1.jpg O/shots/sh1.jpg O/shots/me4.jpg O/shots/ti4.jpg C/hello.png C/medicine.png C/sold.png C/bought.png"
  },
  "U11": {
   "s": "Hints come once, in plain words and mostly at the right moment: jump, parry, the second right click, climb back up by the ladder. None comes back to nag.",
   "w": "A developer's line with frame rate, worst frame, script time and picture size sits at the bottom left for every player, on the plain address, all game long. The merge confirmed it on a fresh profile in portrait and on a desk; it can be turned off in Settings but is on by default. The handcar hint appears in the middle of the chase.",
   "e": "X/shots/fresh-phone.jpg X/shots/fresh-desktop.jpg src/ui/panels.ts:456 O/shots/op-b2.jpg O/shots/qi1.jpg C/open.png C/cars.png C/lesson.png"
  },
  "P1": {
   "s": "No stencils, grey walls or missing art in anything either reviewer met: shop fronts, scarred siding, real interiors, tools and illustrated newspaper pages are made for their place, and item pictures match the models.",
   "w": "Some pieces are bare shapes next to rich ones, and they look like stand-ins: the chest is a flat orange box with two black lines, the silver seam is a pile of boxes, boulders and cave spikes are plain many-sided lumps, and the slabs over the West Portal are pale bare facets (media library).",
   "e": "O/shots/tv1.jpg O/shots/tt0.jpg O/shots/to2.jpg O/shots/lf_4.jpg O/shots/qd95.jpg O/shots/qe12.jpg C/counter.png C/board.png C/mine.png docs/media/golden/west-portal-d.jpg"
  },
  "P2": {
   "s": "One hand across the whole game: sign painting, brass, paper, inks, colour and voice agree from the title to the end book, in town and at the ranch. The writing is far better than the genre needs.",
   "w": "The slips show at the best moments: a frame counter across careful staging, a hero standing inside Sato after the ending, hands through hats in the roll call, a boss cut off by the bar in her own scene. Close-up shading on figures is coarser than the world round them.",
   "e": "O/shots/qk5.jpg O/shots/qi12.jpg O/shots/qi1.jpg O/shots/st1.jpg C/town.png C/race3.png C/journal.png C/answer.png docs/media/combat/boss-bess-apart-d.jpg"
  },
  "P3": {
   "s": "Main Street holds up in a full turn beside the fiddler, with furnished fronts, signs, children and dancing pairs on every side. Places you are led to are good from all round, the canyon walls stay detailed as you ride down past them, and the rim has real silhouettes past the playable road.",
   "w": "Off the line it thins: bare slopes above the river, soft square rocks, a ground texture that repeats, long plain siding behind the shops. At the West Portal the cracked floor meets the red ground in a hard saw-tooth edge (media library), and turning near a wall or the race banner often fills the screen with it.",
   "e": "O/shots/hd93.jpg O/shots/mo2.jpg O/shots/ch5.jpg O/shots/dh2.jpg C/orbit0.png C/orbit1.png C/orbit2.png C/orbit3.png C/gate.png docs/media/golden/west-portal-d.jpg"
  },
  "P4": {
   "s": "Bodies fall and settle well, decks break under you, the train and the lift carry you through curves and fights without a jitter, and you can swim, wade and be hauled out. Jumps between decks of different height work, and a miss can be put right.",
   "w": "A horse slid down a cliff of about 100 m with no harm and stood half in the rock at the foot. The camera cuts through walls, posts, the Queen and Old Thunder, whose underside filled the whole frame, and the hero overlaps people in talks and after scenes.",
   "e": "O/shots/ch4.jpg O/shots/ch6.jpg O/shots/qg7.jpg O/shots/qk5.jpg O/shots/he12.jpg C/cross.png C/ascent.png C/hobb.png C/thunderhit.png"
  },
  "P5": {
   "s": "Well over an hour of game clock in one lane and a full opening plus several staged chapters in the other, with no crash, no fall out of the world and no page error but a missing favicon. Saves came back whole, and Unstuck really works.",
   "w": "A talk with Ada was cut off when the train ran the hero down on the line, and on a desk the rider page once showed only her necktie. One reviewer had the bag open but unseen, with the game paused, after a visit to Fitch; Escape cured it. The merge could not bring it back in eight tries, held and live, so it is put down to the loaded Mac and barely counts.",
   "e": "O/shots/tb2.jpg O/shots/hd93.jpg O/shots/db3.jpg C/bags.png C/knife.png C/walk.png C/errors.log X/shots/bag-0.jpg X/shots/bag-7.jpg"
  },
  "P6": {
   "s": "Not scored: no real iPhone has run it. In real time on a shared Mac the game stayed playable enough to finish the opening, at about 21 to 30 frames a second.",
   "w": "Not scored. The Mac was under heavy load, and the fixed clock draws at any speed, so neither figure says anything about a phone. The room's own notes give about 32 frames a second on a simulated phone.",
   "e": "C/open.png C/cars.png C/gunman.png C/seat.log NEXT.md"
  },
  "P7": {
   "s": "Death and restart are clean: Gone to Boot Hill, then up at the Halt in about four seconds, or hauled back aboard in the middle of the Queen fight with her health kept. The end is a true zone complete: the roll call, the street fair under Welcome home, credits, then play goes on. The last quest was seen marked done.",
   "w": "No single run to the end was seen. Each reviewer played the opening from a fresh profile (one to quest 4) and the rest from chapter saves, one of them with a bot and debug damage. The room's own record has two whole runs, each in two legs on two builds, and none on this one.",
   "e": "O/shots/hb9.jpg O/shots/qf13.jpg O/shots/qk4.jpg O/shots/td1.jpg O/shots/te0.jpg O/shots/uf2.jpg C/fallen.png C/here.png C/credits.png C/post.png C/queenbot.log docs/v3/build/whole-run.md"
  }
 },
 "verdict": "Yes, this is a fun MMO zone at the indie bar, and in its story, its bosses and its signature moment it goes past it. Both reviewers would start a second zone by the same hand, and both name the same reason: people you could not reach at the start stand up at the end and answer to their names, and so do you. What stops it going higher is everyday play between those scenes: finding a man outside his own shop, crowded fights under a red screen, a camera that ends up inside the monster, long ways back after a death, and one endless evening. Polish is the weakest side. A developer's frame counter sits in front of every player, a few plain boxes and boulders stand beside rich work, and three finished boss moments are switched off. How it sounds, how it feels under a thumb and how it runs on an iPhone are still open, and nobody has yet played this build from start to end in one go.",
 "top_strengths": [
  "The story line. Thirteen quests about people being counted as stock, with turns you act in, and an ending that reads their names and lets you answer Here. (W3, W12)",
  "The bosses. The mission falls in, the wharf burns, the train is torn in two and the Queen takes a full coach, and each fight tells you its rule in one line. (W5)",
  "The opening. Control in seconds on a train roof, the lift from storm to sky, and a first quarter of an hour that meets the density bar in both timed runs. (W1, W9)",
  "Main Street. Open houses, a board with jobs of the day, a paper that prints what you did, and a town that grows to a fair. (M3, M1)",
  "Variety of play. Maul in a drift, two pistols in a nave, a tin gallery, races, an ore cart and a three-wave raid ask for different skills. (W6, W7, M7)"
 ],
 "top_gaps": [
  "The way to the next person or door. The mark is a straight line and points into walls in town, in the butte and by the river; both reviewers lost minutes, most of all to Fitch, who is not at his counter. Route it to the usable door. (W10, U9, M6, M3)",
  "Finished boss moments are switched off. Crowe shutting his own valve, the ride on Old Thunder and hanging from Bess's tender are built and off for players (src/game/boss-on.ts). Finish them and turn them on, or drop them. (W5)",
  "Crowds and red fog. Three to ten foes are roused at once, higher levels join from the next band, and the red edge, the ring and Get clear cover the phone screen you need to read. (M7, G6, U3)",
  "The camera near solid things. It goes inside the Queen and Old Thunder, behind posts at firing range, into the race banner, and tips straight down at the hero's hat. (G4, P4, M9)",
  "Where you wake up. Die in the Pump House or under Ma Hobb's wharf and you stand at the first station, a lift, a town and an ore cart from the fight. The Queen and Crowe already do it right. (M6, W10)",
  "Dead time on the line. 88 seconds of dark tunnel before the Queen shows herself, and over a minute beside the track to board the train again. Give the ride a task. (W9, W5, W10)",
  "No day and night. One sunset for 20 levels, and weather that is only dust. (M11)",
  "Prompts that fight each other. Dismount shares the race start's key and holds the slot all ride, and the handcar is offered during the chase. The horse also slides down cliffs and hangs on fences, and races draw no line between gates. (M8, W7, W1)",
  "Extras with no weight. A lost happening is never spoken of, the raid sends level 10 men at level 20, a chest pays $13, and the named drifters do nothing of their own. (W11, W6, W8, M1)",
  "Levels come from the story, not from fighting. The first hand-in pays 800 XP against 150 from fights, and a save with only the main quests done is at the cap. (M2)"
 ],
 "fix_first": [
  "Turn the frame counter off by default (fps: true, src/ui/panels.ts:456). It is on every new player's screen, phone and desk, all game.",
  "Keep the camera out of the Queen, Old Thunder and posts in a fight (O/shots/qg7.jpg, C/thunderhit.png, C/hobb.png).",
  "Stop the horse sliding down cliffs of 100 m and standing in the rock (O/shots/ch4.jpg, O/shots/ch6.jpg).",
  "Give the race start a key or a moment of its own, so it does not dismount the rider (C/race2.png).",
  "Let boss titles fit in phone landscape (docs/media/hud/boss-bar-l.jpg), keep the Deacon in the portrait frame (X/shots/deacon-phone-05.jpg) and Bess's head under the top bar (docs/media/combat/boss-bess-apart-d.jpg).",
  "Do not leave the hero inside Sato after the ending (O/shots/qk5.jpg), and do not show the rider page before the figure is there (O/shots/db3.jpg).",
  "Remake the plain pieces: the chest, the silver seam, boulders, cave spikes, the West Portal slabs and its saw-tooth ground, and Old Thunder's stiff rope.",
  "Make one unassisted run from a new game to the credits on one build, and try it on a real iPhone."
 ]
}
```
