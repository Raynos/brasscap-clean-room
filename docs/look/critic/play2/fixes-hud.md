# HUD and messages: fixes for the second read of play

This lane took the HUD and message items from `README.md` in this folder:
Broken 6 (the HUD half), 7, 8, 12, 14 and 15, Ranked 10, and the phone
recorder that failed to hand in the first quest.

The frames in `hud/` come from fresh recordings made after the fixes.

- `D` frames: `.shots/hud3-d`, the desktop long run with every fix in.
- `P` frames: `.shots/hud2-p1`, the phone long run, which has every fix
  but the last two, where it says so.
- `P020`: `.shots/hud3-p`, a short phone run with every fix in.

## Summary

| Item                          | State      | Evidence                      |
| ----------------------------- | ---------- | ----------------------------- |
| 7  banner over event box      | fixed      | D247, D251, P344              |
| 8  messages pile up, repeat   | fixed      | counts below, D303, D313      |
| 6  numbers and plates (HUD)   | part fixed | D236-fight-crop, P142-crop    |
| 12 labels cut by left edge    | part fixed | none (see below)              |
| 14 respawn hard cut, stale    | fixed      | D459, D461, D464, D466, P541  |
| 15 desktop HUD at rest        | fixed      | D033, D128                    |
| R10 desktop hint text         | fixed      | D128                          |
| phone recorder hand-in        | fixed      | log of hud2-p1                |

## First minute, counted

`firstplay.sh` now logs each message the HUD shows. The count starts at
the ride in.

| Run                   | Toast lines | Banners | Hints |
| --------------------- | ----------- | ------- | ----- |
| critic, desktop       | 13          | 4       | -     |
| hud3-d, desktop       | 4           | 2       | 0     |
| hud3-p, phone         | 5           | 2       | 0     |

Two of the lines in each run answer the recorder's own presses: "No gun.
Fitch the gunsmith sells them." and "You have no horse. Not yet." The
two banners are the title card and "Brasscap / Safe".

## Each item

### 7. A banner and the event box say the same thing

Cause: the banner and the event card were drawn with no word between
them.

Fix: while a banner is up, the HUD sets a `bn` class and the event card
fades under it. A toast that names a banner's title is dropped as an
echo.

Now: D247 shows the "Stranded Stage" box alone. D251 shows its banner
alone; the box is back when the banner goes. P344 shows the phone box
with no banner beside it.

### 8. Messages pile up and repeat

Cause: banners and toasts had two queues and two clocks. Quest steps,
counts and found places each made a line of their own.

Fix: one queue (`src/ui/messages-logic.ts`) for banners, toasts and
hints. Twelve tests in `messages.test.ts` pin its rules.

- One thing at a time. Banners go first, then toasts. A hint speaks only
  into quiet.
- Each thing once. A line said in the last 25 s is not said again. A
  banner is not said again for two minutes.
- A running count ("Coyotes 3/8") replaces the older count still waiting.
- A level banner that lands with a quest banner rides on it: "Quest
  complete · Level 2" (D303). A second quest banner in one breath becomes
  a toast.
- A talk takes down what is up at once and holds the rest until it
  closes. D313: Fitch's talk, no banner ghost.
- A fight cuts place cards. A place card waits 5 s after another banner.
- Found places are said together, after 8 s with no new one or 30 s after
  the first: "Discovered: North Trailhead, Telegraph Office and 6 more".
- The "X: next" and "Quest accepted" toasts are gone; the tracker says
  them.

### 6. Numbers and plates on the hero (HUD half)

Cause: every number started at the hit point with no spread. White on
the cream coat had no edge.

Fix: numbers fan out to a clear place (`spread-logic.ts`, four tests).
They carry a dark 4 px stroke, 6 px on the desktop. Plates are sorted by
distance, and a farther plate lifts above a nearer one. A plate whose
foe stands behind the hero is dimmed to half. A number whose blow lands
off screen is not shown.

Now: D236 and P142 show outlined numbers that do not touch. Plates do
not stack on each other.

Left: when a foe stands right behind the hero, its plate still sits on
his back, dimmed (P142-crop). The fix for that is the camera's framing,
which the camera lane holds.

### 12. Labels cut by the left edge

Cause: name tags and marks were clamped on the right only. Numbers were
not clamped at all.

Fix: `clampLabel` keeps numbers, plates and tags whole on both sides.
A speech bubble now hides when its speaker's head leaves the screen;
before, it stayed whole at the edge with no one under it. The tag layer
now reads its safe area at once when it comes back. If the probe has no
size yet, it uses the window.

Left: I could not make the P488 bubble cut happen again in the browser.
A sweep past Fitch with a long line kept the bubble at x6 or more and
hid it once he left. The stale probe is my best guess at the cause, not
a proven one. No recorded frame shows a cut label, and none shows the
case either, so there is no evidence frame.

### 14. Respawn is a hard cut with stale HUD

Cause: the wake moved the hero with nothing over the screen. The HUD
kept its banner, target bar and place name.

Fix (in `rpg.ts`, not the combat code):

- The death makes room. A line, a hint or a place card on screen goes at
  once, so the death card is up at once.
- The screen goes black 0.45 s before the wake. This mirrors combat's
  3.4 s slowed clock.
- On the wake the HUD resets: the queue is cleared, with every card and
  line from the fall. The target goes, the region is read again, and
  the black lifts after 420 ms.

Now: D459 shows the "Stagecoach Draw" card, and D461 shows "Gone to Boot
Hill" in its place. D464 is black. D466 is the town, with no banner, no
target bar and "Brasscap" on the map. Phone: P534, P536 and P541 show
the same steps.

P541 is from the run before the last fix. Its next frame says "A long
way down." over the town. The wake now drops that line too, and D466
shows the town clean.

### 15. The desktop HUD at rest fills the corners

Cause: the quiet HUD worked on the phone only.

Fix: on the desktop the full bar and the hotbar fade out at rest. They
come back on a fight, a hurt, a coin, a level, a skill's cooldown or a
drawn gun. The bar sits 8 px lower and the hotbar 6 px lower.

Now: D033 shows the town at rest with the map, the tracker and the menu
only. D128 shows them back in a fight.

### Ranked 10. Desktop hint text

Cause: the coach box was 11 px and sat at the mid-left.

Fix: it moves to the toast's place at the bottom left, at 18 px. A hint
waits for quiet in the queue. A hint cut short by a death is not said
again in the town he wakes in.

Now: D128, "Click to strike. C rolls you clear when a blow winds up."

### The phone recorder

The fault was the script's, not the game's. On touch, the fight camera
turns the view toward a foe while the right thumb is still. The script
held the stick straight forward, so the hero ran wherever the view
pointed. He circled the Stranded Stage coyotes and never got back to the
sheriff.

Fix: the script steers the stick toward the goal from the view's facing.
It also fights off any foe still after him before it walks to the
sheriff.

Now: `hud2-p1` hands in (mq01 done, level 2) and draws the Navy pair. It
buys the Bowie knife, dies off the rim, wakes in town and continues from
the title.

## Shared files and limits

- `mobs.ts` holds the effects lane's open work. My hunks were committed
  from a private index, not with `git commit -- <file>`.
- Another lane's open `src/base/air.ts` stopped vite on the shared
  checkout. I served a private copy of HEAD with my files on port 5205.
- The black's timing copies combat's 3.4 s wake. If combat changes it,
  `WAKE` in `rpg.ts` must follow.
