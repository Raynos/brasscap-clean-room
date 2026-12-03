# Round 1: the five borrows, systems half

The non-visual halves of docs/BORROW-R1.md: logic, data and tests, wired
to the HUD's existing panel, toast and tracker pieces. No new art and no
new CSS. Each was checked in a browser at phone portrait and on desktop,
from a fresh save, on a no-reload server.

| Borrow                  | Status  | Commit  | Shot                     |
|-------------------------|---------|---------|--------------------------|
| 1 A town with hours     | done    | bbd0776 | borrow-1-town.jpg        |
| 2 Chat as a log         | done    | e342b96 | borrow-2-chat-log.jpg    |
| 4 Quiet HUD (logic)     | done    | 6aeed94 | borrow-4-quiet-hud.jpg   |
| 5 Front door (logic)    | done    | 4ec79cb | borrow-5-*.jpg           |
| 3 Reasons to ride back  | done    | 7506f6c | borrow-3-daily-posters   |
|                         |         | 4713fc7 | dungeon-*.jpg, see below |

## 1 A town with hours

- **Logic** (`townlife-logic.ts`, 15 tests):
  - **Rounds:** every named person keeps a round of 2 to 4 stations,
    each with a named action that plays an existing clip (work, lean,
    talk, interact). Every station stays inside a 25 m leash of their
    pin.
  - **Stopping for the drifter:** a quest giver stops and faces the
    drifter when they come within 6 m, or within 14 m when the giver has
    a "!" or "?" to give.
  - **Fights:** a fight within 50 m sends people to shelter.
  - **Townsfolk:** twelve walk Main Street door to door and keep to the
    right of the lane. At most eight are out at once.
  - **Drifters:** six named, with levels (Lv 3 to 12), walk or ride
    joined roads out and back. They hold for a fight within 40 m and
    step round the drifter in their way.
- **Wiring** (`townlife.ts`, `npcs.ts`):
  - **Looks:** bodies come from `chars/looks.ts`. Nothing new is drawn.
  - **Only clear paths:** a round keeps only stations reached by a clear
    line and a step under 0.5 m. It is checked again once the body
    exists.
  - **Putting people away:** everyone in town is hidden past 120 m.
    Only the four nearest drifters are shown, and only within 130 m.
- **Checked:**
  - Every named person outside a cage has a round of 2 or 3.
  - Larkin, with a "!", turns to face a drifter 10 m off.
  - Eight townsfolk walk the lanes.
  - Cass passes a drifter standing in her road at 1.9 m.
  - With eight townsfolk and four drifters out, the town people add 14
    meshes, one per body or horse.

## 2 Chat as a log

- **Logic** (`chat-logic.ts`, 6 tests):
  - **Lines:** each line has who, text, a channel (say, quest, loot or
    money) and a "meant for you" flag.
  - **Ambient lines:** about one a minute, 45 to 75 s apart, from
    someone within 30 m.
  - **Quick replies:** four quick replies and emotes, each answered in
    1.5 to 6 s.
  - **Badge:** counts only lines meant for you that have not been read.
  - **Tests:** cover the rate cap and the badge.
- **Wiring** (`chat.ts`, `panels.ts`, `hud.ts`):
  - **Talk button:** a Talk button (key L) is added to the existing
    menu. Its existing "new" dot shows when the badge is above 0, and
    the count is in its title.
  - **Log panel:** in the existing panel style, with a Talk tab and a
    Ledger tab. The quick replies sit in the tab strip's segmented look.
  - **Ledger:** loot and money go to the Ledger tab instead of the toast
    feed.
- **Checked:**
  - A quest giver's call puts 1 on the badge, and opening the log
    clears it.
  - "Howdy" was answered in 4.9 s on the phone and 1.9 s on desktop.
  - A +$7 and a Coyote Pelt landed in the Ledger and not in the feed.

## 4 Quiet HUD, logic half

- **Logic** (`quiet-logic.ts`, 4 tests):
  - **Bars:** shown only in a fight, when not full, or for 4 s after
    either.
  - **Tracker:** opens out for 8 s after a quest moves.
  - **Toasts:** one slot with a queue. Repeats are dropped, and info is
    dropped first when the queue overflows.
- **Wiring:**
  - **Hiding the bars:** the HUD sets `calm` on `#ui` and hides the
    health bar and dodge pips with plain visibility. No style changes.
  - **Tracker:** at rest it renders only the first objective line
    (tested in `tracker.test.ts`).
  - **Toasts:** go through the queue into a single slot.
