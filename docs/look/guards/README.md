# The guards, seen

The world lane set 1014 guards along the deadly drops as colliders only
(`src/world/rails-data.ts`). Each now has a body that stands on its
collider, built by `src/world/props/guards.ts` into the dresser's cell
meshes. Fifteen more pieces are set by hand, collider and body
(`src/world/rails-hand.ts`). The second half of this page is the backs
of Brasscap's buildings.

Every pair here is the same camera at walk height, the drifter one pace
inside the guard for scale. The before picture is the game with
`?natoff=guards` (or `?natoff=backs`), which leaves the bodies out.

## What each kind is

| kind  | where               | what stands there                       |
|-------|---------------------|-----------------------------------------|
| rocks | far rims, 518       | broken blocks, boulders and low slabs   |
| rail  | decks, workings, 390| posts with two rails let through them   |
| fence | Needles yard, town  | upright boards on posts and stringers   |
| fence | the Lazy K          | three long boards nailed to posts       |
| rope  | Hanging Houses, 14  | posts with two lines of sagging hemp    |
| rail  | Perdition           | the town's own weathered poles          |

- **Rocks.** Stones set end to end along the line, tall, middling and
  low by turns, never two tall ones together. Each is long the way the
  line runs (1 to 1.7 m) and no wider than the collider can answer for:
  the body stays within 0.35 m of the line. Low ones are slabs, the
  rest broken blocks and the odd boulder. A loose chip lies at a foot
  here and there. The colour is the rock bed at that height, weathered
  toward the dust. On six butte tops the stones are instances of one
  block (see Cost): the same line, a little plainer.
  Seen at High Rim, Mission Butte top and Telegraph Hill:
  `rocks-high-rim-*`, `rocks-mission-butte-*`, `rocks-telegraph-hill-*`.
- **Rail.** Sawn posts at most 2.5 m apart, dark at the foot, with two
  rails mortised through them at knee and hip. The wood is the wood of
  the place: red-brown at the Sorrow trestle and in the workings, grey
  in Brasscap and on Boot Hill. Seen on the trestle deck and the Boot
  Hill lookout: `rail-sorrow-trestle-*`, `rail-boot-hill-lookout-*`.
- **Board fence.** Posts, two stringers on the yard side, boards sawn
  by eye with uneven tops, the odd one new and pale or broken short.
  Seen at the Needles yard: `fence-needles-yard-*`.
- **Ranch fence.** Three boards on the yard face of heavy posts, run a
  hand past the last post. Seen at the Lazy K: `fence-lazy-k-*`.
- **Rope.** Posts with two hemp lines that hang between them. Seen at
  the Hanging Houses landing: `rope-hanging-houses-*`.
- **Perdition.** The town already has a rail of weathered poles with
  whitewashed kerb stones along its street and down the coach road. The
  guards there are drawn as that rail (`poles-perdition-road-*`). Where
  a guard runs on the lip a pace outside the town's own rail, a second
  rail read as a mistake, so those are drawn as rim rock
  (`rocks-perdition-lip-*`).

One rule changes a kind. The scan names a kind piece by piece, which on
a broken rim gave a metre of rail, a metre of rock and a metre of rail.
A run of rail or fence under 4.6 m that stands on the mesa's own ground
and has more rock than timber within 2.6 m of its ends is drawn as rock.

## Not dressed: for the world lane

These four colliders stand where no body belongs. They are left bare,
so each is an unseen wall. They should come out of the data.

| id          | where it stands                               |
|-------------|-----------------------------------------------|
| draw-96     | on the roof of the wrecked coach, coach road  |
| draw-98     | on the roof of the wrecked coach, coach road  |
| mission-67  | on top of a great boulder by the Boot Hill road |
| mission-101 | on top of a boulder by the Boot Hill road     |

Checked and kept: mission-104 to 107 run up the parapet of the mission
stair and read as its handrail; perdition-18 and 19 are rocks at the
feet of a house's stilts; sorrow-1 is the end of the trestle rail.

## Set by hand

