# Blind critic, round 3

A fresh eye on 21 frames from the running game, each read at full size beside
its target painting in `docs/look/target/`. I read only the images: no earlier
critic rounds, no look notes, no plan, no source, no commit messages.

The frames in this folder are copies of `.shots/critic-r3/golden/` with the
`-d` suffix dropped. `play-p.jpg` is the re-shot phone frame (the first one was
replaced while I worked; the scores and notes below are for the re-shot one).

Positions are x,y in the 1440x900 frame (`play-p` is 804x1748). Colours are
mean colours of a crop, measured with `magick ... -scale 1x1`. "sd" is the
standard deviation of grey level in a crop, on a 0-255 scale: a rough measure
of how much light and dark a surface holds.

Three lenses were re-framed after their targets were painted (high-rim,
pump-house, mother-lode). Those are judged on light, material and mood only.
`play` and `play-p` have no target and are judged against the main-street and
saloon paintings.

## Scores

10 = could not tell which is the painting. 5 = clearly a game, pleasant, well
short. 3 = looks unfinished or has a visible fault.

| Frame                  | Score | Why                                       |
|------------------------|-------|-------------------------------------------|
| camp                   | 5     | flat ground, no lit lamps, stray triangles|
| canyon                 | 5     | wall is magenta noise, one stretched rock |
| depot                  | 6.5   | good shadows and sign; blotchy mesa       |
| high-rim               | 5     | smeared plain, ruler-straight rim edge    |
| hollow                 | 6     | lanterns work; one orange-brown, no violet|
| lazy-k                 | 5     | ghost ledge on cliff, flat yard, grey rail|
| long-drop              | 6     | bridge and ruts read; stubble carpet      |
| main-street            | 6.5   | street and shadows close; mesa and sky not|
| mission                | 6     | strong layout; hovering well, yellow stone|
| mission-from-boot-hill | 4.5   | pale see-through patch on the butte       |
| mother-lode            | 5.5   | glowing floor good; crystals plain blue   |
| needles                | 6.5   | closest vista; cliffs blotchy, not faceted|
| perdition              | 6     | sun and scaffold good; boards go blue     |
| pump-house             | 4     | streaked wall, dark triangles, smeared lip|
| saloon                 | 7     | nearest to its painting; ground still bare|
| storm                  | 5     | haze erases the needle's form and the sky |
| town-from-above        | 6.5   | roofs and lamps good; scrub and sky thin  |
| west-portal            | 5     | harlequin wall, willow where dunes belong |
| widows-needle          | 5.5   | needle one dark flat; strata are a print  |
| play                   | 6.5   | reads well; bare street, blotchy mesa     |
| play-p                 | 6     | sound; half the screen is bare ground     |

Mean: **5.7** (119 / 21).

Two frames are under 5: pump-house (4) and mission-from-boot-hill (4.5).

## Broken

These look like bugs, not taste. Fix by position.

1. **pump-house, 400,255 and 472,265.** Two near-black triangles, about 40 px
   wide, sit on the cave wall left of the wheel. They read as holes or stray
   facets.
2. **pump-house, 60-560 x 300-500.** The cave wall left of the wheel is covered
   in thin diagonal streaks, like rain. Texture stretched along a steep face.
3. **pump-house, 0-370 x 690-900.** A blurred mound fills the bottom-left
   corner with streaks running along it, and below it a flat magenta wedge
   (0-220 x 810-900) with no texture at all. The lens looks to be standing
   inside or against a ground lip.
4. **mission-from-boot-hill, 470-560 x 300-620.** A pale pink-white glassy
   patch on the butte's left face, with ragged shard edges, centred near
   510,430. Two more pale slabs at 600,330 and 660,420. It reads as a
   see-through sheet laid over the rock, or two surfaces fighting.
5. **lazy-k, 0-560 x 130-310.** A faint pale sheet lies over the left cliff
   face. Grass tufts stand on it at 247,293 and 43,310 as if on an invisible
   ledge, and a translucent fan shape shows at 373,173.
6. **lazy-k, 440,310.** A tan crate sits in the cliff face, well above the
   ground, with nothing under it.
7. **lazy-k, 1284,496.** The black board by the race stall shows its lettering
   mirrored (it reads back to front).
8. **camp, 232,452 / 292,452 / 345,450.** Three identical dark triangles in a
   row on the rail embankment, each about 50 px wide. They look like facets
   that took the wrong material.
9. **canyon, 1050-1400 x 675-900.** The big rock at bottom right is covered in
   diagonal streaks: the same stretched texture as the pump-house wall.