- **Checked:**
  - At rest: the bars are hidden and the tracker shows one line with no
    quest name.
  - Five toasts at once show one at a time.
  - A 15 HP hit brings the bars back.
  - A quest moving opens the tracker out.

## 5 Front door, logic half

- **Logic** (`front-logic.ts`, 4 tests):
  - **States:** loading, then title, then continue or a new game. A new
    game goes to a short ride-in, then play. Quit returns to the title.
  - **Loading stages:** physics, fetch, terrain, world build, systems
    and shader warm-up. Each reports its real progress, and the bar
    never runs back.
- **Wiring** (`front.ts`, `game.ts`):
  - **Loading bar:** follows the stages. The terrain's own 0.1 / 0.6 / 1
    reports are split into fetch and build. Shader warm-up is a real
    `compileAsync` with a 6 s cap.
  - **Title:** a bare address opens on the title. Any query (all the
    tools use one) goes straight to play; `?title` forces the title.
  - **New game:** wipes the save on a second tap, reloads, and walks the
    drifter 7 s down the stage road. Any key or tap ends the walk.
- **The function the title screen replaces:** `showTitle(game, view,
  onChoice)` in `src/game/front.ts`. Both the boot (`openFrontDoor`)
  and Save & Quit (`quitToTitle`) call it.
- **Checked:**
  - Title with no save: New game only. With a save: Continue and New
    game, and New needs a second tap.
  - The ride-in walked 12.9 m in 2.5 s, and a key stopped it.
  - Quit and Continue resume on the same spot.

## 3 Reasons to ride back

The blue hour is skipped, as asked.

- **Logic** (`daily-logic.ts`, 9 tests):
  - **Daily posters:** three a day, seeded by the date. They come from
    the drifter's level band first, are the same all day and change by
    the day. Each hunts real enemies, and a rare counts for its common.
  - **Dungeons:** the Mission, the Hanging Houses and the Mother Lode
    each get a rule a day from five, such as Thick Hide or Payday, with
    a pay multiplier. The reward is paid once a day.
  - **Saved state:** the day's counts and claims live in the save's
    flags, and a new day wipes them.
- **Wiring** (`daily.ts`):
  - **Posters:** the bounty board reads today's posters with their
    counts. Kills count as they fall, and a finished poster is paid when
    the drifter reads the board.
  - **Dungeons:** entering a daily dungeon toasts its rule. Its boss
    falling pays the day's reward once.
- **Shops:** five dear epics at levels 18 to 20, at twice their worth:
  - at Fitch's: a lever rifle and a pair of revolvers;
  - at the Candlewick store: a hat, boots and a charm.

  Gear now reaches level 20. The balance tests still pass. Four
  mid-level weapons were tried on the shelves and pulled, because they
  broke the fight-length bands.
