# People and motion: the foundry, Humanoit, and video to motion

Research for the V3 plan, 2026-12-22. Read from `origin/art` of shard-showcase at `72e9c884` (2026-12-19).
Pictures are in `people/` on the build Mac only: the characters are not ours to publish.

**Seen** means I ran it, measured it or looked at the picture. **Claimed** means a document says so. Scores are
mine, out of 10, against RDR2 and Horizon.

## The answer
1. Do not port the foundry's women. Up close they score 3 to 4.
2. Do take the idea under the best of them: a real, free human base mesh, a real skin map, and small changes.
   The more a foundry face was sculpted by formula, the worse it looks.
3. What looks good in Humanoit is Epic's character data, not the MIT code. The foundry vendored one smoothing
   function, and it changes almost nothing.
4. Build V3 people offline as skinned GLBs, with Driftwood's method on a free anatomical base. The choice of
   base is the first test.
5. Video to motion has no success on this Mac yet. Give it one small test beside hand keys and a free clip. Do
   not plan the cast's motion on it.
6. Jake must first settle the style: `docs/LOOK.md` locks "faceted", which is the opposite of PS5-level faces.

## 1. What the foundry gives: how it looks (seen)
I rendered eight women and three men from a scratch copy, on WebGL, with the foundry's own code and its studio
light values.

Pictures: [faces, front](people/foundry-faces-front.jpg), [side](people/foundry-faces-side.jpg),
[bodies](people/foundry-bodies.jpg), [in desert sun](people/foundry-in-sun.jpg), [eyes,
close](people/foundry-eyes-close.jpg), [men](people/foundry-men.jpg), [walk
stills](people/foundry-walk-stills.jpg).

| Person | Face | What decides it |
|---|---|---|
| Ravene (Velvet) | 4 | Best woman. Real nose, lips, skin; hair is a slab |
| Slate, Bram (men) | 4 | Believable bone, brows, stubble |
| Mira | 3.5 | Same base; heavy brow, rope hair |
| Nari | 3 | Some life; crooked mouth, helmet fringe |
| Vesper | 3 | Painted cheeks, odd mouth |
| Liora, Lark | 3 | Good eyes; doll skin, block nose, flat mouth |
| Ivara, Veyra | 2.5 | Mask faces; the costliest heads of all |

- **Eyes are the best part:** iris, wet highlight, lid thickness, gaze that converges on the viewer. Worth
  copying.
- **Hair is the worst part:** a cap with a saw-tooth edge, solid slabs, white glare on Lark. No strands or cards
  that read as hair.
- **Bodies score 2.5 to 3:** ballooned upper sleeves, pinched armpits, flared waists, legs like tubes, coat
  tails like stiff boards.
- **Walk stills:** bent knees and a stiff trunk, close to a crouch. I judged two moments only, not the moving
  walk.

Why Ravene and the men win: they stay close to MakeHuman's own face and show a skin map made from real skin.
Liora and Lark replace the middle of the face with a sheet drawn by formula, and Ivara and Veyra go further
(`avatar.mjs`, `LARK.md`, `IVARA.md`).

The foundry's own `README.md` says these are "not finished character art".

### What is in it (seen in code)
| Part | What there is | What is missing |
|---|---|---|
| Bodies | 20 presets on one set of pivots | Skinning, one mesh |
| Faces | 6 MakeHuman morphs, then sculpt formulas | Mouth shapes |
| Expression | Blink, brow (2.8 mm), mouth corners (2.4 mm) | Speech, teeth |
| Hair | 38 styles as shells and tubes | Cards, strands |
| Clothes | 360 designs in 20 classes; not all modelled | Any western |
| Cloth | Panels swung by sine waves, leg clearance | Real cloth |
| Gait | Two-joint legs, planted feet, 9 stride tables | Run, turn, aim |

Brasscap's people talk, and `LIORA.md` says this is "not a speech-shaped mouth rig".

