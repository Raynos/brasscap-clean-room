# Blind critic: second read of play

A blind read of two recordings of a new game, judged against the target
paintings. Frames are named D173 (desktop frame 173) or P088 (phone frame
88). Positions are pixels in the full frame: 1440x900 on the desktop,
804x1748 on the phone.

## 1. What I read and what I did not

Read:

- `docs/REMASTER-MANUAL.md`: the blind critic step, the hunt list (§8),
  and groups G to J (motion, readable combat and effects, camera and lens,
  HUD and presentation). Its words are used below.
- Desktop run `.shots/firstplay-r2-d/`: all 38 contact sheets, `log.txt`,
  and about 70 full frames or crops.
- Phone run `.shots/firstplay-r2-p/`: all 54 contact sheets, `log.txt`,
  and about 50 full frames or crops.
- Nine target paintings in `docs/look/target/`: fight-d, fight-p,
  exploring-p, talk-p, riding-d, riding-p, coyotes-d, main-street-d,
  main-street-p.

Not read: `docs/LOOK.md`, any other critic folder, `docs/look/play/`,
`docs/plans/`, `docs/round-1/`, `docs/ROUND-1.md`, the git log, any diff,
any source code, any other `.shots/` folder. The game was not run.

Limits of this read:

- Frames are half a second apart. A flash that lasts one or two frames can
  be missed. Where that matters it is said.
- No sound. No frame rate.
- Neither run has a horse ("You have no horse. Not yet."). Riding is not
  judged, so riding-d and riding-p were not compared.
- The phone script failed to hand in the first quest. The phone run has no
  gun, no level up, no purchase and no aim view. It does have a death in a
  fight, which the desktop run does not.

## 2. Scores

| Area | D | P | Why |
|---|---|---|---|
| Title and loading | 7 | 7 | Own hero frame; ghost title on fade in |
| HUD at rest | 5.5 | 7 | D: seven groups, full bar; P: quiet |
| Panels | 7.5 | 7.5 | One language, crisp, they cross-fade |
| Talk | 7.5 | 8.5 | Bust and box as painted; D text small |
| Combat readability | 4.5 | 4.5 | Enemy behind hero; labels on hero |
| Hit effects | 4 | 4 | Flat shards, flat beam, opaque star |
| Camera | 3.5 | 3.5 | Loses hero; lunges; posts in lens |
| Motion and poses | 5.5 | 5.5 | Idle lives; corpse frozen, pops |
| World in motion | 5 | 5 | People walk; grass still; no marks |
| Phone layout | - | 6.5 | Thumbs fit; top band crowded |
| **Mean** | **5.6** | **5.9** | D over 9 areas, P over 10 |

## 3. Broken

Each item is a fault I can point to. Causes are guesses from the picture.

1. **The hero leaves the frame.** D037, D112, D154, D212. No hero
   anywhere in 1440x900. D037: only his shadow at x40-380 y580-660. D112:
   the prompt pill "Talk to Ada Larkin" floats over bare ground at
   x652-788 y596-622. D154: only his shadow at x540-660 y492-692. D212: a
   tree canopy at x1250-1440 y480-760 and no hero. In each case the frame
   before is level and the frame after is steep top-down (D155, D213).
   Guess: on a fast turn the look point runs ahead and pitch is not held
   to keep the hero in view. Fails "a fight frame that holds hero and
   target".

2. **The camera lunges in on open ground.** D196: head and shoulder fill
   x315-830 y290-900. D173: hero x460-720 y337-900, cut by the HUD. P330:
   his back fills x0-540 y790-1748 (67% of the width). P343: x16-596
   (72%). P286: steep top-down, with grass blades across the lens as
   yellow bars at x132-192 and x692-722 over the full height. Also D164,
   D370, D378-380, P384, P581. The frames before and after are at normal
   distance, so the distance pumps. Guess: the spring arm treats grass,
   fence wire and cactus as walls.

3. **A top-down "hat shot" before every talk.** D093 and D269, the frame
   before a talk opens: the hero fills x236-787 y157-900 seen from above,
   with the bar and hotbar over his legs. P487 and P491 the same near
   Fitch. Guess: the move to the talk camera passes over the hero's head.

4. **Posts, walls, tents and cactus block the lens with no fade.** P269:
   a flat brown post fills x170-640 (58% of the width), full height, hero
   hidden. P485: a black post at x0-176, full height. P550: a pale porch
   post at x316-422 across the hero. P645: a slab at x0-240. P403: two
   cactus trunks at x48-368 from y0 to y940, only the hat shows. D129: a
   flat grey tent plane at x650-1440 y350-900 (45% of the frame); D130
   the same at x880-1440. D258: a dark red wall at x930-1440, full
   height. Trees do fade by dither (D224, P567), so this is a list of
   things left out. This is "the camera inside a wall" on the hunt list.

