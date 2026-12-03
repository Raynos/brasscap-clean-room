# Play 3: the third blind read of play

**Verdict: not clean (hunt-list items on both devices). Means: desktop 5.8,
phone 5.9. Broken faults: 27.**

The game holds a look in town and in talk. It loses it in three places: the
camera in a fight, the first-person guns, and the phone's top-of-screen pile.

## 1. What I read, and the limits

Read:

- `docs/REMASTER-MANUAL.md`: the blind critic step (step 6 of the loop),
  groups G to J, and section 8. I found them with a grep for headings, so I
  also saw the other section titles of the manual. Titles only.
- `.shots/firstplay-r3-d/`: `log.txt`, all 35 contact sheets, and about 60
  full frames.
- `.shots/firstplay-r3-p/`: `log.txt`, all 40 contact sheets, and about 50
  full frames.
- The nine named paintings in `docs/look/target/`. A directory listing showed
  me the names of the other paintings there. I did not open them.

Not read: `docs/LOOK.md`, any other critic folder, `docs/look/play/`,
`docs/plans/`, round 1 docs, the git log, diffs, source, other `.shots`
folders. I did not run the game. Nothing was seen by accident beyond the two
listings above.

Limits:

- Frames are half a second apart. No sound, no frame rate. I cannot judge
  hit-stop, blends, foot slide, input response or camera shake. Where a
  fault below rests on one still, it says so.
- Counts come from the contact sheets, with full frames opened where a sheet
  looked wrong. Treat counts as plus or minus two frames.
- The sheet label covers the top-left of each thumbnail. I judged the top
  HUD from full frames only.
- I had about 50 minutes. I did not open every frame.

What the script did not do, from the logs:

- It never rode. "ride in" and "ride out to the coyotes" are on foot, and
  the whistle answers "You have no horse. Not yet." Riding is unjudged.
- "take a side job" stopped short of the job (12.4 m on desktop, 21.6 m on
  phone). In the frames the hero runs into a hay wagon and stays there
  (D315 to D317, P353 to P354). The next step starts back in town, so there
  is a jump in place (D321 to D322, P357 to P358). That jump is the script.
