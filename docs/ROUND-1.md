# Round 1: where Brasscap stands

The order is `docs/BORROW-R1.md`: eleven things to fix first, five
borrows, and a done test. This file says, for each, whether it is done,
partial or skipped, with its commit and a shot. The lanes' own
write-ups hold the measurements:

- `docs/round-1/systems.md`: quest logic, UI behaviour, camera, input;
- `docs/round-1/combat.md`: attack slots, bands, happenings, bosses;
- `docs/round-1/borrows.md`: the five borrows, the daily dungeons, the
  late gear, and the five rules checked in play;
- `docs/round-1/world.md`: the guards at deadly drops, sight lines;
- `docs/look/people/README.md`: the people rebuilt, faces included.

**Where the shots are.** The order asks for shots in `docs/media/`.
That folder is the capture kit's output, and it is shot again wholesale
later, so a shot put there by hand would be overwritten. The shots for
this round are in `docs/round-1/`, and every shot named below is a file
in that folder.

In short: ten of the eleven fixes are done and one is partial. Two
borrows are done and three are partial. The fresh run to the ending
card passes on both layouts, after one fix found by it (3cb132c).

## Fix first

| #  | Item                        | State   | Commits          |
|----|-----------------------------|---------|------------------|
| 1  | Title, Save & Quit          | done    | 3e8d44a, 4ec79cb |
| 2  | Two attackers, edge warns   | done    | b4de1bd, 7c109d4 |
| 3  | No band leaks near lessons  | done    | 273fcea          |
| 4  | A failed pack leaves        | done    | caa9909          |
| 5  | Second main step, tracker   | done    | f4bda9e          |
| 6  | Rails at deadly drops       | partial | 7c36813, 86c04a7 |
| 7  | Snags on the approaches     | done    | 5dff507          |
| 8  | Camera in rock and walls    | done    | 6be5209          |
| 9  | Aim toggle, hint words      | done    | 5d1df0e          |
| 10 | Level-11 boss and her crew  | done    | 7c109d4, 65c6a14 |
| 11 | Full bags, gallery zero     | done    | f4bda9e, f4b782c |

Shots, by item:

| #  | Shot                                                    |
|----|---------------------------------------------------------|
| 1  | sys-1-quit-card-phone.jpg, run-quit-phone.jpg           |
| 2  | crowd-after.jpg, edge-warn.jpg                          |
| 3  | band-pruitt.jpg, band-oldscratch.jpg                    |
| 4  | wanted-leaving.jpg                                      |
| 5  | sys-2-tracker-phone.jpg                                 |
| 6  | rail-long-drop.jpg                                      |
| 7  | sys-3-water-tower-legs.jpg                              |
| 8  | sys-4-camera-arm.jpg                                    |
| 9  | sys-5-aim-toggle-desktop.jpg                            |
| 10 | bess-fight-after.jpg, deacon-after.jpg                  |
| 11 | sys-6-full-bags-hand-in.jpg                             |

1. **Title, Save & Quit: done.** Save & Quit saves and lands on a
   Continue / New game card, and a bare address opens on the title. The
   title became a glass card over the live town in 3a913c5. Checked
   again in both fresh runs below.
2. **Two attackers: done.** At most two foes hold an attack slot; the
   rest circle 10 to 15 m off. An off-screen blow lights the edge 0.6 s
   ahead. In the Narrows at level 11, four attacking at once became two.
3. **Band leaks: done.** Nothing two bands up stands within 120 m of an
   early quest step, and no elite is on the first quest road. A test
   holds it.
4. **A failed pack: done.** A failed Wanted Man's rustlers drop the
   fight and walk off, and are all put away within 18 s.
5. **Second step, tracker: done.** The tracker names who gives the next
   main step after a hand-in. The two fresh runs below went through it.
