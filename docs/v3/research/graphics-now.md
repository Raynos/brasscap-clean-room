# Graphics now: what others do, and what V3 should take

Written 2026-12-22 for the V3 master plan. It adds to our older research and does not repeat it.

Labels: **read** means the code, slides, log or article was read; **seen** means a still picture was looked at;
**claim** means only the author says so; **summary** means only a search result was seen. We ran no demo, on any
device. No source gave a frame time for a full outdoor three.js scene on an iPhone 17 Pro.

## 1. The short answer
The best new red-rock scenes do not win with a newer renderer. They win because the beds, ledges, scree and far ridges
are real shapes, because bounced light is worked out once and stored, and because the air has a place and a shadow in
it. Our sun never moves, so nearly all of that can be done in `tools/bake` and cost the phone little.

The new danger is memory. A developer's iPhone crash logs show the browser's GPU process being killed at about 300 MB,
far below the 2 GB tab limit we plan around.

## 2. Ranking: visible gain against phone cost and risk
Our judgement, from 0 (none) to 5 (high). Cost is phone frame time and memory.

| #  | Change                                   | Gain | Cost | Risk |
|----|------------------------------------------|------|------|------|
| 1  | Rock rebuilt from one bed table, baked   | 5    | 2    | 3    |
| 2  | Bounced light baked per vertex           | 5    | 1    | 2    |
| 3  | Far land: ridge planes and a real plain  | 5    | 2    | 2    |
| 4  | One placed atmosphere with shadow in it  | 4    | 3    | 3    |
| 5  | Silver Queen: new body, spine, contact   | 5    | 3    | 4    |
| 6  | GPU memory and shader count budget       | 0    | 0    | 1    |
| 7  | Heightfield sun shadow for far land      | 3    | 1    | 2    |
| 8  | Needles as hoodoos with shared beds      | 4    | 2    | 2    |
| 9  | Dust as many small lit plumes            | 4    | 3    | 3    |
| 10 | Critic judged against real photographs   | 4    | 0    | 1    |
| 11 | Shared skeleton and better motion clips  | 4    | 2    | 3    |
| 12 | Move to three.js r188 as its own step    | 2    | 1    | 3    |
| 13 | Skin, eye and hair shaders for close-ups | 3    | 3    | 3    |
| 14 | Virtual geometry (meshlets)              | 2    | 4    | 5    |
| 15 | Live global illumination, or splats      | 1    | 5    | 5    |

Row 6 has no visible gain, but do it first: it decides whether the rest can ship.

