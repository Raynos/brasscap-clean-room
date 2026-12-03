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
| 3 Reasons to ride back  | partial | 7506f6c | borrow-3-daily-posters   |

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
- **Not done (why partial):** making the dungeons actually repeat, and
  putting the rule's numbers on their foes. Both live in the spawner
  (`src/game/mobs/`, the combat lane's area): bosses there never come
  back, and their clears are permanent story flags. The hook it needs:
  - `Daily.ruleFor(id)` gives `foeHp` and `foeDamage` for the day;
  - `DAILY_DUNGEONS` names each boss;
  - the dungeon camps must come back once the day changes.

  Until then the daily reward is paid on the first clear.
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
