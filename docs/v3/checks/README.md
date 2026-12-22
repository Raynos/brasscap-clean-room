# Probes from the play audit

One-off scripts behind the numbers in `../research/how-it-plays.md`. They are
not tests: they print, and never fail. Bake first (`npm run bake`), then:

    node_modules/.bin/tsx docs/v3/checks/runs.ts

The `.js` files run inside the live game's page; the `.sh` files drive a
browser and still hold paths from the audit's scratch folder.
