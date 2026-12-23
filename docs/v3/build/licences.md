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

## Looked at and not used

**Fish Audio Drama 3.** Its community licence limits business use.
