# Who is it?

[Compare the three choices on a simulated phone](drifters.jpg).
Left to right, each shows the courier, the driver and the surveyor in
the same order. Pick New Game to see them.

1. **[Cabinet](drifter-cabinet.jpg)** is my pick and the default.
   Ink on a paper mount gives the captions room. The whole frame
   helps me tell the drifters apart by their clothes and tools.
2. **[Tintype](drifter-tintype.jpg)** gives the faces the most space.
   The dark edge behind the words hides part of each coat.
   Try `?title&cards=tintype`.
3. **[Cameo](drifter-cameo.jpg)** puts each face in a brass oval.
   The frame cuts closest to the shoulders and the hammer.
   Try `?title&cards=cameo`.

Each sheet shows a simulated phone upright and sideways at 402 × 874
and 874 × 402, both at 3×, and a 1440 × 900 desktop.

## What loads

Heroes photographed all three in-game drifters. Their 480 × 600 prints
total 96,768 bytes. Only opening the choice requests them. The names stay
usable if a print fails. A live step would bring the renderer forward.
Even one body file is 243,677 to 291,542 bytes on disk before animation
and lighting. The first live view stays on the ride.

`tools/screens/drifters.mjs` checks all three designs at five sizes,
including 375 × 553 and 667 × 375. It checks the captions, tap areas,
portrait requests, Back, Continue and picking by picture or number key.
The [fresh walk](first-ten.md) started with the middle cabinet card.
