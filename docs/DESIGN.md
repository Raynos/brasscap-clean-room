# Brasscap Mesa — design bible

The shared reference for everyone building the game. `ZONE-DESCRIPTION.md`
is the brief; this is how we answer it. Ids here are the ids in code.

## World

Cube 500 m: x east, z south, y up. Mesa tops y≈250, bench y≈123, canyon
floor y≈18, river y≈8, high rim and spires to y≈490. Authored shape lives
in `src/world/layout.ts`; places live in `src/world/pois.ts`.

Four mesas split by an X of canyons:

- **North Mesa** — Brasscap, the depot town. Telegraph Hill (NW), the
  Needles (NE spires). Inside it: the Consolidated mine and the Hollow.
- **East Mesa** — the Lazy K ranch, Anvil Butte, the Sisters.
- **West Mesa** — Boot Hill graveyard ringing Mission Butte.
- **South Mesa** — homesteads, the High Rim, the Sentinels. Under it: the
  railroad tunnel, Underhalt station and the Mother Lode.
- **The canyon** — the Sorrow river, the railroad, Tin Hand camps, the
  ghost town Perdition on a bench, the Hanging Houses in the wall.
- **Stagecoach Draw** (NW) and **Rattlesnake Gulch** (SE) are hanging
  side canyons from mesa top down to the bench.

### Regions (id — name — level band)

| id | name | band |
|---|---|---|
| `brasscap` | Brasscap | safe |
| `stage_road` | The Stage Road | 1-3 |
| `telegraph_hill` | Telegraph Hill | 1-3 |
| `needles` | The Needles | 4-6 |
| `lazy_k` | Lazy K Range | 4-6 |
| `boot_hill` | Boot Hill | 4-6 |
| `mission` | Mission of the Brass Bell (dungeon) | 7-9 |
| `draw` | Stagecoach Draw | 7-9 |
| `gulch` | Rattlesnake Gulch | 7-9 |
| `perdition` | Perdition (ghost town) | 7-9 |
| `high_rim` | The High Rim | 7-9 |
| `sorrow` | The Sorrow (canyon floor) | 10-12 |
| `hanging_houses` | The Hanging Houses (dungeon) | 10-12 |
| `consolidated` | Consolidated Workings (upper mines) | 13-15 |
| `hollow` | The Hollow | 13-15 |
| `underhalt` | Underhalt | 16-18 |
| `deep_workings` | The Deep Workings | 16-18 |
| `mother_lode` | The Mother Lode (dungeon) | 16-18 |

## Story

The Tin Hand — outlaws in hammered tin plate — have taken the railroad
and the mines. Their boss **Cornelius "Tinplate" Crowe** is digging for
the Mother Lode. The dust wyrms are rising because what he is digging
toward is no vein: it is the **Silver Queen**, a wyrm the size of the
train, crusted in raw silver. You are a drifter who steps off the stage
at the North Trailhead and takes the sheriff's dollar.

### Main quest (ids `mq01`…`mq13`)

The story is The Count, told in full in docs/v3/STORY.md. In one line each:

- **mq01 End of the Line** (L1): Run the train's roofs in a storm, reach
  Sam's chained hand, get thrown off. The river, the lift, Amos, Ada.
- **mq02 A Dollar a Day** (L2): Gunsmith gives a revolver; a shooting bet
  with Amos; rustlers; the whistle goes plain.
- **mq03 The Lazy K** (L4): The bridge under fire; run the foreman down on
  the bay.
- **mq04 Sundown on Main Street** (L5): Amos is shot over a dollar; the
  duel with Dandy Jim starts at once.
- **mq05 The Brass Bell** (L6): The Mission and the Deacon; the ledger.
- **mq06 The Long Drop** (L8): Down to Brasscap Halt; Old Jubal in
  Perdition; hunt wyrms.
- **mq07 Rope and Iron** (L10): Rosa Vega teaches the lariat; rope a Tin
  Hand rider from the saddle.
- **mq08 Running the Gauntlet** (L11): The same roofs, won. Boiler Bess, an
  empty chain, and a whistle nothing answers.