5. **People walk between the camera and the hero.** P477: an NPC's hat
   and shoulders fill x368-708 y940-1748, over the star, dodge and attack
   buttons. P257 and P513: an NPC hides the hero fully. D290, D306.
   Guess: no fade and no push for bodies near the lens.

6. **The enemy hides behind the hero and its labels land on him.** D134:
   both coyotes are behind his body; their plates and bars sit on his
   back at x555-710 y515-555. P206: the gunman is hidden, only a gun arm
   shows. P447: he is hit by a coyote that cannot be seen. P238: a
   "*yelp*" bubble, a plate, a bar and two numbers that merge into "100"
   stack at x322-422 y840-930. D187, P289 the same. White numbers on the
   cream coat measure about 2.5 to 1 contrast. Guess: the fight camera
   sits straight behind the hero, and numbers spawn at one point with no
   spread.

7. **A banner and the event box collide and say the same thing.**
   P294-299: banner "STRANDED STAGE / drive off the beasts, free the
   driver" at x172-632 y350-490; the event box "STRANDED STAGE / Drive
   them off 0/3 / 1:59" at x428-682 y476-624 covers the word "DRIVER".
   D342-345: banner "WANTED MAN" at x548-898 y210-300, 26 px under the
   event box "WANTED MAN" at x638-804 y114-184. Guess: the two are placed
   without knowing of each other.

8. **Messages pile up and repeat.** D258: a level banner (x560-930
   y210-300), a prompt pill on the hero, a hint box (x250-530 y700-722),
   a toast (x20-220 y790-812) and the tracker, five at once, with a wall
   over a third of the frame. Then a second banner, "END OF THE LINE
   quest complete", runs D261-265: seven seconds of centre banner for one
   hand-in. "A DOLLAR A DAY" shows at D280 and again at D290-293. D281:
   its ghost fades across the speaker's eyes at x524-930 y222-252 in a
   talk close-up. The first minute on the desktop shows 13 toast lines
   and 4 banners; the manual's check is under six lines a minute.

9. **The dead hold a pose and then vanish.** D396-D403, seven seconds: a
   dead rustler lies on his back with his gun arm straight up, rigid
   (body x200-370 y596-855, arm and pistol x225-245 y596-690). D404: the
   body is gone, the hat and pistol remain. D405: nothing. D175-176 the
   same pose. Guess: the death pose freezes mid-move and the body is
   removed with no fade. "Poses that snap" and "a floating part".

10. **The kill beam.** P198: a flat see-through white beam at x216-426
    (25% of the width) from y360 to the bottom edge, over the hero, a
    bush and the joystick. D376: 50 px wide at x940-990, drawn over a
    bush. No glow, no ring on the ground, no light on the scene. It has
    no "anticipation, burst, linger"; it is a rectangle.

11. **Chevrons that read as debris.** Flat two-bar chevrons, yellow,
    orange or pink, about 70x80 px, no outline. P440: one at x656-724
    y650-732 lies over the left edge of the pause button (x704-786).
    P589: one in open sky at x362-442 y572-620. D134: x740-780
    y305-335. P435: at the left edge, x25-80 y870-965.
    They seem to point at threats. Nothing says so, and they share no
    style with the brown and gold HUD.

12. **Labels are cut by the left edge.** P488: a speech bubble at x0-212
    y905-995 reads "they drop. Some / in bad company."; the first words
    are off screen. P489 "ON FITCH", P503 "DEON FITCH". P463: "+20 XP" at
    x0-118 y1125-1150 loses its plus. D241: plate "MMETT WICKS / EGRAPH
    OPERATOR" at x0-85 y305-335. D336: "PRUITT" at x0-50 y283-300. The
    right side is clamped (P104, P523). Guess: the clamp is one-sided.

13. **The aim view.** D293-D300: two gloved hands with grey pistols rise
    from the bottom edge (D293: x440-570 and x870-1010, y650-760). The
    barrels point up and outward, 30 to 45 degrees off the crosshair at
    x720 y452. The forearms pass behind the health bar and hotbar. Ammo
    counts 12 down to 6 across eight frames and none shows smoke, a
    tracer or a mark on anything. A flash could fall between frames;
    smoke and marks could not. "Hands beside a tool."

14. **Respawn is a hard cut with stale HUD.** Brightness does not dip
    from D426 to D427, P254 to P255, or P623 to P624. D427: the death
    banner ghost lies over the town at x475-962 y221-283 and the map
    label still reads "STAGECOACH DRAW". P255: the target bar ghost "5
    TIN HAND CUTTHROAT" at x220-520 y124-150 and "THE STAGE ROAD" show in
    town. Fails "no element appears or vanishes in one frame".

