# X sweep: how people make great real-time graphics now

Written 2026-12-22 for the V3 plan. It adds to `graphics-now.md` and does not repeat it. X search works after all.

Labels: **seen** means I looked at frames or stills. **read** means I read the code, notes or post. **claimed** means only
the author says so. I ran no demo, on any device. Nobody I found gave an iPhone frame time for a full outdoor scene.

## 1. The ten things most worth using
Best first. All are free. Anything we ship from outside still needs Jake's yes, by name (plan section 2, item 4).

| #  | Take                                        | Plan section     |
|----|---------------------------------------------|------------------|
| 1  | Measured horse gaits, as small tables       | 5.8, 5.10        |
| 2  | A head fitted from one painting             | 5.6, 5.4         |
| 3  | Steam that hangs, lights and casts shadow   | 5.10, 5.3        |
| 4  | Shopify's phone rules                       | 5.1, 5.11        |
| 5  | Baked light for moving bodies too           | 5.5              |
| 6  | Bounce and contact shade, ready in TSL      | 5.5, 5.10        |
| 7  | A shot director that loads before it cuts   | 5.4              |
| 8  | Ruts, prints and backlit dust               | 5.5, 5.8         |
| 9  | Light the arena before the effects          | 5.9, 5.10        |
| 10 | Motion checks that are numbers              | 5.7, 5.11        |