- The hero dies in "finish the coyotes" on both devices (banner "Gone to
  Boot Hill" at 139 s and 161 s). The script's notes do not call it a death.
- The second death differs. Desktop dies in the rustler fight. Phone is
  walked off the rim at 4 HP and dies of the fall.
- Hint lines in both logs have empty text.
- Phone frame 009 is labelled "loading" but the game is already in.
- No console errors in either log.

## 2. Scores

10 is "matches the paintings and a shipped game".

| Area            | D   | P   | Why                                      |
|-----------------|-----|-----|------------------------------------------|
| First minute    | 6   | 6   | Good title; light pops; arrival a walk   |
| Camera          | 5   | 4.5 | In a tent; foe behind hero; props in lens|
| Movement        | 6   | 6   | Run and roll pose well; idle is stiff    |
| Combat reading  | 5   | 6   | Coyotes lost on desktop; numbers on hero |
| Effects         | 5.5 | 5.5 | Arcs and crits read; level-up ring flat  |
| HUD             | 6.5 | 5   | Desktop calm, text tiny; phone top piled |
| Talk and shops  | 6   | 7.5 | Sheriff good; Fitch blown; phone shop good|
| Death, continue | 6   | 6   | First death good; second has no beat     |
| World in play   | 6.5 | 6.5 | Town strong; desert harsher than painted |

Mean: desktop 5.8, phone 5.9.

Against the paintings: `fight-d.jpg` shows the hero side-on, mid-swing,
with two foes apart from him and each a fifth of the frame tall. In play
the lens sits dead behind the hero and the foe stands in his outline.
`talk-p.jpg` is matched well by the sheriff ([P105](P105.jpg)) and missed by
Fitch. `riding-d.jpg` and `riding-p.jpg` have no match: there is no horse.

## 3. Broken

Boxes are pixels as (x1-x2, y1-y2). Desktop frames are 1440x900. Phone
frames are 804x1748. Causes are guesses and marked so.

1. **The lens and the hero go through a tent.** Both devices.
   Desktop D125 to D129 (5 frames). In [D127](D127.jpg) a blank white
   canvas fills (0-668, 428-898). In [D128](D128.jpg) a flat grey plane
   with no texture fills (656-1436, 348-898) and the hero is cut by it.
   Phone P134 to P141 (8 frames); in [P139](P139.jpg) two bare planes fill
   (0-672, 796-1746). Hunt list: Breaks, the camera inside a wall. Group I,
   74. Guess: the tent has no collider for the hero or the camera arm, and
   its canvas is one-sided.

2. **A townswoman stands on a wagon bed.** Both devices.
   [D336](D336.jpg), crop [D336-crop](D336-crop.jpg): she stands at
   (838-958, 166-426) on the wagon at (798-1238, 426-716). Phone
   [P377](P377.jpg) at (576-666, 626-876). Hunt list: Breaks, a prop
   hovering. Guess: her walk path crosses the parked wagon and she is
   snapped to the top of its collider.

3. **The first-person guns do not point at the aim mark.** Both devices.
   Desktop D272 to D280 (9 frames), phone P309 to P317 (9 frames).
   [D272](D272.jpg): two guns splay outward at (276-536, 526-676) and
   (906-1166, 520-686) while the aim mark is at the centre.
   [D275](D275.jpg): one hand only at (788-928, 536-896), barrel up, smoke
   far off at the aim mark. [D279](D279.jpg): two barrels stretched long at
   (426-556, 498-848) and (886-1036, 498-880). On phone the touch buttons
   sit on the guns: [P309](P309.jpg) has the pistol button at (40-160,
   1032-1146) on the left gun and the blade button at (680-770, 1106-1196)
   on the right one; [P316](P316.jpg) repeats the stretched barrels. The
   ammo count at (646-760, 908-940) is small and floats mid-screen. Hunt
   list: Breaks, hands beside a tool. Group G, 61. Guess: the view model
   poses are not aimed through the lens, the reload pose scales the barrel,
   and the phone layout keeps no clear zone for the guns.

4. **In melee the foe stands behind the hero.** Both, worse on desktop.
   Of 24 desktop fight frames I counted (D157 to D168, D361 to D372) the
   foe is partly hidden by the hero's body in 10: D158, D159, D164, D167,
   D168, D363, D364, D365, D370, D371. [D370](D370.jpg): hero and foe share
   one outline at (630-788, 389-648). Phone P193 to P198 is the same.
   Group I, 75: "a fight frame that holds hero and target". Guess: the
   follow camera stays straight behind the hero in a fight and has no
   target framing. The painting frames the fight from the side.

5. **Coyotes vanish into the ground on desktop.** Desktop.
   D130 to D131: only name plates show where the pack is. In
   [D142](D142.jpg) the coyote at (376-556, 606-676) is tan on orange sand,
   close in value. Phone is better because the pack is nearer the lens
   ([P168](P168.jpg)). Group H, 69. Guess: the coat is the same value as
   lit sand, with no rim light or dark line at the ground, and the desktop
   camera sits further back.

6. **Damage numbers land on the hero, not the one hit.** Desktop.
   D132, D137, D140, D142, D143, D144 (6 of 13 fight frames there).
   [D140](D140.jpg): a white "15" on the hero's chest at (656-696,
   546-576) with a red arc beside it. [D142](D142.jpg): "11" at (646-696,
   556-580). I cannot tell who took the damage. Group J, 82. Guess: the
   number is placed at the victim's position, which the hero's body covers
   because of fault 4, with no offset to a clear side.

7. **World labels pile on each other.** Both devices.
   [P119](P119.jpg), crop [P119-crop](P119-crop.jpg): "Ada Larkin",
   "Bounty Board", "Sheriff" and "Wanted" overprint at (172-492, 636-706).
   [P142](P142.jpg), crop [P142-crop](P142-crop.jpg): three coyote plates
   and three barks stack at (260-640, 732-876). Also D130, D131 and P273.
   Group J, 82. Guess: labels have no overlap test and no cull by
   distance, and a sign and its keeper are both labelled.

8. **Things stand between the lens and the hero.** Both devices.
   Desktop 16 of 410 frames: D119, D120 (pole), D286, D333, D334
   (townsfolk), D345 to D347, D350, D351, D382 (bush), D354 (dead tree),
   D380, D389 to D391. Phone 15 of 471: P044, P097, P119, P122, P129 to
   P131, P279, P322, P355, P393 to P396, P401.
   [D380](D380.jpg): a rustler fills (986-1236, 248-898) while the hero is
   a small lump at (576-696, 548-708). [D286](D286.jpg): a townsman's head
   and chest fill (908-1318, 448-898), over the HUD buttons.
   [D354](D354.jpg): a dead tree at (318-568, 218-758) on the hero.
   [P131](P131.jpg): a pole at (234-324, 0-660) and a post at (244-344,
   1160-1670). [P044](P044.jpg): the well roof is a black wedge at
   (472-804, 0-406), over the map. [D389](D389.jpg): after death the lens
   wakes on a hitch rail that runs into the HUD at (918-1008, 506-896).
   Hunt list: Breaks. Group I, 74. Guess: the arm ignores thin props,
   plants and people, and only some people fade near the lens (P097 fades,
   D286 does not).

