# Faces in the street and in conversation

The street copy needs the middle and far meshes and two small face maps.
The near mesh is a separate request. A conversation can borrow the two
full maps as soon as it opens, including while the near mesh loads. The
speaker keeps the pair through the listener’s reply. A scripted close-up
can borrow it too. Only one person holds a pair at a time.

These are shipped bytes on an ASTC phone, rounded to decimal kB. The
street file includes the rig and the clothes. The face columns count the
colour and surface detail together. None of these five people is in the
opening train download.

| Person | Street file | Small maps | Near mesh | Full maps | Near vertices | Near triangles |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Gideon Fitch | 233 | 266 | 522 | 593 | 33,173 | 43,757 |
| Doc Halloran | 283 | 264 | 506 | 582 | 28,157 | 40,775 |
| Rosa Vega | 229 | 261 | 437 | 579 | 27,171 | 39,694 |
| Odalys Quint | 201 | 261 | 432 | 578 | 27,076 | 40,452 |
| Pim | 243 | 209 | 426 | 452 | 25,223 | 38,175 |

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
