# Scenes lane: report

In progress. Phone numbers and pictures are from a simulated phone
(402 x 874, `?tier=phone`), never a real one.

## Needs from other lanes

- **Title screen, with almost nothing loaded.** New Game and the choice of
  drifter will come before the rest of the download (v3/fixes). The component is
  `src/title/title.ts`: 7 kB with its styles, before compression, and it imports
  nothing outside its folder. Its ground is a still picture, today the loading
  pictures. `live(true)` fades the still away when the world draws behind it.
  v3/fixes wires it in, because it holds `main.ts` and `game/front.ts`.
  Still to come: pictures of the canyon at dusk and of the three drifters, both
  taken from the game, and the three `?title=` versions.
- **Motion:** named seated poses, `anim.seat` and `anim.hold` for the nine in the
  coach. Until they arrive the nine use stand-in poses.
- **Story and Sound:** a loudness track for each recorded line.