9. **On phone the lens closes to the hero's back.** Phone.
   P166, P395, P401, P437, P442 (5 frames). [P166](P166.jpg): the hero
   fills (164-584, 796-1676), half the screen. [P401](P401.jpg): his hat
   and coat fill (62-392, 1066-1746), under the stick. Group I, 74 and 75.
   Guess: the arm pulls in for bushes, the tent and slopes and lets out
   slowly; portrait leaves little room when it does.

10. **Phone banners land on the rail, the tracker and the target bar, and
    late.** Phone, and the lateness on desktop too.
    About 47 of 471 phone frames carry a banner in the band y 340 to 520:
    P009 to P013, P024 to P029, P080 to P084, P151 to P153, P249 to P253,
    P273 to P277, P294 to P295, P346 to P350, P361 to P365, P417 to P421,
    P442. [P151](P151.jpg): "Brasscap Depot, Discovered" at (160-680,
    336-476) sits on the quest tracker in the middle of the coyote fight,
    far from the depot. [P442](P442.jpg): "Stagecoach Draw" on the tracker
    while the hero falls. On desktop "Pruitt Homestead, Discovered" shows
    on main street in D329 to D333, about 8 seconds after the hero left.
    Group J, 81 and 82. Guess: banners queue with a fixed hold and no
    expiry, are not held back in a fight, and share a band with the
    tracker on phone.

11. **The top of the phone screen is piled up in a fight.** Phone.
    [P428](P428.jpg) has eight groups above the hero: level badge and
    health, a hint box (26-386, 132-192), the target bar, the tracker
    (406-676, 322-406), a bounty timer (426-682, 470-626), the map, its
    label, and a rail of five buttons. The hint box is up in 34 of 471
    frames (P142 to P150, P187 to P191, P309 to P317, P338 to P344, P428
    to P431). One hint is mistimed: "Tap the round map to see the whole
    mesa" shows while the guns are being fired ([P309](P309.jpg); desktop
    D279 to D286 has the same with "M opens the map"). Hunt list: Choice, a
    HUD that fills the corners. Group J, 79. The painting `fight-p.jpg` has
    four rail buttons and no hint, timer or banner.

12. **The prompt pill sits on the hero's legs on phone.** Phone.
    21 of 471 frames: P119, P120, P273 to P275, P279, P280, P338 to P341,
    P449 to P451, P463 to P469. [P119](P119.jpg): "Talk to Ada Larkin" at
    (252-552, 1252-1332). [P273](P273.jpg): the same pill on the level-up.
    "Read the bounty board" stays for 4 frames after the board is read.
    Group J, 79. Guess: the pill is fixed in the lower third, where a
    portrait hero stands, and it has no dismissal on use.

13. **Fitch is blown out.** Both devices.
    Desktop D246 to D258, phone P283 to P295. [D250](D250.jpg): his head
    and shirt at (596-896, 108-668) are near white with no shade on them.
    The sheriff is well exposed ([D104](D104.jpg), [P105](P105.jpg)). Hunt
    list: Light, everything glowing. Guess: he stands in a lamp or window
    beam while the exposure is set for the dark porch, and a white shirt
    tips it over.

14. **The shooting gallery ducks are flat pure yellow.** Both devices.
    [D311](D311.jpg): a duck at (762-936, 512-666) covers the hero's legs;
    another at (436-506, 366-436). [P352](P352.jpg): at (288-504,
    996-1212). No shading, no edge, no dark line at the post. Hunt list:
    Scale, one colour per face; Choice, a hue at full strength. Guess: an
    unlit glowing material left from a placeholder.

15. **Speech bubbles are white boxes in another style.** Both devices.
    D092, D093, D300, D330, D389 to D391; P034, P076, P263, P321.
    [P034](P034.jpg): a white box at (280-674, 546-632) with black
    sans-serif text. [D389](D389.jpg): one at (732-972, 280-326). Every
    other panel is dark leather with brass. Group J, 80. Guess: an older
    element that missed the reskin.