| id                    | kind  | where                                |
|-----------------------|-------|--------------------------------------|
| hand-brasscap-1       | rocks | Rim Run, a step between two pieces   |
| hand-brasscap-2 to 4  | rail  | Rim Run, three sides of the pit      |
| hand-needles-1        | rail  | Rim Run, the pen round the rim notch |
| hand-mission-1, 2     | rocks | Mission Butte top                    |
| hand-lazy_k-1         | fence | Lazy K yard rim                      |
| hand-perdition-breach | rope  | coach road, the open broken span     |
| hand-perdition-1      | rail  | Perdition lookout                    |
| hand-draw-1           | fence | yard rim at (103, 250, 174)          |
| hand-draw-2           | rocks | the Draw at (221, 128, 210)          |
| hand-sorrow-1         | rocks | top of the Widow                     |
| hand-sorrow-2         | rail  | deck at (354, 43, 124)               |
| hand-boot_hill-1      | rocks | Boot Hill edge at (140, 247, 259)    |

- **The pit by the Rim Run** at (318, 250.7, 124) is a square hole in
  open ground, 1.8 m across and 27 m deep. The scan guarded its south
  side only. It now has a rail on all four sides
  (`rail-rim-run-pit-*`).
- **Longrope top deck: nothing added.** The tower's own model rails the
  deck all round and chains the launch (`crossings.ts`). A fan of level
  rays from the middle of the deck finds a wall in every direction. The
  scan's pieces there (y 262.35) were the tops of those rails.
- **Perdition's east deck.** The scan's pieces at x 215 to 217 were the
  tops of the coach road's own rail and the coach's roof. Of the three
  broken spans of that rail, the coach fills one and scanned guards
  stand inside another. The third, at (214.4, 119.6, 249), was open: it
  has a rope tied across it between the standing poles.
- Not set: boot_hill-43 has no ground under either end in the game's
  collision, and hanging_houses-10 dips 0.3 m under its line beside a
  guard the rock already cuts through. The other two Mission Butte
  pieces, the second Lazy K piece and mother_lode-2 lie on guards that
  are in the data now. needles-40 and sorrow-73 I could not match: the
  scan's ids have been renumbered since `world.md` was written, and no
  uncovered left-out piece stands near either spot.

## Cost

The 1025 dressed guards are about 29 000 triangles together (rocks
12 300, rail 11 300, fence 4 300, rope 1 100), 14 a metre; the first
version was over 50 000. The backs are 5 200 (first 7 500). All of it
is built into cell meshes that were there already: no cell is new.

Triangles were the small part of the cost. A cell is drawn by its box,
and its far block by the box of all its cells. A line of stones on a
butte's top, built into the cell of the canyon floor under it, made
that box a hundred metres taller, and the whole floor cell was then
drawn wherever the butte's top was in view. At Perdition on the phone
that was 60 000 triangles a frame for 600 of stone. So:

