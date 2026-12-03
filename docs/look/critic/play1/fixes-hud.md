# Play 1: what the HUD and panels lane fixed

The critic's read is [README.md](README.md). Item numbers are its Broken
numbers. "Rest" is its HUD-at-rest row and Ranked 9.

Looked at on desktop (1440x900), phone portrait (402x874 at 2x) and phone
landscape (874x402 at 2x), on a server of this lane's own. Then played
through again with `tools/look/firstplay.sh`: `.shots/firstplay-hud-d`
(desktop, the long play) and `.shots/firstplay-hud-p` (phone).

| #    | Cause found                  | Change                    | Commit  |
|------|------------------------------|---------------------------|---------|
| 9    | Title got the leftover width | Title column sized first  | 535d94b |
| 10   | No wrapper, tab strip reused | Chips, padded rows, end   | 535d94b |
| 11   | Only bubbles were clamped    | Names slide or go out     | 1d9551f |
| 12   | Bubble as wide as its column | Width from its own words  | 1d9551f |
| 13   | Bare letters, tags under it  | Plate; tags out under it  | 368d6ca |
| 15   | Hat in lens; face fill at 16 | None of mine: see below   | -       |
| 16   | Posters were two boxes each  | Five lettered posters     | 414dfaa |
| 17   | List cut hard; fixed buttons | Fade at foot; buttons low | 535d94b |
| Rest | Bar hidden, type 9 px        | Bar stays, type larger    | 7904d4a |

