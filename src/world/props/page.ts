// The page everything lettered is on, for whoever may do without it. The first stretch of a first ride has no sign and no
// bill in it, and sets out without the code that paints them (prints.ts, which puts itself in here when it is loaded).
import type { PrintPage } from './prints';

export type Page = { [K in keyof PrintPage]: PrintPage[K] };

let make: (() => Page) | null = null;
export const setPages = (f: () => Page): void => void (make = f);

export function newPage(): Page {
  if (!make) throw new Error('Nothing can be lettered: src/world/props/prints.ts is not here');
  return make();
}

/** For a stretch with nothing lettered in it. */
export function blankPage(): Page {
  const none = (): never => {
    throw new Error('Lettering on a stretch that was to have none (world/ride-world.ts)');
  };
  return {
    mesh: null, when: null, count: 0, boards: [], faces: [],
    setDensity: () => {}, has: () => false, show: () => {}, board: none, hung: none, print: none,
    build: () => null,
    *building() {
      return null;
    },
  };
}