- 83 rock guards that stand more than 12 m above or below everything
  else in their cell (the tops of the Preacher, the Widow, the Sentinel,
  High Rim's crown, Mission Butte and Telegraph Hill) are instances of
  one stone, `guard_stone`, in batches of their own that are not drawn
  past 300 m. That is one draw for each such top in view and near.
- 7 rails on a ledge in the Gulch workings are built into the cell of
  the storey under them, where their neighbours are.

The table is `tools/budget.sh` on every golden lens in one tree and
one server, first with `?natoff=guards,backs`, then without (v: p
phone, d desktop).

| lens                   | v | draws     | triangles (k) | tris  |
|------------------------|---|----------:|--------------:|------:|
| main-street            | p |   295→296 |      996→1023 | +2.6% |
| town-from-above        | p |   229→230 |       574→595 | +3.6% |
| saloon                 | p |   230→229 |       500→508 | +1.4% |
| depot                  | p |   253→255 |       743→768 | +3.4% |
| long-drop              | p |   222→223 |       671→688 | +2.5% |
| needles                | p |   209→209 |       453→459 | +1.3% |
| lazy-k                 | p |   254→254 |       497→501 | +0.9% |
| mission-from-boot-hill | p |   201→202 |       353→364 | +3.1% |
| mission                | p |   211→214 |       355→367 | +3.6% |
| high-rim               | p |   263→262 |       880→914 | +3.8% |
| perdition              | p |   186→186 |       423→430 | +1.7% |
| canyon                 | p |   221→221 |       469→476 | +1.4% |
| widows-needle          | p |   298→298 |       827→847 | +2.3% |
| camp                   | p |   238→238 |       412→416 | +0.8% |
| west-portal            | p |   199→199 |       329→330 | +0.2% |
| hollow                 | p |   151→151 |       209→209 | +0.0% |
| pump-house             | p |   141→142 |       168→170 | +0.9% |
| mother-lode            | p |   165→165 |       261→261 | +0.1% |
| storm                  | p |   298→298 |       827→847 | +2.3% |
| main-street            | d |   411→414 |     1608→1639 | +1.9% |
| town-from-above        | d |   292→292 |       689→708 | +2.7% |
| saloon                 | d |   270→269 |       590→598 | +1.4% |
| depot                  | d |   296→297 |      988→1013 | +2.5% |
| long-drop              | d |   319→320 |     1256→1276 | +1.6% |
| needles                | d |   275→277 |     1222→1244 | +1.8% |
| lazy-k                 | d |   297→297 |       678→685 | +0.9% |
| mission-from-boot-hill | d |   213→214 |       444→455 | +2.5% |
| mission                | d |   252→255 |       606→626 | +3.3% |
| high-rim               | d |   333→313 |     1447→1575 | +8.9% |
| perdition              | d |   212→212 |       562→569 | +1.3% |
| canyon                 | d |   255→259 |       661→673 | +1.9% |
| widows-needle          | d |   356→356 |     1183→1205 | +1.9% |
| camp                   | d |   262→262 |       457→461 | +0.7% |
| west-portal            | d |   235→235 |       378→378 | +0.0% |
| hollow                 | d |   149→149 |       208→208 | +0.0% |
| pump-house             | d |   169→169 |       229→229 | -0.1% |
| mother-lode            | d |   192→192 |       520→517 | -0.5% |
| storm                  | d |   356→356 |     1183→1205 | +1.9% |

Read it with three cautions.

- **The limit was +3% triangles and +0 draws. It is not met
  everywhere.** Six rows are over on triangles by up to 0.8 of a point
  (town-from-above, depot, both missions and high-rim on the phone,
  mission on the desktop). What is left is the guards and backs
  themselves, drawn in the picture and again in the shadow map.
- **Draws.** Mission is +3 on both: the three batches of instanced
  stones on the butte tops in that view. The other changes of 1 or 2
  come and go between two runs of one build.
- **high-rim on the desktop is a far block flipping, not the guards'
  own triangles.** In the full run (and again in `budget:check`) a far
  block is drawn whole with the guards in (20 draws fewer, 128 000
  triangles more) and by its cells without them. Measured alone, the
  same lens is 334→335 draws and 1447→1478 k, +2.2%. A lens does not
  read the same in every run: high-rim on the phone, guards out, was
  701 k measured alone and 880 k in the full run of the same build. I
  take it that whole-or-by-cells depends on where the camera stood
  before, but I did not prove it. Both halves of an A/B want the same
  list of lenses, back to back, on a machine doing nothing else.

`npm run budget:check` passes: all 38 golden views are under the
ceiling.

## The backs of Brasscap

The thirteen back walls that face a lane (`docs/round-1/world.md`) are
no longer blank. `src/world/props/backs.ts` builds, behind each, a back
door in a casing on a stoop with a step, and some of: a lean-to under a
tin roof, a woodpile of split billets, two crates stacked, a rain
barrel, a privy out in the yard. The Brass Bell has an outside stair to
a door on its upper floor. Everything is solid, and the stair can be climbed.

| building         | what stands behind it                       |
|------------------|---------------------------------------------|
| Doc Halloran     | door, barrel, woodpile (shallow: the lane)  |
| The Brass Bell   | stair, door, barrel, crates, privy          |
| Mesa House       | door, lean-to, crates, barrel               |
| Sheriff          | door, barrel, woodpile                      |
| Fitch's Guns     | door, crates                                |
| Undertaker       | door, lean-to                               |
| Cattlemens Bank  | door, crates, barrel                        |
| Quint Mercantile | door, lean-to, crates, woodpile             |
| Assay Office     | door, woodpile                              |
| Reed Livery      | door, lean-to, barrel                       |
| three shacks     | door, woodpile or barrel, two privies       |

Pairs: `backs-doc-*`, `backs-bell-*`, `backs-mesa-*`.

Also done: the figure in a lit window was a black paper cut-out with a
hat. It is now a soft shadow of head and shoulders on the lamplit wall,
dark down its middle and gone into the wall's light at its edges. Seen
on the Brass Bell's front, between the drapes of its right-hand window.

Not done: the mission's arches, cloister and belfry, and the Perdition
jail.

## Asks for the renderer

1. **A far level for what goes into a cell.** Everything a cell holds
   goes into its far block at full detail. A way to say "leave this out
   of the far block" or "this cheaper build is its far form" when
   calling `d.at` would let a boulder line be three stones at 300 m.
2. **Thin members at distance.** Rope 5 cm thick and rails 5 cm thin
   shimmer once they are under a pixel wide. A fade or a widen-to-a-
   pixel in the prop material, as a wire wants, would steady them.
3. **A cost source of its own for guards.** They are inside the cell
   meshes, so `?cost` cannot tell them from the props around them. Only
   the `natoff` A/B above can.
4. **For the dresser (`src/world/dress.ts`, not the renderer): cells
   that stay shallow.** A storey is 120 m and more deep, so one prop on
   a butte's top can make a canyon cell's box a tower. `guards.ts` works
   round it by reading the dresser's private `cells` and `rockAt` to see
   what a cell holds (`standsApart`). It wants either a public way to
   ask that, or cells split where their content has a gap in height. I
   left `dress.ts` alone because it held another lane's uncommitted
   work.

## Still weak

- Kinds still change in short runs along the Rim Run rim and on the
  ledges east of the coach road, where the data alternates and the run
  is too long for the rule above. The cure is in the scan's rules.
- The rails round the two notches in the rim by the Rim Run read as
  small pens.
- On Perdition's pale lip a few guard stones are redder than the ground
  they lie on.
- The privies show a boarded side to the lane. Their doors face along
  the wall.
- The four bare colliders above are unseen walls until they are removed.
- The stones on the six butte tops are one block turned and scaled, so
  those lines are plainer than the rest.
- (The six views over +3%, and the rails at the Needles and on Mission
  Butte's ledge that made their cells deeper: see the next section.)

## Far levels for what a cell holds (budget lane)

Every golden view is now within +3% triangles and +3 draws of the
same view with `?natoff=guards,backs`, and `npm run budget:check`
passes. Nothing was taken out of the guards: they are drawn as they
were, only not past 300 m and not by a pass that cannot see them.

**A far level (ask 1).** `Dresser.far(dist, fn, source)`: what `fn`
models into the cells is kept at the end of each cell's triangles as a
band that is not drawn past `dist`. Before each draw of a cell, or of
the far block it is merged into, the draw range is cut to what that
pass needs (`blocks.ts` `banded`). A band is drawn while its own box
is within `dist` of the camera and in the view of the camera that
draws it: the picture, or the near shadow map. The rest of the cell
is culled by its own bounds, as tight as three's, so a guard no
longer makes its cell drawn where it was not. That was most of the
cost: a rail on the rim above a canyon cell dragged the whole cell
into the picture and the shadow map. The sun's zone map, drawn once,
takes everything. It costs no draw, and a far block keeps every
piece's rest first, then each band, so one range still does.

All guards use 300 m. At 200 m the rails along the far rims seen from
High Rim go from the picture. `guard_stone` is a kind registered with
`far: true`, so its instances are modelled into the cells as a 300 m
band instead of six batches of their own (2 draws fewer at Mission).
A stone goes into the cell of its own storey, which on a bare butte
top holds nothing else.

**Asking what a cell holds (ask 2).** `Dresser.heights(x, z, y?)`
gives the lowest and highest point of the cell a prop at that spot
goes in, or null. `guards.ts` (`apart`) uses it; the cast to the
dresser's private fields is gone.

**Order (ask 3).** The measure does not depend on lens order. Each
lens is a fresh page (`?new`). High-rim, guards off, measured alone
and then after storm and mother-lode, back to back on one build:
894 295 and 894 290 triangles on the phone, 1 548 939 and 1 548 940
on the desktop. The 701 k against 880 k and the desktop flip under
Cost came from two trees: the guards-off run was at 59c4691 and the
guards-on run at 1fe86c2, and 6dcf7ec moved the high-rim lens between
them.

**`?cost` (ask 4).** With `?cost` what a builder names in `far` (and
`guard_stone`) is built into cells and far blocks of its own, tagged
`guards`, so the table has `guards` rows. That costs a draw per cell
drawn, with the flag only. `?cost=inline` keeps them in the props'
cells, to see the real draw count.

Phone (p) and desktop (d), triangles (k) guards off to on, before
this lane and after, and the draws after. The rows are the views
whose share moved by half a point or more. Both runs are
`tools/budget.sh`, off and on, on one build.

| lens                   | v | before          | after           | draws   |
|------------------------|---|----------------:|----------------:|--------:|
| main-street            | p | 1002→1025 +2.3% | 1003→1020 +1.7% | 295→295 |
| town-from-above        | p |   574→595 +3.6% |   575→586 +2.0% | 229→230 |
| depot                  | p |   744→769 +3.4% |   745→764 +2.6% | 254→254 |
| mission-from-boot-hill | p |   353→364 +3.1% |   354→361 +2.0% | 201→204 |
| mission                | p |   355→368 +3.6% |   355→364 +2.5% | 211→212 |
| high-rim               | p |   893→916 +2.5% |   894→905 +1.2% | 262→263 |
| perdition              | p |   423→430 +1.7% |   424→428 +0.9% | 186→189 |
| widows-needle          | p |   830→849 +2.3% |   830→837 +0.8% | 298→298 |
| storm                  | p |   830→849 +2.3% |   830→837 +0.8% | 298→298 |
| main-street            | d | 1607→1642 +2.1% | 1609→1633 +1.5% | 411→413 |
| saloon                 | d |   590→602 +2.0% |   587→602 +2.5% | 269→270 |
| depot                  | d |  989→1014 +2.5% |  990→1008 +1.8% | 296→296 |
| needles                | d | 1223→1245 +1.8% | 1224→1236 +1.0% | 275→276 |
| mission-from-boot-hill | d |   444→455 +2.5% |   444→451 +1.5% | 213→216 |
| mission                | d |   606→626 +3.3% |   607→620 +2.3% | 252→253 |
| high-rim               | d | 1548→1578 +1.9% | 1549→1562 +0.9% | 313→315 |
| perdition              | d |   562→569 +1.3% |   563→567 +0.6% | 212→214 |
| widows-needle          | d | 1186→1208 +1.9% | 1186→1197 +0.9% | 356→356 |
| mother-lode            | d |   517→524 +1.2% |   520→511 -1.7% | 192→192 |
| storm                  | d | 1186→1208 +1.9% | 1186→1197 +0.9% | 356→356 |

- Draws: the most is +3 (mission-from-boot-hill on both views,
  perdition on the phone). I take it these are the cells that hold
  nothing but a butte top's stones, but did not prove it.
- Saloon on the desktop gained half a point and is +2.5%.
- Mother-lode on the desktop is 1.7% fewer with the guards than
  without, in both runs. A far block is drawn by its cells instead of
  whole; I did not chase it.

**Pictures.** The seven goldens on both views, after this lane, against
a control: the same tree with only this lane's five files as they were
before it, shot on one server. RMSE (0 to 1): high-rim 0.0047 (p) and
0.0038 (d), depot 0.0036 (p), all else 0.0007 or less. Two shots of one
build differ by up to 0.010 (things that move), so the before shots,
taken before the latest Base commits, read 0.06 to 0.11 for reasons
not this lane's. In close crops of high-rim and depot no guard is
missing; what moved is a few pixels of far rail and a bird.

**Left for others.**

- `src/base/cost.ts` could split one draw into its `userData.reach`
  ranges and so tell the guards apart without building them apart.
- Thin members shimmering at distance (renderer ask 2) is untouched.
