// The dark run: the train goes home through the bore, and nobody has seen her.
// She goes by beneath it, and all there is of her is the brass: every plate on
// the roofs rings by itself, from the last car to the first.
import { bus } from '../core/events';
import type { Game } from './game';
import type { QueenBrass } from './queen-brass';

export const DARK = {
  /** Seconds in the dark, on the train, before the first of them; from car to car; and Sam, at the third. */
  waits: 7,
  car: 0.82,
  says: 2,
  /** Sato's hand on it before anybody has seen her, m/s: 24 s of the dark, and then half a minute of morning. */
  bore: 17,
  open: 13.5,
} as const;

/** The car whose plates sing `t` seconds in (0 is the last of `n`), or -1. */
export function singing(t: number, n: number): number {
  const i = Math.floor((t - DARK.waits) / DARK.car);
  return t >= DARK.waits && i < n ? i : -1;
}

export class QueenDark {
  private t = 0;
  private last = -1;

  constructor(private readonly g: Game, private readonly brass: QueenBrass) {}

  /** Every frame that she is not seen yet; `dark`: they are in the bore. */
  update(dt: number, dark: boolean): void {
    const { g } = this;
    const cars = g.train.vehicles;
    if (dark && g.train.riding) this.t += dt;
    const n = cars.length - 1;
    const i = singing(this.t, n);
    if (i < 0 || i === this.last) return;
    this.last = i;
    const v = cars[n - i]!;
    this.brass.stir(v);
    const here = v === g.train.riding;
    g.cam.shake(here ? 0.34 : 0.1);
    if (here) g.sound.cue('queen_plates', v.node.position, 0.8);
    if (i === DARK.says) bus.emit('script', { key: 'say', value: '99.20' });
  }
}