6. **Rails: partial.** Done by the world-design lane (7c36813, written
   up in `docs/round-1/world.md` at 86c04a7). 1014 hip-high guards over
   1985 m stand on every walkable edge of a route, deck, lookout or
   mine floor with a fall of more than 8 m. They stop a sprint, and a
   jump still clears them. They are colliders only for now: the art
   lane is to dress them as fences, rails, ropes or rocks. 41 short
   pieces had no footing a straight guard can stand on and need a rail
   built by hand. Two of them are on an early route: the Lazy K yard
   rim (a 39 to 48 m fall). Checked here with `tools/bots/brink.js`:
   the drifter sprinting from 7 m back at the edge by the Long Drop (a
   71 m fall in the scan) stops 0.42 m short of the guard line, his
   feet never lower than the ground he ran on.
7. **Snags: done.** The well is round, the water tower is solid only at
   its legs and tank, and the drifter and the horse step round what
   they walk into.
8. **Camera: done.** The boom is a swept spring arm. It never ends
   inside rock or a wall.
9. **Aim and hints: done.** Right-click toggles aim on desktop, and the
   hints follow the device in hand.
10. **Boiler Bess: done.** A level-11 drifter who keeps moving and
    drinks can outlast her and win; before, she could not be beaten.
    The Deacon was evened out the same way.
11. **Full bags, gallery zero: done.** A hand-in with full bags waits
    as owed instead of refusing, and a gallery round with no hits pays
    nothing.

## Five borrows

| # | Borrow                  | State   | Commits                   |
|---|-------------------------|---------|---------------------------|
| 1 | A town with hours       | done    | bbd0776, 3cb132c          |
| 2 | Chat icon and badge     | done    | e342b96                   |
| 3 | Reasons to ride back    | partial | 7506f6c, 4713fc7, a145f05 |
| 4 | A quiet HUD             | partial | 6aeed94                   |
| 5 | The front door          | partial | 4ec79cb, 3a913c5, dbb07a4 |

| # | Shot                                                       |
|---|------------------------------------------------------------|
| 1 | borrow-1-town.jpg                                          |
| 2 | borrow-2-chat-log.jpg                                      |
| 3 | borrow-3-daily-posters.jpg, dungeon-mission-nextday.jpg,   |
|   | late-tier-fitch.jpg                                        |
| 4 | borrow-4-quiet-hud.jpg                                     |
| 5 | run-title-phone.jpg, run-ridein-phone.jpg, borrow-5-*.jpg  |

1. **A town with hours: done.** Every named person keeps a work round
   within 25 m of their pin. Twelve townsfolk walk Main Street and six
   named drifters with levels (3 to 12) walk or ride the roads. Fixed
   this round (3cb132c): a named person walking their round stood on
   their own collider and floated 1.6 to 1.9 m up. It hid Rosa from
   the interact pick and stalled the first fresh run at mq09.
2. **Chat: done.** The Talk button's dot counts only lines meant for
   the drifter. About one line a minute; quick replies are answered in
   1.5 to 6 s; a Ledger tab logs loot and money.
3. **Reasons to ride back: partial.** Three daily posters, three
   dungeons that open again once a day under one of five rules, and a
   late tier of five buys are in. The blue hour was skipped on Jake's
   word. The five rules were checked in play in all three dungeons,
   and each does what it says (Mean Drunk's blows land 1.25 times as
   hard). The late tier and the days it takes are below.
4. **A quiet HUD: partial.** The logic is done: at rest the bars hide,
   the tracker shows one objective line, toasts take one slot in turn,
   and the bars come back in a fight. The look of it is the lead's
   (HUD and presentation, not started).
5. **The front door: partial.** A bare address opens on the title, New
   game walks the drifter in down the stage road until a key or tap,
   and the loading bar follows the real stages of the load. The title
   is a glass card over the live town (3a913c5), and the loading screen
   shows Main Street baked from the game (dbb07a4). Not done: the title
   is over the town, not the moving train, and the loading screen has
   no quick-draw toy and no tips.

