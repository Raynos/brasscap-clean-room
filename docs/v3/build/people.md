# People: what stands, what was measured, what is wrong, what is next

How to make a person: `people-workshop.md`. A gang's parts: `people-parts.md`.
Heroes' seven people: `choices/people/heroes.md`. Licences: `licences.md`.

## What works

- **The base is H** (Meta's MHR, Apache notice kept): 72 moves of the face, 45
  body shapes, head and body from one source in several levels. M (MakeHuman,
  CC0) is lighter in the flesh but head and body need more joining. F is the
  fallback. No Epic data anywhere. I would ship H; everybody below is an H.
- **In their own body and face:** the three drifters, Amos, Sam, Wen, Bess, Sato,
  Jim, Wicks, Mags, Hester, Walt, June, Ignacio, Tobias, Agnes, Fitch, Doc, Rosa,
  Odalys, Pim, the Deacon, Ma Hobb, Old Jubal and one stranger.
- **Known from across the street:** Walt's lasso, Ignacio's habit and cord,
  Tobias's long duster with reins, Agnes's lamp and pick.
- **Shirt collars** lie on the cloth (`laid_collar` in `tools/people/town.py`).
- **The gangs** share one file each, with levels for a crowd: the Tin Hand, the
  road's outlaws (`outlaws.gang`) and Crowe's Own, elites and rares included.
- **People with no name** (walkers, hands, drifters, the coach's nine) are put
  together in the game from one wardrobe, `town.gang` (`src/chars/folk/town.ts`).
  A test holds that no two neighbours wear the same.
- **The still crowd at Underhalt** is posed once and laid into one body, one draw
  (`still.ts`). Whoever stands before the lens is left out for as long.
- **The count's fourteen close faces** have heads of their own on the wardrobe's
  bodies, up to 4.2 m from the lens (`heads.ts`; how: people-parts.md).
- **Who is in a scene** is fetched the step before it (`castAhead`, story/ahead.ts).
- **A body that comes late** is put on out of view or behind a cut. Seen in the
  running game with the gang's file held back.
- **Worn gear**: hat, coat and boots from rules/data show on all three drifters.
- **At a stop** the boots are set down and stay. **A jump** pushes, tucks,
  reaches and lands with weight (`src/chars/settle.test.ts` measures both).
- **Walt and Sam work**: a lariat, a broom, crates. Both seen in the game.

## What was measured

Triangles as packed. "Phone" is a simulated phone, never a real one.

| who     | near   | middle | far   |
|---------|--------|--------|-------|
| Mags    | 44,900 | 13,333 | 1,942 |
| Bess    | 44,784 | 14,565 | 2,074 |
| Walt    | 44,903 | 14,648 | 2,133 |
| Sam     | 44,428 | 14,843 | 2,026 |
| Hester  | 44,366 | 14,339 | 2,188 |
| Ignacio | 44,258 | 13,849 | 2,038 |
| Tobias  | 41,272 | 14,590 | 2,317 |
| Agnes   | 41,063 | 14,393 | 2,324 |
| June    | 40,836 | 14,805 | 2,154 |

- The limits are 45,000, 15,000 and 2,500. Draws: 3, 3, 1, and 1 for the shadow.
- One person is 0.84 to 1.12 MB to fetch, without the close pictures.
- Memory, simulated phone, measured earlier: a drifter 1.8 MB (was 14), 3.5
  close up; whoever speaks 4.0; five named people about 8.
- The face costs about 0.6 ms near and 0.2 ms at the middle level.
- Eight foes of one gang: 29,162 triangles in 14 draws, 2.11 MB unpacked.
- Boot slip at a stop: worst 23.2 cm before, under 3 cm now.

## What is still wrong

- Nothing was seen on a real iPhone.
- Landing at a run, the next boot still skims up to 9 cm over the ground.
- Sam: plain skin in the open shirt, bald-looking patches in the hair.
- June: dark brows under orange hair. Tobias: a stiff collar. Hester: no basket.
- Mags: a white strand behind. Wen: a dark wedge in the collar. Sato: a yellow
  sliver at the collar. Amos: a notch at the nape. Wicks: strawy hair.
- Ada: the hat's crown is boxier than painted. Bess's steam pull has no lever.

## What is next

The running landing.
