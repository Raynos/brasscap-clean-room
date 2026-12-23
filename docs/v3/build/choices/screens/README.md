# Screen proof

Before at 9f7101b. Every set uses desktop 1440×900 and **simulated**
portrait 402×874 and landscape 874×402 at 3×, touch and tier=phone.
Run tools/screens/proof.sh with the folder name then screen names, after
bake, Vite on 5313. These are staged states in the running game, not a
playthrough. The offer and reward reuse a real quest to stress the cards.
Before "skills" is the only place skills appeared, equipped weapon details.
Before pause and settings coincide on wide screens by design.

## Three biggest faults per view, before changes

- Loading — stale street still, hairline progress, tiny stage label.
- Play — faint objective over sky, tiny area label, no timed effects.
- Desktop bar — small keys, no input wake while calm, floating menu bank.
- Prompt — faint outline, text below 15px, label far from action in wide view.
- Toast — floats on the scenery, tiny type, inconsistent contrast.
- Talk — small Trade target, dim role and cue, tall empty space on a short line.
- Offer — hides faces sideways, tiny future steps, rewards below the fold.
- Reward — weak completion label, small close, long choices displace the face.
- Board — generic notice first, daily work buried, no way to scan the posters.
- Bags — comparison below fold, second gun ambiguous, shallow grab handle.
- Shop — repeats the bag comparison faults, rows lack deltas, tiny tabs.
- Sell — stack price vs unit action, faint quantities, no resulting balance.
- Rider — fixed silhouette, no mare, half-empty desktop sheet.
- Skills — no page, hover-only explanations, no visible cooldown details.
- Records — small captions, muted counts, sideways list cuts through a row.
- Journal — blank second column, small counts, objective easy to miss.
- Chat — small replies, low-contrast empty state, oversized empty panel.
- Pause — quit clipped sideways, repeated play time, little action hierarchy.
- Settings — small slider hit area, irrelevant mouse control first on touch,
  audio controls below the fold.
- Controls — cramped keycaps, old phone bindings, small device switch.
- Death — active-looking actions, quest and map remain, ordinary place banner.

## After

- `system/*-options.jpg` pairs the default pocketbook with dark leather.
  `?trim=red` and `?trim=teal` keep both darker choices available.
- `play/` has the real roof opening, talk and offer cards, tracker,
  prompt, idle bar and active effects.
- `trade/` has comparisons, the ledger, receipts and the saddlebag.
  `rider/*-board.jpg` shows the final round progress marks.
- `rider/` has the outfit, skills, records and a turned WebGL2 view.
- `final/` shows the larger portrait, loading, arrival, pause, settings,
  controls and death. The camera holds a copy of the live arrival card
  after the first rendered frame so slower runs can catch it.
- The images are reduced for review, all under 60 KB. Original viewport
  dimensions and device pixel ratios are set before capture.
