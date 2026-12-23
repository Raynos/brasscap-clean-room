# Licences: what V3 is made from

Each licence below was read at its source in December 2026, before any file was
used. "Ships" means some of it, changed, is in the files the player downloads.

## Ships

**MHR, Momentum Human Rig, v1.2.2** (Meta Platforms). Apache 2.0.
github.com/facebookresearch/MHR, `LICENSE` and the licence inside the release.
Used for head H (its shape and its face moves) and the body, hands and clothes
of everyone. Changed: reshaped to our character, cut, thinned, re-posed, given
the game's own 27 bones. A copy of the licence and a notice of these changes
ship beside the files: `public/people/LICENSE-MHR.txt`, `public/people/NOTICE.txt`.

**MakeHuman system assets and Face Units 01** (MakeHuman team; face units by
Mika Suominen). CC0, stated on each pack's page. Used for head M only. If M is
not chosen, nothing of it ships.

**VoxCPM2** (OpenBMB). Apache 2.0. Run on this Mac; the voice line it spoke
ships as sound. The voice was described in words, not copied from a person.

**animaJS** (Max Liebscher). MIT. github.com/maxliebscher/animaJS, as noted in
`docs/v3/research/x-sweep.md`. Four numbers only: when a galloping horse's
hooves land (0, 17, 30 and 50% of the stride), in one row of `OFFS` in
`src/chars/gait.ts`. No code, table file or model of it is in the game. If any
is ever copied in, its MIT notice has to be copied here with it.

**Our own.** Ada's painted sheet (`tools/people/larkin-sheet.jpg`) and the cast
paintings were made for this project. Head F, the hair, hat, clothes, teeth,
eyes and all materials are written here in code.

## Tools only, nothing of them ships

**GNM Head v4** (Google). Apache 2.0 for code and weights;
github.com/google/GNM, `LICENSE`. Its notes ask for pictures of people who
agreed, or synthetic ones: ours are paintings of an invented person. It
measured the paintings, and those measurements steered the shapes of H and M.

**MediaPipe Face Landmarker** (Google). Apache 2.0. Finds the marks on a face.

**fast-simplification** (PyVista developers). MIT. Thins meshes.

**MPFB and Blender.** GPL. They write out the CC0 MakeHuman body. The GPL
covers the programs, not what they export.

## Humanoit: what was and was not used

github.com/azakhary/humanoit. The code is MIT (2026, Avetis Zakharyan and
Humanoit contributors). The licence leaves out its models, data and art.

- Its route was followed: MHR as the base, smoothing after reshaping, clothes
  grown outward from the body, hair laid as authored locks.
- **None of its files were copied.** Our tools were written here, in Python.
- **Forbidden, and never opened for use:** its Epic (MetaHuman) data and the
  character packs made from it. Its best faces are those.
- Also avoided: SAFE-Hair (non-commercial). BodyParts3D is CC BY 4.0, not used.
- `lock-curl.js` there is adapted from GroomLab (Apache 2.0): not used.

## Voices: may we use Fish Audio Drama 3?

Read whole on 22 December 2026: Fish Audio Community License 1.0 (13 October
2026), from huggingface.co/fishaudio/drama-3, `LICENSE`. The copy beside our
weights is the same file, byte for byte. This is a plain reading, not a
lawyer's.

**Yes, for a free public browser game, with a credit.** Two doors lead there:

- **Not commercial (section II).** Free of charge, and no limit on what you
  earn, if the game is "not primarily intended for commercial advantage or
  monetary compensation". A free hobby game with no ads, no sales and no
  company to promote fits that.
- **Commercial (section III a).** Also free, but only while the user's whole
  revenue for the last twelve months, from every source and with any company
  they control counted in, is under $500,000. Over it: write to them within 30
  days, and a paid licence is needed after 90.

What else it asks, and what it gives:

- Show "Built with Fish Audio" on the site, the about page or the credits
  (IV a). We must add this before a Drama 3 line ships.
- Speech for "game or app characters" is named as allowed (III c 1). Players
  must not be able to make their own speech with it. Ours cannot.
- We own the recordings (IV c iii). The model itself never ships.
- No imitating a real person without consent (IV b). Ours are invented.
- The recordings may not be used to train another voice model (IV b).

**Only the owner can answer:** is the game purely a free hobby piece, or does
it serve a business? If a business, is the revenue counted above under
$500,000? If either answer is unclear, use VoxCPM2 alone.

## Could VoxCPM2 alone carry the acting?

**Probably yes.** Its licence has no such limit. Apache 2.0: the code's
`LICENSE` at github.com/OpenBMB/VoxCPM and the model's own page, which says
"free for commercial use". It asks that AI speech be labelled: one line in the
credits.

Tested on this Mac: the same nine auditions, and a shout, a whisper and a plea
done by both models. Files in `choices/story/voxcpm2-alone/`.

| Measured              | VoxCPM2 alone    | With Drama 3     |
|-----------------------|------------------|------------------|
| Clips with a slip     | 5 of 36          | 0 of 24          |
| Pitch movement        | 1 to 4.7 st      | 1.6 to 5.1 st    |
| Same voice each take  | slides, see text | steadier         |
| Direction inside line | no, cut in two   | yes              |

"st" is semitones, the spread of the voice within a clip. The slide: Ada C's
first line sat at 230 Hz in one take and 320 in the next. So VoxCPM2 alone
needs three or four takes a line and a check that throws out the ones whose
pitch or words are off. That costs minutes, not money. The slips were small
("of" for "a"), but one take lost its first word. The numbers say it moves as
much as Drama 3 and is less steady. **Nobody has listened yet**, and only ears can say whether
it acts as well.

**Recommended:** VoxCPM2 alone, unless the three hard pairs sound clearly worse
to the owner. It takes the revenue question away for good. The full script is
not recorded until that is settled.
