# Play, first read by a blind critic

I read images only.

Read:

- Desktop, 1440x900, six minutes: all 44 contact sheets of
  `.shots/firstplay-lead7`, and about 70 full frames, cropped and zoomed.
- Phone portrait, 402x874 at 2x, two minutes: all 16 sheets of
  `.shots/firstplay-lead6-phone`, and about 30 full frames.
- The two `log.txt` files (frame, second, step, the script's notes).
- Nine target paintings: fight-d, fight-p, exploring-p, talk-p, riding-d,
  riding-p, coyotes-d, main-street-d, main-street-p.

Not read: `docs/look/play/README.md`, anything else under `docs/look/critic/`,
`docs/LOOK.md`, `docs/plans/`, source files, git log. By accident I listed one
scratch folder and saw file names there. I opened none of them.

Positions are pixels in the full frame. D frames are 1440x900. P frames are
804x1748. "D173" means desktop frame 173. Frames are half a second apart, so
"one frame" means under a second.

Neither run ever shows a horse. The step "whistle the horse" answers with the
toast "You have no horse. Not yet." So riding is not judged here.

## Scores

| Area                | D | P | Why                                         |
|---------------------|---|---|---------------------------------------------|
| Title and loading   | 6 | 6 | Fine title. Hairline bar. Black slab.       |
| HUD at rest         | 5 | 6 | Right layout. Desktop text tiny. Orphans.   |
| Panels              | 5 | 6 | Polished shell. A title wraps. Talk tab raw.|
| Talk                | 5 | 7 | Sheriff good. Fitch blown. Hero head frame. |
| Combat readability  | 4 | 4 | A line across the fight. Tiny labels.       |
| Hit effects         | 3 | 3 | Airbrush discs, banana arc, tracer wedge.   |
| Camera              | 3 | 4 | Goes inside trees. Loses the body at death. |
| Motion and poses    | 5 | 5 | Run and swing read. Roll is a black lump.   |
| World in motion     | 6 | 6 | No pop-in, light steady. Ghosts on fades.   |
| Phone layout        | - | 6 | Thumbs fine, hero clear. Labels under keys. |

The HUD layout matches the target paintings. The faults are in what moves.

## Broken

1. **A dark line is drawn across the whole screen when XP is won.** D and P.
   A 2 px dark rule runs the full width at the height of the kill, with
   "+45 XP" at its left end. It cuts through the hero's head and the enemy.
   D148, 168-169, 172-173, 184, 188-189, 209, 213, 261-262, 445-446, 452-456.
   P155, 162-163, 171-172. D173: y 487, x 0 to 1440. D168: y 309.
   P162: y 925, x 0 to 645, the "+69 XP" text cut by the left edge.
   P172: y 707, x 116 to 804. It lasts one to two seconds per kill.
   Guess: the XP floater is a full-width block with a border or a bar track,
   placed at the world point. [01](01-xp-line-d.jpg) [02](02-xp-line-p.jpg)

2. **The camera goes inside trees and bushes.** D and P.
   D205: the whole frame is olive canopy faces. Hero and four enemies are
   hidden. Only labels and the HUD show. D204-206, about one second in a
   fight. Also D151 (ocotillo), D160-161, D440 (juniper over the hero),
   P176 (juniper over the hero). Guess: the camera boom does not collide
   with plants and plants do not fade near the lens.
   [03](03-camera-in-tree.jpg)

3. **The death camera loses the body.** D.
   D233 shows the hero kneeling. By D235 only the hat brim is left at
   (700,880). D236-237 show a hand and a knife at (630,705). The banner
   "Gone to Boot Hill" then hangs over empty sand for two seconds.
   The second death is worse: D496-498 show an empty slope, no body.
   Guess: the camera keeps its aim point while the body drops under the
   hotbar. [04](04-death-cam.jpg)

4. **A gunman's bullet trail turns into a white wedge near the camera.**
   D and P. D195: a milky band 60 to 120 px wide runs from (465,895) to the
   hero's arm at (700,490). It covers the left end of the health bar.
   P171: a wedge from (400,930) to (804,1250). P179: the same, to the right
   edge. Once per shot that passes the lens. Guess: the trail's width is in
   world units with no clamp, and it has no bright core.
   [05](05-tracer-wedge.jpg)

5. **A glossy gold crescent hangs in the air.** D and P.
   D140 (790,580), D269 (855,530), D286 (800,590), D290 (886,480),
   D301 (820,575), D312 (718,616), P182 (650,1060). It is a smooth shaded
   banana shape. In D269 nothing is near it. It reads as a dropped banana.
   Guess: the blade or bite arc sprite outlives its swing and is not
   faceted like the rest. [06](06-gold-crescent.jpg)

6. **The hero leaves the frame, or fills it, when the camera meets a wall.**
   D and P. P095: no hero in frame at the well. P096: his back fills the
   lower half, under the controls. P165: the lens is inside his hat.
   D392: no hero, a cream wall fills the right half. D393: only his hat
   shows above the hotbar. D133-134: a tent wall fills the right half.
   D441-442, P177: his back fills a third of the frame, cut off.
   P140-141: the same inside a tent. Guess: collision snaps the boom to
   zero. The near fade is a coarse grey speckle (D101, D393).
   [07](07-hero-lost.jpg) [23](23-close-camera.jpg)

7. **Every talk opens with one frame of the hero's head in the lens.** D.
   D101 and D320: a dark speckled head and hat brim fill x 1000 to 1440,
   y 0 to 640, beside the sheriff. D114: the frame after the talk sits at
   the hero's hip. One frame each, every talk. Guess: the talk camera
   cuts before the hero is hidden. [14](14-talk-framing.jpg), right half.

8. **The gun view hides the hero and blocks the aim.** D362-370.
   The game is third person. With the gun drawn it shows two block fists.
   In the aim view, D364-368, the gun is a grey hexagon slab on an orange
   block from (650,520) to (800,900). It covers what you shoot at.
   The fists are orange. The hero's sleeves are cream. In D362 the left
   gun carries a blank cream box at (440-490,665-745). The muzzle flash is
   a few yellow pixels. The phone run had no gun, so P is unseen.
   [15](15-gun-view.jpg)

9. **A panel title wraps in the middle of a word.** D059-061.
   "SADDLEBA / GS" at (265-405,95-140). The title column is too narrow
   for the longest title at 1440 wide. [08](08-panel-title-wrap.jpg)

10. **The Talk tab of the panel is unfinished.** D068-070.
    One row, "Ada Larkin · to you", sits flush on the panel's left border
    at x 243 with no padding. The chip row (Howdy, News?, Where to?)
    bleeds past the inner frame at x 236. The rest is empty.
    [09](09-talk-panel.jpg)

11. **Name labels slide under the phone's button column.** P.
    P101: "ADA LARKIN / SHERIFF" at (560-804,615-680) is half hidden by
    the talk and pause buttons at (700-790,560-750). Also P024-027,
    P098-099, P105, P118-119. Guess: world labels are not kept out of the
    button column. [10](10-phone-label-bubble.jpg), left half.

12. **Speech bubbles wrap to one or two words a line, and run off screen.**
    P104: a bubble 100 px wide and 230 px tall at (341-440,475-705) holds
    eight lines. D032: a bubble at (1310-1440,235-310) is cut by the screen
    edge and the quest line is drawn across its top. D500, D514-518: a
    bubble butts the minimap and the tracker. Guess: bubble width is not
    scaled for the phone, and bubbles are not kept clear of the HUD.
    [10](10-phone-label-bubble.jpg), right half. [18](18-bubble-hud.jpg)

13. **Banners are drawn through other text.** D and P.
    D327-330: "LEVEL 2" lies on the "ADA LARKIN / SHERIFF" label at
    (650-760,235-265), under the quest timer. D404-406: "PRUITT HOMESTEAD"
    runs through a white speech bubble at (1000-1060,150-200), above a
    "?" and a name label. P010-013: "TAP TO TAKE THE REINS" is drawn on
    the water tower's red sign at (200-610,420-440) and cannot be read.
    P020: banner and tracker cross over each other for one frame.
    [11](11-banner-pile.jpg) [20](20-ride-in-banner.jpg)

14. **The dodge roll is a black lump.** D040 (620,660), P040 (430,1090),
    P151, P158. The hero becomes a near-black crumple with a flat coat
    flap sticking out like a board. From the front, D142, it reads.
    Guess: the coat's inner faces are dark and the skirt panels stay
    rigid in the tuck. [12](12-roll-lump.jpg)

15. **Fitch's talk is badly framed and blown out.** D339-347.
    A grey faceted block fills the top left quarter, (0-400,0-300).
    His face and shirt are near white with a hard orange cast. Indoors,
    D321-326, the sheriff's face is in deep shadow against a blown
    window, and the hero's white shoulder fills (0-130,330-600).
    Guess: the talk camera does not test for props, and has no fill
    light. [14](14-talk-framing.jpg), left half.

16. **The bounty board's posters are placeholders.** D391, D377-390.
    Six white squares, each with a black rectangle, at (145-545,380-610).
    No faces, no text. The same board sits behind the sheriff in every
    frame of the first talk, D102-113, at (1290-1440,250-350). The player
    is told to "Read the bounty board". [13](13-bounty-board.jpg)

17. **Phone panels cut their own text.** P065-066: the stat row under
    the Level box is sliced through the middle of its letters by the tab
    bar at y 1630. P057-058: the compass button at (690-780,370-460)
    sits on the last letters of the map's own title.
    [19](19-phone-panels.jpg)

## Ranked

1. **Remove the XP line.** Show "+45 XP" as a small number that floats up
   from the kill, or next to the XP bar. D173, P172. Broken 1.
2. **Give the camera real collision.** Fade plants and canvas that sit
   between lens and hero. Never let the boom go to zero: stop at a set
   distance and fade the hero instead, with a smooth fade and not the grey
   speckle. D205, P095, D392, D441. Broken 2, 6, 7.
3. **Redraw the hit effects in the game's own style.** The hit flash is a
   soft white airbrush disc about 110 px wide. It hides the body at the
   moment of contact (D168, D443, D450, [16](16-hit-flash.jpg)). Use a
   small faceted burst and a short flash on the body. Clamp the bullet
   trail's width and give it a core (D195). Tie the gold arc to the swing
   and facet it (D269). Make the muzzle flash a real shape (D364).
4. **Fix the death camera.** Hold the body in the centre above the hotbar,
   pull back, and keep it there under the banner. D235-237, D496-498.
5. **Make combat text readable on desktop.** Enemy labels are 8 px caps
   with a hairline bar (D443 "2 RUSTLER GUNMAN"). Damage numbers are about
   14 px. The target bar caption is 9 px. The "DODGE" call at D448 is
   lost. Raise all of these by half. The phone sizes are about right.
6. **Queue banners and keep them off other text.** One banner at a time.
   Hide name labels and bubbles under a banner. The first 40 seconds show
   five banners and seven "Discovered" toasts (D009-048). After the first
   quest, "LEVEL 2", "END OF THE LINE" and "A DOLLAR A DAY" come one after
   another for 15 seconds (D327-362). Broken 13.
7. **Decide on the gun view.** Either keep third person with an
   over-the-shoulder aim, as the fight target shows, or build a real
   first person gun: sights, the hero's cream sleeves, no slab over the
   aim point. D362-370. Broken 8.
8. **Finish the talk camera.** Start it after the hero is hidden. Test
   for props in front of the lens. Add a soft fill so faces read indoors
   and at Fitch's. Hang real posters on the board. D101, D341, D321,
   D391. Broken 7, 15, 16.
9. **Do not strand the HUD at rest on desktop.** At full health the bar
   and pips hide. The level badge at (530,795) and the coin count at
   (920,803) are left alone with a 370 px gap (D015-135, D243-252,
   D514-522, [17](17-hud-rest.jpg)). The targets always show the bar.
   Keep the bar, or hide all three together. Raise HUD text: health 9 px,
   tracker 9 px, toasts 8 px.
10. **Tidy the small things.** Fix the wrapped title and the Talk tab
    (Broken 9, 10). Keep phone labels and bubbles out of the button
    column (Broken 11, 12). Fix the roll's dark coat (Broken 14). Light
    the black slab on the title's water tower at (140-190,225-290),
    D001-008 and D506-513 ([24](24-title.jpg)). Thicken the loading bar:
    it is a 160 px hairline with a 7 px caption. D007 shows a bare scene
    for one frame between New Game and the bar. D506-507 show the pause
    panel still fading over the title. Change "take the reins" while the
    hero arrives on foot. Phone toasts sit at 45% height beside the hero's
    hat (P022-026): move them down or up. The phone talk box changes
    height between lines (P114 top at y 1443, P115 at y 1388).

## Holding up

Do not touch these.

- The title. Town from above, the wordmark, one gold button, "Saved where
  you stood" on return. D002-006, D508-513, P002-006.
- The phone talk screen. Lit face, town behind, name tab, large serif
  text, "tap to continue". P106-117. It matches the talk target.
  [21](21-holding-phone.jpg)
- The sheriff's first talk on desktop once it settles. D102-113.
- The quest cards: offer with objectives and rewards, and the complete
  card with Collect. D325-326, D347. [22](22-holding-shop-quest.jpg)
- The shop. Buy and sell pill, rarity colours, red price when too dear,
  level locks, stat deltas in green. D350-357.
- The panel shell and its tab bar, on both devices. Map, bags grid,
  rider paper doll, pause page with sliders. D057-067, D503-505, P057-069.
- The HUD layout. It is the layout in the paintings. On the phone the top
  HUD, tip box, target bar and tracker stack without overlap, and the
  tracker flashes gold on progress. P145, P162.
- Phone controls. Stick lower left, blade under the right thumb, star,
  dodge, jump and tonic around it, hero clear in the centre. The cooldown
  pie with its number reads well. P045-048.
- The tutorial tips ("Click to strike. C rolls you clear...") and the
  "Talk to Ada Larkin" prompt pill. D135-144, D100, P100, P143.
- Light and colour in motion. No pop-in was seen in either run. No jump
  in light or colour between frames. Long shadows hold on Main Street.
  D082-099, D303-313, D415-432.
- Run, sprint, jump, lunge and swing poses. D023-029, D036, D043-044,
  D050-052. The coyotes' run and leap. D137-138, D294.
- Save, quit and continue. The hero comes back where he stood. D503-519.

## Verdict

Not clean: 17 Broken entries, and Combat readability, Hit effects and
Camera score under 5 on both devices.
