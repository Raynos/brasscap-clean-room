# Brasscap Mesa V3 · Five cameras, two looks

**I’d ship A, faceted and rich.** At phone size the Queen’s silver brow leads straight to her open jaw. On the High Rim you can follow the bridge to the mission before you notice the scrub. Those broad planes give Brasscap a distinct silhouette and leave room in the frame budget for motion, dust and shadows. Borrow B’s eye light, knuckle shapes and worn steel for close shots.

Open any painting at full size. Desktop frames are 1440 × 900 and phone frames are 804 × 1748.

Left or first is A, right or second is B.

**Main Street**: [A](look-a-1-street.jpg), [B](look-b-1-street.jpg)

<img src="look-a-1-street.jpg" width="400" alt="Main Street, A">
<img src="look-b-1-street.jpg" width="400" alt="Main Street, B">

**Ada Larkin**: [A](look-a-2-ada.jpg), [B](look-b-2-ada.jpg)

<img src="look-a-2-ada.jpg" width="400" alt="Ada Larkin, A">
<img src="look-b-2-ada.jpg" width="400" alt="Ada Larkin, B">

**Silver Queen**: [A](look-a-3-queen.jpg), [B](look-b-3-queen.jpg)

<img src="look-a-3-queen.jpg" width="400" alt="Silver Queen, A">
<img src="look-b-3-queen.jpg" width="400" alt="Silver Queen, B">

**High Rim**: [A](look-a-4-rim.jpg), [B](look-b-4-rim.jpg)

<img src="look-a-4-rim.jpg" width="400" alt="High Rim, A">
<img src="look-b-4-rim.jpg" width="400" alt="High Rim, B">

**Twin revolvers**: [A](look-a-5-guns.jpg), [B](look-b-5-guns.jpg)

<img src="look-a-5-guns.jpg" width="400" alt="Twin revolvers, A">
<img src="look-b-5-guns.jpg" width="400" alt="Twin revolvers, B">

## What Three.js has to deliver

**Both** — Cut projecting beds and undercuts into the terrain bake so they cast shadows. Instance broken slabs at their feet and scatter sage in clusters along washes. Carry low-detail mesa meshes through the same distance fog as the near rock. Bake sky visibility and warm bounce for the fixed sun. Give moving feet and props contact shadows on phone. Drive the Queen’s jaw separately from the neck, sliding the plates over a deforming throat.

**A** — Split normals along designed planes and bevel only edges that catch the sun. Use vertex colour for broad shifts and fine grain for material separation. Give faces shaped lids, cheeks and lips, and rig fingers around the grips. Reserve sharp sky reflections for the silver, gunmetal and brass. Batch repeated porch pieces and keep distant foliage opaque.

**B** — Use smooth skinned meshes with extra loops at eyes, mouths and knuckles. Add facial blend shapes, grouped hair cards and cloth seams. Bake small fractures, timber grain and wear into normal and roughness maps. Budget the densest mesh for Ada, the hands or the Queen according to camera distance. Check hair overdraw and texture memory on phone first.

These are image-tool paint-overs. Validate both against the recorded phone baseline of 58–60 fps at 671k triangles and 184 draws. Neither look has been benchmarked.

## Prompt set

Use the shared prompt, one look and one numbered shot in that order. Image 1 is the linked game capture. For B append the continuity prompt and use the matching final A as image 2. The two A corrections used the previous painting as image 2.

**Shared** — Repaint the supplied Brasscap Mesa gameplay frame as a finished real-time 3D Western game, edge to edge. Image 1 locks camera, lens, scale, layout, silhouettes, poses and light direction. Hold the exact framing. Low gold sunset, copper sandstone, violet shade, warm ground bounce, clear contact shadows, thin airborne dust. All characters fictional, adults fully dressed in 1880s Western clothes. Remove every word, letter, number, logo and UI panel. No lettering even on signs, no watermark, border or illustration strokes.

**A** — FACETED, RICH. Art-directed low-poly 3D with bold, unmistakable flat-shaded planes. Sculpt with large clean facets, smaller bevels catching light, selective grain within planes. Carved facial anatomy, articulated fingers, angular cloth folds. Split hard rock beds into projecting shelves over recessed seams, with broken angular rubble below. Keep silhouettes strong, no smooth realism, no random triangle pattern.

**B** — SCULPTED. Rebuild surfaces as a premium PS5 Western, a subtly stylised, naturalistic real-time 3D render. Continuous curved anatomy, expressive unexaggerated faces, soft skin light, grouped hair strands, tailored cloth folds and seams, worn wood fibres and iron. Fractured sedimentary ledges, granular breaks and talus, distinct roughness, clean silhouettes. No visible polygon facets, waxiness, live-action likeness or photographic grain.

**B continuity** — Image 2 is a design and placement guide for continuity. Keep that cast, wardrobe, props and composition. Replace the faceted treatment completely with smooth, sculpted, materially rich 3D. Aim for the detail and believable lighting of a flagship console Western in gameplay.

### 1 · [Main Street](../../media/golden/main-street-d.jpg)

Wide 16:10 desktop, elevated view straight down Main Street. Preserve the three small full figures in the road exactly: dark-hatted sand-duster drifter back to us at 50% across, 65% down, red-coated adult ahead and ochre skirt behind left. Keep left cropped water tower, yellow storefront, red saloon, green and grey shops at right, glowing porches, right mine headframe, wires crossing, central well and distant wagons. Shingled roofs and weathered boardwalks. Huge stepped cliff and needle left, tiny isolated butte in the gap, flat mesa then close cliff right. Long shadows to lower left across ruts and hoofprints, sparse sage at edges. Keep signs blank.

