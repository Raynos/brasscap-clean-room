# The Brasscap & Sorrow train

[Opening roof ride and Bess’s fight](ride.md) ·
[Halt and the way to the lift](halt.md)

## Built

The eight cars keep the existing boxes, jump distances, ladders and decks.
The coach has eight open window bays per side and an end-door sightline.
`model.coach` exposes nine seat poses, corresponding cuff points, the chain,
lamp pivots and their positions. `setState` takes bound, empty or free.
The default follows the opening and quest 13. Scenes places the people.

The caboose has a lit lookout and red markers. The engine has quartered
drivers, rods, sliding pistons, pilot wheels, a firebox and whistle cord.
The truck wheels turn with distance. The body leans in curves and the
couplings swivel and compress. The player still rides the fixed frame.
Exhaust follows the stack, whistle and cylinder taps. Braking throws sparks.

`stationEquipment` in rolling-stops.ts is called from canyon.ts and
mines-south.ts. Town supplies the station shells, tank, lamp poles and
board locations. The fittings share those frames. Props supplies lettering.
Carts have boxes and the upright equipment has post colliders.
The train.ts hooks update the moving geometry, smoke, steam and lights.

## Simulated phone measurements

402 × 874 at 3×, tier=phone. Counts include the headlight beam. The near
and far columns give triangles / draws in the colour layer. Add the
shadow column for a moving shadow pass. All eight vehicles count even if
outside the view. Bytes cover vertex and index buffers, including hidden
variants. They exclude people, the shared effects pool and world geometry.

| Stage | Near | Far | Shadow | Bytes |
|---|---:|---:|---:|---:|
| Before | 21,050 / 13 | 21,050 / 13 | 21,032 / 12 | 530,460 |
| Coach | 29,554 / 12 | 846 / 2 | 828 / 1 | 843,196 |
| Freight | 35,306 / 12 | 846 / 2 | 828 / 1 | 999,564 |
| Engine | 39,532 / 13 | 870 / 2 | 852 / 1 | 1,114,696 |
| Cab and stops | 40,208 / 13 | 870 / 2 | 852 / 1 | 1,133,344 |
| Motion | 41,584 / 13 | 870 / 2 | 852 / 1 | 1,170,272 |

With shadows, 42,436 triangles and 14 draws near, 1,722 and 3 far.
The limits are 45,000 / 14 near, 8,000 / 5 far and 5 MB.
Both stations together add 6,564 triangles and 173,208 bytes in world cells.

## Checks and remaining work

TypeScript and 81 focused tests pass. Both world files (runs and unstuck)
passed all 18 after the Halt cart and switch moved off the mare's path.
The drifter ran both ways on each platform with no rescue. The lead runs
the full baked-world suite in integration.
See [comparisons and player roof views](choices/train/). The phone shots
are simulated. Desktop and simulated phone views were captured headless.

The trial passengers' skirts intersected the bench, wrists needed posing
and some far faces overlapped. Scenes owns the final seating and framing.
The moving body can shift a few centimetres under stationary feet.
The distant mesh simplifies the side decoration and running gear.
Next, check the final seating with Scenes and the merge with the lead.

## Baggage cart at Brasscap Halt

[Board level, desktop and simulated phone](choices/train/cart.jpg).
The reported 0.8 m gap was a false reading. The bounding box centre
is 791.5 mm above the deck. The origin and the boards are at 21.75 m.
Casting from the lowest corner of each tyre to the planks gave these
clearances in millimetres. The faceted rims account for the small gaps.

| Detail | Rear left | Front left | Rear right | Front right |
|---|---:|---:|---:|---:|
| Near | 0.00 | 4.88 | 0.51 | 0.63 |
| Middle | 0.00 | 3.02 | 11.06 | 3.24 |
| Far | 0.00 | 5.77 | 14.11 | 7.97 |

The cart and solid stay put. The test in `rolling-stops.test.ts`
checks the real cart against the curved platform at all three levels.
