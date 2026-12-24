// What the first ride sets out over while the rest of the world is still on its way: the line itself, its trestles
// and its lamps, built here by the same builders the world is built with, so that the same rails lie in both and
// the one can take the other's place under a train.
import type { StaticSolids } from './dress';
import { Dresser } from './dress';
import { buildLineLamps } from './places/line-lamps';
import { buildRailroad } from './rail';
import type { Slices } from './slices';
import type { Terrain } from './terrain';
import { finishingWorld, type World } from './world-view';

export interface RideWorld {
  world: World;
  /** What it stood up, for `to.drop` when the world's own are there. */
  solids: unknown[];
}

export function* layingLine(terrain: Terrain, to: StaticSolids): Slices<RideWorld> {
  const solids: unknown[] = [];
  const note = (made: unknown): unknown => (solids.push(made), made);
  const d = new Dresser({
    addBox: (...a) => note(to.addBox(...a)), addHull: (...a) => note(to.addHull(...a)),
    addCylinder: (...a) => note(to.addCylinder(...a)), addTrimesh: (...a) => note(to.addTrimesh(...a)),
  }, terrain);
  const rail = buildRailroad(d, []);
  yield;
  buildLineLamps(d, rail);
  // (the guards of the whole country are the world's: they are laid by `prepare`, and here there is no country)
  const group = yield* d.finishing(d.prepare(false));
  return { world: yield* finishingWorld(terrain, d, rail, group, () => {}, false), solids };
}