- **mq09 The Hanging Houses** (L12): The hideout, rim to river; kill Ma
  Hobb; free Wen Li.
- **mq10 Going Down** (L13): The knock in the shaft; Candlewick camp.
- **mq11 Ore and Thunder** (L15): Ride the ore railway; restart the pumps;
  eleven brass tags.
- **mq12 The Mother Lode** (L16): Underhalt, Crowe, Sam; the Queen wakes;
  bring everyone up.
- **mq13 The Silver Queen** (L17): On the spot: every seat full, the high
  trestle, then home to the Halt and the count.

## Weapons (class ids)

Melee: `knife` bowie knife (fast, bleed), `sabre` cavalry sabre (wide
arcs), `pick` miner's pick (armour break), `maul` spike maul (slow,
ground slam), `hatchet` (quick, throwable).

Ranged: `revolvers` pair of revolvers (fast; Fan the Hammer), `lever`
brass lever-action (accurate, mid range), `coachgun` sawn-off coach gun
(two barrels of buckshot), `buffalo` buffalo rifle (scope, pierces),
`crank` crank gun (held down it winds up and streams, opening as it
runs; for crowds, and poor at range). A few of the others keep going
while held too: `auto` on the weapon says how.

Thrown / tool: `dynamite` (fuse, cook it), `lariat` (rope riders, trip
runners, haul yourself onto the train or up to anchor points).

Each class comes in rarity tiers found as loot, quest rewards or bought.

## People (npc ids)

| id | name | role | where |
|---|---|---|---|
| `larkin` | Ada Larkin | Sheriff | brasscap |
| `fitch` | Gideon Fitch | Gunsmith | brasscap |
| `odalys` | Odalys Quint | General store | brasscap |
| `mags` | Big Mags Dolan | Saloon keeper | brasscap |
| `tobias` | Tobias Reed | Stable master | brasscap |
| `wicks` | Emmett Wicks | Telegraph operator | brasscap |
| `pruitt` | Hester Pruitt | Homesteader | telegraph hill |
| `kessler` | Walt Kessler | Rancher, the Lazy K | lazy_k |
| `june` | June Kessler | Wrangler (horse race) | lazy_k |
| `ignacio` | Brother Ignacio | Last friar of the mission | boot_hill |
| `jubal` | Old Jubal | Prospector, wyrm tracker | perdition |
| `rosa` | Rosa Vega | Vaquera, lariat teacher | sorrow |
| `sato` | Kenji Sato | Section boss (handcar) | brasscap halt |
| `wen` | Wen Li | Mine engineer (captive) | hanging_houses, hollow |
| `agnes` | Agnes Thorne | Shift boss of Candlewick | hollow |
| `pim` | Pim | Canary boy, runs messages | hollow |
| `doc` | Doc Halloran | Sawbones (tonics) | brasscap |

## Enemies

`id` — look — rig/brain — notes. Every common enemy has a rare variant.

**1-3 Stage Road / Telegraph Hill**
- `coyote` — quadruped/beast. Rare `ghost_coyote`.
- `rattler` — serpent/snake. Rare `diamondback_king`.
- `rustler` — humanoid/melee (knife). Rare `rustler_foreman`.
- `rustler_gun` — humanoid/gunner (revolver).

**4-6 Lazy K / Boot Hill / Needles**
- `tin_cutthroat` — humanoid/melee (sabre), tin breastplate. Rare `tin_sergeant`.
- `tin_gunhand` — humanoid/gunner (revolvers). Rare `tin_deadeye`.
- `vulture` — flyer/flyer. Rare `bone_picker`.
- `wyrmling` — serpent/wyrm, burrows. Rare `albino_wyrmling`.
- `grave_robber` — humanoid/melee (pick).

**7-9 Mission / Draw / Gulch / Perdition / High Rim**
- `tin_rifleman` — humanoid/gunner (lever). Rare `tin_sharpshooter`.
- `tin_dynamiter` — humanoid/thrower. Rare `tin_powderman`.
- `cougar` — quadruped/beast. Rare `painted_cougar`.
- `dust_wyrm` — serpent/wyrm. Rare `red_wyrm`.
- `scorpion` — crawler/crawler. Rare `emperor_scorpion`.
- `acolyte` — humanoid/melee (hatchet), the Deacon's flock (mission only).

