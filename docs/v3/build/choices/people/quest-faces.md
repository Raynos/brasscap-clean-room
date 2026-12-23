# Faces in the street and in conversation

The street copy needs the middle and far meshes and two small face maps.
The near mesh is a separate request. A conversation can borrow the two
full maps as soon as it opens, including while the near mesh loads. The
speaker keeps the pair through the listener’s reply. A scripted close-up
can borrow it too. Only one person holds a pair at a time.

These are shipped bytes on an ASTC phone, rounded to decimal kB. The
street file includes the rig and the clothes. The face columns count the
colour and surface detail together. None of these seven people is in the
opening train download.

| Person | Street file | Small maps | Near mesh | Full maps | Near vertices | Near triangles |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| [Gideon Fitch](fitch-street.jpg) | 233 | 266 | 522 | 593 | 33,173 | 43,757 |
| [Doc Halloran](doc-street.jpg) | 283 | 264 | 506 | 582 | 28,157 | 40,775 |
| [Rosa Vega](rosa-street.jpg) | 220 | 261 | 422 | 579 | 26,513 | 38,428 |
| [Odalys Quint](odalys-street.jpg) | 200 | 261 | 432 | 578 | 27,059 | 40,430 |
| [Pim](pim-street.jpg) | 243 | 209 | 426 | 452 | 25,223 | 38,175 |
| [The Deacon](deacon-street.jpg) | 270 | 266 | 549 | 592 | 32,328 | 42,544 |
| [Ma Hobb](hobb-street.jpg) | 216 | 264 | 426 | 581 | 24,800 | 35,045 |

Each name opens four views from a simulated 402 × 874 phone at device
scale 3. The first two show the near body from the front and the middle
body turned 35 degrees. The last two show the face at one metre in the
street and under the porch. [Doc’s face](doc-focus.jpg) shows the same
pose at 0, 25, 50, 75 and 100 percent of the dissolve.

## Packing a new speaker

Run the workshop’s `paint H` and `pack H` for the same fit. Ship the two
meshes and **both sizes of each map in both formats**. ASTC uses 510
pixels for whole six-pixel blocks and 1024 for the close view. WebP uses
512 and 1024. Check the small and large maps together after changing a
mouth or hairline. Mixing two paints shows up as a moving feature during
the 0.4-second dissolve. The full maps have `-close` before the extension.

If the source portrait smiles, inspect the colour map below the mesh’s
lip seam. For a visible row of teeth, measure the lower lip as described
in `tools/people/lips.py` and set `grin` before repainting. Pim needs that
correction. Rosa’s painted lips already meet.

## Actions with props

For a set that supplies a clip’s exact phase each frame, call
`Actor.stage(name, phase)` before reading its marks. That lets a hidden
actor put on the new body and resume the action on the same frame.
Free-running actions still finish before a change. The Scales tests in
`src/story/pim.test.ts` cover the hidden change, the bail’s position,
the grip throughout the lift and the boy’s height without his feather.

The Deacon and Ma Hobb can reuse a nearby fighter’s downloaded files.
The stage has its own skeleton. Only the Deacon at the rope wears the
curled bell gloves. Only Ma in combat carries the powder keg. Rehearse
both with the near mesh already loaded and with a body change at the
cut. The first shot of Ma includes the chair and costs more than her
last shot at the bars.

## Phone scenes

Each column lists the peak triangles and draws for one shot, in order.
The counts include the actors, props, and shadow meshes added for the
scene. The existing world is outside the 60,000 triangle and 15 draw
allowance. The strips show six frames from each capture.

| Scene | Opening | Middle | Last |
| --- | ---: | ---: | ---: |
| [Scales](pim-scales.jpg) | 37,002 / 4 | 52,779 / 14 | 57,136 / 13 |
| [The Deacon](deacon-scene.jpg) | 51,992 / 7 | 51,992 / 6 | 51,992 / 6 |
| [Ma Hobb](hobb-scene.jpg) | 58,305 / 10 | 12,830 / 6 | 55,991 / 11 |

Pim wears the near mesh for the lift and the middle one in the wide
shot. Both bosses wear the near mesh whenever visible here. In a cold
game the earlier model can stand in until an unseen change or a cut.

At this size the Deacon’s glove fingers still look evenly spaced, and
the locks at his jaw catch the light in sharp points. Ma’s spectacle
wire fades against her skin when the lamp falls behind her. The phone
captures check framing and model detail on a simulated screen. They
do not measure performance on a physical handset.