### Cost for one person (seen)
| Person | Triangles | Head only | Meshes | Geometry | Pose |
|---|---:|---:|---:|---:|---:|
| Slate | 129,034 | 30,784 | 70 | 3.3 MB | 7.5 ms |
| Ravene | 146,260 | 53,284 | 69 | 3.8 MB | 5.1 ms |
| Liora | 169,566 | 55,284 | 84 | 4.4 MB | 13.1 ms |
| Bram | 180,360 | 40,988 | 88 | 4.7 MB | 21.2 ms |
| Lark | 238,854 | 86,880 | 129 | 5.9 MB | 4.1 ms |
| Nari | 260,804 | 57,438 | 96 | 6.9 MB | 53.6 ms |
| Ivara | 288,974 | 197,700 | 101 | 7.7 MB | 9.0 ms |
| Veyra | 313,184 | 207,748 | 61 | 7.9 MB | 14.0 ms |

- Vesper has the most meshes, 145. A mesh is a draw, and one more per shadow. I counted meshes, not real draws.
- "Pose" is processor time per frame on the M5 Max. The Mac was very busy (load near 66), so read it as
  "milliseconds, not microseconds".
- There is no `SkinnedMesh` anywhere: bodies, lids and cloth are moved on the processor and uploaded again each
  frame.
- Textures are tiny: most surfaces are shader noise. The shared face map is 521 x 975, 40 KB on disk, about 2 MB
  on the graphics card.

Brasscap's phone ceiling is 314 draws and 1,075,000 triangles, and Main Street already uses 296 and 1.02M
(`docs/look/budget.md`). One foundry person does not fit. Brasscap's people today are 2,000 to 5,000 triangles
in one draw.

### Licences and origins (claimed in `assets/NOTICE.md`)
- Base mesh and morphs: MakeHuman, CC0, pinned at `a8bc2d54`. The bare body is 27,220 triangles, of which the
  head is 8,828 (counted from the files).
- Face map: "Mindfront natural adult male skin", CC0. Where a face shows real skin detail, the women's too, it
  is this one man's skin.
- No game's model or texture is used. But the women are modelled on named characters: Tifa, Eve, Yennefer, 2B,
  Lune, Changli and Maegu (`FULL-LOOK-REBUILD.md`). Take the method, not these seven designs.

## 2. What Humanoit is
**The project** is a browser editor for people: body, face, hair strands, sewn clothes, animation. Made by
Avetis Zakharyan (github.com/azakhary/humanoit), about 6,800 stars. It exports a rigged GLB with clips.

**What is vendored** (seen, 3 files, from commit `29ef3b4d`): `mesh.mjs` (normals, neighbours), `surface.mjs`
(areas), `fairing.mjs` (smooths a patch of skin by solving for the least bend, at most 0.65 mm a point). MIT. No
models or textures.

**What the study found** (`72e9c884`, journal `2026-12-19-foundry-humanoit-study`): an opt-in change to Liora's
cheeks and chin, "not an approved replacement". The journal says to fix lids and hairline first. [On and
off](people/humanoit-fairing-on-off.jpg): I can barely tell them apart. The test caps the change at 3 mm.

**The trap.** Upstream's own editor (picture on their GitHub page, kept out of this repo) shows faces I would score
7. Those stand on Epic's character models, rig and textures, converted from Unreal 5.9 on the user's machine
   under the Unreal licence (upstream `LICENSES.md`, `docs/packages.md`). The MIT grant excludes models. That
   screenshot is reference only: do not ship or publish it.

What else it could do for us:

| Piece | Terms | Use |
|---|---|---|
| Soft Porcelain skin maps (3) | MIT | A skin map with roughness |
| Fairing code | MIT | Clean a sculpted face offline |
| Hair and garment editor | Code MIT | Author hair guides, then our cards |
| Exported people | Epic's terms | Needs Jake's decision first |

Epic's terms, as quoted there, ask for payment above US$1M of revenue from a product or US$10M a year for the
owner. I read only the opening sections, so whether a web game may serve the mesh is not answered here.

**A better find beside it: Meta's MHR** (github.com/facebookresearch/MHR), which Humanoit also carries. Apache
2.0, 45 shape numbers, 72 face expressions, 127 joints, 7 levels from 73,639 down to 595 vertices, export to
GLB. See the levels on their page. It comes with no hair or clothes, and I have not opened the
model or judged its face.

## 3. Can they come into Brasscap?
Not as they are. What must change:

| Foundry today | Brasscap V3 needs |
|---|---|
| 61 to 145 meshes a person | 1 body, 1 hair, 1 eyes |
| Moved on the processor | One skeleton, skinned on the card |
| 80 mentions of `onBeforeCompile` | TSL: WebGPURenderer ignores that hook |
| Noise worked out per pixel | Baked colour, normal and roughness maps |
| 130k to 313k triangles | The budgets below |
| Fantasy coats | Western wardrobe |
| Closed mouth | Jaw and mouth shapes, teeth |

Keep: the free base, morph deltas, eye build and gaze, blink timing, and the rule of cutting cloth to body
cross-sections (`WARDROBE-FIT.md`).

Budgets I propose (not tested; the town must first lose triangles elsewhere):

| Body | Phone | Desktop | Draws | Maps on phone |
|---|---:|---:|---:|---|
| Hero | 15k | 45k | 3 | 1024 set, KTX2 |
| Named, near | 10k | 30k | 3 | 1024 face, 512 body |
| Named, past 14 m | 2k | 6k | 1 | same |
| Crowd, bandit | 3k | 10k | 1 | shared 1024 set |

What each would take:

- **One hero.** The base, one western outfit, hair cards, eye and skin materials in TSL, the rig, face shapes,
  two levels. Almost all of it is reusable. Driftwood's hero took about nine rounds of looking and fixing, about
  300 lines of garments and 130 of paint (claimed). Expect more here: realism forgives less than a cartoon.
- **One named person.** Shape numbers, a face map variant, hair, one or two new garments. In Driftwood's crowd
  this fell to a class of 5 to 25 lines. The face will not fall that far: each of the 17 needs its own look and
  correction.
- **One crowd body.** Two bodies, one wardrobe atlas, colour changes, no face shapes, drawn from shared
  geometry.