### The late tier (borrow 3)

Priced in days of dailies: what a level-12 drifter keeps from a day of
posters, the Mission and the Hanging Houses, and their loot (about
$750). Logic in `src/game/data/late-tier.ts`, with 9 tests; stocked on
the shops that exist; nothing new drawn.

| Rung               | Shop        | Lv | Price | Does                      |
|--------------------|-------------|---:|------:|---------------------------|
| Cavalry Saddlebags | Reed Livery | 10 |  $750 | 8 more slots              |
| Drover's Greatcoat | Quint's     | 12 | $1150 | epic coat, kit +11% at 12 |
| Nickel-Plated Pair | Fitch's     | 13 | $1500 | epic revolvers, +8% at 14 |
| Presentation Sabre | Fitch's     | 14 | $1900 | epic sabre, +12% at 14    |
| High Rim Repeater  | Fitch's     | 14 | $2250 | epic rifle, +5% at 10 m   |

Days of dailies to buy it out, from 2026-12-03 with nothing saved,
keeping three quarters of the pay (the rest goes on tonics):

| Save               | Bags | Coat | Pair | Sabre | Rifle | Rewards only |
|--------------------|-----:|-----:|-----:|------:|------:|-------------:|
| Lv 10, Mission     |    2 |    4 |    7 |    11 |    15 |           33 |
| Lv 12, + Houses    |    1 |    3 |    5 |     7 |    10 |           20 |
| Lv 14, + Houses    |    1 |    3 |    4 |     7 |     9 |           19 |
| Lv 20, + Lode      |    1 |    2 |    3 |     4 |     6 |           13 |

A level-12 drifter buys the tier out in ten days of dailies. The story
ends at level 20, not 12, so the level-12 row is a drifter partway
through it, with the two dungeons the story has cleared by then.
"Rewards only" leaves out what the kills drop.

## The fresh run to the ending card

The order's own done test: from a fresh save, play the main story to
its ending card, on phone portrait and on desktop. Both runs used a
fresh browser with no save, on a no-reload server, and the same
command (`tools/storyrun.sh`, its header explains the options):

    SR_FRONT=1 SR_TAG=-phone tools/storyrun.sh -n mq01 mq13 540
    SR_FRONT=1 SR_TAG=-desk SR_VIEW="1440 900 1" SR_QUERY="" \
      tools/storyrun.sh -n mq01 mq13 540

`SR_FRONT` is new: the run comes in by the front door, not by `?new`.
It opens the title, presses New game, and lets the ride in play. At the
end it waits through the ending roll, shooting each card, then opens
the pause menu and does Save & Quit to Title through its confirm.

| Step                        | Phone 402x874     | Desktop 1440x900  |
|-----------------------------|-------------------|-------------------|
| Title up, New game only     | 6 s               | 7 s               |
| Ride in, after New game     | 10 s, 23 m walked | 11 s, 23 m walked |
| 13 main quests handed in    | all, no stalls    | all, no stalls    |
| Time in the quests          | 345 s             | 346 s             |
| Story over                  | 365 s             | 368 s             |
| Ending cards 1, 2, 3        | 368, 374, 382 s   | 371, 377, 384 s   |
| Save & Quit to Title        | Continue, New     | Continue, New     |
| Errors on the page          | none              | none              |

Times are from opening the title. After Save & Quit the card read
"Saved where you stood" over the paused world, with a save written.

The quests, in seconds each (phone, then desktop):

| Quest | Phone | Desk | Quest | Phone | Desk | Quest | Phone | Desk |
|-------|------:|-----:|-------|------:|-----:|-------|------:|-----:|
| mq01  |  10.9 | 10.5 | mq06  |  39.4 | 40.2 | mq11  |  45.9 | 49.9 |
| mq02  |  15.5 | 14.8 | mq07  |  31.6 | 31.2 | mq12  |  26.1 | 25.9 |
| mq03  |  15.5 | 17.7 | mq08  |  20.2 | 21.3 | mq13  |  41.7 | 38.8 |
| mq04  |  17.6 | 20.1 | mq09  |  25.0 | 20.9 |       |       |      |
| mq05  |  25.8 | 26.3 | mq10  |  29.7 | 28.6 |       |       |      |

