# The HUD

The HUD in its contexts and every panel, in portrait and landscape (touch) and on desktop. Files end -p, -l or -d for the layout.

Re-shoot: `node tools/media/shoot.mjs hud/` (see `../README.md`). Captions live in `tools/media/shots.js`; regenerate this file with `node tools/media/readme.mjs`.

## Contents

- [Walking down main street](#walking-down-main-street)
- [In a fight](#in-a-fight)
- [An elite in the target frame](#an-elite-in-the-target-frame)
- [A boss bar](#a-boss-bar)
- [Aiming down the sights](#aiming-down-the-sights)
- [On horseback](#on-horseback)
- [Driving the train](#driving-the-train)
- [Talking to the sheriff](#talking-to-the-sheriff)
- [Fitch's Guns](#fitchs-guns)
- [Saddlebags](#saddlebags)
- [The journal](#the-journal)
- [The map](#the-map)
- [The rider sheet](#the-rider-sheet)
- [The pause menu](#the-pause-menu)
- [A duel](#a-duel)
- [Level up](#level-up)
- [A happening: the dust storm](#a-happening-the-dust-storm)
- [Down in the dirt](#down-in-the-dirt)

## Walking down main street

![Walking down main street, portrait 402x874](exploring-p.jpg) ![Walking down main street, landscape 874x402](exploring-l.jpg)

![Walking down main street, desktop 1440x900](exploring-d.jpg)

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** The resting HUD: level badge, health and the money count, the minimap with its place name, the tracked quests, the menu buttons and, on touch, the stick and the action buttons.
- **Where:** Brasscap main street, walking south; the late save.
- **Why:** What a player looks at most of the time (src/ui/hud.ts).

## In a fight

![In a fight, portrait 402x874](fight-p.jpg) ![In a fight, landscape 874x402](fight-l.jpg)

![In a fight, desktop 1440x900](fight-d.jpg)

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** Two Tin Hand outlaws close in, their names, levels and health over their heads; the drifter swings the maul.
- **Where:** The Lazy K range on the East Mesa, two level 16 Tin Hands spawned 4-5 m ahead; the late save, the drifter made invulnerable.
- **Why:** Enemy tags and the fight HUD (src/ui/hud.ts).

## An elite in the target frame

![An elite in the target frame, portrait 402x874](target-p.jpg) ![An elite in the target frame, landscape 874x402](target-l.jpg)

![An elite in the target frame, desktop 1440x900](target-d.jpg)

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** Three-Finger Hale, an elite outlaw, struck: his name, level and health in the target frame, the elite mark on his plate.
- **Where:** The Lazy K range on the East Mesa, Hale spawned 3 m ahead at level 16 and hit twice; the late save, the drifter invulnerable.
- **Why:** The target frame follows what was last hit (src/game/mobs/mobs.ts, hud.setTarget); only bosses get the bar across the top.

## A boss bar

![A boss bar, portrait 402x874](boss-bar-p.jpg) ![A boss bar, landscape 874x402](boss-bar-l.jpg)

![A boss bar, desktop 1440x900](boss-bar-d.jpg)

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** Tinplate Crowe in his steam armour, the boss bar with his name across the top.
- **Where:** The Mother Lode, Crowe spawned 9 m ahead at level 18; the late save (the quest to fight him taken), the drifter invulnerable.
- **Why:** The boss bar (src/ui/hud.ts), shown for the nearest boss in the fight.

## Aiming down the sights

![Aiming down the sights, portrait 402x874](aiming-p.jpg) ![Aiming down the sights, landscape 874x402](aiming-l.jpg)

![Aiming down the sights, desktop 1440x900](aiming-d.jpg)

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** Guns out and aiming: the view goes first person down the revolvers' sights, the reticle on an outlaw ahead.
- **Where:** The Lazy K range on the East Mesa, a level 16 Tin Hand rifleman 12 m ahead; the late save.
- **Why:** The gun stance and aim (src/game/combat.ts).

## On horseback

![On horseback, portrait 402x874](riding-p.jpg) ![On horseback, landscape 874x402](riding-l.jpg)

![On horseback, desktop 1440x900](riding-d.jpg)

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** The drifter at a gallop on the bay mare across the open range, a butte ahead.
- **Where:** The Lazy K range on the East Mesa, riding west; the late save (the horse owned).
- **Why:** Riding (src/game/horse.ts).

## Driving the train

![Driving the train, portrait 402x874](train-p.jpg) ![Driving the train, landscape 874x402](train-l.jpg)

![Driving the train, desktop 1440x900](train-d.jpg)

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** At the locomotive's throttle: the camera up over the cab roof, the line ahead, the driving hint on the HUD.
- **Where:** The railroad on the canyon floor east of Brasscap Halt; the late save (the train is the drifter's).
- **Why:** Driving the train (src/game/train.ts).

## Talking to the sheriff

![Talking to the sheriff, portrait 402x874](talk-p.jpg) ![Talking to the sheriff, landscape 874x402](talk-l.jpg)

![Talking to the sheriff, desktop 1440x900](talk-d.jpg)

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** A conversation with Sheriff Ada Larkin: her line and the answers to pick.
- **Where:** The sheriff's office in Brasscap; the late save.
- **Why:** Dialogue (src/ui/panels.ts, openDialogue).

## Fitch's Guns

![Fitch's Guns, portrait 402x874](shop-p.jpg) ![Fitch's Guns, landscape 874x402](shop-l.jpg)

![Fitch's Guns, desktop 1440x900](shop-d.jpg)

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** Gideon Fitch's shop: guns for sale with their prices and stats.
- **Where:** Brasscap, the gunsmith's shop open; the late save.
- **Why:** Shops (src/ui/panels.ts, openShop).

## Saddlebags

![Saddlebags, portrait 402x874](bags-p.jpg) ![Saddlebags, landscape 874x402](bags-l.jpg)

![Saddlebags, desktop 1440x900](bags-d.jpg)

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** The saddlebags: a grid of weapons, clothes, tonics and dynamite, 20 slots, the money count.
- **Where:** The bags panel, standing on main street; the late save.
- **Why:** Inventory (src/ui/panels.ts).

## The journal

![The journal, portrait 402x874](quests-p.jpg) ![The journal, landscape 874x402](quests-l.jpg)

![The journal, desktop 1440x900](quests-d.jpg)

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** The journal: the active chapter of the main quest ("The Mother Lode") and the bounty on Tinplate Crowe, with tabs for what is available and done.
- **Where:** The quest panel, standing on main street; the late save.
- **Why:** Quests (src/ui/panels.ts).

## The map

![The map, portrait 402x874](map-p.jpg) ![The map, landscape 874x402](map-l.jpg)

![The map, desktop 1440x900](map-d.jpg)

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** The painted map of Brasscap Mesa with every place found, the drifter's marker in town and the tracked objectives.
- **Where:** The map panel, standing on main street; the late save (every place discovered).
- **Why:** The map (src/ui/panels.ts, src/ui/mappins.ts).

## The rider sheet

![The rider sheet, portrait 402x874](character-p.jpg) ![The rider sheet, landscape 874x402](character-l.jpg)

![The rider sheet, desktop 1440x900](character-d.jpg)

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** The rider sheet: the outfit slots (hat, coat, boots, charm) round the drifter, and the melee, ranged, throwable and lariat slots.
- **Where:** The character panel, standing on main street; the late save.
- **Why:** Gear and stats (src/ui/panels.ts).

## The pause menu

![The pause menu, portrait 402x874](pause-p.jpg) ![The pause menu, landscape 874x402](pause-l.jpg)

![The pause menu, desktop 1440x900](pause-d.jpg)

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** The pause menu: resume, settings, controls and save and quit (the wide layouts open the settings beside it).
- **Where:** Standing on main street; the late save.
- **Why:** Settings and the way out (src/ui/panels.ts).

## A duel

![A duel, portrait 402x874](duel-p.jpg) ![A duel, landscape 874x402](duel-l.jpg)

![A duel, desktop 1440x900](duel-d.jpg)

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** The duel's opening card: Dandy Jim Pettibone in close-up, "Sundown on Main Street"; the HUD steps aside.
- **Where:** Brasscap main street, the Dandy Jim Pettibone duel called; the late save.
- **Why:** Duels (src/game/duels.ts).

## Level up

![Level up](level-up.jpg)

- **What:** The level-up banner as the drifter reaches level 17.
- **Where:** Brasscap main street; the late save at level 16, then enough XP for one level.
- **Why:** The level-up card (src/ui/hud.ts).

## A happening: the dust storm

![A happening: the dust storm](storm-card.jpg)

- **What:** The dust storm rolling in on the canyon floor, its happening card on the HUD.
- **Where:** The Sorrow by Rosa's camp, the dust storm happening started; the late save.
- **Why:** Happenings come with a card (src/game/extras/happenings.ts).

## Down in the dirt

![Down in the dirt](dead.jpg)

- **What:** The death card, "Gone to Boot Hill: the mesa keeps what it takes", over the drifter down at 0 health.
- **Where:** The stage road; the late save, a blow larger than the drifter's health.
- **Why:** Dying and getting back up (src/ui/hud.ts).