**10-12 The Sorrow / camps / train / Hanging Houses**
- `tin_bruiser` — humanoid/melee (maul), full tin plate. Rare `ironmonger`.
- `tin_rider` — humanoid on horse/rider (lever). Rare `roughrider_captain`.
- `tin_shotgunner` — humanoid/gunner (coachgun), train guards.
- `canyon_wyrm` — serpent/wyrm. Rare `river_wyrm`.
- `tin_lookout` — humanoid/gunner (buffalo), on ledges.

**13-15 Consolidated / The Hollow**
- `claim_jumper` — humanoid/melee (pick). Rare `claim_boss`.
- `cave_bat` — flyer/flyer, in flocks. Rare `ghost_bat`.
- `lode_crawler` — crawler/crawler, silver-crusted. Rare `gilded_crawler`.
- `tunnel_wyrm` — serpent/wyrm.
- `blast_sapper` — humanoid/thrower.

**16-18 Underhalt / Deep Workings / Mother Lode**
- `tinplate_guard` — humanoid/melee (maul), Crowe's own. Rare `tinplate_captain`.
- `tinplate_marksman` — humanoid/gunner (buffalo).
- `silverback_wyrm` — serpent/wyrm, large. Rare `mirror_wyrm`.
- `deep_crawler` — crawler/crawler. Rare `queensguard_crawler`.

**Elites** (scattered, one per region, 2 levels over the band): e.g.
`elite_old_scratch` (coyote alpha), `elite_tin_marshal`, `elite_grandfather_rattler`…

**Bosses**
- `boss_deacon` — the Deacon, Silas Mourn (mission, L8). Twin revolvers, tolls the bell to call acolytes.
- `boss_bess` — Boiler Bess Maddox (locomotive, L11). Coal shovel and steam vents.
- `boss_ma_hobb` — Black-Powder Ma Hobb (Hanging Houses, L12). Dynamite, powder kegs.
- `boss_crowe` — Tinplate Crowe (Mother Lode, L18). Steam-driven tin armour, maul and coach gun.
- `boss_silver_queen` — the Silver Queen (final, L20). Fought from the moving train.
- Endgame L20 world bosses: `boss_old_thunder` (wyrm on the High Rim), `boss_hanged_judge` (duel in Perdition at the gallows), `boss_gentleman_ash` (Tin Hand's last gun, main street duel).

## Bounty board

A wanted poster for every named outlaw: Dandy Jim Pettibone, Three-Finger
Hale, Coyote Kate, One-Eyed Ezra, the Whitlock Twins, Sawbones McCready,
Lariat Lou, the Deacon, Boiler Bess, Ma Hobb, Tinplate Crowe, Gentleman
Ash. Each is an elite or boss in the world; the poster is a `bounty`
quest that pays on the kill.

## Activities (personal bests kept)

`act_bottles` bottles on Pruitt's fence · `act_gallery` shooting gallery
in town · `act_horse_race` round the rim of the Lazy K · `act_handcar`
handcar race on the rails · `act_duel_*` quick-draw duels ·
`act_ore_cart` ore-cart run in the Hollow.

## Happenings

`hap_dust_storm` a dust storm rolls up the canyon (low visibility, wyrms
surface) · `hap_raid` Tin Hand raid on Brasscap · `hap_stampede` cattle
stampede on the Lazy K · `hap_wyrm_sign` a great wyrm surfaces on the
canyon floor.

## Collectibles & secrets

`brass_cap_NN` — 20 brass survey caps hidden from the high rim to the
deepest mine · wanted-poster scraps · dime novels · vistas (ride the
camera) · locked strongboxes · saddlebag upgrades.

## Rules of thumb

- Levels 1-20, levelled by fighting: kills are the XP; quests pay
  dollars, gear and a kicker of XP.
- Enemy level vs player level matters (MMO style): ±3 levels shifts
  damage dealt and taken noticeably; grey enemies give no XP.
- Money is silver dollars. Bags are saddlebags (slots grow with upgrades).