15. **The desktop HUD at rest fills the corners.** D030, out of combat:
    minimap, label and tracker top right (x1242-1424 y14-250); a full red
    bar "100 / 100" at x560-928 y771-790 touching the hero's boots; the
    hotbar x583-857 y820-878; six menu buttons x1146-1424 y838-880; a
    toast x18-252 y786-812. Seven groups; the manual's check is five or
    fewer and "bars fade when full". The phone hides the full bar (P561)
    and the main-street painting has no HUD at all.

## 4. Ranked

The ten changes that would raise play most, most valuable first.

1. **Keep the hero in frame, always.** Hold pitch and yaw so he never
   drops out (item 1), and drop the top-down pass before a talk (item 3).
2. **Stop the camera lunging.** Grass, wire, cactus and small props must
   not pull the arm in. Smooth the distance (item 2).
3. **Fade what blocks the view.** Posts, porch roofs, tents, cactus and
   people get the same dither fade that trees have (items 4, 5).
4. **Frame the fight from the side.** Offset the camera so hero and
   target are both seen, as in fight-d and in D169. Put plates and
   numbers on the one who is hit, spread them, and give them an outline
   that holds on the cream coat (item 6).
5. **One message at a time, said once.** One queue for banners, hints and
   toasts. Never a banner beside an event box with the same title. Clear
   banners when a talk opens. Batch the "Discovered" lines (items 7, 8).
6. **Give hits a shape.** Replace flat triangles, the white beam and the
   opaque star with a burst that has dust, a short glow and a mark on the
   ground, as in the fight painting's dust plume (item 10; D147, D389).
7. **Let the dead fall and stay a while.** A finished fall, then a slow
   fade or sink, never a raised arm and a pop (item 9).
8. **Quiet the desktop HUD at rest.** Hide the full bar and the hotbar
   out of combat as the phone does. Move the bar off the hero's boots
   (item 15).
9. **Make threat pointers and the aim view read.** Draw the chevrons in
   the HUD's own style, keep them off buttons, or drop them. Point the
   guns at the crosshair and give every shot smoke and a mark (items 11,
   13).
10. **Finish the edges.** Clamp labels on the left. Fade through black on
    respawn and reset the HUD. Make the grass move: between two still
    frames 2.5 s apart only 0.5% of grass pixels change (D400, D404).
    Raise the desktop hint text, now 11 px and off to the mid-left (D135)
    (items 12, 14).

## 5. Holding up

Do not touch these.

- **Phone talk.** P111: the speaker fills the screen waist up, the name
  tab and box take the bottom 19.5%, serif text is about 17 pt, the HUD is
  hidden. It matches talk-p. Desktop talk (D097, D270) is the same idea
  and works.
- **Panels.** Map, saddlebags, journal, rider, shop and pause are one
  brown and gold language on both screens, sharp, and they cross-fade
  (D052-063, P059, P508, P628). The quest card with rewards (D254) and
  the shop's BUY and SELL pill are clear.
- **The phone HUD at rest.** P561: minimap, one tracker line, five menu
  buttons, the stick and four action buttons. The bar hides when full. It
  matches exploring-p and main-street-p.
- **Phone controls.** Buttons are about 42 pt, the attack button is the
  largest, and the skill button shows its cooldown. The prompt pill sits
  above the stick and reads at once (P098).
- **The good fight frames.** D169 and P284: a cream slash crescent, hero
  and enemy side by side, a plate that reads. D390 shows a thin tracer
  from a gunman. D138 shows a pale flash on the victim. Keep these parts
  of the hit.
- **Walking and running in the open.** D229-240, P469-474, P559-564: hero
  low in the frame, a street or a butte as the destination, the low sun
  ahead.
- **The fall and the death banner.** P613-617 and D415-422: the drop off
  the rim reads well. "GONE TO BOOT HILL" (P619-623) is large, clear of
  the body and in the game's own type.
- **Title and loading.** The town at dusk, the wordmark, one gold button,
  and a loading bar over the same frame (D003, D008, P002).
- **The idle.** D398-D412: the head turns and the shoulders shift. He is
  never frozen.

## Evidence

Frames: D030, D093, D112, D129, D154, D169, D196, D258, D281, D293, D342,
D389, D400, D427, P111, P152, P198, P269, P296, P330, P403, P477, P561.
Crops: D134-crop (from x360 y200), D147-crop (x360 y250), D241-crop (x0
y150), D376-crop (x600 y100), P238-crop (x160 y680), P440-crop (x504
y560, doubled), P488-crop (x0 y760).