- **Not done here, finished later** (see "3, finished" at the end):
  making the dungeons actually repeat, and putting the rule's numbers on
  their foes. Both live in the spawner
  (`src/game/mobs/`, the combat lane's area): bosses there never come
  back, and their clears are permanent story flags. The hook it needs:
  - `Daily.ruleFor(id)` gives `foeHp` and `foeDamage` for the day;
  - `DAILY_DUNGEONS` names each boss;
  - the dungeon camps must come back once the day changes.

  Until then the daily reward was paid on the first clear.
- **Checked:**
  - The board shows three posters for a level-1 drifter (rustlers,
    rattlers, coyotes).
  - Six rustler kills, then reading the board, pays $22 once.
  - Entering the Mission toasts "Today: Bad Day ...". The three rules
    differ today.

## Changed outside my own files

- `src/ui/hud.ts`:
  - a Talk button in the existing menu, with its icon and dot;
  - the toast feed is one slot fed by a queue;
  - the bars hide at rest. The visibility is set inline: no CSS.
- `src/input/types.ts`, `src/input/kbm.ts`: a `chat` action on L.
- `src/game/game.ts`: the staged loading bar and the front door at the
  end of boot.
- `src/game/data/gear.ts`, `weapons.ts`, `rarity.ts`, `shops.ts`: five
  new dear epics and their shelves. The balance tests are unchanged and
  pass.

## 3, finished: dungeons that come back, and train fights

The spawner half of borrow 3, and three leftovers from the combat lane.
Checked in the game on a no-reload server at phone portrait, from fresh
saves, with the story flags set by hand where a run starts after a
clear. No damage cheats in the bot fights.

| Item                              | Status | Commits                   |
|-----------------------------------|--------|---------------------------|
| 1 Dungeons repeat once a day      | done   | 4713fc7                   |
| 2 The day's rule on the foes      | done   | 4713fc7                   |
| 3 Camps stay out of train fights  | done   | 4713fc7, e55eaee, 4956938 |
| 4 Bands, balance, story run       | pass   | (nothing to change)       |
| Frame stop with a gun out (base)  | fixed  | fc3a6d0                   |

### 1 Dungeons repeat

- **When:** each daily dungeon names the save flag its story clear sets
  (`DAILY_DUNGEONS[].story` in `daily-logic.ts`). Once that flag is set,
  the dungeon opens once a calendar day. Clearing it shuts it until the
  day turns.
- **Who comes back** (`reopensToday`): the spawns the story put away for
  good, which are those inside the dungeon gated by its story flag:
  - the Mission's whole flock and the Deacon;
  - Ma Hobb and her two on the Landing;
  - Crowe and his two guards.

  Old Thunder does not come back, and no outdoor camp is touched.
  `Mobs.scan` asks `Daily.reopens()`. A boss's spent spawn (respawn 0)
  is armed again when the day turns.
- **Pay:** the story kill pays the reward as built ("first clear"). A
  daily run pays it under the day's rule, then toasts "cleared for
  today".
- **The story is left alone:** no story flag or quest state is ever
  written. A daily kill drops no quest items (the ledger, the
  spectacles, the switch key, the survey), because the story already
  gave them.
- **Fixed on the way:** the Hanging Houses' daily boss was Boiler Bess,
  who is fought on the train. It is now Ma Hobb, who is in the Houses.
- **Old saves:** nothing new is saved. A save whose story is done opens
  its dungeons from its next day key on. Tested with a save shaped like
  the old ones: story flags, yesterday's day key, and an old claim from a
  Bess kill.
- **The way in** names the rule only once the story has cleared the
  dungeon. The story run is fought as built.

### 2 The day's rule

There are five rules (`DUNGEON_RULES`). `Mob.underRule` puts one on a
foe at spawn: it sets the foe's health and `Mob.dmgMult`. Everything a
foe deals goes through `dmgMult`: blows, shots, spit, bombs and hazards.
Adds called in by a ruled foe fight under the same rule.

| Rule       | Foes inside                   | Reward |
|------------|-------------------------------|-------:|
| Thick Hide | health x1.33                  |   x1.3 |
| Mean Drunk | blows x1.25                   |   x1.3 |
| Payday     | as built                      |   x1.5 |
| Glass Jaw  | health x0.8                   |   x0.8 |
| Bad Day    | health x1.2, blows x1.15      |     x2 |

Tests are in `src/game/mobs/daily-runs.test.ts`:

- one test per rule, on a real `Mob` with the game's hit formula;
- a guard that fails if a sixth rule arrives without its own test;
- the reopening, the day turning, an old save, and the train rule.

Today's rules (2026-12-02), measured in the game:

| Dungeon, rule             | Boss health      | Story pay | Daily pay |
|---------------------------|------------------|----------:|----------:|
| Mission, Bad Day          | 2250 -> 2700     |      $110 |      $220 |
| Hanging Houses, Glass Jaw | 4536 -> 3629     |      $140 |      $112 |
| Mother Lode, Mean Drunk   | 8850, blows x1.25|         - |      $260 |

The Deacon under Bad Day with `tools/bots/boss.js` (rolls from 60%,
drinks below 80%, kept to the nave):

| Drifter   | Outcome                        | Lowest  | Bitters |
|-----------|--------------------------------|--------:|--------:|
| L9 ?gear  | dies at 85 s, Deacon 2475/2700 |       0 |  7 of 8 |
| L12 ?gear | Deacon dies at 70 s            | 245/325 |  3 of 8 |

At L9 the bot spends the fight on the flock and the bell ringers. A Bad
Day run straight after the story is meant to be hard: it pays double.

The next day was simulated by dropping the Daily's cached day and
putting the save's day key back one. The Deacon and his flock stood
again under the rule, and "Today: Bad Day ..." showed on the way in
(dungeon-mission-nextday.jpg).

Evidence: dungeon-houses-glass.jpg, dungeon-lode-mean.jpg.

### 3 Train fights

What was broken: a foe on the ground saw a drifter riding past on the
train, so the canyon camps along the Sorrow took up every fight aboard.
Now `blindToTrain` (`slots-logic.ts`) means a foe on the ground does not
see, or hear a shout about, a drifter who is aboard. A leap between cars
counts as aboard. Unchanged:

- the crew on the cars;
- a ground foe already fighting;
- a ground foe shot from the train, which still fights back.

`Mobs.lineBlind = false` puts the old behaviour back, for measuring.

Measured with an L11 `?gear` drifter. `tools/bots/tender.js` sets them
down on the tender behind Bess, `tools/bots/trainwatch.js` counts, and
`boss.js` (Bess, rolls from 60%, drinks below 80%) fights:

| Fight     | Aboard | Ground woke | At once | Camps | Outcome          |
|-----------|-------:|------------:|--------:|------:|------------------|
| Before    |  182 s |          75 |      23 |    17 | dies 179 s, Bess |
|           |        |             |         |       | 1061/4250, 8 of  |
|           |        |             |         |       | 8 bitters        |
| After     |  142 s |           0 |       0 |     0 | dies 142 s, Bess |
|           |        |             |         |       | 550/4250, 5 of 8 |

Before the fix, the camps that came were every Sorrow camp, all four
Underhalt packs and Ma Hobb's Landing. Bess came aboard 40 to 80 s into
the runs. After the fix, she ended lower (13% against 25%) with fewer
bitters used. On foot beside the Sorrow rail guards, both woke at 8 and
12 m.

Evidence: train-camps-before.jpg, train-camps-after.jpg.

### 4 Bands, balance and the story run

- **Bands and balance:** `balance.test.ts` and `bands.test.ts` pass
  unchanged. No enemy numbers changed: the rule is put on foes only in
  daily runs, outside the model.
- **The model under a rule:** a boss's time to kill scales with the
  rule's health. At the story level, the Deacon's 91 s becomes 121 s
  under Thick Hide and 73 s under Glass Jaw. Daily runs come after the
  story, at higher levels.
- **Story run:** `tools/storyrun.sh -n mq01 mq13 540` completes all 13
  main quests, from level 1 to 20, with no stalls. The quests took 348 s
  of the 540 s budget (the systems lane measured about 349 s). On the
  way, Ma Hobb's story kill paid "The Hanging Houses, first clear:
  +$140". Passing the Mother Lode aboard the train in mq13 toasted that
  dungeon's rule; the way-in toast is now skipped while aboard.

### A frame stop on the render base

With a gun out, `Combat.update` read a sun uniform (`uSunDir`) that the
render base's body material does not have. The frame then stopped there
every tick: no damage was dealt or taken, and the HUD froze. It now
leaves the hands' light as it is when there is no sun uniform
(`src/game/combat.ts`, fc3a6d0).

### Changed outside the lane's own area

Nothing outside `src/game`, the tests and `tools/bots`. Inside them:

- `src/game/combat.ts`: the guard above;
- `src/game/trainfight.ts`: `aboard` is now public;
- `daily-logic.ts`, `daily.ts`: the hooks the spawner reads.

### Asks

- **Render lead:** the base's human material has no sun direction.
  Combat used it to light the first-person hands in sun and in shade.
  Either give the material a `uSunDir` handle, or say where the game
  should read the sun from.
- **Owner:** decide whether a daily run should ever be harder than the
  story fight right after the clear. A Bad Day Deacon beat the L9 bot.
  One answer: put the harder rules only on dungeons cleared two or more
  levels ago.
- **World lane:** `blocks.test.ts` and `rails.test.ts` fail in the shared
  checkout as of this writing. The failures come from the uncommitted
  work in `src/world`, not from this lane's files.

## 3, late gear to spend on

The last open piece of borrow 3. Once the posters and the dungeons pay
every day, a level 10 to 14 drifter had nothing to buy until the dear
epics of 18 to 20. Now five purchases sit on the shops that exist,
priced in days of dailies (`src/game/data/late-tier.ts`, 9 tests in
`late-tier.test.ts`). Nothing new is drawn: a weapon is drawn by its
class, the coat wears the duster's look, the bags the saddlebag icon.

| Rung               | Shop        | Lv | Price | Does                      |
|--------------------|-------------|---:|------:|---------------------------|
| Cavalry Saddlebags | Reed Livery | 10 |  $750 | 8 more slots (was 6)      |
| Drover's Greatcoat | Quint's     | 12 | $1150 | epic coat, kit +11% at 12 |
| Nickel-Plated Pair | Fitch's     | 13 | $1500 | epic revolvers, +8% at 14 |
| Presentation Sabre | Fitch's     | 14 | $1900 | epic sabre, +12% at 14    |
| High Rim Repeater  | Fitch's     | 14 | $2250 | epic rifle, +5% at 10 m   |

"Kit +n%" is the balance model's worth of a well-geared drifter's kit
(blade and gun damage, times effective health) with the piece added.
The rifle's own gain is its reach, which the model, measured at 10 m,
does not see.

What a day pays a level-12 drifter whose story has cleared the Mission
and the Hanging Houses (mq09), from the seeded posters and rules of
2026-12-03 to 12-12: posters $158 to $160, the two dungeons $255 to
$430 by their rules, and the kills in them about $510 more. About $750
is kept, after the quarter the balance model puts on tonics and food.

Days of dailies to buy the ladder out, buying each rung as soon as the
purse covers it, from 2026-12-03 with nothing saved (keeping 75%):

| Save               | Bags | Coat | Pair | Sabre | Rifle | Rewards only |
|--------------------|-----:|-----:|-----:|------:|------:|-------------:|
| Lv 10, Mission     |    2 |    4 |    7 |    11 |    15 |           33 |
| Lv 12, + Houses    |    1 |    3 |    5 |     7 |    10 |           20 |
| Lv 14, + Houses    |    1 |    3 |    4 |     7 |     9 |           19 |
| Lv 20, + Lode      |    1 |    2 |    3 |     4 |     6 |           13 |

"Rewards only" counts the poster and dungeon pay without the loot.
The level-12 row is the one asked for: ten days of dailies buy the tier
out, a rung every one to three days. The story's own money is left out
of the table; the balance model's walk through the story, with no
dailies, buys none of it before level 16 (the coat at 16), so the
fight-length bands are unchanged and pass.

Checked in the game: at level 14 Fitch's shows the three weapons at
their prices and sells the Nickel-Plated Pair ($6000 to $4500, in the
bags); Reed Livery shows the Cavalry Saddlebags at $750
(late-tier-fitch.jpg, desktop 1440x900).

## 3, the five rules in play

An earlier report said Mean Drunk applied nothing. It was written before
4713fc7 put the rules on the foes. Each rule was checked again in the
running game, not only in the tests, with `tools/bots/rules.js`. For
each rule it marks the dungeon cleared by the story, takes the
dungeon's foes out and lets them stand again under that rule, as a new
day does. It then stands the drifter among them for 9 s and weighs
every blow that lands against what that foe deals as built (same
level, armour and roll). Last, it drops the boss with one blow and
reads the pay toast. The drifter is healed every frame; the foes are
not touched. Level 12 `?gear` at the Mission, level 16 at the others,
phone portrait.

| Rule       | Health | Blows on the drifter       | Mission | Houses | Lode |
|------------|-------:|----------------------------|--------:|-------:|-----:|
| Thick Hide |  x1.33 | x1.00                      |    $143 |   $182 | $260 |
| Mean Drunk |  x1.00 | x1.26, x1.25, x1.25        |    $143 |   $182 | $260 |
| Payday     |  x1.00 | x1.00                      |    $165 |   $210 | $300 |
| Glass Jaw  |  x0.80 | x1.00                      |     $88 |   $112 | $160 |
| Bad Day    |  x1.20 | x1.15, x1.16, x1.15        |    $220 |   $280 | $400 |

Health is the mean over the foes standing (12 at the Mission, 3 on Ma
Hobb's landing, Crowe and his two guards). The blow ratios are the
damage that really landed, by dungeon: Mean Drunk's 76 against 61 as
built at the Mission, 60 against 48 at the Houses, 515 against 405 in
the Lode. Every rule named itself on the way in ("Today: Mean Drunk.
They hit a quarter harder today.") and paid its multiple once.

Nothing needed fixing. One thing seen on the way: a foe still fighting
when the rule changes keeps the rule it stood up with. In the game the
rule changes only at midnight, so this is the probe's concern, and it
now takes the foes out between rules.