The first phone run stalled at mq09: the bot could not pick Rosa to
talk to, because she stood 1.6 to 1.9 m in the air. Every named person
walking their round did: their ground probe started inside their own
collider and stood them on it. Fixed in 3cb132c, then measured on Main
Street (the most anyone sat off the ground while walking was 0.34 m,
stepping onto a boardwalk), and the run was started again from a new
save. This is likely the look lane's bug 1 in
`docs/look/play/README.md` ("the sheriff stands in the air above her
porch").

What the bot is and is not: it travels by teleport, talks, accepts,
hands in and picks rewards through the real dialogue, and kills
through the real kill path with a damage cheat. It checks that the
story flows to its end, not that the fights can be won (that is
`docs/round-1/combat.md`).

Shots: run-title-phone.jpg, run-ridein-phone.jpg, run-mq13-phone.jpg
(the last hand-in), run-end1-phone.jpg and run-end2-phone.jpg (two of
the three ending cards), run-quit-phone.jpg; and run-title-desk.jpg,
run-ridein-desk.jpg, run-mq13-desk.jpg, run-end0-desk.jpg,
run-quit-desk.jpg.

## Faces

Faces were not in this round's order ("Not this round"), and were done
anyway by the people lane: a head is a chiselled mask with eyes in
sockets, a nose with a bridge, lips, ears and cut hair, and each face is
dealt from the look and a seed (491a39a, then 49d1743 after a blind
critique). See `docs/look/people/README.md`, and the shot
`docs/look/people/after-faces.jpg` (the one shot here kept outside
`docs/round-1/`).

## Asks

Nothing in these runs needed `src/base` or `src/render`, and neither
page showed an error. What is left for other lanes:

- **Art lane:** the 1014 guards at deadly drops are colliders only, so
  a player sees nothing stop him. Dress them by their kind (fence,
  rail, rope, rocks), as `src/world/rails-data.ts` names them.
- **World-design lane:** the 41 pieces in `docs/round-1/world.md` that
  need a rail built by hand, first the Lazy K yard rim (early route)
  and the Perdition east deck (81 to 89 m).
- **Lead, front door:** a quick-draw toy and tips on the loading
  screen, and the title over the moving train, if wanted (it is over
  the town now). These are what keeps borrow 5 partial.
- **Lead, HUD:** the look of the quiet HUD (borrow 4).
- **Look lane:** run `tools/look/firstplay.sh` again after 3cb132c and
  close bug 1 if the sheriff stands on her porch. Bugs 3 and 4 there
  (walking through the well, the ride in ending in the water tower's
  legs) are game logic and still open; the ride in here ended on open
  road, 23 m down the stage road.
- **Tools:** `tools/storyrun.js` sets the input device to touch even on
  desktop, so the desktop run saw touch words in its hints. It talks
  through the dialogue's DOM either way, so the run is not affected.
- **Render lead (carried from borrows.md):** the base's human material
  has no sun direction for the first-person hands.

## For Jake

Should a daily run ever be harder than the story fight just before it?
The Mission opens as a daily dungeon the day after the story clears it,
under that day's rule. On a Bad Day (health x1.2, blows x1.15, double
pay) the Deacon beat a level-9 bot, the level a drifter has just after
the story's Deacon. The same bot at level 12 won. Two ways to go:

- leave it: a hard day pays double, and a drifter can wait a day for an
  easier rule;
- put the harder rules (Thick Hide, Mean Drunk, Bad Day) only on a
  dungeon the drifter cleared two or more levels ago.

This file does not decide it.
