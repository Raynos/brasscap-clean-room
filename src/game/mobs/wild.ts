// The bodies of the beasts and of the Silver Queen, for whoever puts one in the world (body.ts). A first ride meets none of them
// and sets out without their code: it comes with the country (wild-all.ts, from country-systems.ts), and nothing wild is put
// out before that (mobs.ts). Whatever else builds one, a test or a tool, imports wild-all.ts itself.
import type { Creature, Wyrm } from '../../chars/creatures';
import type { Body } from './body';

export interface Wild {
  creature(id: string, seed: number): Creature | null | undefined;
  wyrm(c: Creature): Wyrm | null;
  queen(): Body;
  /** Has her tail gone over this place since it was at `was`? */
  tailCrosses(a: number, o: number, was: number, act: number): boolean;
}

let all: Wild | null = null;

export const setWild = (w: Wild): void => void (all = w);
export const wildHere = (): boolean => all !== null;

/** Whoever asks says for whom, so that a missing body has a name. */
export function wild(who: string): Wild {
  if (!all) throw new Error(`No body for ${who}: src/game/mobs/wild-all.ts is not here yet`);
  return all;
}
