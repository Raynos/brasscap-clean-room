# First-person hands

The courier uses the hands, forearms, duster and skin atlas already loaded
for their body. The index rests alongside the gun until the shot and
returns in 0.17 seconds. The off hand cups the long guns or carries a
round to the gate. Each revolver takes its turn. Aiming lowers the spare.
The camera keeps its step sway, recoil spring and separate body layer.

The support elbow drops towards the lower left. Shirt cuffs close around
the wrists and the duster creases above the cuff and at the elbow.
The cloth uses the existing canvas weave. No new asset downloads.

## Simulated phone

402 by 874 at 3x, phone tier, all three fittings. Both arms together
took 5,560 triangles and four draws in this pass. The table includes
the original guns. The later [Navy grip](guns.md) takes both arms to
6,864 triangles at the same draw count.
The original arms took 428 triangles and two draws together.

| Pose | Old triangles | New triangles | Old draws | New draws |
|---|---:|---:|---:|---:|
| Revolvers | 1,068 | 6,200 | 4 | 6 |
| Revolver aimed | 1,068 | 3,136 | 4 | 3 |
| Revolver reload | 1,338 | 5,936 | 6 | 6 |
| Lever | 840 | 5,972 | 3 | 5 |
| Coachgun | 936 | 6,068 | 3 | 5 |
| Buffalo | 788 | 5,920 | 3 | 5 |

[All four guns](choices/arms/hands-simulated.jpg) show the lower frame
at rest, aiming, firing and feeding. [The sleeve comparison](choices/arms/sleeves-simulated.jpg)
shows the first pass above the final one. Run tools/media/arms-study.mjs
against port 5315 with a capture name. The script poses the live viewmodel
at the well and checks layers, fittings and budgets at each frame.

## Limits and next checks

The long stocks hide some trigger fingers from the eye. The near wrist
still looks angular in the reload close-up. A revolver feed represents
two rounds in the existing game timing. Melee keeps its own camera.
Only the courier has a packed hero body here. The other two drifters use
jointed gloves and folded sleeves in their own colours. Check their hands
and cuff positions again as their packs arrive.