16. **The level-up is a flat pale ring.** Both devices.
    [D239](D239.jpg): a hard-edged pale band across (0-1438, 568-828). It
    does not light the ground or the two people in it, and the prompt pill
    sits on the hero at (648-788, 592-628). In D238 the hero is bleached
    pale under the reward panel. [P273](P273.jpg): the ring at (64-784,
    1116-1476) under the pill and the buttons. Group H, 69 ("each big
    effect lights the scene") and group I, 78 (the level-up gets no rails
    and no letterbox). Guess: a flat additive disc with no light of its
    own.

17. **Whole frames wash pale in the phone rustler fight.** Phone.
    P410 to P413 and P422 to P425 (8 frames). [P412](P412.jpg): the hero
    at (400-560, 846-1276) is near white. [P423](P423.jpg): the hero at
    (220-400, 806-1276) and the grass around him are bleached. Hunt list:
    Light, everything glowing. Guess: a hit flash or a knocked-down tint
    that holds for seconds, added to bloom. Stills cannot say how long one
    flash lasts.

18. **The two deaths do not match, and waking has no word.** Both.
    First death: [D215](D215.jpg) and [P249](P249.jpg) show "Gone to Boot
    Hill" over a high view of the body for 4 frames. Good. Second death:
    [D383](D383.jpg) has only a small toast "Wanted Man: you went down" at
    (16-206, 786-814); the phone fall has only "A long way down." (P443 to
    P447). No banner either time. The hero then stands in town with no
    line to say where or why (D221, D389, P255, P449). At 0 HP he is still
    upright in [D214](D214.jpg) (558-688, 406-746) and in D383, one frame
    each. Group I, 78 and group J, 82. Guess: the banner is skipped when
    another toast owns the death, and the fall has its own path. The
    upright frames may be the first half second of the fall.

19. **Off the rim he runs on air, and the camera ends in his body.** Phone.
    P438 to P441 (4 frames): the hero keeps the run cycle in mid-air
    ([P439](P439.jpg), (250-450, 936-1396)). In [P442](P442.jpg) his body
    fills (0-392, 956-1736) with the lens against it. The script walked
    him off on purpose, but a player can do the same. Hunt list: Weight,
    poses that snap. Group G, 62. Guess: there is no falling state past
    the jump.

20. **The light pops between title and load.** Both devices.
    In D002 to D006 the mesas are gold with shade on them
    ([D006](D006.jpg), (186-696, 116-386)). In D001, D007 and D008 the
    same mesas are flat saturated red ([D007](D007.jpg)). Phone P001, P002,
    P007 and P008 do the same. Group J, 83: "nothing pops in after the
    fade". Guess: a light or grade layer is missing on the first frames
    and is dropped again when loading starts.

21. **The arrival is a plain walk.** Both devices.
    D009 to D020 and P010 to P022. The banner says "take the reins" and
    there is no horse, no coach and no camera move. In [D010](D010.jpg)
    the banner at (466-936, 208-298) covers the depot, the first building
    the player sees. The paintings `riding-d.jpg` and `riding-p.jpg` show
    a rider. Group I, 78: "the first ten seconds in the room show its best
    frame". This is a missing directed moment, not a bug.

22. **Desktop panels are half empty and the type is tiny.** Desktop.
    D057 to D070, D259 to D266. [D060](D060.jpg): the panel is (238-1204,
    78-824) and its right pane (778-1204, 190-824) holds one icon and one
    line. Body text is about 8 px tall at 1440 wide. In
    [D255](D255.jpg) the quest offer at (332-1106, 298-848) leaves only
    the top of Fitch's head. In [D263](D263.jpg), crop
    [D263-crop](D263-crop.jpg), the "Bought Bowie Knife" pill at (650-790,
    700-740) lands on a list row. Group J, 79 and 80. Guess: one fixed
    panel size, a detail pane that waits for a click, and sizes set for a
    bigger window. The phone panels do not have this fault.

23. **After buying, the button says "Not enough money".** Phone.
    P300 to P303 (4 frames). [P300](P300.jpg), crop
    [P300-crop](P300-crop.jpg): "Bought Bowie Knife" at (260-546,
    1500-1584) sits above a grey button "Not enough money" at (32-772,
    1626-1720). It reads as a failed purchase. Group J, 82. Guess: the
    button state looks only at purse against price and has no "owned"
    state.