Contrast: [Driftwood's hero](../../../../driftwood-clean-room/docs/v3/art/hero/v3/lab-head.jpg) is the best
finished person I saw, at 9,165 triangles on the phone and 4 draws. It is a cartoon with a drawn face. Its
pipeline carries over: skeleton, clips, GLB writers, far models. Its face and ink outline do not.

## 4. Animation
### Where Brasscap stands (seen in `docs/look/motion/r2/`)
- **Walk:** feet are solved. The bearing sole slides 3% of body speed. The upper body is the weak part: one arm
  held stiff, little turn of hips or chest.
- **Draw:** there is no draw. In `revolver-body.jpg` a hammer is in the hand at frame 0 and a revolver at frame
  4. It never leaves the holster, and the legs and trunk do not move. This is the clearest gap for a western.

### The routes
| Route | Proven here | Failed or not proven |
|---|---|---|
| Hand keys, code or Blender | Driftwood's cast; Executioner | PS5 weight |
| UniMate | Runs; a 3-degree neck idle | Whole body: rejected |
| Free clip library | Nalati's horse walk | A person; a draw |
| Video to motion | A horse walk traced by hand | Generated video; a person |

- UniMate made 18 clips in 450 s. On Rockhop's rider the whole-body clip's feet drifted 600 and 284 mm.
- Nalati ran the same contest for its horse: a free clip against 24 film frames traced by hand. Reviewers split;
  the free clip was kept. Jake called it "fine" and asked for "a lot of polish".

Sources: `localai/bin/unimate/README.md`; rockhop `project/journal/2026-09-30-one-coherent-rider.md`, round 85;
nalati `docs/DECISIONS.md`, order 2.8; art branch `foundry-executioner/README.md`.

Three results speak against generated video:

- **Wan 2.2 "barely moves"**, 15 minutes for 3 seconds. Wildshard dropped it for LTX-2.5 (`TRAILERS.md` line 96,
  `CINEMATICS.md`).
- **LTX-2.5** smears fast limbs, and "requested actions often don't happen". A gun draw is a fast limb and a
  requested action.
- **ViTPose++ lost or doubled the far legs** on Nalati's 1887 horse plates, so every point was set by hand. A
  clean render of a person is an easier case.

### Reading a pose from video on the M5 Max
| Tool | On this Mac | Terms (read at source unless said) |
|---|---|---|
| By hand in Blender | Yes | None |
| ViTPose++ base, 2D | Ran on it (claimed) | Apache 2.0 (claimed) |
| MediaPipe, rough 3D | Not tried here | Model file's terms unclear |
| SAM 3D Body, to MHR | Not verified; single images | SAM licence, below |
| GVHMR, world space | A fork claims support | Bars our use, below |
| WHAM | Not tried | Code MIT; needs the SMPL body |

- **GVHMR** says it does not license "animation production for entertainment" for commercial use, and needs the
  SMPL-X body, which is registration-gated.
- **SAM 3D Body** allows commercial use, but its terms bar uses "related to... the development or use of guns".
  That likely means real ones, but a gun draw is our case, so Jake should read section 1.b.v first.

### Known traps
| Trap | What to do |
|---|---|
| Foot slide | Take trunk, arms and swing only; `stride.ts` plants the feet |
| Depth | Start from a render of our own body with a known lens, side-on |
| Hidden limbs | Mirror the near side half a stride on; do not trust the far |
| Loop | Cut one stride from the middle; fit smooth cycles (Nalati used 6) |
| Drift | Use the first 2 to 3 s of a take |
| Speed | At 24 frames a second a 0.4 s draw is 10 blurred frames |
| Hidden grip | A coat covers the holster; key the hand by contact |
| Proportions | Match joint angles and contacts, not pixels |

### The smallest test
One body (today's drifter rig), one lens, one fitting step. Two clips: a walk of one stride, and a draw from
holster to aim. Three makers:

- **A, hand keys:** over a real film reference, contacts marked.
- **B, free clip:** Quaternius's library, CC0, if it holds a walk and a pistol.
- **C, video:** Wan 2.2 from our own render, side-on, then matched.

1. Render the drifter side-on, mid-stride and with the hand at the holster. These are the video's first frames.
   Give each three takes, no more. If Wan does not move, use LTX for the last take, once its licence has been
   read.
2. Trace C by hand every second frame. Run ViTPose++ on the same frames and note how often it agrees. That
   settles whether the reading can be automatic.
3. Put all three through one fitting step and the same foot planter.
4. Shoot each with `tools/look/strip.mjs`, side-on and through the game's lens, unlabelled. Two judges and Jake
   pick blind.

Pass marks: sole slide at or under 3%; no jump at the loop; hand within 1 cm of the grip when it closes; gun
leaves the holster along its axis; the hit frame stays on the game's clock. **C wins only if it beats A on both
the look and the number of correction rounds.** If no take shows a usable stride or draw, stop.

My guess: B or A wins the walk, A wins the draw, and video serves as a timing reference. A better source than
Wan is Jake or a friend filmed on a phone at 120 or 240 frames a second, side and front: real weight, two views,
no blur.

## 5. What else on the art branch is worth taking
- **`west-town-breadth` is not a western** (about 1,750 files). By its notes and names it is Wildshard's west
  side: guild halls, civic square, canals, copper roofs. Nothing to lift. One idea: shadow cameras that snap in
  12 m steps so a town's shadow map is rarely redrawn (`cross-zone-shadow-atlas.md`, claimed).
- **`foundry-executioner`** is the best fighter method: Blender source, marked frames (lift, plant, windup,
  strike, recovery), checked contacts, and a 43,570 triangle, 1.14 MB export (claimed). Use it for Tinplate
  Crowe and the Tin Hand. Its `concept.webp` is a generated picture; I did not render the model.
- **`infinite-frontier`** has mesa strata and wind-blown sand shaders (`frontier-lithology.mjs`,
  `desert-wind-surface.mjs`) and a pack train. Both shaders are GLSL: ideas to rewrite in TSL, not code to copy.
- **`paddock-tack`**: a saddle on a stand (530 KB) and a tack porch (896 KB), made in code. Good for the Lazy K
  stable. `bridle-bank` adds a tack rack.
- **`watcher-prologue-bedroom`** (an anime student, a Japanese room) and **`kitchen-sink-v2`** (no plan for
  people that I found): skip.

## 6. What I did not check
- The foundry on WebGPU, on a phone, or in motion; its 400-odd clothing pieces; its test suite. I forced every
  mesh to cast and receive shadows.
- MHR's and MakeHuman's faces finished with good hair and skin. **This is the most important unknown**, and the
  first thing V3 should build.
- Any local model: nothing was generated. No pose tool was installed or run.
- Whether Quaternius's free 45 clips include a walk or a pistol draw.
- LTX-2.5's licence, and the full Unreal terms. Licence notes here are a reading, not legal advice.
- The other art demos: I read notes and names, and rendered none.
