# Remaster: Brasscap Mesa

A graphics remaster takes this room to the maximum look and feel. The
method is `docs/REMASTER-MANUAL.md`; the `remaster-room` skill is the
way in. It starts when Jake says to remaster this room, not before.
The audit and the research notes behind the manual are in `docs/` and
`docs/reference/`.

## Keep

The long sunset and its long shadows, the world's layout and the train.
The sun never moves here, so the manual's time-of-day keys come down to
one key and the dust storm.

## What reads as prototype

Graphics scored 6.7 of 10 at `549e32a`. The audit's read: no texture,
bare ground, toy trees. The weakest groups of the manual's §7 are
**D** (surfaces), **E** (form, terrain, vegetation, distance) and
**F** (characters).

## Where the picture is made today

- `src/render/`: `gfx.ts` (the renderer and the post chain: fog, god
  rays, bloom, grade), `lit.ts` (hand-written lighting), `shadows.ts`,
  `sky.ts`, `atmosphere.ts`.
- 51 hand-written `ShaderMaterial` uses in 23 files, on three's
  `WebGLRenderer`, three 0.187. Stage 0 (manual §4) replaces all of
  them with one shared render base before any technique is built.

## Numbers to beat

- Jake's iPhone 17 Pro: 58 to 60 fps at 671k triangles and 184 draws.
- `NEXT.md`, a phone-sized desktop viewport: the town at 844 draws and
  2.0M triangles. That is the worst view to fit.

## Already in the room

- `tools/media/`: the capture kit that shoots `docs/media/`. Use it for
  the baseline and every re-shoot.
- `tools/look.sh` for quick looks; `tools/storyrun.sh` proves the main
  quest still runs.
- `npx tsc --noEmit`, `npx vitest run` and `npx vite build` must stay
  green.

## Jake's picks, 2026-12-02

- Desktop runs three's newer renderer (`WebGPURenderer`); the phone is
  measured and falls back only if it cannot hold 60 fps.
- A bake of the room's own code may ship.
- One licensed font family is the only outside file.

## First steps

Manual §6, steps 1 to 4: the baseline, the ten declared lines in
`docs/LOOK.md`, the references, the cameras. Then stage 0.