## 3. Best new scenes, October to December 2026, newest first
- **The Spark**, 12-22. [Article](https://tympanus.net/codrops/2026/12/22/the-spark/). Read. About 30 particle
  systems. Shared pools cut phone compute shaders from 115 to 83.
- **Sky Whale**, 12-16, MIT. [Code](https://github.com/StarKnightt/sky-whale). Notes read. A 40 m whale over a small
  town at golden hour. Size comes from people who look up, a huge soft shadow, and vapour pushed aside. 4.6 to 13.3
  ms; built on an RTX 4060. No real phone has run it, the author says.
- **Virtual mesh worlds**, 12-05, Apache-2.0. [Code](https://github.com/ericflo/webgpu-virtual-mesh). Notes partly
  read. Includes a golden-hour red-rock gorge with statue scans. Claims 107M triangles in one world, 36 to 56 MB of
  GPU memory and about 1.3 ms a frame. It has a touch layout; we found no phone figure.
- **Directed Desert**, 12-02, MIT. [Code](https://github.com/directed-games/directed-desert). Notes read, seen. A dune
  sea close to a photograph: haze, long shadows, streamers of sand. 2.9 ms (low, 1.5 MP) to 15.6 ms (super) on an M1
  Max. No phone figure.
- **Erosion**, by mrdoob, posted 12-02, MIT. [Live](https://mrdoob.github.io/codevember-2026/19/),
  [code](https://github.com/mrdoob/codevember-2026/tree/HEAD/19). Source read, seen. **The best sandstone we found.**
  Smooth glowing fins, slanting beds, sharp edges, and bounced orange light in the shade. 13 to 14.5 ms at 1280x800 on
  an M1; 37 ms at double pixel ratio. It has touch controls but no phone figure.
- **Evensong**, 11-10. [Post](https://x.com/kevin_t_ngo/status/2120238844754923874). Seen. The boss has one clear
  shape: a pale figure before a bright fan of organ pipes. How it was made is not published, as far as we found.

One older scene belongs here because it is so close to ours: **Sedona Sunset**, 08-22, MIT,
[code](https://github.com/StarKnightt/sedona-sunset). Source partly read, seen. Walls step back in cliffs and ledges,
with scree at the foot and a pebbled wash. About 60 fps at 1440p on an RTX 4060; 3.97M triangles in 55 to 70 draws.
Its notes admit flat pale slabs and weak vertical joints, and the still agrees. We found no outstanding browser
*western game*, so that space looks open.

## 4. Techniques
### Canyon rock and beds as real geometry
Two sources solve our "flagstone" fault in different ways. Use both.

**Sedona Sunset: a table of named layers**
([rock.js](https://github.com/StarKnightt/sedona-sunset/blob/HEAD/src/rock.js)).
- The wall is a curtain: its sideways offset depends on distance along the wall and on *height*. Cliffs, ledges and
  undercuts are then ordinary values. A height map cannot hold a sheer face or an undercut.
- One table lists 13 layers. Each has a kind (cliff, bench, ledge, slope, cap), a slope, how far it stands proud, and
  a colour. **Colour and relief come from the same row**, so bands do not look painted on. Every wall and far butte
  reads the same table.
- Soft layers rest at about 33 degrees. Normals split at cracks. A separate scree apron joins wall to ground.

**mrdoob's Erosion: how sandstone wears.**
- Beds come in sets 1 to 3 m thick, with fine lines sloping up to 20 degrees inside each set, cut off by the next. One
  parallel stack looked "ruled like paper".
- The bed pattern is a 4096x1 strip texture with mipmaps, so distance shows the average colour instead of shimmer. It
  is read again at larger scales.
- Water wears the softest beds about a third faster and the hardest a quarter slower. A tenfold difference looked like
  taffy. Most ribs are faint; one in seven cuts deep.
- Mesh points snap to the sharp edges, so the outline stays crisp.

**For us:** write one bed table, build walls as curtains in `tools/bake`, wear them by hardness, then add scree. Do
not try relief in `mat.ts` again; it failed eight rounds.

Also useful: [GeoloJS](https://github.com/maxliebscher/GeoloJS) (12-17, MIT, seen) grows hoodoo groups whose towers
share the same beds, with three detail levels and simple colliders. It suits the Needles, but its caps look a little
like stacked plates.

### Far land and horizon
- **Separate planes** ([farridge.js](https://github.com/StarKnightt/sedona-sunset/blob/HEAD/src/farridge.js), read):
  ridges at 2.3, 3.15, 4.25 and 5.45 km, each a clear step paler. Far rims are seen *through gaps* in near ones, not
  stacked above them. Stacking gives "a cardboard-cutout staircase", which is our high-rim fault. Removing them all
  saved only 0.02 ms on the author's desktop card.
- **The plain:** Directed Desert uses rings of terrain mesh from centimetres to kilometres, and a real escarpment 11
  km out.
- **Far sun shadow:** it works the shadow out from the height map's horizon, so it looks the same at every distance
  with no shadow map. Our sun is fixed, so we can bake it.
- **Far plants:** a 16 km island demo found cut-out cards slow on Apple GPUs; opaque cards cut to the plant's outline
  fixed it ([code](https://github.com/vvanghelue/webgpu-landscape-rendering), 10-17, no licence, so take the idea
  only).

### Dust, haze, god rays and storms
- Directed Desert draws sand as small volumes on dune edges plus low streamers that come in gusts. It reports about
  0.25 ms for 2,900 plumes on a Mac. Our storm is one muddy colour; the same idea could give it lit edges, dark cores
  and gaps.
- three.js r188 lets volumes take a single shadow sample, which may make shadowed haze cheaper (not measured).

### Sunset light, coloured bounce and baked light
- **Erosion's method** (read): trace light at 187,000 mesh points, bounce it six times, store it per vertex, read it
  in the vertex shader. No lightmap. Fine bumps must also turn the baked light, or shade looks "like smooth clay".
- Its rock colour has green at 0.7 of red and blue at 0.5 of red. Repeated bounces make the shade glow, not saturated
  paint. Our picture is orange everywhere, so calm the paint and let the bounce do it.
- three.js has a [LightMapper](https://threejs.org/docs/pages/LightMapper.html). One author says it re-bakes a level
  in about 0.8 s "even on a phone" ([post, 10-31](https://x.com/oddjolt/status/2116616806995833109), claim). Good for
  mines.
- Live lighting ([RADIANT](https://github.com/wrong-nebula/radiant),
  [QuasiRay](https://github.com/jordan-gibbs/QuasiRay)) is still desktop experiments. Skip it.

### Anti-aliasing and upscaling
three.js has temporal anti-aliasing and upscaling nodes, but we found **no iPhone timing for either**. Test on the
phone with wires, cactus spines and the train, where ghosting is most likely to show.

### Crystals and silver
- Real see-through material is a trap: one such object makes three.js draw every solid object again
  ([forum, 12-17](https://discourse.threejs.org/t/bang-paws-a-5-v-5-animal-shooter-in-three-js-and-what-made-it-smooth-on-phones/99320),
  read).
- Our advice, not a source: opaque crystals with flat facets, a baked reflection of the sunset, a few inner planes
  faked in the shader, and a real lamp nearby. Silver needs a reflection with strong lights and darks.

### A train at speed
No good new source. Our untested advice: near dust and sleepers rushing past, blurred wheels, and a dust wake.

### Giant creatures (the Silver Queen)
- **Spine:** a [giant centipede](https://karimbeyrouti.github.io/26/12/05/wire-centipede) (12-05, post read) is moved
  by code instead of clips. It is the closest match to her body. No phone figure.
- **Heavy flesh:** the Kraken in Sea of Thieves was hand-animated, then a deformation simulation was stored in
  textures and played by the vertex shader. Clips share matching frames so they join
  ([slides](https://history.siggraph.org/wp-content/uploads/2022/09/2018-Talks-Ang_The-Technical-Art-of-Sea-of-Thieves.pdf),
  read).
- **Size cues:** a soft shadow over the town, vapour pushed aside, small things reacting (Sky Whale).
- **For us:** one readable head, overlapping plates in three sizes, dark gaps between them, dust and pressed ground at
  every contact, and slow starts and stops.

### Hair, skin, eyes, cloth and crowds
- [MH_-Viewer](https://github.com/mUCK24/MH_-Viewer) (read, no licence, ideas only): skin blurs normals differently
  for red, green and blue, uses two highlights, and lets light through from behind. Eyes refract. Ribbon hair is
  cleaned up by temporal anti-aliasing.
- [threejs-hair-shader](https://github.com/creategamecharacters/threejs-hair-shader) is MIT and supports WebGPU. Keep
  it for cutscene faces.
- Cloth: [three-drape](https://github.com/serdarozturk/three-drape) (Apache-2.0) runs live; no phone numbers. For
  coats, bake loops and add wind sway.
- Crowds: Bang Paws went from 1,330 to 600 draws with one skinned mesh per material, and from 660 to 24 shadow draws
  with one simple stand-in per animal.

### Meshlets, virtual geometry and splats on phones
- [three-nanite](https://github.com/apekshik/three-nanite) (11-15, MIT, notes read) says it does not make triangles
  free. 1.9M triangles become about 67 MB, and it draws through WebGL, which we do not use.
- The only phone figure is still the forest demo we already know: 40 to 50 fps on an iPhone 16 Pro. Ordinary detail
  levels with a dissolve are safer.
- A new splat planet demo ([post, 12-19](https://x.com/3merillon/status/2134350463088853272)) does not run on phones
  yet.

### Texture compression
KTX2 files that unpack to ASTC stay small *in GPU memory* on iPhone; WebP only shrinks the download (general
knowledge, not a new find). Neural textures ([AF-NTC](https://github.com/wrong-nebula/afntc), 11-26) have no phone
proof that we found.

### iOS Safari memory, and why pages reload
This is the most useful phone finding ([article](https://andersonmancini.dev/blog/endurance-racing-iphone-gpu-memory),
read).
- **Shown in crash logs:** on an iPhone 13 with iOS 27.0.1, iOS killed the separate WebKit GPU process at 300 to 305
  MB. The page's own process was using 962 MB or more.
- Each live shader module cost about 1.1 MB; 182 of them took about 150 MB in all. A full warm-up frame at the end of
  loading added about 125 MB.
- Letting go of shader modules after pipelines were built, and skipping that last frame, cut the peak from 469 to 274
  MB. Cold launches that survived went from 3 of 5 to 5 of 5.
- Blurs and shadows in the page's HTML use the same GPU process.
- **Unknown:** the limit on an iPhone 17 Pro. Test cold, after force-quitting Safari, and read the crash logs over
  USB. A pass on a warm reload proves little.
- The same author cut pipelines from 332 to 66 by making equal materials share one program
  ([article](https://andersonmancini.dev/blog/threejs-punk-racing-game), 10-13, read).
- Live lamps are dear. On an iPhone 13, stock three.js took 1.4 ms with 8 point lights and **45 ms with 32**
  ([benchmark](https://github.com/lupodevelop/noctil/blob/HEAD/docs/benchmark.md), read). Keep live lamps near eight
  and bake the rest.

### three.js r188 (2026-12-21)
[Release notes](https://github.com/mrdoob/three.js/releases/tag/r188), read. Good for us: dissolve between detail
levels, a GPU timer, less memory churn, bone data sent once per frame. Danger: ambient and sky lights now add
reflections, and ambient occlusion changes, so **the picture will probably shift**. Upgrade alone, with before and
after pictures.

## 5. Film-quality characters and motion with AI tools
The common path: picture, 3D model, automatic rig, scripted Blender clean-up, one shared set of clips.
- **Best documented case:** a [3D chess game](https://tympanus.net/codrops/2026/12/16/3d-chess-game-threejs-webgpu/)
  (12-16, read). Meshy models of about 6,000 faces, one shared file of 26 clips, a horse rigged by Blender script, a
  rider on a saddle bone. 74 MB became 3.8 MB.
- **Motion from text:** [NVIDIA Kimodo](https://github.com/nv-tlabs/kimodo). Its SOMA weights allow commercial use;
  its SMPL-X version does not. [kimodo.cpp](https://github.com/localai-org/kimodo.cpp) runs on a CPU and exports GLB.
- **Motion live in the page:** [three-motionbricks](https://github.com/repalash/three-motionbricks) (10-31, notes
  read) needs a 194 MB download and about 0.5 GB on a phone. Too big to ship.
- **Video to motion on a Mac:** [RGBMocap for Mac](https://github.com/Deexv/RGBmocap-mac-version) (11-27, notes read)
  was tested on an M1 Pro with 16 GB and exports to Blender. [kinesia](https://github.com/flyaurelien/kinesia) wants
  32 GB on a Mac and can drive a rigged GLB. **Licence warning:** the GVHMR model is non-commercial and its body model
  needs registration. Check every model's terms before any clip ships.
- **Whole characters:** [Humanoit](https://github.com/azakhary/humanoit) (12-15, MIT code, notes read, seen) edits
  body, hair and clothes and exports a rigged GLB. Its assets have separate terms. It looks the most promising new
  tool here, so try it first. [charbaby](https://github.com/directed-games/charbaby) makes characters from photos, but
  its notes say nothing has passed human review.
- **Faces:** [Mimic](https://x.com/alexfredo87/status/2134777203925917820) (12-20, still seen) looks very real; method
  unknown.

For V3: one shared human skeleton, one shared horse skeleton, and hand-set poses for the key moments of each cutscene.
Generated motion fills the rest. Clean up feet and hands.

## 6. How shipped games get their look
**Red Dead Redemption 2** ([SIGGRAPH 2019 slides](https://advances.realtimerendering.com/s2019/index.htm), text read)
1. The sky is the main light. The team studied painters such as Bierstadt and Church.
2. Fog, cloud and haze share one set of data and one light model, near and far.
3. Fog is *placed*: a 512x512 map over 8x8 km sets its height and thickness, with artist-made volumes added on top.
4. Land and clouds cast shadows into the haze. God rays add "very little" cost.
5. A 32x32 grid of sky light means shade changes colour from place to place.

The far fog took 1.31 ms on a PS4.

**Sea of Thieves** (slides read): clouds are solid meshes, blurred at quarter size, with no ray marching; far clouds
keep crisp edges; foam and water follow simple masks; a strong low-sun highlight on water. Mesh clouds should suit a
phone.

**Hi-Fi Rush** ([80.lv](https://80.lv/articles/the-making-of-hi-fi-rush-s-3d-toon-rendering-style), read; talk not
opened): toon light on the *whole* world, a special face shadow, static shadows, 60 fps.

**Arcane** ([80.lv](https://80.lv/articles/arcane-artists-show-how-they-combine-traditional-art-3d-for-backgrounds),
summary only): light painted into textures, painted backdrops on simple shapes, 2D smoke and fire. It relies on a
controlled camera, so it fits our cutscenes better than play.

**Zelda** is already in `reference-games.md`; we found nothing new. The shared lesson: each picked a few rules and
applied them to everything.

## 7. Judging quality with AI in the loop
What seems to have raised the bar, in our order of trust:
1. **Compare with real photographs, not with taste.** The Sedona author's critic sees only pictures, never code, and
   may not say "looks good" ([article, 10-28](https://x.com/prasenx/status/2115451421147738432), read). An agent that
   knows the code "will explain the picture to itself".
2. **Blind mixing.** Directed Desert mixed renders with photos under neutral names. The judge found every render in
   all ten rounds. An honest fail is more use than a kind 9.
3. **One biggest gap per round, by a fresh critic** ([Gauntlet Loop](https://somethingbig.ai/gauntlet-loop), 07-27,
   read). Its author admits it never beat the reference.
4. **Keep the best version until something beats it** ([playbook](https://wotai.co/blog/gauntlet-loop-playbook),
   read).
5. **One builder at a time on linked graphics.** A
   [vendor blog](https://wowhow.cloud/blogs/gauntlet-loop-reality-check-costs-2026) reports 66 defects with parallel
   agents and 26 in sequence (second-hand claim).
6. **A person looks each round.** Critics change their minds; fixed references settle it.

For V3: collect 40 to 60 public-domain or licensed photos of red rock at sunset, sorted by our camera views. Score
golden views beside them at phone size. Add a motion check: stills hide shimmer and ghosting.

## 8. Suggested order
1. Measure GPU memory, shader modules and cold launches on the iPhone 17 Pro.
2. Build the photo set and run a blind baseline on today's golden pictures.
3. Upgrade to r188 alone, and accept or fix the change in light.
4. Prove rock, scree and baked bounce on **one** canyon view, then judge it.
5. Far ridges, plain and far shadow. Then placed haze and dust.
6. Silver Queen and characters, once the light around them is settled.

## 9. What we could not open, find or prove
- X profile pages and X search were unavailable, so posts came through a daily three.js site and single-post links.
  Good work that nobody listed there will be missing.
- Not opened: the Hi-Fi Rush talk, the RDR2 horse talk, the Sea of Thieves art talk and an Arcane interview (refused).
  A Horizon rock article was cut short.
- Not found: a Rockstar terrain talk, a shipped sandstorm breakdown, a new train source, a phone-proven crystal
  shader.
- Tab limits reported for other iPhones run from 1.5 to 3 GB and change from day to day. Treat our own 2,147 MB figure
  as one reading, not a promise.