### 2 · [Ada Larkin](../../look/critic/play3/P105.jpg)

Tall 804:1748 phone conversation shot. Sheriff Ada Larkin, same woman about forty, warm medium-brown complexion, long angular face, straight prominent nose, high cheeks, dark almond eyes and strong brows, black hair parted and tied low. Calm appraising gaze slightly screen-right, catchlights in the brim shadow, trace of a knowing smile. Keep full upturned sand felt hat with dark ribbon, deep blue triangular neckerchief, cream rolled sleeves, charcoal waistcoat, plain five-point gold star on screen right, gloves, brass buckle and holster. Her right hand gestures low near her belt, left hangs. Hat crown at 8%, eyes 21%, belt 69%, extend trousers to bottom where dialogue was. Red cliff, poles and cactus left, clapboard office and bounty board of five tiny silhouette portraits on wordless paper right. Absolutely no text or interface.

### 3 · [Silver Queen](../../media/combat/boss-silver-queen-p.jpg)

Tall 804:1748 phone, side-on across the moving train. Replace ONLY the white block placeholder with the Silver Queen, a train-sized limbless burrowing wyrm towering just beyond the car, head at upper fifth, belly to 68%. A heavy bent neck in a slight S leans down at the drifter, broad wedge skull, small violet eyes under silver brows, gaping hinged jaws with hooked ivory teeth, deep wine-red muscular mouth and pleated throat, overlapping pale ventral scutes compressing at the bend. Irregular knotted RAW NATIVE SILVER crust and bright torn silver ridges over dark hide catch cool sky glints. No blocks, robots, wings or limbs. Red canyon wall with pale ledges fills background, palisade left and watchtower right. Small adult drifter in side profile, black hat, red scarf, sand duster, rifle on back, braced on the moving freight car ROOF at lower center among strapped crates and barrels. Show car side near bottom, wheels, rails and timber trestle over a deep drop below. Dust and coat tails stream left.

**A repaint** — Image 2 is the approved creature and character design. Keep the head, raw silver, pose, scale, sun, canyon and rich faceted style exactly. Change the train from an open flatcar to a moving enclosed car, with the same adult on its timber ROOF. A few low strapped crates and a keg at roof edges. Show the closed car's dark red plank side, sliding door and iron ladder below his feet, wheels on rails and a hint of tall trestle braces beneath the rails. A lower strip of lateral speed blur, sparks and trailing cinders, clear focal plane on drifter and Queen.

**B addition** — Preserve Image 2's enclosed red boxcar with ladder, drifter standing ON its roof, barrel and crates at roof edges, motion-blurred wheels and sparks, with tall braced timber trestle visible beneath. Match Image 2's exact curved Queen silhouette and scale. Sculpt silver ore growing out of living, scarred scales with irregular nuggets and veins catching cold silver-white highlights, believable jaw muscles and folded throat.

### 4 · [High Rim](../../media/golden/high-rim-d.jpg)

Wide 16:10 desktop, High Rim. Match the wide downward view, horizon at upper fifth. Keep the small full drifter seen from behind in black hat, red scarf and tan long coat at 54% across, boots 72% down, on the foreground lip. Keep the agave and yellow-flowered barrel cactus lower right and long violet shadows. Preserve tall needle far left, isolated Mission Butte with tiny bell tower left of center and winding approach, narrow bridge across the cleft, distant depot town center-right, middle needle and right-hand spire cluster. Sunlit sheer canyon wall drops away to right. Dress the open plain with receding clumps of scrub, washes, broken rock, and several overlapping ranks of irregular eroded mesas fading into peach-lavender air under gold-edged clouds. Keep vast scale, no extra settlements.

### 5 · [Twin revolvers](../../look/critic/play3/D272.jpg)

Wide 16:10 desktop FIRST PERSON, keep exact street angle and weapon placement. Two anatomically correct adult bare brown hands with cream shirt cuffs enter from lower corners, each wrapping a separate matching old single-action six-shooter. Thumbs on inner sides, curled fingers firmly around walnut grips, index fingers at guards. Dark blued steel, fluted cylinders, brass guards and tiny brass front sights. Show backs of hammers, tops of barrels pointing away and inward, muzzles at x36% and 64%, y59%, both axes converge at ONE tiny white four-tick crosshair at exact image center, the only HUD allowed. Empty space between guns. Retain pedestrians, red-clad adult just left of center behind hitching rail, stacked barrels, two-storey red saloon with gold rail right, blue shop center, water tank left and distant mesas. All signboards entirely blank. No flashes.

**A repaint** — Image 2 is the almost finished art to correct. Keep that exact faceted styling, accurate hands, guns, buildings, lighting and scene. Move the tiny white reticle UP from the dirt to the exact geometric center of the entire frame (x 50%, y 50%), floating on the dark porch edge just RIGHT of the woman, at her ankle level like Image 1, between the hitching posts. Align the two barrels precisely to it. Only one reticle.

**B addition** — Keep Image 2's tiny single white reticle precisely centered on the porch edge. Preserve the hand positions. Sculpt realistic adult hands with visible knuckles, nails and tendons, anatomically correct grasp and relaxed wrists. Show convincing distinct metal parts with subtle holster wear.

The Queen uses the portrait companion to the [desktop fight](../../media/combat/boss-silver-queen-d.jpg). The enclosed boxcar makes the rooftop stance legible. A small crop centers the reticle in A5.