**1. animaJS, a horse that walks properly.** Max Liebscher, [post, 12-17](https://x.com/maxliebscher/status/2133410461118787588),
[code](https://github.com/maxliebscher/animaJS). Seen, code read.
- *Saw:* the best horse body and walk of the sweep. Clear shoulder, folding hocks, hooves that plant.
- *Made:* no clips. Small stride tables (`src/equine-strides.js`, `src/hoof-tracks.js`) fitted from treadmill data, a study
  of 100 horses, Muybridge's plates and film. Walk 1.59 m/s, trot 3.83 m/s, gallop stride 0.465 s. In the gallop the feet
  land at 0, 17, 30 and 50% of the stride: trailing hind, leading hind, trailing fore, leading fore.
- *Use:* fit the tables to our own mare. Try the cow gait on Old Thunder. Do not ship its animals: Jake said no outside
  models, and one optional horse began as an AI-made Tripo mesh.
- *Phone:* the tables cost almost nothing. Its near horse is about 40,000 triangles, too many for us. *Licence:* MIT.

**2. GNM Head, a head fitted from one picture.** Google, [post, 12-17](https://x.com/chrisoffner3d/status/2133642994612072650),
[code](https://github.com/google/GNM). Their video seen, notes read. Not run by me.
- *Saw:* it fits photos, comic drawings, a statue and a painted bearded man in profile. So our painted sheets are fair input.
- *Made:* learned from 3D scans. 17,821 vertices with eyeballs, teeth, gums and tongue, 253 shape and 383 expression
  controls. A second tool turns expressions into 68 standard face shapes.
- *Use:* one more entrant in the phase 1 head test, beside Humanoit and MakeHuman. It could replace moving a head by hand
  and give us lids, lips and tongue. A friend's filmed face could drive a scene. It has no hair and no skin paint.
- *Phone:* about 35,000 triangles by my estimate, over our 30,000 before hair. Cut it down first. *Licence:* Apache-2.0,
  commercial use allowed.

**3. The Golden Line, a steam train at sunset.** Prasenjit, [post, 11-29](https://x.com/prasenx/status/2127035541594296533),
[code](https://github.com/StarKnightt/golden-line). Seen, notes and code read.
- *Saw:* the best train and the best low sun of the sweep. Long steam lit from behind, far land fading into the sky's colour.
- *Made:* all code, WebGPU. Puffs are born in the world, so they hang behind the train. Their path is a formula of age, so a
  camera cut can rebuild 7.2 seconds of steam at once. The puffs are ray-marched into one picture at load and lit from six
  sides. Two small maps of the whole plume make it shade as one body and throw a shadow. All puffs are one draw.
- *Use:* our train's steam, the roof run, the count. The same puffs can be storm dust. Its sound rules are good too: four
  beats for each wheel turn, one rail clack per axle at each joint.
- *Phone:* unknown. The author says there is no mobile version. On a desktop RTX 4060 it takes 6.8 ms and peaks at 5.5
  million triangles. Take the steam only. *Licence:* MIT. Its own faults: steam too soft, crew like mannequins.

**4. Shopify's skate game, the only shipped phone reference with numbers.** Daniel Beauchamp,
[thread, 12-02](https://x.com/pushmatrix/status/2128134410180448618), [write-up](https://shopify.engineering/bfcm-skate-game).
Read; the shadow clip seen.
- *Made:* three.js on WebGPU, under 20 MB. The level is under 500,000 triangles, mostly one merged mesh. One shared shader
  with code-made patterns, hardly any pictures, and those few are KTX2. Each person is merged into one skinned mesh.
- *Shadows:* cascades were too dear on phones. They draw only the shadow tiles in view and keep them. Claimed 1 ms on mobile.
- *Use:* our sun never moves, so keep the still shadows and redraw only what moves. Merge people. Share shaders.
- *Phone:* no phone models, memory or crashes are given. *Licence:* no code released, so ideas only.

**5. Afterlight, the closest to a PS5 picture in a browser.** Thomas Ricouard,
[thread, 12-12](https://x.com/Dimillian/status/2131676819099361417). Clip, stills and the author's table seen.
- *Saw:* a ruined bath house. Hard sun through windows, warm bounce on tiles, deep but readable shade.
- *Made:* bounced light traced beforehand by their own tool and stored. **Stored light points** also light moving things.
  Then cached soft shadows, corner shade, light shafts, reflections. A three-hour Astra run, steered by a person.
- *Use:* this backs our baked light. Add the light points, so Ada and the mare stand in the same warm shade as the wall.
- *Phone:* the baked part is cheap, by design. The rest has no phone figure. *Licence:* no code found, so ideas only.

**6. three-advanced-techniques.** Marco Fugaro, [post, 11-27](https://x.com/marco_fugaro/status/2126324127304716422),
[code](https://github.com/marcofugaro/three-advanced-techniques). Notes read, not seen running.
- *Made:* TSL for the WebGPU renderer. Light and bounce worked out per vertex, soft dark contact under moving things, corner
  shade at half size, and soft crawling worms.
- *Use:* a start for our bake tool, contact shade under feet and hooves, self-shadow in the Queen's plates.
- *Phone:* no figures. The per-vertex parts should be cheap; test the screen effects before use. *Licence:* MIT.

**7. A shot director.** The Golden Line again (`src/camera/cameraman.js`, `shots.js`), plus Willie's
[blockout](https://github.com/shrimbly/blockout) (11-23), a camera-path editor for three.js. Train shots seen, code read.
- *Made:* it picks the next shot early, loads that place, and cuts only when ready. The best shot sits low by the track,
  behind a pole, and widens and shakes as the engine passes. Exposure opens in the tunnel and closes in the sun.
- *Use:* add "load, then cut" and the tunnel exposure to Driftwood's director. Plan the 15 scenes in blockout, in portrait.
- *Phone:* no cost, and it should hide loading hitches. *Licence:* both MIT.

**8. Sand that remembers.** thomasma_labs, [study 1, 11-01](https://x.com/thomasma_labs/status/2116949251066351642),
[study 2, 11-10](https://x.com/thomasma_labs/status/2120229958505074967). Both seen.
- *Saw:* near-photographic dunes. Ruts stay and cross. Dust is lit from behind and thins as it drifts. Fine ripples hold the
  ground together with no sand picture.
- *Use:* a small print map round the player for hooves, wheels and boots. Two scales of ripple on bare ground. Dust born
  only where a hoof lands.
- *Phone:* "one build for desktop and mobile" is claimed, with no numbers. Our version should press shading, not move sand.
  *Licence:* no code found, so ideas only.

**9. One boss, twice.** Mohamed Ashraf, 12-11, [first version](https://x.com/MohammedAshraf/status/2131464609550958687) and
[remake](https://x.com/MohammedAshraf/status/2131510340601233874). Both seen.
- *Saw:* the same boss both times. In the first it stands in a black void and white effects hide it. The remake is far
  better, mostly from torches, banners and arches, a lit edge on the boss, and cracks that warn on the ground.
- *Also:* [Zephyria](https://x.com/cortiz2894/status/2110519353049280930) (10-14, stills seen, engine not checked) has a
  plated serpent rising from cloud. Overlapping plates with dark gaps, paler coils behind and a tiny ship make it huge. Its beam still hides it.
- *Use:* a rule for all seven bosses. Light the place, then the outline, then the warning. Effects never cover the foe. For
  the Queen, show far coils paler than near ones.
- *Phone:* free. *Licence:* ideas only.

**10. Motion checks that are numbers.** Lucca Cerf, [post, 11-15](https://x.com/luccacerf/status/2121757576190988341),
[code](https://github.com/luccacerfz/character-factory-skills). Seen, notes read.
- *Saw:* six toy-like characters. Motion is solid and weighty; the world is plain.
- *Made:* a planted foot may slide 0.1 cm a frame at most. Loops close within 2 mm. Nothing goes under the floor. The pose
  must read at 64 pixels. A blow is wind-up, contact, a three-frame stop, then settle.
- *Use:* add these to the plan's 15 cm strike check, and to the pack importer.
- *Phone:* free, it runs at build time. *Licence:* MIT. It targets Unity, so take the checks, not the export.

## 2. What the best share, and what gives the weak away
**The best have:**
- One low sun that also colours the haze, the sky and the shade.
- A camera at a person's height, with something dark and close in front.
- Distance you can count: near, middle, far, each paler.
- Contact. Ruts, dust, shadow under feet, steam that shades the ground.
- One look on everything. A [24-hour ink game](https://x.com/xikhar/status/2117776295534997818) (11-04, seen) has simple
  models, and one strong ink wash hides it.
- Few pictures and few shaders.

**The weak show it here:**
- Flat bare ground, with objects sitting on it and no contact.
- One shape repeated. The [r187 canyon](https://x.com/sara_kumodeck/status/2117062532439671028) (11-02, seen) is the closest
  red rock on X. Its ribs are real and its shade glows. But every pillar is alike, the ground is flat, and no rubble lies
  at the foot of the walls.
- Shade crushed to black, or effects that turn the subject white.
- A tiny rider who floats. The [Kimi cowboy](https://x.com/chetaslua/status/2077829183989072281) (07-16, seen) has this, an even
  orange light and rain like white bars. It is an autumn forest, not a red-rock western.
- Mannequin people in a fine world. This is the most common fault, even in the best work.
- Clips drawn offline and shown as real time. The [1 km2 forest](https://x.com/sino1782013/status/2117942027056975904) (11-04)
  says so openly: 16 to 21 fps on a laptop RTX 5060. The free part is a 96 m sample.

## 3. How the best AI-built games got their look
1. **Fix the look in pictures first.** One painting per place, or one short made-up film, before any 3D.
2. **Play it in grey.** The ink game was test-played as blocks first. Our phase 0 does this.
3. **Aim at a fake screenshot of our own game, not a poster.** [dream-loop](https://github.com/achimala/dream-loop) (MIT)
   starts from today's real frame and paints it better. A fresh judge compares the two. One user reports 3.8 to 7.6 in
   ten rounds ([11-19](https://x.com/MengTo/status/2123355714693521766), claimed).
4. **Fix the camera early.** [Teddy's guide](https://x.com/teddyaisi/status/2132481408660623437) (12-14, read) says the biggest
   gains came from where the camera stood. Stand where a person would stand. Its pictures are offline renders.
5. **Light in passes.** Still shadows once, a small sharp shadow that follows the hero, then haze, then effects.
6. **Judge moving play.** [wood's guide](https://x.com/woodxbt/status/2132507125611893195) (12-14, read) records play and lays
   out nine frames. In each, can you find the hero, the next place, and a reason to go?
7. **Stop early.** [Age of Dragon](https://x.com/M__Houser/status/2120253236309569696) (11-10) ran 25 rounds and 19,347
   screenshots. I saw its round pictures. Rounds 1 to 3 changed everything. Rounds 3 to 15 changed almost nothing, and the
   warm sunset of its first painting never came back.
8. **When it stalls, change the approach, not the numbers.** dream-loop's rule: the same gap named twice means rebuild.
9. **A person still decides.** [Kart Royale](https://x.com/Ryancampbell/status/2082885367720742915) (07-30, read) used 127 agents
   and 11 rounds, and a blind judge gave 62 of 100. Its author says the gap left is hand-made art.

## 4. What contradicts the plan or graphics-now.md
**In `V3-MASTER-PLAN.md`:**
- **Section 3** says X search was closed. It is not. "No outstanding western in the browser" still holds, after five
  western, cowboy and canyon searches. A Grand Canyon jet game appeared on 12-21; I saw only its title card.
- **Section 5.1, KTX2.** "Not until a phone proves them" can never be met now that there is no real iPhone. Shopify ships
  KTX2 to phones. I suggest allowing it for faces and signs only, with a fallback. Its iPhone memory is still unproved.
- **Section 5.1, triangles.** 1,039,000 on Main Street has no phone proof. Shopify's whole level is under 500,000, though
  that counts the level and not every draw. Our one real phone reading was 671,000. With no iPhone, I would make about
  700,000 the default and 1,039,000 the high setting. That is a real cut: Main Street draws 1,020,000 today.
- **Section 5.1, shadows.** Halving the maps saves memory but blurs them. Keeping the still shadows may be the better saving.
- **Section 5.5, light.** The bake covers the mesh only. Moving bodies need stored light points or they will look pasted in.
- **Section 5.6, step 2.** Moving a MakeHuman head by hand is no longer the only free way. Test GNM beside it.
- **Section 5.8.** "Four true gaits" need not be made from nothing. The numbers exist, free.
- **Section 8** stands. [Meta Alchemist](https://x.com/meta_alchemist/status/2115075349729911265) (10-27) chases a 9.5 score;
  Age of Dragon shows what that buys. Add one rule: compare with the *first* target every round, because the look drifts.
- **Section 11** stands. three.js r187 now has built-in virtual geometry, but the canyon demo needs 16 to 21 seconds of
  preparation at load, on a desktop.

**In `graphics-now.md`:**
- **Section 4, "A train at speed: no good new source".** The Golden Line is one.
- **Section 4, "Meshlets".** It knew only a WebGL route. r187 has a WebGPU one. The advice to skip it is unchanged.
- **Section 4, "Giant creatures".** Zephyria is a closer picture of the Queen than the centipede. Its code is not public
  that I found; a [devlog](https://www.youtube.com/watch?v=NsZRfjOK_-Y) exists, not opened.
- **Section 9, "X search unavailable".** Out of date.
- **Section 5, licence warning on video to motion.** Still right. Motion2MixamoRig says Apache-2.0 but leans on GVHMR and
  SMPL-X, which have their own limits.

**Unresolved:** one July 2025 post (snippet only) reports about 2.5 GB of WebGPU use on an iPhone 16 Pro Max. graphics-now
has an iPhone 13 killed at 300 MB. Plan for the low number.

## 5. Searches, and what I could not open
**49 searches on X**, all in extended mode, plus one on the open web (Shopify's game):
- *Showpieces:* three.js WebGPU TSL; r188 features; Astra walkable scenes; Opus 5.6 demos; Opus 5.6 critic loops; best games
  of December; look like Unreal; why AI games look like slop.
- *Land and light:* canyon and red rock; mesa and strata at golden hour; Monument Valley and Grand Canyon; canyon jet game,
  twice; dust and god rays; sandstorm; baked bounce; virtual shadow maps.
- *Western:* cowboy and horse open world; Red Dead style; saloon and duel; western town and cowboy in Blender.
- *People:* skin and eyes; hair; talking faces; GNM; GNM from a photo; AI character lessons.
- *Motion and fights:* horse gaits; animaJS; motion from video; its licences; foot planting; hit stop and parry; boss fights.
- *Giants and trains:* serpent and dragon; kaiju and worms; steam train; endless train ride.
- *Scenes and voices:* cutscenes with lip sync; films made in three.js; AI voices and talking faces.
- *Making and phones:* Blender agents; asset packs; iPhone 60 fps; Safari memory; iOS 27 crashes; Shopify in depth; agents
  testing on real phones; Treeline Downhill.

**Your eight leads:** all opened. Best use: Teddy's guide. The cloth (Apache-2.0) is already in graphics-now. Aeloria
([10-09](https://x.com/0xRhinoX/status/2108588869255827570)) and Dust & Lead, a 2D western
([09-30](https://x.com/inkstaid/status/2105380449875005813)), were read only and do not help the look.

**Smaller finds:** [Treeline Downhill](https://x.com/rcrdrr/status/2134029926428729568) (12-18, seen) is handsome, claims phone
support and uses real French height data. Free US height data could shape our far mesas the same way (my idea, untested).
[PhoneDock](https://github.com/sushilk1991/phonedock) (Apache-2.0, post read) lets an agent drive the iPhone simulator.

**Not opened or not proved:** The New Stack's article (refused); video devlogs; the canyon jet game beyond its page; several
posts seen only as search snippets (an r187 forest, OpenAI's build list, lip-sync lists).
**Not found:** a sandstorm breakdown, a talking face inside a browser game, parry and stagger numbers, iPhone memory for
any scene like ours.