24. **The idle is a stiff stand, and it shows in fights.** Both devices.
    [D155](D155.jpg): the hero at (548-698, 426-756) faces the lens with
    arms straight down while three rustlers close in. Also D019, D020 and
    P397. Hunt list: Weight, a creature that stands perfectly still. Group
    G, 66. Stills cannot show breath; the pose itself is the fault.

25. **A "DODGE" label hangs at the frame edge.** Desktop.
    [D366](D366.jpg), crop [D366-crop](D366-crop.jpg): the label is at
    (1332-1428, 482-506), against the right edge and 700 px from the hero.
    One frame. Group J, 82. Guess: it is pinned to the shot or the shooter,
    not to the one who dodged.

26. **Bystanders walk into the shot and stand in the hero.** Both devices.
    In [D235](D235.jpg), crop [D235-crop](D235-crop.jpg), a second hat
    brim and a dark body cut across (350-1060, 0-90) above the sheriff's
    head (D234 to D236). In [D055](D055.jpg) Doc Halloran stands right
    behind the hero, his top hat at (748-828, 376-476) above the hero's
    hat; visible in 8 desktop frames (D053 to D056, D072 to D075) and 11
    phone frames (P049 to P059). Group I, 75. Guess: the talk camera does
    not clear or hide people, and walkers stop on the hero's spot.

27. **The far buttes are stacked pale boxes, and the sand is one speckle.**
    Both devices. In [D140](D140.jpg) the horizon shapes at (220-380,
    290-340) and (1120-1260, 300-360) are stepped slabs. The sand
    everywhere carries one size of pebble dot and a harder red than the
    paintings ([D354](D354.jpg)). Hunt list: Scale, razor edges and facets,
    noise of one size. Guess: the far mesas are three or four extruded
    steps with no erosion, and the ground uses one noise octave.

## 4. Ranked

1. **Frame the fight.** Swing the camera off the hero's back when a target
   is held, so hero and foe stand apart, and put numbers on the one hit
   (faults 4, 5, 6). This is the largest gap to `fight-d.jpg`.
2. **Keep the lens out of things.** Collide the arm with the tent, fade
   bushes, poles, trees and people the same way, and ease out faster on
   phone (faults 1, 8, 9).
3. **Fix the first-person guns** and keep the phone buttons off them
   (fault 3).
4. **Thin the phone's top band.** One slot for banners, hints and timers;
   hold banners in a fight and drop stale ones; move the prompt pill off
   the hero (faults 10, 11, 12, 7).
5. **Give death and level-up one beat each.** The same banner for every
   death, a line on waking, a ring that lights the ground (faults 16, 18,
   19).
6. **Fix the cheap-looking items.** Fitch's exposure, the yellow ducks,
   the white bubbles, the woman on the wagon (faults 2, 13, 14, 15).
7. **Steady the first ten seconds.** No light pop at load, and an arrival
   with a camera move (faults 20, 21).
8. **Fit desktop panels to their content** and raise the type (fault 22).

## 5. Holding up

- **The title and Continue.** [D006](D006.jpg) is close to
  `main-street-d.jpg`. "Saved where you stood", Continue and New Game are
  clear, and Continue puts the hero back in the same place on both devices.
- **The sheriff's talk shot.** [D104](D104.jpg) and [P105](P105.jpg): a
  chest-up portrait, warm light, a readable serif in a dark box. It matches
  `talk-p.jpg`.
- **The phone shop and phone panels.** [P296](P296.jpg): a full-screen
  list with prices and level locks. The detail sheet in
  [P300](P300.jpg) shows stat changes in green. Panels have a bottom tab
  bar. Better than desktop.
- **The first death.** [D215](D215.jpg), [P249](P249.jpg): high view, the
  killer over the body, the banner. Keep it and use it every time.
- **Hits when they are in the clear.** [P168](P168.jpg): a white arc, a
  gold "36", an XP tick and a foe knocked back. Crit numbers (D172 "23",
  D370 "40") are larger and gold. Foes fall as ragdolls and drop a chest.
- **Run and roll poses.** The run leans into travel and the coat trails
  (P086, D022 to D028). The roll is a clear tuck.
- **Touch controls stay off the hero in normal follow.** Outside faults 9
  and 12 the stick and buttons do not cover him in any frame I counted.
- **The desktop HUD at rest.** The health bar fades out of combat, leaving
  the map, the tracker and a small button row.
- **The town.** Main street, the saloon, lamps and long shadows read as one
  place on both devices.
- **The pause menu and the quit prompt.** Clear, in style, and they ease in.