Item 13 also has 6363445 (the desktop plate's width). Item 17's last line,
the phone's talk box, is e56b841.

## 9. The panel title wraps

![title](hud-09-title.jpg)

Cause: the desktop sheet's columns were `1fr auto auto`. The tab row took
its full 704 px first, and the title was left 148 px. "SADDLEBAGS" needs
about 190, and `overflow-wrap: anywhere` broke it in the word.

Change (`src/ui/panels.css`): the columns are `auto 1fr auto`. The title
takes the width of its word on one line, and the tab row takes the rest,
set to the right with a little less padding in each tab.

Seen: "SADDLEBAGS" on one line at 1440x900, all six tabs whole beside it.
Phones were not affected.

## 10. The Talk tab

![talk tab](hud-10-talk-tab.jpg)

Cause: every other panel builds its body inside a split with a padded
scroll list. The Talk panel wrote its rows straight into the body, so they
had no padding. Its quick replies reused the tab strip (`.seg`), which is
styled to fill a padded row and so ran the full width under the frame.
Rows used the item row's style, made for an icon on the left, with the
words in small capitals cut to one line.

Change (`src/ui/panels.ts`, `src/ui/panels.css`): the body is a list with
a ruled top row. The quick replies are chips after the word "Say". The
lines are padded rows inside the frame: the speaker in brass capitals, the
words in their own case, wrapped. A line said to you has a brass edge.
Under the last row one line says that is all there is. With no lines the
empty state shows as before.

Seen: desktop, phone portrait and landscape, with one line (in play) and
with four.

## 11. Name labels under the phone's button column

![labels](hud-11-labels.jpg)

Cause: `src/game/rpg/tags.ts` moved a tag aside only while it carried a
speech bubble. A bare name was drawn wherever its owner's head was.

Change (`tags.ts`, new `src/game/rpg/tags-logic.ts` with tests in
`tags.test.ts`): twice a second the layer reads where the HUD's own pieces
are (map, place name, tracker, menu buttons, plate, target bar, boss bar,
cards, tips, toasts). A name that would lie on one slides sideways off it
while its owner is within half the label's width plus 18 px. Past that it
fades out. This holds on every layout, not only the phone.

Seen: phone portrait, in play (P097: "ADA LARKIN" and "EMMETT WICKS" both
stand left of the column) and standing by the saloon. With the owner right
under the buttons the name is gone and comes back when she steps out.

## 12. Speech bubbles

![bubbles](hud-12-bubbles.jpg)

Cause: the bubble sat in a column that hangs from a zero-width anchor, so
the column was as wide as its widest fixed child. Near a person that was
the name under the bubble. Past 12 m, where the name is not shown, it was
the bubble's longest word: 50 px wide and eight lines tall. The clamp to
the screen measured that width once and only knew the phone's column.

Change (`src/ui/rpg.css`, `tags.ts`): the bubble's width comes from its
own words (`max-content`, 64 to 190 px, 250 on desktop), with balanced
lines. It is placed apart from the name under it: kept whole inside the
safe area, slid off any HUD piece it would touch (reach: half its width
plus 70 px), and its tail moves to keep pointing at the head. With no
clear place it fades out. The name stays on its owner.

Seen: phone portrait, two lines of four words where there were eight of
one. Desktop: a bubble by the map and tracker stands clear of both, and
one at the left edge is whole. Landscape: two lines, clear of the buttons.

## 13. Banners through other text

![banners](hud-13-banners.jpg)

Cause: the banner was bare letters with a glow. Nothing under it gave
way: names and bubbles were drawn in the same strip, and on a phone the
tracker faded out while the banner faded in.

Change (`src/ui/hud.css`, `src/ui/hud.ts`, `tags.ts`): the letters sit on
a dark plate with a brass rule above and below, fading out at both ends.
While a banner is up no name or bubble is drawn where the plate is. The
tracker is gone in 0.1 s, before the letters are up, and comes back when
the banner is gone, not nearly gone. On desktop the plate keeps to the
middle three fifths of the screen.

Seen: phone ride in (P010), "TAP TO TAKE THE REINS" reads over the water
tower. Desktop in play (D236), "LEVEL 2" on its plate with nothing under
it. A banner fired over a person who is talking: her name and bubble go
out and come back. Landscape the same. Desktop with a long title ("Mission
of the Brass Bell") beside an open tracker: the plate ends short of it.

Not done: banners are still shown one after another with no fewer of them
(Ranked 6 asks for fewer in the first 40 seconds). Enemy name plates are
the combat lane's and do not yet give way to a banner.

## 15. Talk framing

![talk framing](hud-15-talk-framing.jpg)

Nothing of this lane's is committed for this item. What was found:

- **The grey block and the white shoulder are the drifter's own hat and
  coat.** The talk's lens sits 0.5 m to one side of him at head height.
  When he stands nearer than 1.7 m it is also up to 0.2 m behind his
  shoulder line, so his hat brim is in the top corner. `combat.ts` hid
  his body near the lens except in a set shot. The camera lane has
  changed that in the tree (`heroAlpha`: in a shot he is gone when the
  lens is within 0.9 m). With that, D252 of the new play shows Fitch with
  no hat or shoulder in frame.
- **Fitch's face and shirt near white: the cause is in `src/base/`.**
  `Lamps.portrait` in `src/base/light.ts` holds a point light at the
  speaker's face for every talk, at intensity 16. Fitch stands in the low
  sun, already lit. The fill lifts every facet of his face to the same
  value, so it reads flat and pale. In the browser only, with that light
  held at 0 and at 5, his face keeps its planes (the strip in the crop:
  16, 0, 5). The mean of the face crop falls from 210,123,74 to
  202,104,57 at 0. A fill sized by how lit the face already is would do:
  full in shade, about a third in the sun.
- **The sheriff indoors** was not met again: in the new play she takes
  the hand-in on the street (D232). The dark face against a blown window
  in D321 is the same fill failing the other way plus the exposure, both
  in `src/base/`.
- **Tried and taken back:** choosing the lens spot by how clear the frame
  is beside the face (six more rays). A talk then opened with a 600 to
  700 ms stall, because each ray is cast against the whole drawn scene.
  A porch post still stands in the left third of Fitch's shot from some
  spots.

## 16. The bounty board

![bounty board](hud-16-bounty-board.jpg)

Cause: each poster was a cream box with one dark box on it
(`src/world/places/brasscap.ts`). The board's panel is a talk with quest
cards and has no posters of its own.

Change (`brasscap.ts`): five posters, each a sheet with a tack, WANTED in
cream on a dark band, a likeness in black on tan (hat, head and shoulders,
cut differently on each; one bare-headed with an eye patch), a name off
the board's own bounties and the price in red. The letters use the town's
sign painter. Every size and place is written out: no random draw is
added or removed.

Seen: desktop from 3 m and from the street, in play at the board (D290),
and on the phone behind the sheriff in her talk (P103).

## 17. Phone panels cut their own text

![phone panels](hud-17-phone-panels.jpg)

Cause: the rider's page is a list longer than the screen, and the tab bar
cut it wherever it fell, through the stat row's letters. The map's three
buttons sat in a column at the top right, on the sheet's title whenever
the north edge was in view.

Change (`panels.css`, `panels.ts`, `src/ui/minimap.ts`): a list fades out
over its last 22 px instead of being cut. On phones the map's buttons sit
at the foot of the map, on the right, and the map's labels keep out from
under them there.

Seen: phone portrait, the stat row fades under the Level box and the map
title is clear. Landscape, the buttons are at the foot. Desktop is as it
was, with the fade at the foot of its lists.

Also: the phone's talk box now holds three rows of text, so it does not
change height between a two-row line and a three-row one (Ranked 10).
Seen on three of the sheriff's lines in a row, of three, two and one rows:
the box and the name tab stay where they are.

## Rest. The HUD at rest on desktop

![HUD at rest](hud-rest.jpg)

Cause: the quiet HUD hid the health bar and the dodge pips at full health
(`src/ui/hud.ts`), on every layout. On desktop the bar is the plate, so
the level badge and the coin count were left 370 px apart. Desktop type is
drawn for 1600 wide and scaled by 0.9 at 1440.

Change (`hud.ts`, `hud.css`): the desktop keeps its bar and pips at rest.
A phone still puts them away, and draws the purse in beside the badge so
the two are one piece. Desktop type is larger: the count on the bar 11.5
to 15 px, the purse 13.5 to 17, the tracker 12.5 and 13 to 15 and 16.5,
toasts 13.5 to 17, the place name 12 to 13.5 (before scaling).

Seen: desktop at rest and in play. Phone at rest, and in a fight the bar
and pips are back (P140 to P170).

## Notes for the lead

- Commit 368d6ca took the combat lane's uncommitted work in `hud.css` and
  `hud.ts` with it (the XP floater's rule, desktop number and plate
  sizes). A commit names whole files, and both lanes had hunks in them.
  Nothing was lost; the message does not describe those hunks.
  6363445 was made from a private index holding this lane's hunk alone,
  so the combat lane's newer rule in `hud.css` (`.nums span.hurt`) is
  still theirs to commit.
- The scratchpad is shared by all lanes. The camera lane and this one
  both wrote a `look.sh` there, and one run of theirs with this lane's
  arguments left two stray folders in the repo root, since removed.
