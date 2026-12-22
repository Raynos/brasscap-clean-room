# Silver Queen · roof test

The silhouette and bite work at the requested geometry budget. A phone
frame-time verdict still needs a device. This is a standalone prototype.
The patch adds four files and leaves the live boss and combat rules alone.

## Reproduce

From the game root, apply with `git apply /path/to/queen-body.patch`.
Run `node_modules/.bin/vite --host 127.0.0.1 --port 5271 --strictPort`.
Open `http://127.0.0.1:5271/queen-test.html?tier=phone&cost`.
Space pauses. Keys 1–8 seek. R, H and S select roof, head and side.
B toggles the old model and F forces the far mesh. Add `&t=2.85` to
freeze the portrait. Both portraits use the same camera, sun and train.
The old Wyrm is at game scale 8, raised and turned toward the rider.

## Cost in headless Chrome, WebGPU, phone tier

| Body | Triangles | Vertices | Draws | Buffer bytes |
| --- | ---: | ---: | ---: | ---: |
| Old | 1,060 | 653 | 1 | 45,540 |
| Near | 67,824 | 42,058 | 1 | 1,921,032 |
| Far | 20,882 | 14,655 | 1 | 652,872 |

One colour draw. The game cost meter also saw one draw of the same LOD
on near shadow updates, normally every other frame. That makes 135,648
Queen triangles on a near refresh. Both LODs stay resident, 2,573,904
bytes total for vertex and index arrays after upload. Excludes skeleton,
temporary build arrays, driver overhead and the rest of the scene.
The two body modules total 20,836 bytes, 7,560 gzipped together.
No new texture downloads. The patch including the test is 31,811 bytes.

## Construction

A six-second path paces the game's rolling stock at 12.8 m/s, 19 m out.
From the skull, integrate 27 more stations 2.25 m apart along an animated
curve. The buried tail feeds the rise. The path is seekable. The jaw is
a child hinge. The throat and cheek webs blend across it. The two LODs
share the skeleton and switch beyond 48 m and back inside 41 m.
Muscle blends neighbours. Each of three sizes of overlapping plate,
its ore and any cut ride one bone. Skin indices and weights share eight
bytes per vertex. One TSL material uses the game's sunset, a roughness
channel, rest-space cloud grain and approximate silver reflections.

## Review after three rounds

The first brow hid the eye. The second exposed too much of it. The final
lids frame a readable violet slit. The S curve, pale breast, hooked teeth
and silver seams hold up at roof distance. The jaw hinge looks blocky
in close-up. The hide lacks the casting sheet's small folds. Ore repeats
and the inside plates crowd on tight bends. The far mesh softens the scars.
The sixth panel shows contact. Teeth penetrate the car without damage
or physical response. The rear half stays underground in this test.

TypeScript and patch replay passed. Checked weights, indices, LOD changes,
spine spacing over 361 poses and upper teeth crossing the roof at 3.62 s.
Next, drive the path from QueenHunt, sync the jaw to combat and profile
the full encounter on a target handset. Try far geometry for shadows
and omit buried sections first if vertex cost is too high.
