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
- [The page between two chapters](#the-page-between-two-chapters)
- [Down in the dirt](#down-in-the-dirt)

## Walking down main street

<a href="exploring-p.jpg"><img src="exploring-p.jpg" height="180" alt="Walking down main street, portrait 402x874"></a> <a href="exploring-l.jpg"><img src="exploring-l.jpg" height="180" alt="Walking down main street, landscape 874x402"></a> <a href="exploring-d.jpg"><img src="exploring-d.jpg" height="180" alt="Walking down main street, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** The resting HUD on main street: a health bar and the one thing to do next beside the round map, on touch a stick and three buttons, no more, and on desktop the row of moves over their keys.
- **Where:** Brasscap main street, walking south; the late save.
- **Why:** What a player looks at most of the time (src/ui/hud.ts).

## In a fight

<a href="fight-p.jpg"><img src="fight-p.jpg" height="180" alt="In a fight, portrait 402x874"></a> <a href="fight-l.jpg"><img src="fight-l.jpg" height="180" alt="In a fight, landscape 874x402"></a> <a href="fight-d.jpg"><img src="fight-d.jpg" height="180" alt="In a fight, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** In a fight the HUD fills out: tonic, weapon, skills and dynamite, round the attack button on touch and in one row on desktop, the target's name and health at the top.
- **Where:** The Lazy K range on the East Mesa, two level 16 Tin Hands spawned 4-5 m ahead; the late save, the drifter made invulnerable.
- **Why:** Enemy tags and the fight HUD (src/ui/hud.ts).

## An elite in the target frame

<a href="target-p.jpg"><img src="target-p.jpg" height="180" alt="An elite in the target frame, portrait 402x874"></a> <a href="target-l.jpg"><img src="target-l.jpg" height="180" alt="An elite in the target frame, landscape 874x402"></a> <a href="target-d.jpg"><img src="target-d.jpg" height="180" alt="An elite in the target frame, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** Three-Finger Hale, an elite outlaw, struck for 129: his level, name and health in the target frame.
- **Where:** The Lazy K range on the East Mesa, Hale spawned 3 m ahead at level 16 and hit twice; the late save, the drifter invulnerable.
- **Why:** The target frame follows what was last hit (src/game/mobs/mobs.ts, hud.setTarget); only bosses get the bar across the top.

## A boss bar

<a href="boss-bar-p.jpg"><img src="boss-bar-p.jpg" height="180" alt="A boss bar, portrait 402x874"></a> <a href="boss-bar-l.jpg"><img src="boss-bar-l.jpg" height="180" alt="A boss bar, landscape 874x402"></a> <a href="boss-bar-d.jpg"><img src="boss-bar-d.jpg" height="180" alt="A boss bar, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** Tinplate Crowe in the mouth of the Mother Lode: his name and health across the top, what the fight asks for beside the map, his own line below. In landscape his title is cut short ("Boss of th...").
- **Where:** The Mother Lode, Crowe spawned 9 m ahead at level 18; the late save (the quest to fight him taken), the drifter invulnerable.
- **Why:** The boss bar (src/ui/hud.ts), shown for the nearest boss in the fight.

## Aiming down the sights

<a href="aiming-p.jpg"><img src="aiming-p.jpg" height="180" alt="Aiming down the sights, portrait 402x874"></a> <a href="aiming-l.jpg"><img src="aiming-l.jpg" height="180" alt="Aiming down the sights, landscape 874x402"></a> <a href="aiming-d.jpg"><img src="aiming-d.jpg" height="180" alt="Aiming down the sights, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** Aiming a rifle at a Tin Hand rifleman: the sights, the round count, and the buttons turned over to the gun; on touch the map gives way to an arrow and a distance.
- **Where:** The Lazy K range on the East Mesa, a level 16 Tin Hand rifleman 12 m ahead; the late save.
- **Why:** The gun stance and aim (src/game/combat.ts).

## On horseback

<a href="riding-p.jpg"><img src="riding-p.jpg" height="180" alt="On horseback, portrait 402x874"></a> <a href="riding-l.jpg"><img src="riding-l.jpg" height="180" alt="On horseback, landscape 874x402"></a> <a href="riding-d.jpg"><img src="riding-d.jpg" height="180" alt="On horseback, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** The drifter on his horse on the open range between the buttes; the action button is the horse's.
- **Where:** The Lazy K range on the East Mesa, riding west; the late save (the horse owned).
- **Why:** Riding (src/game/horse.ts).

## Driving the train

<a href="train-p.jpg"><img src="train-p.jpg" height="180" alt="Driving the train, portrait 402x874"></a> <a href="train-l.jpg"><img src="train-l.jpg" height="180" alt="Driving the train, landscape 874x402"></a> <a href="train-d.jpg"><img src="train-d.jpg" height="180" alt="Driving the train, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** Driving the locomotive along the canyon floor, the line running on ahead.
- **Where:** The railroad on the canyon floor east of Brasscap Halt; the late save (the train is the drifter's).
- **Why:** Driving the train (src/game/train.ts).

## Talking to the sheriff

<a href="talk-p.jpg"><img src="talk-p.jpg" height="180" alt="Talking to the sheriff, portrait 402x874"></a> <a href="talk-l.jpg"><img src="talk-l.jpg" height="180" alt="Talking to the sheriff, landscape 874x402"></a> <a href="talk-d.jpg"><img src="talk-d.jpg" height="180" alt="Talking to the sheriff, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** Sheriff Ada Larkin in close-up, her line in a box with her name and trade; she has more than one, so the three takes need not say the same.
- **Where:** The sheriff's office in Brasscap; the late save.
- **Why:** Dialogue (src/ui/panels.ts, openDialogue).

## Fitch's Guns

<a href="shop-p.jpg"><img src="shop-p.jpg" height="180" alt="Fitch's Guns, portrait 402x874"></a> <a href="shop-l.jpg"><img src="shop-l.jpg" height="180" alt="Fitch's Guns, landscape 874x402"></a> <a href="shop-d.jpg"><img src="shop-d.jpg" height="180" alt="Fitch's Guns, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** Gideon Fitch's shop: buy, sell and fit a gun, what is under the glass with its price and what it would add, slots and money at the top.
- **Where:** Brasscap, the gunsmith's shop open; the late save.
- **Why:** Shops (src/ui/panels.ts, openShop).

## Saddlebags

<a href="bags-p.jpg"><img src="bags-p.jpg" height="180" alt="Saddlebags, portrait 402x874"></a> <a href="bags-l.jpg"><img src="bags-l.jpg" height="180" alt="Saddlebags, landscape 874x402"></a> <a href="bags-d.jpg"><img src="bags-d.jpg" height="180" alt="Saddlebags, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** The saddlebags: twenty slots of tonics, weapons, clothes and dynamite, sorted with one button; the wide layouts keep a page beside them for the thing picked.
- **Where:** The bags panel, standing on main street; the late save.
- **Why:** Inventory (src/ui/panels.ts).

## The journal

<a href="quests-p.jpg"><img src="quests-p.jpg" height="180" alt="The journal, portrait 402x874"></a> <a href="quests-l.jpg"><img src="quests-l.jpg" height="180" alt="The journal, landscape 874x402"></a> <a href="quests-d.jpg"><img src="quests-d.jpg" height="180" alt="The journal, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** The journal as an open book: "The Mother Lode" on the left page with the bounties, the chapter told on the right.
- **Where:** The quest panel, standing on main street; the late save.
- **Why:** Quests (src/ui/panels.ts).

## The map

<a href="map-p.jpg"><img src="map-p.jpg" height="180" alt="The map, portrait 402x874"></a> <a href="map-l.jpg"><img src="map-l.jpg" height="180" alt="The map, landscape 874x402"></a> <a href="map-d.jpg"><img src="map-d.jpg" height="180" alt="The map, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** The painted map: rim, ledges, floor and below on their own tabs, places, traders and work marked, what is tracked down the side.
- **Where:** The map panel, standing on main street; the late save (every place discovered).
- **Why:** The map (src/ui/panels.ts, src/ui/mappins.ts).

## The rider sheet

<a href="character-p.jpg"><img src="character-p.jpg" height="180" alt="The rider sheet, portrait 402x874"></a> <a href="character-l.jpg"><img src="character-l.jpg" height="180" alt="The rider sheet, landscape 874x402"></a> <a href="character-d.jpg"><img src="character-d.jpg" height="180" alt="The rider sheet, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** The rider sheet: every slot of the outfit, and the drifter with his horse on a turning stand.
- **Where:** The character panel, standing on main street; the late save.
- **Why:** Gear and stats (src/ui/panels.ts).

## The pause menu

<a href="pause-p.jpg"><img src="pause-p.jpg" height="180" alt="The pause menu, portrait 402x874"></a> <a href="pause-l.jpg"><img src="pause-l.jpg" height="180" alt="The pause menu, landscape 874x402"></a> <a href="pause-d.jpg"><img src="pause-d.jpg" height="180" alt="The pause menu, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** The pause menu: resume, settings, controls, "Unstuck" and save and quit; the wide layouts open the settings beside it.
- **Where:** Standing on main street; the late save.
- **Why:** Settings and the way out (src/ui/panels.ts).

## A duel

<a href="duel-p.jpg"><img src="duel-p.jpg" height="180" alt="A duel, portrait 402x874"></a> <a href="duel-l.jpg"><img src="duel-l.jpg" height="180" alt="A duel, landscape 874x402"></a> <a href="duel-d.jpg"><img src="duel-d.jpg" height="180" alt="A duel, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** A duel called on main street: Dandy Jim Pettibone in his feathered hat, his name and "Sundown on Main Street" under him, the HUD gone.
- **Where:** Brasscap main street, the Dandy Jim Pettibone duel called; the late save.
- **Why:** Duels (src/game/duels.ts).

## Level up

<a href="level-up-p.jpg"><img src="level-up-p.jpg" height="180" alt="Level up, portrait 402x874"></a> <a href="level-up-l.jpg"><img src="level-up-l.jpg" height="180" alt="Level up, landscape 874x402"></a> <a href="level-up-d.jpg"><img src="level-up-d.jpg" height="180" alt="Level up, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** The level card on main street, "Level 17. You feel the mesa give a little".
- **Where:** Brasscap main street; the late save at level 16, then enough XP for one level.
- **Why:** The level-up card (src/ui/hud.ts).

## A happening: the dust storm

<a href="storm-card-p.jpg"><img src="storm-card-p.jpg" height="180" alt="A happening: the dust storm, portrait 402x874"></a> <a href="storm-card-l.jpg"><img src="storm-card-l.jpg" height="180" alt="A happening: the dust storm, landscape 874x402"></a> <a href="storm-card-d.jpg"><img src="storm-card-d.jpg" height="180" alt="A happening: the dust storm, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** The dust storm come down on the canyon floor, its card counting the time to ride it out, the horse waiting.
- **Where:** The Sorrow by Rosa's camp, the dust storm happening started; the late save.
- **Why:** Happenings come with a card (src/game/extras/happenings.ts).

## The page between two chapters

<a href="chapter-p.jpg"><img src="chapter-p.jpg" height="180" alt="The page between two chapters, portrait 402x874"></a> <a href="chapter-l.jpg"><img src="chapter-l.jpg" height="180" alt="The page between two chapters, landscape 874x402"></a> <a href="chapter-d.jpg"><img src="chapter-d.jpg" height="180" alt="The page between two chapters, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** The page between two chapters: a woodcut from the town's newspaper, "Going Down", over the darkened street.
- **Where:** Brasscap main street; the late save, the page for "Going Down" put up.
- **Why:** Each chapter opens on a cut from the town's newspaper, the Bugle, for three seconds or a tap (src/game/extras/bugle.ts, editions.ts).

## Down in the dirt

<a href="dead-p.jpg"><img src="dead-p.jpg" height="180" alt="Down in the dirt, portrait 402x874"></a> <a href="dead-l.jpg"><img src="dead-l.jpg" height="180" alt="Down in the dirt, landscape 874x402"></a> <a href="dead-d.jpg"><img src="dead-d.jpg" height="180" alt="Down in the dirt, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** "Gone to Boot Hill. The mesa keeps what it takes", over the drifter lying on the stage road.
- **Where:** The stage road; the late save, a blow larger than the drifter's health.
- **Why:** Dying and getting back up (src/ui/hud.ts).
