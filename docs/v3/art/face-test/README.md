# Sheriff Ada Larkin · Brasscap Mesa

**Use the sculpted head for a close conversation test.** The creases below
her eyes and the uneven smile survive the hat shadow. The 4,062-triangle
cut fits Look A at a distance, but the mouth splits into little dark gaps
and the chin and near cheek catch light in abrupt patches. Keep it for play.

Neither is ready to ship. Ada looks paler and broader in the jaw than the
paintings. The ears are square, the silver temple locks look striped and a
lapel still crosses the blue scarf on screen left. The hat, scarf, star and
waistcoat are test geometry. Speech, blinking and motion remain untested.

Each board has low sun on the left and lamplight on the right. Front above,
35° turn below. The comparison places both sun renders between Looks A and B.

| Triangles drawn | Sculpted | Faceted |
|---|---:|---:|
| Skin and neck | 19,999 | 2,463 |
| Hair, brows and lashes | 50,900 | 1,312 |
| Eyes, including any tear lines and corners | 2,720 | 180 |
| Teeth | 1,599 | 107 |
| **Head** | **75,218** | **4,062** |
| Hat and clothes, counted separately | 17,114 | 17,114 |

Files needed per head excluding the shared 528,048 B card atlas are
3,059,096 B sculpted and 209,432 B faceted. All three sizes together take
3,690,556 B plus 33,708 B for plain paint. Final JPEGs in bytes are
559,063 sculpted, 540,849 faceted and 553,648 beside the paintings.

Estimated RGBA8 with mipmaps, excluding scenery, shadows and render targets.
Three 1536² skin maps and 512² teeth use 37.33 MiB plus 14 MiB shared hair
cards (1792 × 1536). Plain 512² paint and teeth use 2.67 MiB plus cards.
The test loader still downloads the unused skin maps on the small cut.

## Clock · 22 December 2026
Wall minutes, rounded. Setup, image generation and page work overlapped.

| Step | min |
|---|---:|
| Read references, isolate tools and register MPFB | 3.3 |
| ImageGen flat front, quarter and profile from cast/larkin.jpg | 0.8 |
| Blender 5.2.2 background, body.py with 22 moves | 0.23 |
| Mark profile, split sheet and mirror quarter for opposite cheek | 0.27 |
| shape.py with MediaPipe including cold font cache | 1.78 |
| paint.py project colour and bake detail and masks | 1.18 |
| hair.py with tied.py cards and low bun | 0.12 |
| pack.py with dependency repair and revised far cut | 0.54 |
| Build bust, adapt page, lights and capture script | 2.3 |
| Blank WebGPU run and switch to Metal | 1.0 |
| Round 1, eight captures / review and boards | 0.62 / 0.35 |
| Round 2, refine cheeks, brows, smile, hair and costume | 1.5 |
| Repaint / regrow / repack | 1.10 / 0.13 / 0.07 |
| Round 2, eight captures and review | 0.85 |
| Round 3, adjust trim, gaze, light and flat normals | 0.65 |
| Round 3, eight captures / boards and visual checks | 0.45 / 0.25 |

The painted quarter fitted at 22°. The page ran muted in headless Chrome
on 5261 with Three.js WebGPU and AgX. A warm key about 10° up modelled
sunset. Both cuts use the room's eyes and hair. Sculpted uses its skin.
Faceted uses the same fit, meshoptimizer reduction, one normal per triangle
and softened plain colour. The card groom and clothes are shared designs.

## Inputs and rights
- MakeHuman base, targets, middle-aged female skin, eyes, teeth, lashes
  and Mika Suominen's faceunits01 are CC0 per asset headers and manifest.
- Blender and MPFB 2.0.18 are GPL tools. MediaPipe Face Landmarker is
  Apache 2.0 per the room notes. Three.js and meshoptimizer are MIT.
- Brasscap text, Looks A and B, cast/larkin.jpg and Nine Dragon code,
  shaders and card atlas are project assets with no public licence found.
  The blurred canyon comes from B. New ImageGen sheet under OpenAI terms.
  New wardrobe and lights. No Epic assets. Georgia and Arial are licensed
  macOS fonts used for raster labels only. No font files distributed.

## Other 16
Approve each portrait and age, paint level views, mark profiles and check
lids and teeth. Fit individual hair, beard, hat and collar silhouettes.
Share the atlas, moves and lights. Test speech, blinks and turns at both
sizes in both lights. Stream close maps for the speaker only.