10. **mission, 720,620.** The well ring reads as hovering. A saturated red
    cracked patch shows under its front edge at 700-775 x 715-750, where the
    ground should meet the stone. A second patch of the same raw red lies under
    the terrace wall at 60-250 x 575-640; nothing else in the frame has that
    colour.
11. **west-portal, 470,222.** A pale tan triangle is stuck on the dark cliff
    wall, lit as if it faced the sun while everything round it is in shade.
12. **west-portal, 1237,695.** A pale lilac stub stands among the brown trunks
    of the foreground tree.
13. **high-rim, 150,290 to 1440,790.** The rim's edge is one ruler-straight
    line across the whole frame. At 1150,660 a flat pale triangle of ground
    hangs out over the canyon wall past that line.
14. **mother-lode, 1265,135.** A blue shard about 80 px tall stands in the air
    in front of the dark wall at upper right, joined to nothing I can see.
15. **long-drop, 1350,280 and depot, 1319,440.** A near-black green column
    (#452F33), with no arms and leaning about 15 degrees, where a saguaro should
    be. In depot it stands straight behind a lamp post, so the lantern at
    1297,432 seems to hang from a cactus.
16. **town-from-above, 840-1440 x 60-170, and high-rim, 0-1440 x 100-300.** The
    far plain is drawn as dark horizontal smear bands with stepped edges. It
    reads as a stretched texture seen edge-on, not as cloud shadow.

No frame has blown white or pure black areas (under 0.04% of pixels in every
frame). No figure stands inside an object. In storm the drifter looks to float
at 730,660, but the painting places him the same way, so I did not count it.

## Ranked

The Broken list comes first: it is what holds two frames under 5. After that,
the ten changes that would raise the mean most, most valuable first.

1. **Give mesa and cliff faces light and shade by facet, not a blotchy print.**
   Shows in main-street, play, play-p, depot, saloon, lazy-k, long-drop,
   needles, perdition, mission-from-boot-hill, widows-needle. The game's rock
   is one hot orange with paler islands scattered over it, like peeling paint,
   and wavy printed strata. The paintings break the rock into blocks, each with
   a lit face and a shade face, and two or three crisp pale bands. Measured:
   main-street mesa is #DD512F in the game against #A8503F in the target, and
   saturation 0.71 against 0.48. Lazy-k cliff sd is 18 against 33; perdition 15
   against 26. The target's lazy-k cliff runs from #F38C39 on lit facets to
   #CC4118 in shade. The game has no such split.

2. **Put ruts, prints, stones and long shadows on open ground.** Shows in every
   outdoor frame; worst in lazy-k, camp, long-drop, play, play-p, high-rim. The
   ground is one flat orange with a fine speckle. Ground sd, game against
   target: lazy-k 5 against 18, camp 10 against 26, main-street 10 against 19,
   saloon 12 against 21. The paintings' ground is also darker, because long
   shadows cover about four tenths of it: depot #E98F6B against #9D5A55,
   long-drop #D66D47 against #9A473B, camp #D26E55 against #A85A43, high-rim
   foreground #D37C63 against #95513A. In play-p the lower half of the screen
   (y 900-1748) is bare ground with a few dark smudges near 400,1640.

3. **Rebuild the canyon and cave wall material.** Shows in camp, canyon,
   west-portal, widows-needle. The wall is crimson-magenta with vertical smears
   (camp), triangle noise (canyon, 0-800 x 0-380) or big alternating light and
   dark triangles like a harlequin pattern (west-portal, 0-700 x 230-520). The
   paintings stack horizontal ledges with lit tops and violet undersides.
   West-portal wall is #551135 with sd 7 in the game against #632731 with sd 19
   in the target: too dark, too magenta, too flat. The Widow's Needle itself is
   #A2273B on its left edge where the target has a sunlit #E65529, so the
   needle does not stand out from the wall behind it.

4. **Paint real clouds and a horizon glow.** Shows in depot, main-street,
   saloon, mission, mission-from-boot-hill, needles, play, play-p. The game's
   clouds are flat torn shards in a single colour, most of them slanted the
   same way. The paintings have layered cloud with a lit top (#D98783 in depot)
   and a violet underside (#AC739E), packed more thickly toward a warm horizon.
   The sky's base colour already matches (main-street #C3788C against #C37E8B),
   so this is cloud shape and count, not sky colour. In camp the gap between
   the walls at 880,170 is plain violet (#956CA9); the target closes it with a
   far sunlit wall (#7F4B61).

5. **Split the mines into warm and violet.** Shows in pump-house, mother-lode,
   hollow. Each is close to one hue. Pump-house foreground is #A16438 where the
   target has a violet rock shelf, #73385F, in front of a warm lamp pool.
   Mother-lode's floor is #463467 throughout; the target puts lamp-lit warm
   dirt (#9F583B) in the foreground against the blue. Hollow's backdrop is a
   dark brown smear (#651E2A) where the target shows dusk sky and lit rock
   (#A8646B). Mother-lode's crystals are a flat saturated blue (#466DE8) with
   almost no facet steps; the target's are paler (#6979B9) with white-hot
   edges and dark cores.

6. **Let lanterns throw pools of light.** Shows in camp, depot, long-drop,
   west-portal, pump-house, lazy-k. Lantern glass glows but the ground and
   walls beside it barely change. In the paintings each lantern lays a warm
   pool 80-120 px wide. Camp is the clearest case: the target has lit lanterns
   on the palisade at 605,345, 985,470 and 1000,395 and the game has none
   there. Hollow already does this well and can serve as the model.

7. **Fix what grows where.** West-portal has a large drooping green tree at
   1040-1440 x 400-800 where the target has bare dead trees, red boulders and a
   rippled sand dune. Widows-needle has green drooping trees where the target
   has gold cottonwoods (#C66117). Long-drop is carpeted with about two hundred
   identical pale tufts; the target has about a dozen sage clumps, a few rocks
   and three trees. Town-from-above has roughly a quarter of the target's
   scrub. Lazy-k lacks the tree by the barn (765,420) and the tall saguaro at
   1130,450 that anchor the painting.

8. **Give timber and masonry a material.** Timber is one flat colour and goes
   magenta in shade: canyon post #58213A against #412123, camp palisade #652D40
   against #6C3528, lazy-k fence #90524D (grey-violet) against #82493C. The
   paintings show plank lines, dark end grain and iron bands. The camp
   signboard at 745,790 is a blank slab. Mission stone is yellow-tan (#DD8040,
   tower #CA6E3A) where the target is orange-red with cracks (#CE5828, tower
   #B64E32). Perdition's white boards turn blue-lilac in shade (fallen sign
   #79679A against #8C6976; right-hand boards #9C7E85 against #AD7362), and the
   jail is plain grey-pink block (#9B5554 against adobe #B35B43).

9. **Layer the far plain and horizon.** Shows in high-rim, town-from-above,
   needles, mission. Beyond the near mesas the world is a flat wash with smear
   bands and one row of same-tone silhouettes. The paintings step the distance
   back in three or four haze layers, each paler, with dust and scrub.
   Town-from-above plain is #9D3E32 against #B56A5E: too dark and too red for
   distance. Town-from-above shows almost no sky; the target gives the top
   110 px to a sunset.

10. **Let the storm keep its shapes.** In storm the needle is #CC8460 against
    a sky of #D7986F: a few grey levels apart, so the needle is a ghost. The
    target holds #D46E4B against #ECA277, and the needle's facets, pale bands
    and the clouds all still read through the dust. Thin the haze over the
    needle and add cloud forms. The game's wagon cover and tents are a cold
    blue-white; the target's are cream.

## Holding up

- **Composition.** Every lens that was not re-framed lands its painting's
  layout almost object for object. Do not move cameras.
- **The street in shadow and light.** Long building and pole shadows in
  main-street, depot and saloon fall the right way with the right length, and
  the lit street colour matches (main-street #DD8857 against #D58057).
- **Sky base colour.** Violet above, pink toward the horizon; within a few
  points of the targets in main-street, saloon and mission.
- **Town buildings.** Saloon red (#D3352D against #CF3B22), roof tone (#6B353A
  against #69413A), glowing windows, signs and lettering. Saloon is the best
  frame in the set.
- **Hollow's lantern strings.** The count, the red and amber mix and the glow
  match the painting.
- **The river in canyon.** Teal with white streaks, close to the target.
- **Mother-lode's glowing floor seams.** They carry the room.
- **The drifter.** Readable silhouette and coat colour in every frame.
- **Rails in west-portal.** Bright steel on dark ties, clean curve.
- **The HUD in play and play-p.** Legible, in palette, out of the way. One
  nit: in play-p the "Discovered" banner at 30-430 x 815-850 covers the
  drifter's hat.

## Clean?

No. This round is not clean: there are 16 Broken entries and two frames under 5
(pump-house 4, mission-from-boot-hill 4.5).
